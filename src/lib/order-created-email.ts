import "server-only";
import { installmentsFor } from "@/components/store/pricing";
import { redactEmails, sendEmail } from "@/lib/email";
import { orderPendingPaymentEmail, type PendingPaymentOffer } from "@/lib/email-templates";
import { addEvent, addEventOnce, getOrderWithItems } from "@/lib/fulfillment";
import { isPixInStore } from "@/lib/infinitepay";
import { getPricing } from "@/lib/pricing-server";
import { getSettingsFresh } from "@/lib/settings";

/** Evento do pedido que marca "o e-mail de falta só o pagamento já foi pedido": no máximo um por pedido. */
export const EVENTO_EMAIL_PENDENTE = "email_pedido_pendente";

export type PendingEmailResult = "enviado" | "falhou" | "ja-enviado" | "nao-se-aplica";

/**
 * E-mail na hora em que o pedido é criado e ainda não está pago ("{Nome}, falta só o pagamento do seu pedido #n").
 * Roda fora do caminho do pedido (after() em createOrderAction) e NUNCA lança: uma falha aqui, de banco ou de e-mail, vira
 * linha de log e evento no pedido, e o pedido já foi criado e a pessoa já está a caminho do pagamento.
 * Uma vez por pedido: o evento é gravado ANTES de enviar (duas chamadas ao mesmo tempo não mandam dois e-mails), no mesmo
 * padrão do lembrete de pedido não pago (src/lib/payment-reminder.ts) e do "a caminho". Pedido já pago não recebe.
 * `pix`: o Pix que a tela do checkout mostrou (% e total); null quando o Pix não tem desconto.
 */
export async function sendOrderPendingEmail(orderId: number, baseUrl: string, pix: PendingPaymentOffer["pix"]): Promise<PendingEmailResult> {
  try {
    const order = await getOrderWithItems(orderId);
    if (!order || order.paymentStatus === "paid" || order.status !== "pending_payment") return "nao-se-aplica";
    if (!(await addEventOnce(orderId, EVENTO_EMAIL_PENDENTE, "E-mail “falta só o pagamento”: envio iniciado."))) return "ja-enviado";

    const settings = await getSettingsFresh();
    const installments = installmentsFor(order.totalCents, getPricing(settings));
    const mail = orderPendingPaymentEmail(settings, baseUrl, order, order.items, { pix, installments, pixInStore: isPixInStore(settings) });
    const r = await sendEmail({ to: order.email, ...mail, replyTo: settings.company.email || undefined });
    await addEvent(orderId, "email", r.ok ? `E-mail “falta só o pagamento” enviado (${r.provider}).` : `Falha no e-mail “falta só o pagamento”: ${r.error}`);
    return r.ok ? "enviado" : "falhou";
  } catch (e) {
    console.error(`[pedido-pendente] pedido ${orderId}: ${redactEmails(String((e as Error)?.message ?? e)).slice(0, 300)}`);
    return "falhou";
  }
}
