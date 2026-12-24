import "server-only";
import { createHash } from "node:crypto";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { resolveFbc } from "./click-id";
import { onlyDigits } from "./format";
import type { StoreSettings } from "./settings-schema";

/**
 * Compra pela API de Conversões da Meta (servidor), no momento em que o pagamento é confirmado.
 * Sem ela, a compra só chegava à Meta se a pessoa voltasse à página do pedido depois do Pix (o teste de 14/12 não chegou).
 * O navegador manda o mesmo evento com o mesmo event_id ("pedido-<número>"): a Meta conta uma vez só.
 * Precisa de META_CAPI_TOKEN (token do conjunto de dados, gerado no Gerenciador de Eventos). Sem ele, não faz nada.
 * Contato e endereço vão só com hash SHA-256; navegador, IP, _fbp e _fbc vão sem hash (a Meta exige assim, e o
 * navegador é obrigatório em evento de site). CPF nunca vai. Pedidos de teste não são enviados.
 */
/** Versão da Graph API: cada uma vale uns 2 anos (a v21.0 vence em 21/01/2027). Ver developers.facebook.com/docs/graph-api/changelog */
const GRAPH_VERSION = "v27.0";

const sha = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

export function purchaseEventId(orderNumber: number | null | undefined, orderId: number): string {
  return `pedido-${orderNumber ?? orderId}`;
}

type PaidOrder = {
  id: number;
  number: number | null;
  email: string;
  phone: string;
  city: string;
  state: string;
  cep: string;
  totalCents: number;
  paidAmountCents: number | null;
  paidAt: Date | null;
  paymentProvider: string | null;
  utm: Record<string, string> | null;
  createdAt: Date;
  clientUserAgent: string | null;
  clientIp: string | null;
  fbp: string | null;
  fbc: string | null;
  items: { productId: number | null; unitPriceCents: number }[];
};

/** `note` = o que a Meta respondeu ou o que faltou no envio, para o histórico do pedido. */
export type MetaResult = { ok: true; note: string } | { ok: false; skipped: string } | { ok: false; error: string };

export async function sendPurchaseToMeta(
  order: PaidOrder,
  settings: StoreSettings,
  baseUrl: string,
): Promise<MetaResult> {
  const token = process.env.META_CAPI_TOKEN;
  const pixel = settings.tracking.metaPixelId?.trim();
  if (!token) return { ok: false, skipped: "META_CAPI_TOKEN não configurado" };
  if (!pixel) return { ok: false, skipped: "sem pixel da Meta nas Configurações" };
  if (order.paymentProvider === "teste" || order.utm?.utm_source === "teste") return { ok: false, skipped: "pedido de teste" };

  const ids = [...new Set(order.items.flatMap((i) => (i.productId && i.unitPriceCents > 0 ? [i.productId] : [])))];
  const slugs = ids.length ? (await db.select({ slug: products.slug }).from(products).where(inArray(products.id, ids))).map((p) => p.slug) : [];
  const phone = onlyDigits(order.phone);
  const user_data: Record<string, string | string[]> = {
    em: [sha(order.email)],
    external_id: [sha(order.email)],
    country: [sha("br")],
  };
  if (phone) user_data.ph = [sha(phone.startsWith("55") && phone.length >= 12 ? phone : `55${phone}`)];
  if (order.city) user_data.ct = [sha(order.city.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, ""))];
  if (order.state) user_data.st = [sha(order.state)];
  if (order.cep) user_data.zp = [sha(onlyDigits(order.cep))];
  const paidAt = order.paidAt ?? new Date();
  const fbc = resolveFbc(order);
  if (order.clientUserAgent) user_data.client_user_agent = order.clientUserAgent;
  if (order.clientIp) user_data.client_ip_address = order.clientIp;
  if (order.fbp) user_data.fbp = order.fbp;
  if (fbc) user_data.fbc = fbc;

  const body = {
    data: [
      {
        event_name: "Purchase",
        event_time: Math.floor(paidAt.getTime() / 1000),
        event_id: purchaseEventId(order.number, order.id),
        action_source: "website",
        event_source_url: baseUrl,
        user_data,
        custom_data: {
          currency: "BRL",
          value: Number(((order.paidAmountCents ?? order.totalCents) / 100).toFixed(2)),
          content_ids: slugs,
          content_type: "product_group",
          order_id: String(order.number ?? order.id),
        },
      },
    ],
    ...(process.env.META_CAPI_TEST_CODE ? { test_event_code: process.env.META_CAPI_TEST_CODE } : {}),
  };
  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pixel)}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const out = (await res.json().catch(() => null)) as {
      events_received?: number;
      messages?: unknown[];
      error?: { message?: string; error_user_title?: string; error_user_msg?: string; error_subcode?: number };
    } | null;
    if (!res.ok) {
      // `message` costuma ser só "Invalid parameter" (foi assim no pedido 1019); o motivo de verdade vem em error_user_*
      const e = out?.error;
      const why = [e?.message, e?.error_user_title, e?.error_user_msg, e?.error_subcode && `código ${e.error_subcode}`].filter(Boolean).join(" · ");
      // "Malformed access token …" devolve a chave no texto: nunca vai para o histórico
      return { ok: false, error: `HTTP ${res.status}${why ? `: ${why.replaceAll(token, "<chave>").slice(0, 400)}` : ""}` };
    }
    // 200 não basta: a Meta diz quantos eventos aceitou
    if (out?.events_received !== 1) return { ok: false, error: `a Meta respondeu sem aceitar o evento (recebidos: ${out?.events_received ?? "não informado"})` };
    const missing = [!order.clientUserAgent && "navegador", !order.clientIp && "IP", !order.fbp && "_fbp", !fbc && "clique do anúncio"].filter(Boolean);
    const notes = [
      process.env.META_CAPI_TEST_CODE ? "com código de teste" : "",
      missing.length ? `sem ${missing.join(", ")}` : "",
      out.messages?.length ? `aviso da Meta: ${JSON.stringify(out.messages).slice(0, 200)}` : "",
    ].filter(Boolean);
    return { ok: true, note: notes.join("; ") };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.name : "falha de conexão" };
  }
}
