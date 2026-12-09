import "server-only";
import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { paymentReminderEmail } from "@/lib/email-templates";
import { promoAt, promoLastDay } from "@/lib/promo";
import { promoNowServer } from "@/lib/promo-server";
import { getSettingsFresh } from "@/lib/settings";

const MIN_AGE_MS = 60 * 60_000; // 1 hora depois de criar o pedido
const MAX_AGE_MS = 48 * 3600_000; // até 2 dias depois

/**
 * Lembra quem criou o pedido e não pagou: um e-mail por pedido, de 1 h a 48 h depois, com o link de pagamento.
 * Não lembra se a pessoa já pagou outro pedido depois deste.
 */
export async function sendPaymentReminders(baseUrl: string, limit = 5): Promise<{ sent: number; failed: number }> {
  if (!isEmailConfigured()) return { sent: 0, failed: 0 };
  const now = Date.now();
  const candidates = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.status, "pending_payment"),
        eq(orders.paymentStatus, "pending"),
        isNull(orders.paymentReminderAt),
        lt(orders.createdAt, new Date(now - MIN_AGE_MS)),
        gt(orders.createdAt, new Date(now - MAX_AGE_MS)),
        sql`not exists (select 1 from orders o2 where lower(o2.email) = lower(${orders.email}) and o2.payment_status = 'paid' and o2.created_at >= ${orders.createdAt})`,
      ),
    )
    .orderBy(orders.createdAt)
    .limit(limit);
  if (!candidates.length) return { sent: 0, failed: 0 };

  const settings = await getSettingsFresh();
  const phase = promoAt(promoNowServer());
  const promo = phase ? { label: phase.label, pixPercent: phase.pixDiscountPercent, lastDay: promoLastDay(phase) } : null;
  let sent = 0;
  let failed = 0;
  for (const c of candidates) {
    // marca antes de enviar: duas execuções ao mesmo tempo não mandam o lembrete duas vezes
    const [order] = await db
      .update(orders)
      .set({ paymentReminderAt: new Date() })
      .where(and(eq(orders.id, c.id), isNull(orders.paymentReminderAt)))
      .returning();
    if (!order) continue;
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const r = await sendEmail({ to: order.email, ...paymentReminderEmail(settings, baseUrl, order, items, promo), replyTo: settings.company.email || undefined });
    if (r.ok) sent++;
    else {
      failed++;
      console.error(`[lembrete] pedido #${order.number}: ${r.error}`);
    }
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
