import { sql } from "drizzle-orm";
import { db } from "@/db";
import { isEmailConfigured, redactEmails, sendEmail } from "@/lib/email";
import { newsletterProgressivoEmail } from "@/lib/email-templates";
import { hasPaidOrder, MEMBER_COUPON } from "@/lib/first-order";
import { isUnsubscribed, unsubUrl } from "@/lib/newsletter";
import { promoAt, quoteCart } from "@/lib/promo";
import { promoNowServer } from "@/lib/promo-server";
import { getSettingsFresh } from "@/lib/settings";
import { getBaseUrl } from "@/lib/site-url";

/**
 * Envio ÚNICO da newsletter do desconto progressivo + CLUBE10 (aprovado pelo Gestor em 17/12/2026 para 18/12 às 9h,
 * Vercel Cron "0 12 18 12 *" = 09:00 em Brasília). Antes de enviar confere se a fase e o cupom estão valendo; só manda uma
 * vez (marca em data_patches antes de enviar); pula quem saiu da lista ou já comprou. `?dry=1` só conta, não envia.
 */
const PATCH = "newsletter:progressivo-clube10:v1";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "não autorizado" }, { status: 401 });
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const now = promoNowServer();
  const phase = promoAt(now);
  if (phase?.id !== "progressivo" || now >= MEMBER_COUPON.endsAt) return Response.json({ ok: false, skipped: "promoção ou cupom fora do prazo", phase: phase?.id ?? null });
  // o cupom soma de verdade? 2 camisetas de R$ 119,90: esperado 15% da fase + 10% do cupom
  const line = { key: 1, unitPriceCents: 11990, quantity: 2, title: "Camiseta teste" };
  const q = quoteCart({ lines: [line], promo: phase, coupon: { code: MEMBER_COUPON.code, label: "", discountCents: 0, freeShipping: false, stack: { percent: MEMBER_COUPON.percent, maxUnits: MEMBER_COUPON.maxUnits } }, pixPercent: phase.pixDiscountPercent });
  if (q.bundleCents !== 3598 || q.couponCents !== 2398) return Response.json({ ok: false, skipped: "conta do cupom não bateu", bundle: q.bundleCents, coupon: q.couponCents });
  if (!isEmailConfigured()) return Response.json({ ok: false, skipped: "e-mail não configurado" });

  const rows = (await db.execute(sql`select email from subscribers order by id`)) as unknown as { email: string }[];
  const to: string[] = [];
  for (const r of rows) {
    const email = r.email.trim().toLowerCase();
    if ((await isUnsubscribed(email)) || (await hasPaidOrder(email, ""))) continue;
    to.push(email);
  }
  if (dry) return Response.json({ ok: true, dry: true, leads: rows.length, enviaria: to.length });

  const first = await db.execute(sql`insert into data_patches (id) values (${PATCH}) on conflict do nothing returning id`);
  if (!first.length) return Response.json({ ok: true, skipped: "já enviado" });

  const settings = await getSettingsFresh();
  const baseUrl = await getBaseUrl();
  let sent = 0;
  let failed = 0;
  for (const email of to) {
    const u = unsubUrl(baseUrl, email);
    const r = await sendEmail({
      to: email,
      ...newsletterProgressivoEmail(settings, baseUrl, u),
      replyTo: settings.company.email || undefined,
      headers: { "List-Unsubscribe": `<${u}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
    if (r.ok) sent++;
    else {
      failed++;
      console.error(`[newsletter] falhou: ${redactEmails(r.error ?? "erro")}`);
    }
  }
  console.info(`[newsletter] progressivo+CLUBE10: ${sent} enviados, ${failed} falhas, ${rows.length - to.length} pulados`);
  return Response.json({ ok: true, sent, failed, skipped: rows.length - to.length });
}
