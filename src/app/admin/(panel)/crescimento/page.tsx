import type { Metadata } from "next";
import Link from "next/link";
import { sqlClient } from "@/db";
import { Card, PageHeader, Pill, STATUS_TONE } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { cuponsUsados, funilPorOrigem, paradaNoCheckout, resumoVendas, ultimosPedidos } from "@/lib/growth-queries.mjs";
import { cn, formatBRL, formatDateTime, ORDER_STATUS_LABEL } from "@/lib/format";
import { getOrderOrigin } from "@/lib/order-origin";

export const metadata: Metadata = { title: "Crescimento" };

/*
 * Crescimento: quanto entra de dinheiro e por onde as pessoas chegam e desistem, em linguagem simples, para olhar no celular.
 * As consultas são as do relatório do build ([funil] e [pedidos]) e ficam em src/lib/growth-queries.mjs. Pedidos de teste e tudo
 * com origem "teste" ficam fora das contas. Sem dado pessoal: só números, número do pedido, data, valor, origem e situação.
 */

const PERIODOS = [7, 30] as const;
/** Mesma rampa de um tom só do painel de interesse (do mais claro ao mais escuro, uma cor por etapa do funil). */
const RAMP = ["#84b9f3", "#519ced", "#257de0", "#1b64be", "#0f4a96"];

const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1).replace(".", ",")}%` : "—");
const dia = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }).format(d);

/** utm_source → nome para gente: "meta" vira "Anúncio Meta", sem origem vira "Direto ou sem origem". */
const nomeOrigem = (o: string) => (o === "sem-utm" ? "Direto ou sem origem" : getOrderOrigin({ utm_source: o }).label);

const ETAPAS = [
  { key: "viu", rotulo: "Viram um produto" },
  { key: "carrinho", rotulo: "Colocaram no carrinho" },
  { key: "checkoutAberto", rotulo: "Abriram o checkout" },
  { key: "enviou", rotulo: "Tocaram em pagar" },
  { key: "pagos", rotulo: "Pagaram" },
] as const;
type Etapas = Record<(typeof ETAPAS)[number]["key"], number>;

export default async function GrowthPage({ searchParams }: PageProps<"/admin/crescimento">) {
  await requireAdmin();
  const sp = await searchParams;
  const dias = PERIODOS.find((d) => String(d) === sp.dias) ?? 7;

  const [vendas, funil, parou, cupons, pedidos] = await Promise.all([
    resumoVendas(sqlClient, { dias }),
    funilPorOrigem(sqlClient, { dias }),
    paradaNoCheckout(sqlClient, { dias }),
    cuponsUsados(sqlClient, { dias }),
    ultimosPedidos(sqlClient, { limite: 10 }),
  ]);

  const chip = (active: boolean) =>
    cn(
      "rounded-full border px-3 py-1.5 text-sm font-medium transition",
      active ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white hover:border-neutral-900",
    );

  // Maior queda do funil geral (só com pelo menos 5 pessoas na etapa de partida, para não tirar conclusão de amostra pequena)
  const queda = ETAPAS.slice(1)
    .map((e, i) => ({ de: ETAPAS[i], para: e, de_n: funil.todas[ETAPAS[i].key], para_n: funil.todas[e.key] }))
    .filter((x) => x.de_n >= 5)
    .map((x) => ({ ...x, taxa: x.para_n / x.de_n }))
    .sort((a, b) => a.taxa - b.taxa)[0];
  const stopMax = Math.max(1, ...parou.degraus.map((d) => d.n));

  return (
    <>
      <PageHeader title="Crescimento" description="Quanto dinheiro entra, por onde as pessoas chegam e onde elas desistem." />

      <div className="mb-6 flex items-center gap-2" role="group" aria-label="Período">
        {PERIODOS.map((d) => (
          <Link key={d} href={`/admin/crescimento?dias=${d}`} className={chip(dias === d)} aria-current={dias === d ? "true" : undefined}>
            Últimos {d} dias
          </Link>
        ))}
      </div>

      <div className="space-y-6">
        {/* Dinheiro */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Pedidos pagos" value={String(vendas.pagos)} sub={`nos últimos ${dias} dias`} />
          <Stat label="Receita" value={formatBRL(vendas.receitaCents)} sub="o que entrou de verdade, já com o desconto do Pix" />
          <Stat label="Ticket médio" value={vendas.pagos ? formatBRL(vendas.ticketCents) : "—"} sub="quanto cada pedido pago vale, em média" />
          <Stat
            label="Aguardando pagamento"
            value={String(vendas.aguardando)}
            sub={vendas.aguardando ? `${formatBRL(vendas.aguardandoCents)} que ainda podem entrar` : "nenhum pedido esperando"}
          />
        </div>

        {/* Funil por origem */}
        <Card title="Do primeiro olhar até o pagamento, por origem">
          <p className="mb-4 text-sm text-neutral-600">
            Cada número conta <strong>pessoas</strong> (navegadores diferentes) nos últimos {dias} dias. A porcentagem mostra quantos passaram da etapa de
            cima para esta.
          </p>
          <div className="space-y-6">
            <Funil titulo="Todas as origens juntas" etapas={funil.todas} destaque />
            {funil.origens.map((o) => (
              <Funil key={o.origem} titulo={nomeOrigem(o.origem)} etapas={o} />
            ))}
          </div>
          {queda && (
            <p className="mt-5 rounded-md bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
              <strong>Onde mais gente desiste:</strong> entre “{queda.de.rotulo.toLowerCase()}” e “{queda.para.rotulo.toLowerCase()}”. Das {queda.de_n}{" "}
              {queda.de_n === 1 ? "pessoa" : "pessoas"}, só {queda.para_n} seguiram ({pct(queda.para_n, queda.de_n)}).
            </p>
          )}
        </Card>

        {/* Onde param no checkout */}
        <Card title="Onde as pessoas param no checkout">
          {parou.inicio ? (
            <>
              <p className="mb-4 text-sm text-neutral-600">
                Das <strong>{parou.total}</strong> {parou.total === 1 ? "pessoa que abriu" : "pessoas que abriram"} o checkout desde{" "}
                {dia(parou.inicio)}, até onde cada uma chegou (cada uma conta uma vez, no ponto mais adiante).
              </p>
              <ol className="space-y-2.5">
                {parou.degraus.map((d, i) => (
                  <li key={d.rotulo} className="text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-neutral-700">{i === 0 ? "Só abriram e saíram" : i === parou.degraus.length - 1 ? "Tocaram em pagar" : `Chegaram até o ${d.rotulo}`}</span>
                      <span className="tabular-nums">
                        <strong>{d.n}</strong>
                        {parou.total > 0 && <span className="ml-2 text-xs text-neutral-500">{pct(d.n, parou.total)}</span>}
                      </span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded bg-neutral-100">
                      <div className="h-full rounded bg-[#257de0]" style={{ width: `${d.n ? Math.max(2, (d.n / stopMax) * 100) : 0}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p className="text-sm text-neutral-600">Ainda sem dados: essa medição começou agora e aparece conforme as pessoas passam pelo checkout.</p>
          )}
        </Card>

        {/* Cupons */}
        <Card title="Cupons usados">
          {cupons.length ? (
            <ul className="divide-y text-sm">
              {cupons.map((c) => (
                <li key={c.cupom} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                  <Pill tone="blue">{c.cupom}</Pill>
                  <span className="text-neutral-700">
                    <strong className="tabular-nums">{c.pedidos}</strong> {c.pedidos === 1 ? "pedido pago" : "pedidos pagos"}
                    {c.descontoCents > 0 && <> · deu {formatBRL(c.descontoCents)} de desconto</>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-600">Nenhum cupom usado nos pedidos pagos dos últimos {dias} dias.</p>
          )}
        </Card>

        {/* Últimos pedidos */}
        <Card title="Últimos 10 pedidos">
          {pedidos.length ? (
            <ul className="divide-y text-sm">
              {pedidos.map((p) => {
                const origem = getOrderOrigin(p.origem);
                return (
                  <li key={p.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <Link href={`/admin/pedidos/${p.id}`} className="font-medium hover:underline">
                        Pedido #{p.numero}
                      </Link>
                      <p className="text-xs text-neutral-500">{formatDateTime(p.criado)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium tabular-nums">{formatBRL(p.totalCents)}</p>
                      <div className="mt-1 flex flex-wrap justify-end gap-1.5">
                        <Pill tone={origem.tone}>{origem.short}</Pill>
                        <Pill tone={STATUS_TONE[p.status] ?? "gray"}>{ORDER_STATUS_LABEL[p.status] ?? p.status}</Pill>
                        {p.teste && <Pill tone="gray">teste · fora das contas</Pill>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-neutral-600">Ainda não há pedidos.</p>
          )}
        </Card>
      </div>

      <p className="mt-6 text-xs leading-relaxed text-neutral-500">
        Pedidos de teste e visitas com origem “teste” não entram nas contas. Os números de pessoas vêm do rastreio da loja, que não guarda nome, e-mail
        nem telefone: conta navegadores diferentes. “Pagaram” conta pedidos pagos no período. A medição de onde as pessoas param no checkout é mais nova
        que as outras.
      </p>
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <p className="text-xs font-medium text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-neutral-900 tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs leading-snug text-neutral-500">{sub}</p>
    </div>
  );
}

/** Por que uma etapa pode ter MAIS gente que a de cima (as pessoas entram no funil em pontos diferentes). */
const MAIS_QUE_A_DE_CIMA: Record<string, string> = {
  carrinho: "mais gente que na etapa de cima: inclui quem viu o produto antes do período",
  checkoutAberto: "mais gente que na etapa de cima: inclui quem voltou com o carrinho guardado",
  enviou: "mais gente que na etapa de cima: inclui quem abriu o checkout antes do período",
  pagos: "mais gente que na etapa de cima: inclui quem pagou depois, por e-mail ou link de antes",
};

/** As cinco etapas de uma origem, uma embaixo da outra: número de pessoas, a barra e quantos % passaram da etapa de cima. */
function Funil({ titulo, etapas, destaque = false }: { titulo: string; etapas: Etapas; destaque?: boolean }) {
  const max = Math.max(1, ...ETAPAS.map((e) => etapas[e.key]));
  return (
    <section className={cn("rounded-lg border p-4", destaque ? "border-neutral-900" : "border-neutral-200")}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-neutral-900">{titulo}</h3>
        <Pill tone={etapas.pagos > 0 ? "green" : "gray"}>{etapas.viu ? `${pct(etapas.pagos, etapas.viu)} compraram` : "sem visitas"}</Pill>
      </div>
      <ol className="space-y-3.5">
        {ETAPAS.map((e, i) => {
          const n = etapas[e.key];
          const anterior = i > 0 ? etapas[ETAPAS[i - 1].key] : 0;
          return (
            <li key={e.key} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-neutral-700">{e.rotulo}</span>
                <strong className="text-neutral-900 tabular-nums">{n}</strong>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded bg-neutral-100">
                <div className="h-full rounded" style={{ width: `${n ? Math.max(2, (n / max) * 100) : 0}%`, background: RAMP[i] }} />
              </div>
              {i > 0 && anterior > 0 && (
                <p className="mt-1 text-xs leading-snug text-neutral-500">{n > anterior ? MAIS_QUE_A_DE_CIMA[e.key] : `${pct(n, anterior)} da etapa de cima`}</p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
