import "server-only";
import { and, eq, gt, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { orderEvents, orderItems, orders, type Order } from "@/db/schema";
import { emailLiberado } from "./bloqueio";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { paymentReminder2Email, paymentReminderEmail } from "@/lib/email-templates";
import { pixPrice } from "@/lib/format";
import { addEvent } from "@/lib/fulfillment";
import { isPixDiscountEnabled, isPixInStore } from "@/lib/infinitepay";
import { settleOrderPix } from "@/lib/pix-charges";
import { promoAt, promoLastDay } from "@/lib/promo";
import { promoNowServer } from "@/lib/promo-server";
import { vencerPressa } from "@/lib/pressa-server";
import { getSettingsFresh } from "@/lib/settings";

const HOUR = 3600_000;
/** 1º lembrete: de 1 h a 48 h depois de criar o pedido. */
export const REMINDER1 = { minAgeMs: 1 * HOUR, maxAgeMs: 48 * HOUR } as const;
/**
 * 2º lembrete (aprovado pelo dono em 22/12): de 22 h a 48 h depois de criar o pedido, e pelo menos 12 h depois do 1º
 * (o 1º pode sair atrasado: o cron do plano roda 1x por dia e o resto vai "de carona" nas visitas).
 */
export const REMINDER2 = { minAgeMs: 22 * HOUR, maxAgeMs: 48 * HOUR, minAfterFirstMs: 12 * HOUR } as const;

type ReminderState = Pick<Order, "status" | "paymentStatus" | "createdAt" | "paymentReminderAt" | "paymentReminder2At">;

/**
 * O 2º lembrete pode sair agora? Mesma regra da consulta (abaixo), em código puro para o teste (npm run test:checkout).
 * Falta só a parte "não pagou outro pedido depois", que depende do banco.
 */
export function isReminder2Due(o: ReminderState, now: number): boolean {
  if (o.status !== "pending_payment" || o.paymentStatus !== "pending") return false;
  if (o.paymentReminder2At || !o.paymentReminderAt) return false;
  const age = now - o.createdAt.getTime();
  if (age < REMINDER2.minAgeMs || age > REMINDER2.maxAgeMs) return false;
  return now - o.paymentReminderAt.getTime() >= REMINDER2.minAfterFirstMs;
}

/** Não lembra quem já pagou outro pedido (mesmo e-mail) criado depois deste. */
const notPaidLater = sql`not exists (select 1 from orders o2 where lower(o2.email) = lower(${orders.email}) and o2.payment_status = 'paid' and o2.created_at >= ${orders.createdAt})`;

/** Pix que o pedido tinha na criação (evento "created"), o mesmo que o link de pagamento cobra; sem o registro, o de agora. */
async function pixOfOrder(order: Order, fallbackPercent: number): Promise<{ percent: number; totalCents: number } | null> {
  const [ev] = await db
    .select({ data: orderEvents.data })
    .from(orderEvents)
    .where(and(eq(orderEvents.orderId, order.id), eq(orderEvents.type, "created")))
    .orderBy(orderEvents.id)
    .limit(1);
  const stored = Number((ev?.data as { pixPercent?: unknown } | null)?.pixPercent);
  const percent = Number.isFinite(stored) && stored >= 0 && stored <= 100 ? stored : fallbackPercent;
  if (percent <= 0) return null;
  return { percent, totalCents: pixPrice(order.totalCents - order.shippingCents, percent) + order.shippingCents };
}

/**
 * Lembra quem criou o pedido e não pagou, no máximo `limit` e-mails por execução (somando os dois lembretes):
 * - 1º: de 1 h a 48 h depois, com o link de pagamento;
 * - 2º: de 22 h a 48 h depois (e 12 h depois do 1º), curto, com o aviso do código do Pix no WhatsApp.
 * Cada pedido recebe cada lembrete uma vez só (marcado antes de enviar). Quem já pagou outro pedido depois não recebe.
 * Cada envio (ou falha) fica no Histórico do pedido no painel.
 */
export async function sendPaymentReminders(baseUrl: string, limit = 5): Promise<{ sent: number; failed: number }> {
  await vencerPressa(); // desconto com pressa fora do prazo: o pedido (e o lembrete) volta ao valor normal
  if (!isEmailConfigured()) return { sent: 0, failed: 0 };
  const now = Date.now();
  let sent = 0;
  let failed = 0;
  const settings = await getSettingsFresh();
  const phase = promoAt(promoNowServer());
  const pixInStore = isPixInStore(settings);
  const record = async (order: Order, n: 1 | 2, r: { ok: boolean; provider: string; error?: string }) => {
    if (r.ok) {
      sent++;
      await addEvent(order.id, "lembrete_pagamento", `E-mail de lembrete ${n} enviado (${r.provider}).`, { lembrete: n });
    } else {
      failed++;
      console.error(`[lembrete ${n}] pedido #${order.number}: ${r.error}`);
      await addEvent(order.id, "lembrete_pagamento_falha", `Falha no e-mail de lembrete ${n}: ${(r.error ?? "erro").slice(0, 300)}`, { lembrete: n });
    }
  };

  // 1º lembrete
  const first = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.status, "pending_payment"),
        eq(orders.paymentStatus, "pending"),
        isNull(orders.paymentReminderAt),
        lt(orders.createdAt, new Date(now - REMINDER1.minAgeMs)),
        gt(orders.createdAt, new Date(now - REMINDER1.maxAgeMs)),
        notPaidLater,
        emailLiberado(orders.email),
      ),
    )
    .orderBy(orders.createdAt)
    .limit(limit);
  if (first.length) {
    const promo = phase ? { label: phase.label, pixPercent: phase.pixDiscountPercent, lastDay: promoLastDay(phase) } : null;
    for (const c of first) {
      // Pix da loja: confere no Mercado Pago antes, para o lembrete nunca chegar a quem já pagou
      if (await settleOrderPix(c.id, baseUrl)) continue;
      // marca antes de enviar: duas execuções ao mesmo tempo não mandam o lembrete duas vezes
      const [order] = await db
        .update(orders)
        .set({ paymentReminderAt: new Date() })
        .where(and(eq(orders.id, c.id), isNull(orders.paymentReminderAt), eq(orders.paymentStatus, "pending")))
        .returning();
      if (!order) continue;
      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
      const r = await sendEmail({ to: order.email, ...paymentReminderEmail(settings, baseUrl, order, items, promo, pixInStore), replyTo: settings.company.email || undefined });
      await record(order, 1, r);
    }
  }

  // 2º lembrete, com o que sobrou da cota desta execução
  const left = limit - sent - failed;
  if (left <= 0) return { sent, failed };
  const second = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.status, "pending_payment"),
        eq(orders.paymentStatus, "pending"),
        isNotNull(orders.paymentReminderAt),
        isNull(orders.paymentReminder2At),
        lt(orders.createdAt, new Date(now - REMINDER2.minAgeMs)),
        gt(orders.createdAt, new Date(now - REMINDER2.maxAgeMs)),
        lt(orders.paymentReminderAt, new Date(now - REMINDER2.minAfterFirstMs)),
        notPaidLater,
        emailLiberado(orders.email),
      ),
    )
    .orderBy(orders.createdAt)
    .limit(left);
  const fallbackPix = isPixDiscountEnabled(settings) ? (phase ? phase.pixDiscountPercent : settings.sales.pixDiscountPercent) : 0;
  for (const c of second) {
    if (!isReminder2Due(c, now)) continue;
    if (await settleOrderPix(c.id, baseUrl)) continue;
    const [order] = await db
      .update(orders)
      .set({ paymentReminder2At: new Date() })
      .where(and(eq(orders.id, c.id), isNull(orders.paymentReminder2At), eq(orders.paymentStatus, "pending")))
      .returning();
    if (!order) continue;
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const pix = await pixOfOrder(order, fallbackPix);
    const r = await sendEmail({ to: order.email, ...paymentReminder2Email(settings, baseUrl, order, items, pix, pixInStore), replyTo: settings.company.email || undefined });
    await record(order, 2, r);
  }
  return { sent, failed };
}

let lastRun = 0;

/** "De carona" nas visitas da loja (o cron do plano roda 1x por dia): no máximo a cada 10 minutos por instância. */
export async function maybeSendPaymentReminders(baseUrl: string): Promise<void> {
  if (Date.now() - lastRun < 10 * 60_000) return;
  lastRun = Date.now();
  try {
    const r = await sendPaymentReminders(baseUrl);
    if (r.sent || r.failed) console.info(`[lembrete] enviados ${r.sent}, falhas ${r.failed}`);
  } catch (e) {
    console.error("[lembrete] falhou:", e);
  }
}
