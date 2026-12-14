import "server-only";
import { createHash } from "node:crypto";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { onlyDigits } from "./format";
import type { StoreSettings } from "./settings-schema";

/**
 * Compra pela API de Conversões da Meta (servidor), no momento em que o pagamento é confirmado.
 * Sem ela, a compra só chegava à Meta se a pessoa voltasse à página do pedido depois do Pix (o teste de 14/12 não chegou).
 * O navegador manda o mesmo evento com o mesmo event_id ("pedido-<número>"): a Meta conta uma vez só.
 * Precisa de META_CAPI_TOKEN (token do conjunto de dados, gerado no Gerenciador de Eventos). Sem ele, não faz nada.
 * Dados pessoais vão só com hash SHA-256 (como a Meta exige); pedidos de teste não são enviados.
 */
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
  items: { productId: number | null; unitPriceCents: number }[];
};

export async function sendPurchaseToMeta(
  order: PaidOrder,
  settings: StoreSettings,
  baseUrl: string,
): Promise<{ ok: boolean; skipped?: string; error?: string }> {
  const token = process.env.META_CAPI_TOKEN;
  const pixel = settings.tracking.metaPixelId?.trim();
  if (!token) return { ok: false, skipped: "META_CAPI_TOKEN não configurado" };
  if (!pixel) return { ok: false, skipped: "sem pixel da Meta nas Configurações" };
  if (order.paymentProvider === "teste" || order.utm?.utm_source === "teste") return { ok: false, skipped: "pedido de teste" };

  const ids = [...new Set(order.items.flatMap((i) => (i.productId && i.unitPriceCents > 0 ? [i.productId] : [])))];
  const slugs = ids.length ? (await db.select({ slug: products.slug }).from(products).where(inArray(products.id, ids))).map((p) => p.slug) : [];
  const phone = onlyDigits(order.phone);
  const user_data: Record<string, string[]> = {
    em: [sha(order.email)],
    external_id: [sha(order.email)],
    country: [sha("br")],
  };
  if (phone) user_data.ph = [sha(phone.startsWith("55") && phone.length >= 12 ? phone : `55${phone}`)];
  if (order.city) user_data.ct = [sha(order.city.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, ""))];
  if (order.state) user_data.st = [sha(order.state)];
  if (order.cep) user_data.zp = [sha(onlyDigits(order.cep))];
  const fbclid = order.utm?.fbclid;
  const paidAt = order.paidAt ?? new Date();
  if (fbclid) user_data.fbc = [`fb.1.${paidAt.getTime()}.${fbclid}`];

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
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pixel)}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    const err = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { ok: false, error: `HTTP ${res.status}${err?.error?.message ? `: ${err.error.message.slice(0, 160)}` : ""}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.name : "falha de conexão" };
  }
}
