import type { Order } from "@/db/schema";

/** Status de pedido pago que não pede mais nada do dono. */
export const ARCHIVABLE_PAID_STATUS = ["delivered", "canceled", "refunded"];

/** Pedido pago e ainda não entregue não pode sumir da lista: precisa de produção ou envio. */
export function canArchiveOrder(o: Pick<Order, "paymentStatus" | "status">): boolean {
  return o.paymentStatus !== "paid" || ARCHIVABLE_PAID_STATUS.includes(o.status);
}
