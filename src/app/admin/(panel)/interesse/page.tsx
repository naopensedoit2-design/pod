import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { and, desc, eq, gte, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { Card, PageHeader, Pill } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getOrderOrigin } from "@/lib/order-origin";
import { cn, formatBRL, formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Termômetro de interesse" };

/*
 * Termômetro de interesse: o que as pessoas olham, colocam no carrinho e compram, por estampa e por cor, para decidir
 * o que reforçar (cores, variações, anúncio) e o que repensar. Rastreio próprio da loja, sem dados pessoais
 * (sessões anônimas do navegador). Cores: rampa azul de um tom só (validada como ordinal) para o funil e as barras;
 * estados do termômetro sempre com ícone + texto (nunca só cor).
 */

const PERIODOS = [7, 14, 30] as const;
const ORIGENS = [
  { key: "todas", label: "Tudo" },
  { key: "anuncios", label: "Anúncios" },
  { key: "direto", label: "Direto e orgânico" },
] as const;
const ORDENS = [
  { key: "temperatura", label: "Mais quentes" },
  { key: "views", label: "Mais vistos" },
  { key: "carts", label: "Mais carrinhos" },
  { key: "cartRate", label: "Taxa de carrinho" },
] as const;
type Origem = (typeof ORIGENS)[number]["key"];
type Ordem = (typeof ORDENS)[number]["key"];

/** Fontes (utm_source) que vêm de anúncio pago da Meta. */
const ADS = sql`('meta', 'facebook', 'fb', 'instagram', 'ig', 'an')`;
// Rampa ordinal (um tom, claro → escuro), validada: o degrau mais claro ainda passa 2:1 no fundo branco.
const RAMP = ["#84b9f3", "#519ced", "#257de0", "#1b64be", "#0f4a96"];
const SERIES = "#257de0";
const SERIES_2 = "#f47230";

type ProductRow = { id: number; title: string; slug: string; image: string | null; views: number; carts: number; checkouts: number; purchases: number };
type Temp = { key: "quente" | "morno" | "frio" | "amostra"; label: string; icon: string; tone: "green" | "yellow" | "gray" | "blue"; rank: number };

const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1).replace(".", ",")}%` : "—");
const rate = (a: number, b: number) => (b ? a / b : 0);

/** Regra do termômetro (simples de propósito): com pouca visita, ainda não dá para dizer nada. */
function temperatura(r: ProductRow): Temp {
  const cr = rate(r.carts, r.views);
  if (r.purchases > 0 || r.carts >= 3 || (r.views >= 5 && cr >= 0.1)) return { key: "quente", label: "Quente", icon: "🔥", tone: "green", rank: 0 };
  if (r.views < 10 && r.carts === 0) return { key: "amostra", label: "Pouca amostra", icon: "👀", tone: "blue", rank: 3 };
  if (cr >= 0.03) return { key: "morno", label: "Morno", icon: "🌤", tone: "yellow", rank: 1 };
  return { key: "frio", label: "Frio", icon: "🧊", tone: "gray", rank: 2 };
}

export default async function InterestPage({ searchParams }: PageProps<"/admin/interesse">) {
  await requireAdmin();
  const sp = await searchParams;
  const days = PERIODOS.find((d) => String(d) === sp.dias) ?? 7;
  const origem: Origem = ORIGENS.find((o) => o.key === sp.origem)?.key ?? "todas";
  const ordem: Ordem = ORDENS.find((o) => o.key === sp.ordem)?.key ?? "temperatura";
  const since = sql`now() - make_interval(days => ${days}::int)`;

  // Filtro de origem para os eventos (e) e para os pedidos (o)
  const evOrigin: SQL =
    origem === "anuncios"
      ? sql`and lower(coalesce(e.utm_source, '')) in ${ADS}`
      : origem === "direto"
        ? sql`and lower(coalesce(e.utm_source, '')) not in ${ADS}`
        : sql``;
  const orderOrigin: SQL =
    origem === "anuncios"
      ? sql`and lower(coalesce(o.utm->>'utm_source', '')) in ${ADS}`
      : origem === "direto"
        ? sql`and lower(coalesce(o.utm->>'utm_source', '')) not in ${ADS}`
        : sql``;

  const [funnelRows, paidRows, dailyRows, productRows, colorRows, creativeRows, unpaid] = await Promise.all([
    db.execute<{ views: number; carts: number; opened: number; checkouts: number }>(sql`
      select count(distinct e.session_id) filter (where e.type = 'view')::int as views,
             count(distinct e.session_id) filter (where e.type = 'add_to_cart')::int as carts,
             count(distinct e.session_id) filter (where e.type = 'checkout_view')::int as opened,
             count(distinct e.session_id) filter (where e.type = 'checkout')::int as checkouts
      from product_events e
      where e.created_at >= ${since} ${evOrigin}`),
    db.execute<{ n: number; cents: number }>(sql`
      select count(*)::int as n, coalesce(sum(coalesce(o.paid_amount_cents, o.total_cents)), 0)::int as cents
      from orders o
      where o.payment_status = 'paid' and o.payment_provider <> 'teste' and o.created_at >= ${since} ${orderOrigin}`),
    // um registro por dia (horário de Brasília), inclusive os dias sem nenhum evento
    db.execute<{ dia: string; views: number; carts: number }>(sql`
      with dias as (
        select generate_series(
          (now() at time zone 'America/Sao_Paulo')::date - (${days}::int - 1),
          (now() at time zone 'America/Sao_Paulo')::date,
          interval '1 day')::date as dia
      ), ev as (
        select (e.created_at at time zone 'America/Sao_Paulo')::date as dia,
               count(distinct e.session_id) filter (where e.type = 'view')::int as views,
               count(distinct e.session_id) filter (where e.type = 'add_to_cart')::int as carts
        from product_events e
        where e.created_at >= ${since} ${evOrigin}
        group by 1
      )
      select to_char(d.dia, 'YYYY-MM-DD') as dia, coalesce(ev.views, 0)::int as views, coalesce(ev.carts, 0)::int as carts
      from dias d left join ev on ev.dia = d.dia
      order by d.dia`),
    db.execute<ProductRow>(sql`
      select p.id, p.title, p.slug,
        (select i.url from product_images i where i.product_id = p.id order by i.sort_order, i.id limit 1) as image,
        count(distinct e.session_id) filter (where e.type = 'view')::int as views,
        count(distinct e.session_id) filter (where e.type = 'add_to_cart')::int as carts,
        count(distinct e.session_id) filter (where e.type = 'checkout')::int as checkouts,
        count(distinct e.session_id) filter (where e.type = 'purchase')::int as purchases
      from products p
      left join product_events e on e.product_id = p.id and e.created_at >= ${since} ${evOrigin}
      where p.status = 'active' or e.id is not null
      group by p.id`),
    db.execute<{ product_id: number; title: string; cor: string; carts: number }>(sql`
      select p.id as product_id, p.title, coalesce(nullif(v.option1, ''), '—') as cor, count(distinct e.session_id)::int as carts
      from product_events e
      join variants v on v.id = e.variant_id
      join products p on p.id = e.product_id
      where e.type = 'add_to_cart' and e.created_at >= ${since} ${evOrigin}
      group by 1, 2, 3
      order by carts desc, p.title
      limit 8`),
    db.execute<{ content: string; campaign: string | null; views: number; carts: number; purchases: number }>(sql`
      select coalesce(e.utm_content, '') as content, string_agg(distinct e.utm_campaign, ', ') as campaign,
             count(distinct e.session_id) filter (where e.type = 'view')::int as views,
             count(distinct e.session_id) filter (where e.type = 'add_to_cart')::int as carts,
             count(distinct e.session_id) filter (where e.type = 'purchase')::int as purchases
      from product_events e
      where e.created_at >= ${since} ${evOrigin}
      group by 1
      order by carts desc, views desc
      limit 10`),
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

  const f = funnelRows[0] ?? { views: 0, carts: 0, opened: 0, checkouts: 0 };
  const paid = paidRows[0] ?? { n: 0, cents: 0 };
  const funnel = [
    { label: "Viram uma camiseta", value: f.views, hint: "pessoas que abriram a página de algum produto" },
    { label: "Colocaram no carrinho", value: f.carts, hint: "tocaram em Comprar" },
    { label: "Abriram o checkout", value: f.opened, hint: "medido desde 09/12" },
    { label: "Enviaram o checkout", value: f.checkouts, hint: "tocaram em Ir para o pagamento" },
    { label: "Pagaram", value: paid.n, hint: "pedidos pagos no período" },
  ];
  const funnelMax = Math.max(1, ...funnel.map((s) => s.value));

  const daily = [...dailyRows];

  const withTemp = productRows.map((r) => ({ ...r, temp: temperatura(r), cartRate: rate(r.carts, r.views) }));
  const sorted = [...withTemp].sort((a, b) => {
    if (ordem === "views") return b.views - a.views || b.carts - a.carts;
    if (ordem === "carts") return b.carts - a.carts || b.views - a.views;
    if (ordem === "cartRate") return b.cartRate - a.cartRate || b.views - a.views;
    return a.temp.rank - b.temp.rank || b.purchases - a.purchases || b.carts - a.carts || b.cartRate - a.cartRate || b.views - a.views;
  });
  const maxRate = Math.max(0.0001, ...withTemp.map((r) => r.cartRate));

  // Leitura rápida: o que fazer com os números
  const hottest = [...withTemp].filter((r) => r.temp.key === "quente").sort((a, b) => b.purchases - a.purchases || b.carts - a.carts)[0];
  const coldest = [...withTemp].filter((r) => r.temp.key === "frio").sort((a, b) => b.views - a.views)[0];
  const topColor = colorRows[0];
  const unpaidTotal = unpaid.reduce((s, o) => s + o.totalCents, 0);

  const href = (p: Partial<{ dias: number; origem: Origem; ordem: Ordem }>) => {
    const q = new URLSearchParams({ dias: String(p.dias ?? days), origem: p.origem ?? origem, ordem: p.ordem ?? ordem });
    return `/admin/interesse?${q}`;
  };
  const chip = (active: boolean) =>
    cn(
      "rounded-full border px-3 py-1 text-xs font-medium transition",
      active ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white hover:border-neutral-900",
    );

  return (
    <>
      <PageHeader title="Termômetro de interesse" description="O que as pessoas olham, colocam no carrinho e compram, por estampa e por cor." />

      {/* Filtros: uma linha, acima de tudo, valem para a página inteira */}
      <div className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="flex items-center gap-1.5" role="group" aria-label="Período">
          {PERIODOS.map((d) => (
            <Link key={d} href={href({ dias: d })} className={chip(days === d)} aria-current={days === d ? "true" : undefined}>
              {d} dias
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Origem">
          {ORIGENS.map((o) => (
            <Link key={o.key} href={href({ origem: o.key })} className={chip(origem === o.key)} aria-current={origem === o.key ? "true" : undefined}>
              {o.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Números principais */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pessoas que viram produto" value={String(f.views)} sub={`em ${days} dias`} />
        <Stat label="Taxa de carrinho" value={pct(f.carts, f.views)} sub={`${f.carts} ${f.carts === 1 ? "pessoa" : "pessoas"} no carrinho`} />
        <Stat label="Abriram o checkout" value={String(f.opened)} sub={f.carts ? `${pct(f.opened, f.carts)} de quem pôs no carrinho` : "medido desde 09/12"} />
        <Stat label="Vendas pagas" value={String(paid.n)} sub={formatBRL(paid.cents)} />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <Card title="Funil">
          <ol className="space-y-3">
            {funnel.map((s, i) => {
              const prev = i > 0 ? funnel[i - 1].value : 0;
              return (
                <li
                  key={s.label}
                  tabIndex={0}
                  className="group relative rounded outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                  aria-label={`${s.label}: ${s.value}${i > 0 && prev > 0 ? `, ${pct(s.value, prev)} da etapa anterior` : ""}`}
                >
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-neutral-700">{s.label}</span>
                    <span className="tabular-nums">
                      <strong className="text-neutral-900">{s.value}</strong>
                      {i > 0 && prev > 0 && <span className="ml-2 text-xs text-neutral-500">{pct(s.value, prev)} da anterior</span>}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded bg-neutral-100">
                    <div
                      className="h-full rounded transition-[filter] group-hover:brightness-110"
                      style={{ width: `${s.value ? Math.max(2, (s.value / funnelMax) * 100) : 0}%`, background: RAMP[i] }}
                    />
                  </div>
                  <Tip>{s.hint}</Tip>
                </li>
              );
            })}
          </ol>
        </Card>

        <Card title="Leitura rápida">
          <ul className="space-y-3 text-sm leading-relaxed">
            {hottest ? (
              <li>
                🔥 <strong>Mais quente:</strong> {hottest.title} — {hottest.carts} {hottest.carts === 1 ? "carrinho" : "carrinhos"}
                {hottest.purchases ? ` e ${hottest.purchases} ${hottest.purchases === 1 ? "venda" : "vendas"}` : ""} ({pct(hottest.carts, hottest.views)} das visitas).
                Vale novas cores, variações e mais verba no anúncio dela.
              </li>
            ) : (
              <li className="text-neutral-500">🔥 Nenhuma estampa quente ainda no período.</li>
            )}
            {coldest && (
              <li>
                🧊 <strong>Muita visita, nenhum carrinho:</strong> {coldest.title} ({coldest.views} visitas). Revise foto, preço ou a primeira imagem antes de
                insistir.
              </li>
            )}
            {topColor && (
              <li>
                🎨 <strong>Cor que mais vai pro carrinho:</strong> {topColor.cor} ({topColor.title}, {topColor.carts}).
              </li>
            )}
            {f.views > 0 && f.carts === 0 && (
              <li>
                ⚠️ Ninguém pôs no carrinho no período{origem === "anuncios" ? " vindo dos anúncios" : ""}: o problema está antes do checkout (público,
                criativo ou página).
              </li>
            )}
            <li className="text-xs text-neutral-500">
              Termômetro: 🔥 quente = vendeu, 3+ carrinhos ou 10%+ das visitas; 🌤 morno = 3% a 10%; 🧊 frio = abaixo de 3%; 👀 pouca amostra = menos de
              10 visitas.
            </li>
          </ul>
        </Card>
      </div>

      <div className="mb-6 grid gap-6 md:grid-cols-2">
        <Card title="Pessoas que viram produto, por dia">
          <Columns data={daily.map((d) => ({ key: d.dia, value: d.views }))} color={SERIES} unit="pessoas" />
        </Card>
        <Card title="Carrinhos por dia">
          <Columns data={daily.map((d) => ({ key: d.dia, value: d.carts }))} color={SERIES_2} unit="carrinhos" />
        </Card>
      </div>

      <Card
        title="Termômetro por estampa"
        actions={
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ordenar">
            {ORDENS.map((o) => (
              <Link key={o.key} href={href({ ordem: o.key })} className={chip(ordem === o.key)} aria-current={ordem === o.key ? "true" : undefined}>
                {o.label}
              </Link>
            ))}
          </div>
        }
      >
        <ul className="-mx-1 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((r) => (
            <li key={r.id} className="group flex gap-3 rounded-lg border border-neutral-200 p-3 transition hover:border-neutral-900 hover:shadow-sm">
              <Link href={`/admin/produtos/${r.id}`} className="h-24 w-[72px] shrink-0 overflow-hidden rounded bg-neutral-50">
                {r.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.image} alt="" className="h-full w-full object-contain" loading="lazy" />
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/admin/produtos/${r.id}`} className="line-clamp-2 text-sm font-medium hover:underline">
                    {r.title}
                  </Link>
                  <Pill tone={r.temp.tone}>
                    <span aria-hidden className="mr-1">
                      {r.temp.icon}
                    </span>
                    {r.temp.label}
                  </Pill>
                </div>
                <dl className="mt-2 flex gap-4 text-xs text-neutral-500">
                  <div>
                    <dt className="sr-only">Visitas</dt>
                    <dd>
                      <span aria-hidden>👀 </span>
                      <strong className="text-neutral-900 tabular-nums">{r.views}</strong> visitas
                    </dd>
                  </div>
                  <div>
                    <dt className="sr-only">Carrinhos</dt>
                    <dd>
                      <span aria-hidden>🛒 </span>
                      <strong className="text-neutral-900 tabular-nums">{r.carts}</strong>
                    </dd>
                  </div>
                  <div>
                    <dt className="sr-only">Vendas</dt>
                    <dd>
                      <span aria-hidden>💳 </span>
                      <strong className="text-neutral-900 tabular-nums">{r.purchases}</strong>
                    </dd>
                  </div>
                </dl>
                <div className="mt-2" title={`Taxa de carrinho: ${pct(r.carts, r.views)}`}>
                  <div className="flex items-center justify-between text-[11px] text-neutral-500">
                    <span>Taxa de carrinho</span>
                    <span className="font-medium text-neutral-900 tabular-nums">{pct(r.carts, r.views)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                    <div className="h-full rounded-full" style={{ width: `${r.cartRate ? Math.max(3, (r.cartRate / maxRate) * 100) : 0}%`, background: SERIES }} />
                  </div>
                </div>
                <a href={`/produto/${r.slug}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[11px] text-neutral-500 hover:underline">
                  ver na loja ↗
                </a>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Cores que mais vão pro carrinho">
          {colorRows.length ? (
            <ol className="space-y-2.5">
              {colorRows.map((c) => (
                <li key={`${c.product_id}-${c.cor}`} className="text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate">
                      <strong>{c.cor}</strong> <span className="text-neutral-500">· {c.title}</span>
                    </span>
                    <span className="font-medium tabular-nums">{c.carts}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                    <div className="h-full rounded-full" style={{ width: `${(c.carts / colorRows[0].carts) * 100}%`, background: SERIES }} />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-neutral-500">Nenhum carrinho no período.</p>
          )}
        </Card>

        <Card title="Criativos (utm_content) que mais trouxeram carrinhos">
          <div className="-m-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
                <tr>
                  <th className="px-5 py-2 font-medium">utm_content</th>
                  <th className="px-2 py-2 text-right font-medium">Visitas</th>
                  <th className="px-2 py-2 text-right font-medium">Carrinho</th>
                  <th className="px-5 py-2 text-right font-medium">Vendas</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {creativeRows.map((c) => (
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
      </div>

      <Card title={`Checkouts não pagos (${unpaid.length} · ${formatBRL(unpaidTotal)})`} className="mt-6">
        <p className="mb-3 text-xs text-neutral-500">Quem não paga recebe sozinho, 1 hora depois, o e-mail “Seu pedido está te esperando”.</p>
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

      <p className="mt-6 text-xs text-neutral-500">
        Rastreio próprio da loja, sem dados pessoais: cada número conta pessoas (sessões anônimas do navegador) no período. Começou em 05/12/2026; “abriram o
        checkout” existe desde 09/12/2026. Origem “Anúncios” = visitas com utm_source da Meta.
      </p>
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-neutral-900">{value}</p>
      <p className="mt-0.5 text-xs text-neutral-500">{sub}</p>
    </div>
  );
}

/** Dica que aparece no hover e no foco do teclado (o valor já está escrito na tela; isto só explica). */
function Tip({ children }: { children: ReactNode }) {
  return (
    <span className="pointer-events-none absolute -top-7 right-0 z-10 rounded bg-neutral-900 px-2 py-1 text-[11px] whitespace-nowrap text-white opacity-0 shadow transition group-hover:opacity-100 group-focus-visible:opacity-100">
      {children}
    </span>
  );
}

/** Colunas por dia, uma série, base comum; o maior valor e o de hoje ficam escritos, o resto aparece no hover/foco. */
function Columns({ data, color, unit }: { data: { key: string; value: number }[]; color: string; unit: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const peak = data.reduce((best, d) => (d.value > best.value ? d : best), data[0]);
  const label = (k: string) => `${k.slice(8, 10)}/${k.slice(5, 7)}`;
  return (
    <figure>
      <div className="flex h-32 items-end gap-[2px] border-b border-neutral-300" role="list" aria-label={`${unit} por dia`}>
        {data.map((d) => (
          <div
            key={d.key}
            role="listitem"
            tabIndex={0}
            aria-label={`${label(d.key)}: ${d.value} ${unit}`}
            className="group relative flex h-full flex-1 items-end outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
          >
            <div
              className="w-full rounded-t-[4px] transition-[filter] group-hover:brightness-110"
              style={{ height: d.value ? `${Math.max(3, (d.value / max) * 100)}%` : "0", background: color }}
            />
            {(d === peak && d.value > 0) || d === data[data.length - 1] ? (
              <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 text-[11px] font-medium text-neutral-700 tabular-nums">{d.value}</span>
            ) : null}
            <span className="pointer-events-none absolute -top-12 left-1/2 z-10 -translate-x-1/2 rounded bg-neutral-900 px-2 py-1 text-[11px] whitespace-nowrap text-white opacity-0 shadow transition group-hover:opacity-100 group-focus-visible:opacity-100">
              <strong>{d.value}</strong> {unit} · {label(d.key)}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-1 flex justify-between text-[11px] text-neutral-500 tabular-nums">
        <span>{label(data[0]?.key ?? "")}</span>
        <span>hoje</span>
      </figcaption>
    </figure>
  );
}
