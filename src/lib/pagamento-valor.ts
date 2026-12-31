/**
 * O pagamento da InfinitePay cobre o pedido? `amount` é o valor do link, antes do desconto do Pix e dos juros. Sem ele, vale o
 * pago, com folga para o desconto do Pix. Sem nenhum dos dois, não dá para afirmar: não cobre.
 */
export function cobreOPedido(p: { amount?: number | null; paid_amount?: number | null }, totalCents: number): boolean {
  if (typeof p.amount === "number" && p.amount > 0) return p.amount >= totalCents - 1;
  if (typeof p.paid_amount === "number") return p.paid_amount >= Math.floor(totalCents * 0.75);
  return false;
}
