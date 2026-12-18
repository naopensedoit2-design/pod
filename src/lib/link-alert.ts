import "server-only";
import { addEventOnce } from "@/lib/fulfillment";
import { adminNotifyEmail, redactEmails, sendEmail } from "@/lib/email";
import { formatBRL } from "@/lib/format";
import { getSettingsFresh } from "@/lib/settings";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Alerta ao dono quando a InfinitePay não gera o link de pagamento de um pedido (evento checkout_error): uma vez por
 * pedido (evento "alerta_link", gravado antes do envio). Sem dado pessoal do cliente no e-mail: só número, valor e motivo.
 * Nunca lança: o alerta não pode atrapalhar a resposta ao cliente.
 */
export async function alertPaymentLinkFailure(order: { id: number; number: number | null; totalCents: number }, reason: string, baseUrl: string) {
  try {
    const first = await addEventOnce(order.id, "alerta_link", "Alerta de falha no link de pagamento enviado ao dono.");
    if (!first) return;
    const settings = await getSettingsFresh();
    const to = adminNotifyEmail(settings);
    if (!to) {
      console.warn("[link] alerta sem destinatário (defina ADMIN_NOTIFY_EMAIL na Vercel).");
      return;
    }
    const motivo = redactEmails(reason).replace(/\d{8,}/g, "[número]").slice(0, 500);
    const n = order.number ?? order.id;
    await sendEmail({
      to,
      subject: `Pagamento não abriu: pedido #${n}`,
      html: `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">
<h1 style="font-size:18px">O link de pagamento do pedido #${n} não foi criado</h1>
<p>Valor: <strong>${formatBRL(order.totalCents)}</strong>. A tela do cliente oferece "Tentar de novo" e, na segunda falha, o WhatsApp.</p>
<p>Motivo devolvido pela InfinitePay: <code>${esc(motivo)}</code></p>
<p><a href="${esc(baseUrl)}/admin/pedidos/${order.id}">Abrir o pedido no painel</a></p>
</div>`,
    });
  } catch (err) {
    console.error("[link] alerta não enviado:", (err as Error).message?.slice(0, 200));
  }
}
