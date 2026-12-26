/** Pausa de fim de ano (24/12/2026 a 04/01/2027). Sem dependência de servidor: vale na loja, na página do pedido e nos e-mails. */

/** Fim do aviso: 05/01/2027 à 0h de Brasília. */
export const RECESS_END = Date.parse("2027-01-05T00:00:00-03:00");
/** Dia em que o aviso entrou na loja: quem pagou antes comprou com o prazo já correndo, então o texto não vale para ele. */
const RECESS_NOTICE_START = Date.parse("2026-12-23T00:00:00-03:00");

/** Produto, sacola e checkout. */
export const RECESS_TEXT_STORE = "Pausa de fim de ano de 24/12 a 04/01. Pode comprar normalmente: o prazo de entrega conta a partir de 05/01.";
/** Fim do checkout, junto do prazo: a mesma informação em uma linha. */
export const RECESS_TEXT_SHORT = "Pausa de fim de ano: o prazo conta a partir de 05/01.";
/** Página do pedido e e-mails (a pessoa já comprou). */
export const RECESS_TEXT_ORDER = "Pausa de fim de ano de 24/12 a 04/01. O prazo de entrega conta a partir de 05/01.";

/** O aviso vale para este pedido? Só antes do envio, e só se ainda não foi pago ou foi pago com o aviso já na loja. */
export function recessAppliesToOrder(order: { status: string; paidAt: Date | null; trackingCode: string | null }): boolean {
  if (order.trackingCode || !["pending_payment", "paid", "in_production"].includes(order.status)) return false;
  return !order.paidAt || order.paidAt.getTime() >= RECESS_NOTICE_START;
}
