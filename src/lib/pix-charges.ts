import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, pixCharges, type Order, type PixCharge } from "@/db/schema";
import { adminNotifyEmail, redactEmails, sendEmail } from "@/lib/email";
import { formatBRL, formatDateTime, pixPrice } from "@/lib/format";
import { addEvent, addEventOnce, markOrderPaid, noteDuplicatePayment, notifyAdmin, processPaidOrder } from "@/lib/fulfillment";
import { isPixInStore } from "@/lib/infinitepay";
import { createPixOrder, getMpOrder, isMercadoPagoConfigured, MercadoPagoError } from "@/lib/mercadopago";
import { judgePaid, PIX_VALID_HOURS, type MpPix } from "@/lib/mercadopago-order";
import { pixPercentOf } from "@/lib/payment-link";
import { closeOpenPix, OPEN_CHARGE } from "@/lib/pix-close";
import { qrPath } from "@/lib/pix-qr";
import { chargeIsLive, MIN_LEFT_MS, pixState, type PixView } from "@/lib/pix-view";
import { horasDoPrazo, PRESSA, pressaNoPedido } from "@/lib/pressa";
import { vencerPressa } from "@/lib/pressa-server";
import { getSettingsFresh } from "@/lib/settings";

/**
 * Pix dentro da loja (Mercado Pago): criar o código de um pedido, conferir se foi pago e confirmar o pedido.
 *
 * Regras que não mudam:
 * - o valor sai do pedido gravado no banco, nunca do navegador;
 * - um pedido tem um código vivo por vez (a linha do pedido fica travada na hora de criar);
 * - "pago" só existe quando a API do Mercado Pago, lida daqui, diz que o valor inteiro entrou para este pedido
 *   (judgePaid). O aviso deles (webhook) e a tela do cliente só pedem para conferir;
 * - o pedido é confirmado uma vez só (markOrderPaid), venha a notícia de onde vier.
 */

const isPaid = (o: Pick<Order, "paymentStatus">) => o.paymentStatus === "paid";
const isClosed = (o: Pick<Order, "status" | "paymentStatus">) =>
  o.status === "canceled" || o.status === "refunded" || o.paymentStatus === "canceled" || o.paymentStatus === "refunded";

export async function lastPixCharge(orderId: number): Promise<PixCharge | null> {
  return (await db.query.pixCharges.findFirst({ where: eq(pixCharges.orderId, orderId), orderBy: [desc(pixCharges.id)] })) ?? null;
}

/** O que a tela mostra (página do pedido, rota de acompanhamento e ação de gerar). */
export function pixViewOf(order: Pick<Order, "status" | "paymentStatus">, c: PixCharge | null, now = Date.now()): PixView {
  const state = pixState(c, { paid: isPaid(order), closed: isClosed(order) }, now);
  const code = state === "waiting" ? c!.code : null;
  return { state, amountCents: c?.amountCents ?? 0, code, qr: code ? qrPath(code) : null, expiresAt: state === "waiting" ? (c!.expiresAt?.toISOString() ?? null) : null };
}

/** Valor do Pix de um pedido: o desconto cai só nos produtos, nunca no frete. É o mesmo valor que o checkout mostrou. */
export const pixAmountOf = (o: Pick<Order, "totalCents" | "shippingCents">, percent: number) => pixPrice(o.totalCents - o.shippingCents, percent) + o.shippingCents;

// ----------------------------------------------------------------------------- criar

export type EnsurePixResult =
  | { ok: true; charge: PixCharge; created: boolean }
  | { ok: false; code: "not_found" | "paid" | "canceled" | "not_configured" | "failed"; error: string; reason?: string };

const FAILED = "Não conseguimos gerar o código Pix agora.";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Outra chamada está criando o código deste pedido: espera ela terminar (toque duplo, duas abas). */
async function waitForOther(id: number): Promise<PixCharge | null> {
  for (let i = 0; i < 26; i++) {
    const c = await db.query.pixCharges.findFirst({ where: eq(pixCharges.id, id) });
    if (!c || c.status !== "creating") return c ?? null;
    await wait(500);
  }
  return null;
}

/**
 * Garante um código Pix que ainda vale para um pedido não pago, sem criar pedido novo e sem repetir código: com um código
 * vivo devolve o mesmo. Antes de fazer outro, confere o anterior: ele pode ter sido pago agora há pouco. Nunca lança.
 */
export async function ensurePixCharge(orderId: number, baseUrl: string): Promise<EnsurePixResult> {
  try {
    await vencerPressa(orderId, 0); // desconto com pressa fora do prazo: o código novo já sai pelo preço normal
    const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
    if (!order) return { ok: false, code: "not_found", error: "Pedido não encontrado." };
    if (isPaid(order)) return { ok: false, code: "paid", error: "Este pedido já foi pago." };
    if (isClosed(order)) return { ok: false, code: "canceled", error: "Este pedido foi cancelado." };
    const settings = await getSettingsFresh();
    if (order.paymentProvider === "teste" || !isPixInStore(settings)) return { ok: false, code: "not_configured", error: "O Pix da loja ainda não está disponível." };

    // Com o desconto com pressa, o código vale só o prazo dele, e enquanto vale é o mesmo: pedir de novo não ganha mais tempo.
    const comPressa = pressaNoPedido(order);
    const validHours = comPressa ? horasDoPrazo(order.pressaUntil, PRESSA.payMs / 3600_000, PIX_VALID_HOURS) : PIX_VALID_HOURS;
    const minLeft = comPressa ? 0 : MIN_LEFT_MS;
    const last = await lastPixCharge(order.id);
    if (last?.mpOrderId && OPEN_CHARGE.includes(last.status) && !chargeIsLive(last, Date.now(), minLeft)) {
      const r = await syncPixCharge(last.id, baseUrl).catch(() => null); // sem resposta agora: o código novo segue, e o antigo é conferido depois
      if (r?.paidNow) await processPaidOrder(order.id, baseUrl);
      if (r?.orderPaid) return { ok: false, code: "paid", error: "Este pedido já foi pago." };
    }

    const amountCents = pixAmountOf(order, await pixPercentOf(order.id, settings));
    const claim = await db.transaction(async (tx) => {
      const [o] = await tx.select({ status: orders.status, paymentStatus: orders.paymentStatus }).from(orders).where(eq(orders.id, order.id)).for("update");
      if (!o || isPaid(o) || isClosed(o)) return null;
      const [c] = await tx.select().from(pixCharges).where(eq(pixCharges.orderId, order.id)).orderBy(desc(pixCharges.id)).limit(1);
      if (c && chargeIsLive(c, Date.now(), minLeft)) return { charge: c, mine: false };
      const [created] = await tx.insert(pixCharges).values({ orderId: order.id, key: randomUUID(), amountCents }).returning();
      return { charge: created, mine: true };
    });
    if (!claim) return ensureClosed(order.id);
    if (!claim.mine) {
      const c = claim.charge.status === "creating" ? await waitForOther(claim.charge.id) : claim.charge;
      return c && c.status !== "failed" && c.status !== "creating" ? { ok: true, charge: c, created: false } : { ok: false, code: "failed", error: FAILED, reason: "a outra tentativa não terminou" };
    }

    const input = { orderNumber: order.number, amountCents, email: order.email, description: `Pedido #${order.number} · ${settings.brand.name}`, validHours };
    let mp: MpPix;
    try {
      mp = await createPixOrder(input, claim.charge.key).catch((err) => {
        // 409: a chave já foi usada em outra tentativa; a orientação deles é repetir com uma chave nova.
        if (!(err instanceof MercadoPagoError) || err.status !== 409) throw err;
        return createPixOrder(input, randomUUID());
      });
      // Quase sempre o código vem na hora; quando não vem, eles pedem para ler a cobrança de novo.
      for (let i = 0; i < 3 && mp.state === "pending" && !mp.code; i++) {
        await wait(600);
        mp = await getMpOrder(mp.id).catch(() => mp);
      }
      if (mp.state !== "pending" && mp.state !== "paid") throw new MercadoPagoError(`cobrança recusada (${mp.status}/${mp.detail})`, 200, "recusada");
    } catch (err) {
      const reason = redactEmails(String((err as Error).message ?? "erro")).slice(0, 300);
      await db.update(pixCharges).set({ status: "failed", updatedAt: new Date() }).where(eq(pixCharges.id, claim.charge.id));
      await addEvent(order.id, "pix_error", `O código Pix não foi criado: ${reason}`);
      console.error(`[pix] pedido #${order.number}: código não criado: ${reason}`);
      return { ok: false, code: "failed", error: FAILED, reason };
    }

    const expiresAt = mp.expiresAt ?? new Date(Date.now() + validHours * 3600_000);
    const [charge] = await db
      .update(pixCharges)
      .set({ mpOrderId: mp.id.toUpperCase(), mpPaymentId: mp.paymentId, code: mp.code, status: "pending", expiresAt, updatedAt: new Date() })
      .where(eq(pixCharges.id, claim.charge.id))
      .returning();
    await addEvent(order.id, "pix", `Código Pix criado no Mercado Pago: ${formatBRL(amountCents)}, vale até ${formatDateTime(expiresAt)}.`);
    if (last) await closeOpenPix(order.id, charge.id); // o código antigo, se ainda estava aberto, deixa de valer
    return { ok: true, charge, created: true };
  } catch (err) {
    const reason = redactEmails(String((err as Error)?.message ?? err)).slice(0, 200);
    console.error(`[pix] pedido ${orderId}: ${reason}`);
    return { ok: false, code: "failed", error: FAILED, reason };
  }
}

/** O pedido foi pago ou cancelado enquanto o código era preparado. */
async function ensureClosed(orderId: number): Promise<EnsurePixResult> {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId), columns: { paymentStatus: true } });
  return o && isPaid(o) ? { ok: false, code: "paid", error: "Este pedido já foi pago." } : { ok: false, code: "canceled", error: "Este pedido foi cancelado." };
}

// ----------------------------------------------------------------------------- conferir e confirmar

export type SyncPixResult = {
  charge: PixCharge | null;
  /** O pedido está pago (agora ou antes). */
  orderPaid: boolean;
  /** Foi esta conferência que confirmou o pedido: quem chamou roda processPaidOrder (e-mails, fábrica). */
  paidNow: boolean;
};

/**
 * Lê a cobrança no Mercado Pago e aplica o que achar. `minAgeMs`: não pergunta de novo se a última pergunta é mais nova que
 * isso (a tela do pedido pergunta a cada poucos segundos, e pode estar aberta em dois aparelhos). Lança se a API falhar.
 */
export async function syncPixCharge(chargeId: number, baseUrl: string, minAgeMs = 0): Promise<SyncPixResult> {
  const now = new Date();
  const [c] = await db
    .update(pixCharges)
    .set({ checkedAt: now })
    .where(and(eq(pixCharges.id, chargeId), isNotNull(pixCharges.mpOrderId), or(isNull(pixCharges.checkedAt), lt(pixCharges.checkedAt, new Date(now.getTime() - minAgeMs)))))
    .returning();
  if (!c) {
    const charge = (await db.query.pixCharges.findFirst({ where: eq(pixCharges.id, chargeId) })) ?? null;
    const o = charge ? await db.query.orders.findFirst({ where: eq(orders.id, charge.orderId), columns: { paymentStatus: true } }) : null;
    return { charge, orderPaid: Boolean(o && isPaid(o)), paidNow: false };
  }
  return applyPix(c, await getMpOrder(c.mpOrderId!), baseUrl);
}

const setCharge = async (c: PixCharge, patch: Partial<PixCharge>, onlyOpen = false): Promise<PixCharge> => {
  const [saved] = await db
    .update(pixCharges)
    .set({ ...patch, updatedAt: new Date() })
    .where(onlyOpen ? and(eq(pixCharges.id, c.id), inArray(pixCharges.status, OPEN_CHARGE)) : eq(pixCharges.id, c.id))
    .returning();
  return saved ?? (await db.query.pixCharges.findFirst({ where: eq(pixCharges.id, c.id) })) ?? c;
};

async function applyPix(c: PixCharge, mp: MpPix, baseUrl: string): Promise<SyncPixResult> {
  const order = await db.query.orders.findFirst({ where: eq(orders.id, c.orderId) });
  if (!order) return { charge: c, orderPaid: false, paidNow: false };
  const result = (charge: PixCharge, orderPaid = isPaid(order), paidNow = false): SyncPixResult => ({ charge, orderPaid, paidNow });

  if (mp.state === "paid") {
    if (c.status === "paid" || c.status === "refunded") return result(c); // já tratado
    const verdict = judgePaid(mp, { orderNumber: order.number, amountCents: c.amountCents });
    if (!verdict.ok) {
      const why = { "nao-pago": "não está pago", referencia: "é de outro pedido", "valor-ilegivel": "veio sem um valor legível", "valor-menor": `veio com valor menor que ${formatBRL(c.amountCents)}` }[verdict.reason];
      const msg = `Um Pix deste pedido ${why} no Mercado Pago (${mp.id}). O pedido NÃO foi marcado como pago: confira lá antes de produzir.`;
      if (await addEventOnce(order.id, "pix_divergente", msg)) await notifyAdmin(order.id, baseUrl, "Confira um Pix", msg);
      return result(c);
    }
    const nsu = mp.paymentId ?? mp.id;
    const info = { transactionNsu: nsu, invoiceSlug: mp.id, captureMethod: "pix", installments: 1, paidAmountCents: verdict.paidCents, provider: "mercadopago" as const };
    const markCharge = () => setCharge(c, { status: "paid", paidAt: new Date(), mpPaymentId: mp.paymentId ?? c.mpPaymentId });

    if (isClosed(order)) {
      const msg = `Entrou um Pix de ${formatBRL(verdict.paidCents)} num pedido que já estava cancelado. Devolva pelo app do Mercado Pago ou fale com o cliente.`;
      if (await addEventOnce(order.id, "pago_depois_de_cancelado", msg)) await notifyAdmin(order.id, baseUrl, "Pix em pedido cancelado", msg);
      return result(await markCharge());
    }
    // O pedido primeiro, a cobrança depois: se algo cair no meio, a próxima conferência termina o serviço.
    const first = await markOrderPaid(order.id, { ...info, source: "Pix na loja (Mercado Pago)" }, { precoDaPressa: order.pressaExpiredAt != null && c.createdAt < order.pressaExpiredAt });
    if (!first) await alreadyPaid(order.id, info, baseUrl);
    return result(await markCharge(), true, first);
  }

  if (mp.state === "refunded") {
    if (c.status === "refunded") return result(c);
    const saved = await setCharge(c, { status: "refunded" });
    const msg = `O Pix de ${formatBRL(c.amountCents)} deste pedido foi devolvido ou contestado no Mercado Pago (${mp.status}/${mp.detail}).`;
    if (await addEventOnce(order.id, "pix_devolvido", msg)) await notifyAdmin(order.id, baseUrl, "Pix devolvido", msg);
    return result(saved);
  }

  if (mp.state === "expired" || mp.state === "canceled") return result(await setCharge(c, { status: mp.state }, true));

  if (mp.state === "pending") {
    const patch: Partial<PixCharge> = {};
    if (mp.code && mp.code !== c.code) patch.code = mp.code;
    if (mp.expiresAt && mp.expiresAt.getTime() !== c.expiresAt?.getTime()) patch.expiresAt = mp.expiresAt;
    if (mp.paymentId && mp.paymentId !== c.mpPaymentId) patch.mpPaymentId = mp.paymentId;
    return result(Object.keys(patch).length ? await setCharge(c, patch, true) : c);
  }

  console.warn(`[pix] cobrança ${c.id}: situação desconhecida no Mercado Pago (${mp.status}/${mp.detail}).`);
  return result(c);
}

/** O pedido já estava pago quando este Pix foi confirmado: é o mesmo pagamento, a baixa manual do dono ou dinheiro em dobro. */
async function alreadyPaid(orderId: number, info: { transactionNsu: string; invoiceSlug: string; captureMethod: string; paidAmountCents: number; provider: "mercadopago" }, baseUrl: string) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId), columns: { transactionNsu: true } });
  if (!o || o.transactionNsu === info.transactionNsu) return;
  if (o.transactionNsu) return noteDuplicatePayment(orderId, "pelo Pix da loja (Mercado Pago)", info.paidAmountCents, baseUrl);
  // Marcado como pago à mão, sem transação: este é o pagamento dele.
  await db
    .update(orders)
    .set({ transactionNsu: info.transactionNsu, invoiceSlug: info.invoiceSlug, captureMethod: info.captureMethod, paidAmountCents: info.paidAmountCents, paymentProvider: info.provider, updatedAt: new Date() })
    .where(and(eq(orders.id, orderId), isNull(orders.transactionNsu)));
  await addEvent(orderId, "pix", `Pix de ${formatBRL(info.paidAmountCents)} confirmado no Mercado Pago (o pedido já estava marcado como pago).`);
}

// ----------------------------------------------------------------------------- conferência sem ninguém olhando

/**
 * Confere os códigos abertos de um pedido e, se um deles foi pago, conclui o pedido aqui mesmo (e-mails e fábrica). Para
 * quem já roda fora da resposta ao cliente: lembretes, "de carona" e cron. true = o pedido está pago. Nunca lança.
 */
export async function settleOrderPix(orderId: number, baseUrl: string): Promise<boolean> {
  if (!isMercadoPagoConfigured()) return false;
  let paid = false;
  try {
    const open = await db
      .select({ id: pixCharges.id })
      .from(pixCharges)
      .where(and(eq(pixCharges.orderId, orderId), inArray(pixCharges.status, OPEN_CHARGE), isNotNull(pixCharges.mpOrderId)))
      .orderBy(asc(pixCharges.id));
    for (const c of open) {
      const r = await syncPixCharge(c.id, baseUrl);
      if (r.paidNow) await processPaidOrder(orderId, baseUrl);
      if (r.orderPaid) paid = true;
    }
    // Pago de outro jeito e um código continuou aberto (o cancelamento falhou na hora): tenta de novo.
    if (paid) await closeOpenPix(orderId);
  } catch (err) {
    console.warn(`[pix] pedido ${orderId}: não deu para conferir agora:`, (err as Error).message?.slice(0, 160));
  }
  return paid;
}

/** Códigos abertos que ninguém está olhando: a pessoa pagou e fechou a página, e o aviso do Mercado Pago não chegou. */
export async function checkPendingPix(baseUrl: string, limit = 6): Promise<{ checked: number; paid: number }> {
  if (!isMercadoPagoConfigured()) return { checked: 0, paid: 0 };
  const now = Date.now();
  const due = await db
    .selectDistinctOn([pixCharges.orderId], { orderId: pixCharges.orderId })
    .from(pixCharges)
    .where(
      and(
        inArray(pixCharges.status, OPEN_CHARGE),
        isNotNull(pixCharges.mpOrderId),
        gt(pixCharges.createdAt, new Date(now - 8 * 24 * 3600_000)),
        or(isNull(pixCharges.checkedAt), lt(pixCharges.checkedAt, new Date(now - 90_000))),
      ),
    )
    .orderBy(pixCharges.orderId, sql`${pixCharges.checkedAt} asc nulls first`)
    .limit(limit);
  const results = await Promise.all(due.map((c) => settleOrderPix(c.orderId, baseUrl)));
  return { checked: due.length, paid: results.filter(Boolean).length };
}

let lastRun = 0;

/** "De carona" nas visitas da loja, antes dos lembretes: no máximo a cada 2 minutos por instância. Nunca lança. */
export async function maybeCheckPendingPix(baseUrl: string): Promise<void> {
  if (!isMercadoPagoConfigured() || Date.now() - lastRun < 2 * 60_000) return;
  lastRun = Date.now();
  try {
    const r = await checkPendingPix(baseUrl);
    if (r.paid) console.info(`[pix] ${r.paid} pagamento(s) confirmado(s) sem aviso.`);
  } catch (err) {
    console.error("[pix] conferência de carona falhou:", (err as Error).message?.slice(0, 160));
  }
}

// ----------------------------------------------------------------------------- aviso ao dono

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * O Mercado Pago não criou o código e o cliente seguiu pela InfinitePay: avisa o dono, uma vez por pedido, com o motivo e
 * sem dado do cliente. Nunca lança.
 */
export async function alertPixFailure(order: { id: number; number: number; totalCents: number }, reason: string, baseUrl: string) {
  try {
    if (!(await addEventOnce(order.id, "alerta_pix", "Alerta de falha no Pix da loja enviado ao dono."))) return;
    const to = adminNotifyEmail(await getSettingsFresh());
    if (!to) return console.warn("[pix] alerta sem destinatário (defina ADMIN_NOTIFY_EMAIL na Vercel).");
    await sendEmail({
      to,
      subject: `Pix da loja falhou: pedido #${order.number}`,
      html: `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">
<h1 style="font-size:18px">O código Pix do pedido #${order.number} não foi criado</h1>
<p>Valor: <strong>${formatBRL(order.totalCents)}</strong>. A pessoa não ficou parada: a loja ofereceu o pagamento pela InfinitePay, como antes.</p>
<p>Motivo devolvido pelo Mercado Pago: <code>${esc(redactEmails(reason).replace(/\d{8,}/g, "[número]").slice(0, 400))}</code></p>
<p>Se isso se repetir, a chave na Vercel (MERCADOPAGO_ACCESS_TOKEN) pode ter vencido ou sido trocada.</p>
<p><a href="${esc(baseUrl)}/admin/pedidos/${order.id}">Abrir o pedido no painel</a></p>
</div>`,
    });
  } catch (err) {
    console.error("[pix] alerta não enviado:", (err as Error).message?.slice(0, 200));
  }
}
