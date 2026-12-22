import "server-only";
import { randomBytes } from "node:crypto";
import { and, desc, eq, gte, isNotNull, isNull, like, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { coupons, orderItems, orders, products, reviews, type Order, type Review } from "@/db/schema";
import { sendEmail } from "@/lib/email";
import * as tpl from "@/lib/email-templates";
import { addEvent } from "@/lib/fulfillment";
import { getSettingsFresh } from "@/lib/settings";

/**
 * Avaliação com cupom de agradecimento (dono, 22/12/2026): a página do pedido entregue e o e-mail "Chegou" chamam para
 * avaliar a peça. Quatro regras aprovadas pelo dono:
 *  1. o e-mail "Chegou" sai 4 dias depois da entrega;
 *  2. um lembrete único 10 dias depois dele, se a pessoa não avaliou;
 *  3. cupom um por pedido, uso único, 60 dias, em compras acima de R$ 100, sem somar com promoção (o checkout já não soma);
 *  4. o VOLTA10 sai do "Chegou" (fica só no lembrete de carrinho).
 * Escada: 10% escrevendo, 15% com foto vestindo, 20% com vídeo de até 15 s, enviado pela página do
 * pedido (comprimido no navegador, sem áudio) e aprovado pelo dono; recusado, é apagado. O WhatsApp fica de reserva.
 * O cupom só nasce quando o dono aprova a avaliação.
 */
export const REVIEW_REWARD = { texto: 10, foto: 15, video: 20 } as const;
export const REVIEW_COUPON_MIN_CENTS = 10000;
export const REVIEW_COUPON_DAYS = 60;
const INVITE_AFTER_DAYS = 4;
const REMINDER_AFTER_DAYS = 10;
/** Pedidos entregues antes da estreia (22/12/2026) já receberam o "Chegou" antigo: não recebem o convite novo. */
const INVITE_SINCE = new Date("2026-12-22T00:00:00-03:00");

export function rewardPercent(r: Pick<Review, "photoUrl" | "hasVideo">): number {
  return r.hasVideo ? REVIEW_REWARD.video : r.photoUrl ? REVIEW_REWARD.foto : REVIEW_REWARD.texto;
}

/** Pedido entregue (status ou data de entrega) e pago: pode avaliar pela página do pedido. */
export function canReviewOrder(o: Pick<Order, "status" | "paymentStatus" | "deliveredAt">): boolean {
  return o.paymentStatus === "paid" && (o.status === "delivered" || Boolean(o.deliveredAt));
}

/** Peças a avaliar: os produtos pagos do pedido (sem brinde), um por produto mesmo que haja dois tamanhos ou cores. */
export async function reviewProductsFor(orderId: number) {
  const rows = await db
    .select({ id: products.id, slug: products.slug, title: orderItems.title, variant: orderItems.variantLabel, imageUrl: orderItems.imageUrl })
    .from(orderItems)
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(and(eq(orderItems.orderId, orderId), sql`${orderItems.unitPriceCents} > 0`))
    .orderBy(orderItems.id);
  return rows.filter((r, i) => rows.findIndex((x) => x.id === r.id) === i);
}

/** Avaliações feitas pela página do pedido (uma por peça), da mais nova para a mais antiga. */
export async function reviewsForOrder(orderId: number): Promise<Review[]> {
  return db.select().from(reviews).where(eq(reviews.orderId, orderId)).orderBy(desc(reviews.createdAt));
}

/** Cupom de avaliação do pedido (um por pedido). Achado pela descrição: continua valendo se a avaliação for excluída. */
export async function reviewCouponForOrder(orderNumber: number) {
  const [c] = await db
    .select()
    .from(coupons)
    .where(and(like(coupons.code, "CLUBE-%"), like(coupons.description, `Avaliação do pedido #${orderNumber} (%`)))
    .orderBy(coupons.id)
    .limit(1);
  return c ?? null;
}

function newCode() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = randomBytes(4);
  return `CLUBE-${[...b].map((x) => abc[x % abc.length]).join("")}`;
}

/**
 * Na aprovação de uma avaliação feita pelo pedido: cria o cupom do pedido (um só, mesmo com várias peças avaliadas) ou sobe
 * o percentual, se ele ainda não foi usado e esta avaliação vale mais (foto ou vídeo), e manda o e-mail com o código. Avaliação sem pedido (site aberto, WhatsApp): nada.
 */
export async function issueReviewCoupon(reviewId: string, baseUrl: string): Promise<{ status: "criado" | "subiu" | "igual" | "sem-pedido"; code?: string }> {
  const [r] = await db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
  if (!r?.orderId || r.status !== "approved") return { status: "sem-pedido" };
  const pct = rewardPercent(r);
  const order = await db.query.orders.findFirst({ where: eq(orders.id, r.orderId) });
  if (!order) return { status: "sem-pedido" };

  let status: "criado" | "subiu" | "igual" = "igual";
  const c = await reviewCouponForOrder(order.number);
  let code = c?.code ?? null;
  if (c) {
    if (c.value < pct && c.usedCount === 0) {
      await db.update(coupons).set({ value: pct, description: `Avaliação do pedido #${order.number} (${pct}%)` }).where(eq(coupons.id, c.id));
      status = "subiu";
    }
  } else {
    for (let i = 0; i < 5 && !code; i++) {
      const tentativa = newCode();
      const ok = await db
        .insert(coupons)
        .values({
          code: tentativa,
          type: "percent",
          value: pct,
          minSubtotalCents: REVIEW_COUPON_MIN_CENTS,
          maxUses: 1,
          endsAt: new Date(Date.now() + REVIEW_COUPON_DAYS * 86_400_000),
          isActive: true,
          description: `Avaliação do pedido #${order.number} (${pct}%)`,
        })
        .onConflictDoNothing()
        .returning({ code: coupons.code });
      if (ok.length) code = ok[0].code;
    }
    if (!code) throw new Error("Não foi possível gerar o cupom.");
    status = "criado";
  }
  // toda avaliação aprovada do pedido fica ligada ao cupom dele: a loja marca "ganhou cupom" em todas
  await db.update(reviews).set({ couponCode: code }).where(eq(reviews.id, r.id));

  if (status !== "igual" && code) {
    const settings = await getSettingsFresh();
    const c = (await db.query.coupons.findFirst({ where: eq(coupons.code, code) }))!;
    const mail = await sendEmail({ to: order.email, ...tpl.reviewCouponEmail(settings, baseUrl, order, code, c.value, c.endsAt, status === "subiu") });
    await addEvent(
      order.id,
      "email",
      mail.ok ? `Cupom de avaliação ${code} (${c.value}%) enviado ao cliente.` : `Cupom de avaliação ${code} criado; falha no e-mail: ${mail.error}`,
    );
  }
  return { status, code: code ?? undefined };
}

/**
 * Convite "Chegou" (4 dias depois da entrega) e lembrete único (10 dias depois do convite, sem avaliação). Roda no cron
 * diário do carrinho. Só pedidos entregues desde a estreia; os de antes já tiveram o "Chegou" antigo.
 */
export async function sendReviewInvites(baseUrl: string, limit = 30) {
  const now = Date.now();
  const settings = await getSettingsFresh();
  let convites = 0;
  let lembretes = 0;

  const prontos = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.paymentStatus, "paid"),
        isNotNull(orders.deliveredAt),
        gte(orders.deliveredAt, INVITE_SINCE),
        lte(orders.deliveredAt, new Date(now - INVITE_AFTER_DAYS * 86_400_000)),
        isNull(orders.reviewInviteAt),
      ),
    )
    .limit(limit);
  for (const o of prontos) {
    // marca antes de enviar: dois crons ao mesmo tempo não mandam duas vezes
    const marcado = await db.update(orders).set({ reviewInviteAt: new Date() }).where(and(eq(orders.id, o.id), isNull(orders.reviewInviteAt))).returning({ id: orders.id });
    if (!marcado.length) continue;
    if ((await reviewsForOrder(o.id)).length) continue; // já avaliou pela página do pedido
    const pecas = await reviewProductsFor(o.id);
    const r = await sendEmail({ to: o.email, ...tpl.orderDeliveredEmail(settings, baseUrl, o, pecas) });
    await addEvent(o.id, "email", r.ok ? "E-mail \"Chegou\" com convite de avaliação enviado." : `Falha no e-mail "Chegou": ${r.error}`);
    if (r.ok) convites++;
  }

  const lembrar = await db
    .select()
    .from(orders)
    .where(and(isNotNull(orders.reviewInviteAt), lte(orders.reviewInviteAt, new Date(now - REMINDER_AFTER_DAYS * 86_400_000)), isNull(orders.reviewReminderAt)))
    .limit(limit);
  for (const o of lembrar) {
    const marcado = await db.update(orders).set({ reviewReminderAt: new Date() }).where(and(eq(orders.id, o.id), isNull(orders.reviewReminderAt))).returning({ id: orders.id });
    if (!marcado.length) continue;
    if ((await reviewsForOrder(o.id)).length) continue;
    const pecas = await reviewProductsFor(o.id);
    const r = await sendEmail({ to: o.email, ...tpl.reviewReminderEmail(settings, baseUrl, o, pecas) });
    await addEvent(o.id, "email", r.ok ? "Lembrete de avaliação enviado (único)." : `Falha no lembrete de avaliação: ${r.error}`);
    if (r.ok) lembretes++;
  }
  return { convites, lembretes };
}
