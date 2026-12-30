import { sql } from "drizzle-orm";
import type { Order } from "@/db/schema";
import { isTestOrder } from "./order-alerts";

/** Status de pedido pago que não pede mais nada do dono. */
export const ARCHIVABLE_PAID_STATUS = ["delivered", "canceled", "refunded"];

/** Pedido de teste em SQL: a mesma regra de isTestOrder (pagamento simulado ou origem "teste"). */
export const TEST_ORDER_SQL = sql`(orders.payment_provider = 'teste' or lower(trim(coalesce(orders.utm->>'utm_source', ''))) = 'teste')`;

/** Teste arquivado sai também de "Precisa de ação": não há nada para enviar. Venda real continua lá, mesmo arquivada. */
export const ARCHIVED_TEST_SQL = sql`(orders.archived_at is not null and ${TEST_ORDER_SQL})`;

/** Pedido real pago e ainda não entregue não pode sumir da lista: precisa de produção ou envio. Teste pode sempre. */
export function canArchiveOrder(o: Pick<Order, "paymentStatus" | "status" | "paymentProvider" | "utm">): boolean {
  return o.paymentStatus !== "paid" || ARCHIVABLE_PAID_STATUS.includes(o.status) || isTestOrder({ paymentProvider: o.paymentProvider, utmSource: o.utm?.utm_source });
}
