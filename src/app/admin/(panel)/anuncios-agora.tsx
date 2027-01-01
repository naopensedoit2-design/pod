import { connection } from "next/server";
import { Card, Notice, Pill } from "@/components/admin/ui";
import { getAdsReport, type AdsReport } from "@/lib/ads-report";
import { cn, formatBRL, formatDateTime } from "@/lib/format";
import { DIAS_DE_SALDO_MIN, TETO_POR_PEDIDO_CENTS } from "@/lib/meta-ads-live.mjs";
import { reportKeyCreatedAt } from "@/lib/report-key";
import { AtualizarAnuncios, ChaveDoGerente } from "./anuncios-botoes";

/*
 * "Anúncios agora" (pedido do dono, 24/12): saldo de cada conta, gasto de hoje, semana contra o teto e campanhas ligadas, lidos
 * na Meta na hora. É o mesmo relatório de /api/relatorio/anuncios. O que não deu para ler aparece como "não lido", nunca como zero.
 */

type Conta = AdsReport["contas"][number];

/** "2026-12-24" → "24/12" */
const dm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
const hora = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

function duracao(c: Conta): string {
  if (c.rodando === false) return "Nenhuma campanha gastando deste saldo agora.";
  if ((c.saldo.anuncioCents ?? 0) <= 0) return "Acabou: os anúncios param até recarregar.";
  if (c.diasDeSaldo == null) return "Ainda não dá para dizer quantos dias dura.";
  if (c.diasDeSaldo < 1) return "Menos de 1 dia no ritmo atual.";
  if (c.diasDeSaldo < 2) return "Menos de 2 dias no ritmo atual.";
  return `Uns ${Math.floor(c.diasDeSaldo)} dias no ritmo atual.`;
}

/** O clique que falta na Meta, em vez de só dizer que não deu. */
const LIBERAR = "Na Meta, ligue “Gerenciar conta de anúncios” desta conta para o usuário do sistema “LENTO leitura de gastos”.";

function ContaTile({ c }: { c: Conta }) {
  const s = c.saldo;
  const baixo = c.rodando !== false && s.estado === "ok" && ((s.anuncioCents ?? 0) <= 0 || (c.diasDeSaldo != null && c.diasDeSaldo < DIAS_DE_SALDO_MIN));
  return (
    <div className="min-w-0 rounded-md border border-neutral-200 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-neutral-500">{c.nome}</p>
        {c.situacao && <Pill tone={c.situacao === "ativa" ? "gray" : "red"}>{c.situacao}</Pill>}
      </div>
      {c.problema ? (
        <>
          <p className="mt-2 text-sm font-medium text-amber-800">{c.problema.tipo === "permissao" ? "Conta ainda não liberada" : "Não consegui ler esta conta"}</p>
          <p className="mt-0.5 text-xs text-neutral-500">{c.problema.tipo === "permissao" ? LIBERAR : `Motivo: ${c.problema.motivo}.`}</p>
        </>
      ) : (
        <>
          {s.estado === "ok" ? (
            <>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{formatBRL(s.telaCents)}</p>
              <p className="text-xs text-neutral-500">de saldo na Meta. Tirando o imposto, dá {formatBRL(s.anuncioCents)} de anúncio.</p>
              <p className={cn("mt-1 text-xs", baixo ? "font-medium text-red-700" : "text-neutral-500")}>{duracao(c)}</p>
            </>
          ) : s.estado === "sem-permissao" ? (
            <>
              <p className="mt-2 text-sm font-medium text-amber-800">Saldo ainda não liberado</p>
              <p className="mt-0.5 text-xs text-neutral-500">{LIBERAR}</p>
            </>
          ) : s.estado === "nao-prepago" ? (
            <>
              <p className="mt-2 text-sm font-medium text-neutral-800">Sem saldo pré-pago</p>
              <p className="mt-0.5 text-xs text-neutral-500">Esta conta paga no cartão ou de outra forma.</p>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm font-medium text-amber-800">Não consegui ler o saldo</p>
              <p className="mt-0.5 text-xs text-neutral-500">Motivo: {s.motivo}.</p>
            </>
          )}
          <p className="mt-3 border-t border-neutral-100 pt-2 text-sm text-neutral-700">
            Gasto hoje: <strong className="tabular-nums">{c.hojeCents == null ? "não lido" : formatBRL(c.hojeCents)}</strong>
          </p>
          {(c.outrasRodando ?? 0) > 0 && (
            <p className="mt-0.5 text-xs text-neutral-500">
              {c.outrasRodando === 1 ? "1 campanha de outro negócio também gasta" : `${c.outrasRodando} campanhas de outros negócios também gastam`} deste saldo.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Medidor da semana: a cor diz o estado (verde, amarelo a partir de 80%, vermelho no teto) e o texto ao lado repete em palavras.
 * Se faltou ler uma conta, não há barra nem "sobram": só o que foi lido ("pelo menos") e o que falta.
 */
function Semana({ r }: { r: AdsReport }) {
  const { semana } = r;
  const pct = Math.min(100, Math.round((semana.gastoLidoCents / semana.tetoCents) * 100));
  const [cheio, trilho] = semana.bateu ? ["bg-red-500", "bg-red-100"] : pct >= 80 ? ["bg-amber-500", "bg-amber-100"] : ["bg-emerald-500", "bg-emerald-100"];
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <p className="font-medium text-neutral-900">
          Semana de {dm(semana.inicio)} a {dm(semana.fim)}
        </p>
        <p className="tabular-nums text-neutral-700">
          {!r.completo && semana.gastoLidoCents > 0 && "pelo menos "}
          <strong>{!r.completo && !semana.gastoLidoCents ? "não lida" : formatBRL(semana.gastoLidoCents)}</strong>
          {!r.completo && !semana.gastoLidoCents ? ` (teto ${formatBRL(semana.tetoCents)})` : ` de ${formatBRL(semana.tetoCents)}`}
        </p>
      </div>
      {semana.bateu != null && (
        <div
          className={cn("mt-2 h-3 overflow-hidden rounded-full", trilho)}
          role="progressbar"
          aria-label="Gasto da semana em relação ao teto"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <div className={cn("h-full rounded-full", cheio)} style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className="mt-2 text-xs text-neutral-500">
        {semana.bateu ? (
          <strong className="text-red-700">Teto batido.</strong>
        ) : semana.restaCents == null ? (
          "Falta ler uma conta para saber quanto sobra."
        ) : (
          `Sobram ${formatBRL(semana.restaCents)} até o teto.`
        )}{" "}
        Cada pedido pago na semana soma {formatBRL(TETO_POR_PEDIDO_CENTS)} ({semana.pedidosPagos === 0 ? "nenhum até agora" : `${semana.pedidosPagos} até agora`}).
      </p>
    </div>
  );
}

function Campanhas({ r }: { r: AdsReport }) {
  const campanhas = r.contas.flatMap((c) => c.campanhas);
  const naoLidas = r.contas.filter((c) => c.rodando == null);
  return (
    <div>
      <p className="text-sm font-medium text-neutral-900">Campanhas ligadas</p>
      {campanhas.length === 0 && naoLidas.length === 0 && <p className="mt-1 text-sm text-neutral-500">Nenhuma campanha da LENTO ligada.</p>}
      {campanhas.length > 0 && (
        <ul className="mt-1 divide-y divide-neutral-100 text-sm">
          {campanhas.map((x) => (
            <li key={x.id} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="break-words text-neutral-900">{x.nome}</p>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {x.inicio && `começa em ${formatDateTime(x.inicio)} · `}
                  {x.situacao === "encerrada"
                    ? `terminou em ${x.fim ? formatDateTime(x.fim) : "data não informada"}`
                    : x.orcamentoDiaCents
                      ? `até ${formatBRL(x.orcamentoDiaCents)} por dia`
                      : x.orcamentoTotalCents
                        ? `${formatBRL(x.orcamentoTotalCents)} no total`
                        : "orçamento não informado"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="tabular-nums text-neutral-900">{x.hojeCents == null ? "não lido" : `${formatBRL(x.hojeCents)} hoje`}</p>
                <Pill tone={x.situacao === "rodando" ? "green" : x.situacao === "com problema" ? "red" : "gray"}>{x.situacao}</Pill>
              </div>
            </li>
          ))}
        </ul>
      )}
      {naoLidas.length > 0 && <p className="mt-1 text-xs text-amber-800">Não li as campanhas da {naoLidas.map((c) => c.nome).join(" e da ")}.</p>}
    </div>
  );
}

/** Só aparece quando o gasto da Meta não entrou inteiro nas despesas, ou parou de entrar: sem isso o resultado do mês engana. */
function DespesasAtrasadas({ r }: { r: AdsReport }) {
  const i = r.importacao;
  if (!i || (i.ok && Date.parse(r.lidoEm) - Date.parse(i.em) < 36 * 3600_000)) return null;
  return (
    <Notice>
      O gasto de anúncio não entrou inteiro nas despesas (última atualização: {formatDateTime(i.em)}). O resultado do painel pode parecer melhor do que é.
    </Notice>
  );
}

export async function AnunciosAgora() {
  await connection();
  const [r, chave] = await Promise.all([
    getAdsReport().catch((e: Error) => {
      console.error("[anuncios-agora] sem leitura:", String(e?.message ?? e).slice(0, 200));
      return null;
    }),
    reportKeyCreatedAt().catch(() => null),
  ]);
  return (
    <Card
      title="Anúncios agora"
      actions={
        <span className="flex shrink-0 items-center gap-2">
          {r && <span className="text-xs text-neutral-500">lido às {hora(r.lidoEm)}</span>}
          <AtualizarAnuncios />
        </span>
      }
    >
      <div className="space-y-5">
        {!r && <Notice>Não consegui ler agora. Toque em Atualizar.</Notice>}
        {r && r.avisos.length > 0 && (
          <Notice>
            <ul className="space-y-1">
              {r.avisos.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </Notice>
        )}
        {r && !r.semToken && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {r.contas.map((c) => (
                <ContaTile key={c.id} c={c} />
              ))}
            </div>
            <Semana r={r} />
            <Campanhas r={r} />
            <DespesasAtrasadas r={r} />
          </>
        )}
        <div className="border-t border-neutral-100 pt-4">
          <ChaveDoGerente criadaEm={chave ? formatDateTime(chave) : null} />
        </div>
      </div>
    </Card>
  );
}

/** Enquanto a Meta responde: a página abre na hora e o cartão entra depois. */
export function AnunciosCarregando() {
  return (
    <Card title="Anúncios agora">
      <p className="min-h-64 text-sm text-neutral-500" role="status">
        Lendo a Meta…
      </p>
    </Card>
  );
}
