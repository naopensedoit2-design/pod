import type { Metadata } from "next";
import Link from "next/link";
import { and, count, desc, eq, ilike, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { EmptyState, PageHeader, Pill, STATUS_TONE, inputClass } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getOrderOrigin } from "@/lib/order-origin";
import { cn, formatBRL, formatDateTime, ORDER_STATUS_LABEL, YD_STATUS_LABEL } from "@/lib/format";
import { ARCHIVED_TEST_SQL, canArchiveOrder } from "@/lib/order-archive";
import { orderDiscountLabel } from "@/lib/promo";
import { OrderSelection } from "./order-selection";
import { NewOrderMark, OrderAlertsToolbar } from "@/components/admin/order-alerts";

export const metadata: Metadata = { title: "Pedidos" };

const TABS = [
  { key: "", label: "Todos" },
  { key: "acao", label: "Precisa de ação" },
  { key: "pending_payment", label: "Aguardando pagamento" },
  { key: "paid", label: "Pagos" },
  { key: "in_production", label: "Em produção" },
  { key: "shipped", label: "Enviados" },
  { key: "delivered", label: "Entregues" },
  { key: "canceled", label: "Cancelados" },
  { key: "arquivados", label: "Arquivados" },
];

const PER_PAGE = 40;

export default async function OrdersPage({ searchParams }: PageProps<"/admin/pedidos">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = Math.max(1, Number(sp.pagina) || 1);
  // Na visão "Todos", cancelados (a maioria de teste) ficam recolhidos; ?cancelados=1 mostra.
  const showCanceled = sp.cancelados === "1";
  const hideCanceled = status === "" && !showCanceled;

  const archivedTab = status === "arquivados";

  const where: SQL[] = [];
  if (archivedTab) where.push(isNotNull(orders.archivedAt));
  // Arquivados só aparecem na aba deles, na busca e em "Precisa de ação" (ali nenhuma venda real pode se esconder; teste arquivado sai).
  else if (!q && status !== "acao") where.push(isNull(orders.archivedAt));
  if (status === "acao") {
    where.push(
      sql`${orders.paymentStatus} = 'paid' and ${orders.status} = 'paid' and (${orders.ydOrderId} is null or ${orders.ydStatus} = 'pending_payment' or ${orders.ydError} is not null) and not ${ARCHIVED_TEST_SQL}`,
    );
  } else if (status && !archivedTab) where.push(eq(orders.status, status));
  else if (hideCanceled) where.push(ne(orders.status, "canceled"));
  if (q) {
    const num = Number(q.replace(/\D/g, ""));
    const term = `%${q}%`;
    where.push(or(ilike(orders.name, term), ilike(orders.email, term), ilike(orders.phone, term), ...(num ? [eq(orders.number, num)] : []))!);
  }
  const filter = where.length ? and(...where) : undefined;

  const [rows, [{ total }], [{ canceledCount }], [{ archivedCount }]] = await Promise.all([
    db.query.orders.findMany({ where: filter, orderBy: [desc(orders.createdAt)], limit: PER_PAGE, offset: (page - 1) * PER_PAGE }),
    db.select({ total: count() }).from(orders).where(filter),
    db.select({ canceledCount: count() }).from(orders).where(and(eq(orders.status, "canceled"), isNull(orders.archivedAt))),
    db.select({ archivedCount: count() }).from(orders).where(isNotNull(orders.archivedAt)),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const qs = (extra: Record<string, string | number>) => {
    const p = new URLSearchParams();
    if (status) p.set("status", status);
    if (q) p.set("q", q);
    if (showCanceled) p.set("cancelados", "1");
    for (const [k, v] of Object.entries(extra)) p.set(k, String(v));
    return `?${p}`;
  };

  return (
    <>
      <PageHeader
        title="Pedidos"
        description={
          hideCanceled && canceledCount > 0
            ? `${total} pedido(s) · ${canceledCount} cancelado(s) oculto(s)`
            : `${total} pedido(s)`
        }
      />
      <OrderAlertsToolbar />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key ? `/admin/pedidos?status=${t.key}` : "/admin/pedidos"}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition",
              status === t.key ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white hover:border-neutral-900",
            )}
          >
            {t.label}
            {t.key === "canceled" && canceledCount > 0 && <span className="ml-1 opacity-60">{canceledCount}</span>}
            {t.key === "arquivados" && archivedCount > 0 && <span className="ml-1 opacity-60">{archivedCount}</span>}
          </Link>
        ))}
        {status === "" && canceledCount > 0 && (
          <Link
            href={showCanceled ? "/admin/pedidos" : "/admin/pedidos?cancelados=1"}
            className="text-xs text-neutral-500 underline-offset-2 hover:text-neutral-900 hover:underline"
          >
            {showCanceled ? "Ocultar cancelados" : "Mostrar cancelados"}
          </Link>
        )}
        <form className="ml-auto w-full sm:w-64">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Buscar nº, nome, e-mail…" className={inputClass} />
        </form>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="Nenhum pedido encontrado">Quando alguém comprar, os pedidos aparecem aqui.</EmptyState>
      ) : (
        <OrderSelection key={status} restore={archivedTab}>
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
              <tr>
                <th className="w-10 py-2.5 pl-3">
                  <span className="sr-only">Marcar</span>
                </th>
                <th className="px-3 py-2.5 font-medium">Pedido</th>
                <th className="px-3 py-2.5 font-medium">Cliente</th>
                <th className="px-3 py-2.5 font-medium">Total</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Origem</th>
                <th className="px-4 py-2.5 font-medium">Produção</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((o) => (
                <tr key={o.id} className={cn("hover:bg-neutral-50", o.status === "canceled" && "opacity-50")}>
                  <td className="pl-1">
                    <label className="flex h-11 w-10 items-center justify-center" title={archivedTab || canArchiveOrder(o) ? undefined : "Pedido pago: arquive depois da entrega"}>
                      <input
                        type="checkbox"
                        name="ids"
                        value={o.id}
                        disabled={archivedTab ? false : Boolean(o.archivedAt) || !canArchiveOrder(o)}
                        aria-label={`Marcar o pedido #${o.number}`}
                        className="h-5 w-5 accent-neutral-900 disabled:opacity-30"
                      />
                    </label>
                  </td>
                  <td className="px-3 py-3">
                    <Link href={`/admin/pedidos/${o.id}`} className="font-semibold hover:underline">
                      #{o.number}
                    </Link>
                    <NewOrderMark id={o.id} />
                    <p className="text-xs text-neutral-500">{formatDateTime(o.createdAt)}</p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-medium">{o.name}</p>
                    <p className="text-xs text-neutral-500">{o.email}</p>
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    {formatBRL(o.paidAmountCents ?? o.totalCents)}
                    {o.captureMethod && <p className="text-xs text-neutral-500">{o.captureMethod === "pix" ? "Pix" : `Cartão ${o.installments ?? 1}x`}</p>}
                    {o.discountCents > 0 && <p className="text-xs text-neutral-500">{orderDiscountLabel(o)} −{formatBRL(o.discountCents)}</p>}
                  </td>
                  <td className="px-3 py-3">
                    <Pill tone={STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status] ?? o.status}</Pill>
                    {o.archivedAt && !archivedTab && <p className="mt-1 text-xs text-neutral-500">Arquivado</p>}
                  </td>
                  <td className="px-3 py-3">
                    {(() => {
                      const origin = getOrderOrigin(o.utm);
                      return <Pill tone={origin.tone}>{origin.short}</Pill>;
                    })()}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {o.ydError && !o.ydOrderId ? (
                      <span className="text-red-600">Erro ao enviar</span>
                    ) : o.ydStatus ? (
                      <span className={o.ydStatus === "pending_payment" ? "font-medium text-amber-700" : "text-neutral-600"}>
                        {YD_STATUS_LABEL[o.ydStatus] ?? o.ydStatus}
                      </span>
                    ) : o.paymentStatus === "paid" ? (
                      <span className="text-amber-700">Não enviado</span>
                    ) : (
                      <span className="text-neutral-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </OrderSelection>
      )}

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-neutral-500">
            Página {page} de {pages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link href={qs({ pagina: page - 1 })} className="rounded border bg-white px-3 py-1.5">
                Anterior
              </Link>
            )}
            {page < pages && (
              <Link href={qs({ pagina: page + 1 })} className="rounded border bg-white px-3 py-1.5">
                Próxima
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}
