import { after } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { processPaidOrder } from "@/lib/fulfillment";
import { lastPixCharge, pixViewOf, syncPixCharge } from "@/lib/pix-charges";
import { OPEN_CHARGE } from "@/lib/pix-close";
import { getBaseUrlFromRequest } from "@/lib/site-url";

/*
 * "Já caiu?": a página do pedido pergunta aqui a cada poucos segundos enquanto o código Pix está na tela. Devolve só a
 * situação (nunca dado do cliente) e, quando muda, a própria página se atualiza. A pergunta ao Mercado Pago sai no máximo a
 * cada 3 s por código, mesmo com a página aberta em vários aparelhos (src/lib/pix-charges.ts). Nunca em cache.
 */
const MIN_AGE_MS = 3_000;

const json = (state: string, status = 200) =>
  new Response(JSON.stringify({ state }), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store, max-age=0" } });

export async function GET(req: Request, ctx: RouteContext<"/api/pedido/[token]/pix">) {
  const { token } = await ctx.params;
  const order = token && token.length <= 64 ? await db.query.orders.findFirst({ where: eq(orders.token, token), columns: { id: true, status: true, paymentStatus: true } }) : null;
  if (!order) return json("none", 404);

  let charge = await lastPixCharge(order.id);
  let paid = order.paymentStatus === "paid";
  if (!paid && charge?.mpOrderId && OPEN_CHARGE.includes(charge.status)) {
    try {
      const base = getBaseUrlFromRequest(req);
      const r = await syncPixCharge(charge.id, base, MIN_AGE_MS);
      if (r.paidNow) {
        after(async () => {
          try {
            await processPaidOrder(order.id, base);
          } catch (err) {
            console.error("[pix] pós-pagamento falhou:", (err as Error).message?.slice(0, 200));
          }
        });
      }
      charge = r.charge ?? charge;
      paid = r.orderPaid;
    } catch (err) {
      // O Mercado Pago não respondeu agora: vale o que está no banco e a tela pergunta de novo em instantes.
      console.warn("[pix] conferência falhou:", (err as Error).message?.slice(0, 160));
    }
  }
  return json(pixViewOf({ status: order.status, paymentStatus: paid ? "paid" : order.paymentStatus }, charge).state);
}
