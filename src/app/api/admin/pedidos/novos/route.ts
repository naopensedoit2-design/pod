import { desc, gt } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { getAdmin } from "@/lib/auth";
import { isTestOrder, type RecentOrder } from "@/lib/order-alerts";

/*
 * Aviso de pedido novo no painel (src/components/admin/order-alerts.tsx): o painel aberto consulta aqui a cada 60 s, só com a
 * aba visível. Leitura mínima e sem dado pessoal: id, número, horas, se pagou e o valor dos pedidos dos últimos 14 dias
 * (índice orders_created_idx). Só com a sessão do painel; sem ela, 401. Nunca em cache.
 */
const JANELA_DIAS = 14;
const LIMITE = 30;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store, max-age=0" } });

export async function GET() {
  const admin = await getAdmin();
  if (!admin) return json({ error: "unauthorized" }, 401);
  const rows = await db
    .select({
      id: orders.id,
      number: orders.number,
      createdAt: orders.createdAt,
      paidAt: orders.paidAt,
      paymentStatus: orders.paymentStatus,
      status: orders.status,
      paidAmountCents: orders.paidAmountCents,
      totalCents: orders.totalCents,
      paymentProvider: orders.paymentProvider,
      utm: orders.utm,
    })
    .from(orders)
    .where(gt(orders.createdAt, new Date(Date.now() - JANELA_DIAS * 86_400_000)))
    .orderBy(desc(orders.createdAt))
    .limit(LIMITE);
  const pedidos: RecentOrder[] = rows
    .filter((r) => r.status !== "canceled" && !isTestOrder({ paymentProvider: r.paymentProvider, utmSource: (r.utm as Record<string, string> | null)?.utm_source }))
    .map((r) => ({
      id: r.id,
      numero: r.number,
      criadoEm: r.createdAt.toISOString(),
      pagoEm: r.paidAt ? r.paidAt.toISOString() : null,
      pago: r.paymentStatus === "paid",
      valorCents: r.paidAmountCents ?? r.totalCents,
    }));
  return json({ agora: new Date().toISOString(), pedidos });
}
