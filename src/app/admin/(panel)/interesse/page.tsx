import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, gte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { Card, PageHeader, Pill } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getOrderOrigin } from "@/lib/order-origin";
import { cn, formatBRL, formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Interesse por produto" };

type Funnel = { views: number; carts: number; checkouts: number; purchases: number };
type ProductRow = Funnel & { id: number; title: string; slug: string; image: string | null };
type CreativeRow = Funnel & { content: string; campaign: string | null };

const COLS = [
  { key: "views", label: "Visualizações" },
  { key: "carts", label: "Carrinho" },
  { key: "checkouts", label: "Checkout" },
  { key: "purchases", label: "Compras" },
  { key: "cartRate", label: "Carrinho / visual." },
  { key: "buyRate", label: "Compra / visual." },
] as const;
type SortKey = (typeof COLS)[number]["key"];

const ratio = (a: number, b: number) => (b ? a / b : -1);
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1).replace(".", ",")}%` : "—");

/** Pessoas (sessões) distintas por tipo de evento; nas compras cada pedido tem sua própria sessão. */
const FUNNEL = sql`
  count(distinct e.session_id) filter (where e.type = 'view')::int as views,
  count(distinct e.session_id) filter (where e.type = 'add_to_cart')::int as carts,
  count(distinct e.session_id) filter (where e.type = 'checkout')::int as checkouts,
  count(distinct e.session_id) filter (where e.type = 'purchase')::int as purchases`;

export default async function InterestPage({ searchParams }: PageProps<"/admin/interesse">) {
  await requireAdmin();
  const sp = await searchParams;
  const days = sp.dias === "30" ? 30 : 7;
  const sort: SortKey = COLS.find((c) => c.key === sp.ordem)?.key ?? "views";
  const since = sql`now() - make_interval(days => ${days}::int)`;

  const [productRows, creativeRows, unpaid] = await Promise.all([
    db.execute<ProductRow>(sql`
      select p.id, p.title, p.slug,
        (select i.url from product_images i where i.product_id = p.id order by i.sort_order, i.id limit 1) as image,
        ${FUNNEL}
      from products p
      left join product_events e on e.product_id = p.id and e.created_at >= ${since}
      where p.status = 'active' or e.id is not null
      group by p.id`),
    db.execute<CreativeRow>(sql`
      select coalesce(e.utm_content, '') as content, string_agg(distinct e.utm_campaign, ', ') as campaign, ${FUNNEL}
      from product_events e
      where e.created_at >= ${since}
      group by 1
      order by carts desc, views desc
      limit 15`),
    // Só o necessário para a listagem: nada de e-mail, telefone ou CPF.
    db.query.orders.findMany({
      where: and(
        eq(orders.paymentStatus, "pending"),
        eq(orders.status, "pending_payment"),
        ne(orders.paymentProvider, "teste"),
        gte(orders.createdAt, since),
      ),
      columns: { id: true, number: true, createdAt: true, totalCents: true, utm: true },
      with: { items: { columns: { id: true, title: true, variantLabel: true, quantity: true } } },
      orderBy: [desc(orders.createdAt)],
      limit: 50,
    }),
  ]);

  const value = (r: ProductRow) =>
    sort === "cartRate" ? ratio(r.carts, r.views) : sort === "buyRate" ? ratio(r.purchases, r.views) : r[sort];
  const products = [...productRows].sort((a, b) => value(b) - value(a) || b.views - a.views || a.title.localeCompare(b.title));
  const total = products.reduce((t, r) => ({ views: t.views + r.views, carts: t.carts + r.carts, purchases: t.purchases + r.purchases }), {
    views: 0,
    carts: 0,
    purchases: 0,
  });
  const unpaidTotal = unpaid.reduce((s, o) => s + o.totalCents, 0);
  const href = (d: number, o: SortKey) => `/admin/interesse?dias=${d}&ordem=${o}`;

  return (
    <>
      <PageHeader
        title="Interesse por produto"
        description={`Últimos ${days} dias · ${total.views} visualizações · ${total.carts} carrinhos · ${total.purchases} compras`}
        actions={[7, 30].map((d) => (
          <Link
            key={d}
            href={href(d, sort)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition",
              days === d ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white hover:border-neutral-900",
            )}
          >
            {d} dias
          </Link>
        ))}
      />
      <p className="mb-4 text-sm text-neutral-500">
        Rastreio próprio da loja, sem dados pessoais (começou em 05/12/2026). Cada coluna conta pessoas (sessões anônimas do navegador) no
        período; compras = pedidos pagos. Clique no título de uma coluna para ordenar.
      </p>

      <Card title="Por produto">
        <div className="-m-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
              <tr>
                <th className="px-5 py-2 font-medium">Produto</th>
                {COLS.map((c) => (
                  <th key={c.key} className="px-2 py-2 text-right font-medium whitespace-nowrap">
                    <Link href={href(days, c.key)} className={cn("hover:text-neutral-900", sort === c.key && "text-neutral-900")}>
                      {c.label}
                      {sort === c.key && " ↓"}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {products.map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-2">
                    <div className="flex items-center gap-3">
                      <Link href={`/admin/produtos/${r.id}`} className="h-12 w-9 shrink-0 overflow-hidden rounded bg-neutral-100">
                        {r.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.image} alt="" className="h-full w-full object-contain" />
                        )}
                      </Link>
                      <div className="min-w-40">
                        <Link href={`/admin/produtos/${r.id}`} className="font-medium hover:underline">
                          {r.title}
                        </Link>
                        <a href={`/produto/${r.slug}`} target="_blank" rel="noreferrer" className="block text-xs text-neutral-500 hover:underline">
                          ver na loja ↗
                        </a>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">{r.views}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{r.carts}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{r.checkouts}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{r.purchases}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{pct(r.carts, r.views)}</td>
                  <td className="px-5 py-2 text-right tabular-nums">{pct(r.purchases, r.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Card title="Criativos (utm_content) que mais trouxeram carrinhos">
          <div className="-m-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
                <tr>
                  <th className="px-5 py-2 font-medium">utm_content</th>
                  <th className="px-2 py-2 text-right font-medium">Visual.</th>
                  <th className="px-2 py-2 text-right font-medium">Carrinho</th>
                  <th className="px-5 py-2 text-right font-medium">Compras</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {[...creativeRows].map((c) => (
                  <tr key={c.content}>
                    <td className="max-w-56 px-5 py-2">
                      <p className={cn("truncate", c.content ? "font-medium" : "text-neutral-500")}>{c.content || "(sem utm_content)"}</p>
                      {c.campaign && <p className="truncate text-xs text-neutral-500">{c.campaign}</p>}
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">{c.views}</td>
                    <td className="px-2 py-2 text-right font-medium tabular-nums">{c.carts}</td>
                    <td className="px-5 py-2 text-right tabular-nums">{c.purchases}</td>
                  </tr>
                ))}
                {creativeRows.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-4 text-neutral-500">
                      Nenhum evento no período.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title={`Checkouts não pagos (${unpaid.length} · ${formatBRL(unpaidTotal)})`}>
          <ul className="-my-2 divide-y text-sm">
            {unpaid.map((o) => {
              const origin = getOrderOrigin(o.utm);
              return (
                <li key={o.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2.5">
                  <div className="min-w-0">
                    <p>
                      <Link href={`/admin/pedidos/${o.id}`} className="font-medium hover:underline">
                        #{o.number}
                      </Link>{" "}
                      <span className="text-xs text-neutral-500">{formatDateTime(o.createdAt)}</span>
                    </p>
                    <ul className="mt-0.5 text-xs text-neutral-600">
                      {o.items.map((it) => (
                        <li key={it.id}>
                          {it.title}
                          {it.variantLabel && ` — ${it.variantLabel}`} ×{it.quantity}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="text-right">
                    <p className="font-medium tabular-nums">{formatBRL(o.totalCents)}</p>
                    <Pill tone={origin.tone}>{origin.short}</Pill>
                    {o.utm?.utm_content && <p className="mt-0.5 max-w-48 truncate text-xs text-neutral-500">{o.utm.utm_content}</p>}
                  </div>
                </li>
              );
            })}
            {unpaid.length === 0 && <li className="py-2 text-neutral-500">Nenhum checkout pendente no período.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
