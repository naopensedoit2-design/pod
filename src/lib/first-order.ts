import "server-only";
import { and, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { onlyDigits } from "./format";
import type { PromoPhase } from "./promo";
import type { StoreSettings } from "./settings-schema";

/**
 * Cupom de primeira compra do "Entre pro clube" (pop-up e rodapé): cupom genérico (ex.: PRIMEIRA10) que não mora
 * na tabela de cupons. Só vale com a chave ligada no painel, sobre os produtos, no 1º pedido pago por e-mail/CPF.
 * Não acumula com promoção: com regra de desconto (Leve 2, progressivo) compete em quoteCart (vale o maior); na Black
 * (só o Pix da fase) o cupom não entra.
 */
export function isFirstOrderCode(settings: StoreSettings, code: string) {
  return settings.club.popupEnabled && code.trim().toUpperCase() === settings.club.couponCode.trim().toUpperCase();
}

export async function hasPaidOrder(email: string, document: string) {
  const e = email.trim().toLowerCase();
  const d = onlyDigits(document);
  if (!e && !d) return false;
  const conds = [];
  if (e) conds.push(eq(sql`lower(${orders.email})`, e));
  if (d) conds.push(eq(sql`regexp_replace(${orders.document}, '\\D', '', 'g')`, d));
  const row = await db.query.orders.findFirst({ columns: { id: true }, where: and(eq(orders.paymentStatus, "paid"), or(...conds)) });
  return Boolean(row);
}

export async function validateFirstOrderCoupon(
  settings: StoreSettings,
  subtotalCents: number,
  who: { email?: string; document?: string },
  promo: PromoPhase | null,
): Promise<{ ok: true; code: string; label: string; discountCents: number } | { ok: false; error: string }> {
  const pct = Math.min(Math.max(settings.club.percent, 0), 100);
  if (promo && !promo.bundle) return { ok: false, error: `O cupom ${settings.club.couponCode} não acumula com a ${promo.label}: vale o desconto da promoção.` };
  if (await hasPaidOrder(who.email ?? "", who.document ?? ""))
    return { ok: false, error: "Este cupom vale só na primeira compra, e já encontramos um pedido com este e-mail ou CPF." };
  return { ok: true, code: settings.club.couponCode.toUpperCase(), label: `${pct}% OFF 1ª compra`, discountCents: Math.round((subtotalCents * pct) / 100) };
}
