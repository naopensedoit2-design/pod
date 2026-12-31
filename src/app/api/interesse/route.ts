import { maybeAtualizarEnvios } from "@/lib/envio-avisos";
import { sql } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { productEvents } from "@/db/schema";
import { maybeSendCheckoutLeadReminders } from "@/lib/checkout-leads";
import { CHECKOUT_STEP_TYPES } from "@/lib/checkout-steps.mjs";
import { maybeSendPaymentReminders } from "@/lib/payment-reminder";
import { maybeCheckPendingPix } from "@/lib/pix-charges";
import { applyDueLaunches } from "@/lib/programacao";
import { getBaseUrlFromRequest } from "@/lib/site-url";

// Interesse por produto (/admin/interesse): recebe view, add_to_cart, checkout_view (abriu o checkout) e checkout (enviou) via sendBeacon.
// Também o "último passo" do checkout (checkout_passo_*, src/lib/checkout-steps.mjs): até que campo a pessoa chegou.
// Sem dados pessoais: só ids de produto, a sessão anônima do navegador e as utm da visita.

const MAX_BYTES = 4096;
// "[^u]bot" deixa passar celulares Cubot
const BOT_UA = /(^|[^u])bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|python|curl|wget|axios|node-fetch|go-http|java\//i;

const utm = z.string().trim().max(200).optional();
const bodySchema = z.object({
  type: z.enum(["view", "add_to_cart", "checkout", "checkout_view", ...(CHECKOUT_STEP_TYPES as [string, ...string[]])]),
  sid: z.uuid(),
  items: z
    .array(z.object({ productId: z.number().int().positive(), variantId: z.number().int().positive().optional() }))
    .min(1)
    .max(30),
  utmSource: utm,
  utmCampaign: utm,
  utmContent: utm,
});

const reply = (status: number) => new Response(null, { status });

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT_UA.test(ua)) return reply(204); // robô: ignora sem erro
  if (req.headers.get("sec-fetch-site") === "cross-site") return reply(403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return reply(413);
  const text = await req.text();
  if (text.length > MAX_BYTES) return reply(413);

  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    // corpo inválido: cai na validação abaixo
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return reply(400);
  const { type, sid, items } = parsed.data;
  const utmSource = parsed.data.utmSource || null;
  const utmCampaign = parsed.data.utmCampaign || null;
  const utmContent = parsed.data.utmContent || null;

  try {
    if (type === "view") {
      // uma visualização por sessão + produto + dia (horário de Brasília)
      const productId = items[0].productId;
      await db.execute(sql`
        insert into product_events (product_id, type, session_id, utm_source, utm_campaign, utm_content)
        select ${productId}::int, 'view', ${sid}::uuid, ${utmSource}::text, ${utmCampaign}::text, ${utmContent}::text
        where not exists (
          select 1 from product_events
          where type = 'view' and session_id = ${sid}::uuid and product_id = ${productId}::int
            and created_at >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')`);
    } else if (type === "checkout_view" || type.startsWith("checkout_passo_")) {
      // abriu o checkout, ou chegou a um campo dele (último passo): uma vez por sessão a cada 6 horas, por tipo (recarregar a página não conta de novo)
      await db.execute(sql`
        insert into product_events (product_id, type, session_id, utm_source, utm_campaign, utm_content)
        select ${items[0].productId}::int, ${type}::text, ${sid}::uuid, ${utmSource}::text, ${utmCampaign}::text, ${utmContent}::text
        where not exists (
          select 1 from product_events
          where type = ${type}::text and session_id = ${sid}::uuid and created_at >= now() - interval '6 hours')`);
    } else {
      const unique = [...new Map(items.map((i) => [`${i.productId}:${i.variantId ?? ""}`, i])).values()];
      await db.insert(productEvents).values(
        unique.map((i) => ({ productId: i.productId, variantId: i.variantId ?? null, type, sessionId: sid, utmSource, utmCampaign, utmContent })),
      );
    }
  } catch (err) {
    // produto ou variação inexistente (chave estrangeira) é erro de quem enviou; o resto vai para o log
    if ((err as { cause?: { code?: string } }).cause?.code === "23503") return reply(400);
    console.error("[interesse] evento não gravado:", err);
    return reply(500);
  }
  // "de carona" nas visitas: Pix pago por quem fechou a página (primeiro, para o lembrete não ir a quem já pagou) e os
  // lembretes de pedido não pago e de checkout abandonado (no máximo a cada 10 min por instância)
  after(async () => {
    await applyDueLaunches(); // o cron do plano Hobby pode atrasar até 1 h: a 1ª visita do dia adianta o lançamento
    const base = getBaseUrlFromRequest(req);
    await maybeCheckPendingPix(base);
    await maybeSendPaymentReminders(base);
    await maybeSendCheckoutLeadReminders(base);
    await maybeAtualizarEnvios(base);
  });
  return reply(204);
}
