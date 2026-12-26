import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { pixCharges } from "@/db/schema";
import { cancelMpOrder, isMercadoPagoConfigured } from "./mercadopago";

/** Situações de uma cobrança que ainda pode ser paga. */
export const OPEN_CHARGE = ["creating", "pending"];

/**
 * Cancela no Mercado Pago os códigos ainda abertos de um pedido: ele foi pago de outro jeito, foi cancelado, ou ganhou um
 * código novo (`keepId`). Assim um código antigo, guardado no app do banco, não é pago depois.
 * Nunca lança. Se o cancelamento falhar, a cobrança segue "pending": a conferência de carona volta nela e, se alguém pagar,
 * o dono recebe o aviso de pagamento em dobro (src/lib/pix-charges.ts).
 */
export async function closeOpenPix(orderId: number, keepId = 0): Promise<number> {
  if (!isMercadoPagoConfigured()) return 0;
  let closed = 0;
  try {
    const open = await db
      .select({ id: pixCharges.id, mpOrderId: pixCharges.mpOrderId })
      .from(pixCharges)
      .where(and(eq(pixCharges.orderId, orderId), inArray(pixCharges.status, OPEN_CHARGE), isNotNull(pixCharges.mpOrderId), ne(pixCharges.id, keepId)));
    for (const c of open) {
      try {
        await cancelMpOrder(c.mpOrderId!, randomUUID());
        await db
          .update(pixCharges)
          .set({ status: "canceled", updatedAt: new Date() })
          .where(and(eq(pixCharges.id, c.id), inArray(pixCharges.status, OPEN_CHARGE)));
        closed++;
      } catch (err) {
        console.warn(`[pix] cobrança ${c.id} não foi cancelada:`, (err as Error).message.slice(0, 160));
      }
    }
  } catch (err) {
    console.error("[pix] não deu para cancelar os códigos abertos:", (err as Error).message?.slice(0, 160));
  }
  return closed;
}
