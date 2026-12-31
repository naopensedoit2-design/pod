"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { and, inArray, isNotNull, isNull, ne, or, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import {
  addEvent,
  createProductionPix,
  markOrderPaid,
  processPaidOrder,
  sendOnTheWayEmail,
  setOrderShipped,
  setOrderStatus,
  submitOrderToYouDraw,
  getOrderWithItems,
} from "@/lib/fulfillment";
import { bloquearComprador, desbloquearComprador } from "@/lib/bloqueio";
import { sendEmail } from "@/lib/email";
import { atualizarEnvio } from "@/lib/envio-avisos";
import { orderPaidEmail, reviewRequestEmail } from "@/lib/email-templates";
import { reviewProductsFor } from "@/lib/review-reward";
import { ARCHIVABLE_PAID_STATUS, TEST_ORDER_SQL } from "@/lib/order-archive";
import { getSettingsFresh } from "@/lib/settings";
import { getBaseUrl } from "@/lib/site-url";

export type ActionResult = { ok: boolean; message: string } | null;

export async function submitToYouDrawAction(orderId: number): Promise<ActionResult> {
  await requireAdmin();
  const res = await submitOrderToYouDraw(orderId, await getBaseUrl(), { notify: false });
  refresh();
  return res.ok ? { ok: true, message: `Pedido criado na YouDraw (${res.publicCode}).` } : { ok: false, message: res.error };
}

export async function generatePixAction(orderId: number): Promise<ActionResult> {
  await requireAdmin();
  const res = await createProductionPix(orderId, await getBaseUrl());
  refresh();
  return res.ok ? { ok: true, message: "Pix da produção gerado." } : { ok: false, message: res.error ?? "Falha ao gerar Pix." };
}

export async function syncYouDrawAction(orderId: number): Promise<ActionResult> {
  await requireAdmin();
  const res = await atualizarEnvio(orderId, await getBaseUrl());
  refresh();
  return res.ok ? { ok: true, message: "Status atualizado com a YouDraw." } : { ok: false, message: res.error ?? "Falha ao sincronizar." };
}

export async function markShippedAction(orderId: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  await setOrderShipped(
    orderId,
    {
      trackingCode: String(formData.get("trackingCode") ?? "").trim(),
      trackingUrl: String(formData.get("trackingUrl") ?? "").trim(),
      carrier: String(formData.get("carrier") ?? "").trim(),
    },
    await getBaseUrl(),
    formData.get("notify") === "on",
  );
  refresh();
  return { ok: true, message: "Pedido marcado como enviado." };
}

export async function setStatusAction(orderId: number, status: string, notify: boolean): Promise<ActionResult> {
  await requireAdmin();
  const allowed = ["in_production", "delivered", "canceled", "refunded", "paid"];
  if (!allowed.includes(status)) return { ok: false, message: "Status inválido." };
  await setOrderStatus(orderId, status, await getBaseUrl(), notify);
  refresh();
  return { ok: true, message: "Status atualizado." };
}

export async function markPaidManuallyAction(orderId: number): Promise<ActionResult> {
  const admin = await requireAdmin();
  const first = await markOrderPaid(orderId, { source: `confirmação manual (${admin.email})` });
  if (first) {
    const base = await getBaseUrl();
    after(() => processPaidOrder(orderId, base));
  }
  refresh();
  return { ok: true, message: first ? "Pedido marcado como pago." : "Pedido já estava pago." };
}

export async function saveNoteAction(orderId: number, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  await db
    .update(orders)
    .set({ adminNote: String(formData.get("adminNote") ?? "").slice(0, 4000), updatedAt: new Date() })
    .where(eq(orders.id, orderId));
  refresh();
  return { ok: true, message: "Anotação salva." };
}

export async function resendConfirmationAction(orderId: number): Promise<ActionResult> {
  await requireAdmin();
  const order = await getOrderWithItems(orderId);
  if (!order) return { ok: false, message: "Pedido não encontrado." };
  const settings = await getSettingsFresh();
  const r = await sendEmail({ to: order.email, ...orderPaidEmail(settings, await getBaseUrl(), order, order.items) });
  await addEvent(orderId, "email", r.ok ? "Confirmação reenviada ao cliente." : `Falha ao reenviar: ${r.error}`);
  refresh();
  return r.ok ? { ok: true, message: "E-mail reenviado." } : { ok: false, message: r.error ?? "Falha no envio." };
}

/** Botão "Pedir avaliação": e-mail ao cliente só quando o dono clica, com o link da peça comprada; registra no histórico. */
export async function requestReviewAction(orderId: number): Promise<ActionResult> {
  await requireAdmin();
  if (!Number.isInteger(orderId) || orderId <= 0) return { ok: false, message: "Pedido inválido." };
  const order = await getOrderWithItems(orderId);
  if (!order) return { ok: false, message: "Pedido não encontrado." };
  if (order.paymentStatus !== "paid") return { ok: false, message: "Só para pedido pago." };
  const baseUrl = await getBaseUrl();
  const settings = await getSettingsFresh();
  const r = await sendEmail({ to: order.email, ...reviewRequestEmail(settings, baseUrl, order, await reviewProductsFor(order.id)), replyTo: settings.company.email || undefined });
  const dia = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  await addEvent(orderId, "email", r.ok ? `Pedido de avaliação enviado em ${dia}.` : `Falha no pedido de avaliação: ${r.error}`);
  refresh();
  return r.ok ? { ok: true, message: "Pedido de avaliação enviado." } : { ok: false, message: r.error ?? "Falha no envio." };
}

/** "A caminho" com o bilhete da pesquisa, enviado (ou reenviado) à mão: pedido pago, com rastreio e ainda não entregue. */
export async function sendOnTheWayAction(orderId: number): Promise<ActionResult> {
  await requireAdmin();
  if (!Number.isInteger(orderId) || orderId <= 0) return { ok: false, message: "Pedido inválido." };
  const r = await sendOnTheWayEmail(orderId, await getBaseUrl(), { origem: "painel", reenviar: true });
  refresh();
  if (r.status === "enviado") return { ok: true, message: "E-mail \"a caminho\" enviado." };
  if (r.status === "falhou") return { ok: false, message: r.error ?? "Falha no envio." };
  return { ok: false, message: "Só para pedido pago, com rastreio e ainda não entregue." };
}

/** Bloqueia (ou libera) o CPF e o e-mail deste pedido (src/lib/bloqueio.ts). O pedido em si não muda. */
export async function blockBuyerAction(orderId: number, block: boolean): Promise<ActionResult> {
  await requireAdmin();
  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId), columns: { id: true, number: true, document: true, email: true } });
  if (!order) return { ok: false, message: "Pedido não encontrado." };
  await (block ? bloquearComprador(order) : desbloquearComprador(order));
  await addEvent(order.id, "note", block ? "Comprador bloqueado no painel (CPF e e-mail)." : "Comprador liberado no painel.");
  refresh();
  return { ok: true, message: block ? "Comprador bloqueado." : "Comprador liberado." };
}

/** Arquiva ou desarquiva os pedidos marcados na lista. Só muda onde eles aparecem no painel: nada é cancelado nem avisado. */
export async function archiveOrdersAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const ids = [...new Set(formData.getAll("ids").map(Number))].filter((n) => Number.isInteger(n) && n > 0).slice(0, 200);
  if (!ids.length) return { ok: false, message: "Marque pelo menos um pedido." };
  const restore = formData.get("modo") === "desarquivar";
  const changed = await db
    .update(orders)
    .set({ archivedAt: restore ? null : new Date() })
    .where(
      restore
        ? and(inArray(orders.id, ids), isNotNull(orders.archivedAt))
        : and(inArray(orders.id, ids), isNull(orders.archivedAt), or(ne(orders.paymentStatus, "paid"), inArray(orders.status, ARCHIVABLE_PAID_STATUS), TEST_ORDER_SQL)),
    )
    .returning({ id: orders.id });
  for (const o of changed) await addEvent(o.id, "note", restore ? "Pedido desarquivado no painel." : "Pedido arquivado no painel (não foi cancelado).");
  refresh();
  const n = changed.length;
  if (!n) return { ok: false, message: restore ? "Nenhum pedido desarquivado." : "Nenhum pedido arquivado. Pedido pago só pode ser arquivado depois da entrega." };
  return { ok: true, message: `${n} ${n === 1 ? "pedido" : "pedidos"} ${restore ? "de volta à lista" : n === 1 ? "arquivado" : "arquivados"}.` };
}
