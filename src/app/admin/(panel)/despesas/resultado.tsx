import { ActionButton } from "@/components/admin/action-button";
import { ActionForm } from "@/components/admin/form-state";
import { Card, Field, inputClass } from "@/components/admin/ui";
import {
  CENARIOS_ANUNCIO_CENTS,
  IMPOSTO_E_TAXA_NOTA,
  pedidosParaEmpatar,
  rotuloImposto,
  type PedidoPago,
  type Premissas,
  type Resultado,
} from "@/lib/breakeven";
import { centsToInput, cn, formatBRL } from "@/lib/format";
import { resetPremissasAction, savePremissasAction } from "./actions";

/** "1" ou "1,5" (sem zeros sobrando). */
const pctTexto = (p: number) => String(p).replace(".", ",");

/*
 * "Resultado e ponto de equilíbrio" no topo de Despesas (pedido do dono, 23/12): quanto já gastou, quanto as vendas já
 * devolveram e quanto falta para empatar, para olhar no celular. Verde = bom, vermelho = falta, cinza tracejado = estimado.
 * Só números e número do pedido: nada de nome, e-mail, CPF ou endereço.
 */

const dia = (d: Date | null) => (d ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" }).format(d) : "—");
/** "− R$ 237,35" com o sinal na frente (o formatBRL põe o sinal colado). */
const sinal = (c: number) => (c < 0 ? `− ${formatBRL(-c)}` : formatBRL(c));

type Tom = "bom" | "falta" | "estimado" | "neutro";
const BARRA: Record<Tom, string> = {
  bom: "bg-emerald-500",
  falta: "bg-red-500",
  estimado: "border-2 border-dashed border-neutral-400 bg-neutral-100",
  neutro: "bg-neutral-400",
};

export function ResultadoEquilibrio({
  r,
  pedidos,
  categorias,
  nomeCategoria,
  premissas,
}: {
  r: Resultado;
  pedidos: PedidoPago[];
  categorias: { categoria: string; cents: number }[];
  nomeCategoria: Record<string, string>;
  /** Imposto e taxa (%) e sobra por pedido (R$), salvos pelo dono (Configurações → finance). */
  premissas: Premissas;
}) {
  const empatou = r.faltaCents === 0 && r.despesasCents > 0;
  const escala = Math.max(1, r.receitaCents, r.despesasCents, Math.abs(r.resultadoCents));
  const cascata: { rotulo: string; cents: number; tom: Tom; total?: boolean; nota?: string }[] = [
    { rotulo: "Clientes pagaram", cents: r.receitaCents, tom: "bom" },
    { rotulo: "Fábrica (YouDraw)", cents: -r.fabricaCents, tom: "falta" },
    { rotulo: `${rotuloImposto(r.impostoPct)} (${pctTexto(r.impostoPct)}%)`, cents: -r.impostoCents, tom: "estimado", nota: "estimado" },
    { rotulo: "Sobrou das vendas", cents: r.sobrouCents, tom: r.sobrouCents >= 0 ? "bom" : "falta", total: true },
    { rotulo: "Despesas", cents: -r.despesasCents, tom: "falta" },
    { rotulo: "Resultado", cents: r.resultadoCents, tom: r.resultadoCents >= 0 ? "bom" : "falta", total: true },
  ];
  const catMax = Math.max(1, ...categorias.map((c) => c.cents));

  return (
    <section aria-labelledby="resultado-titulo" className="mb-8 space-y-4">
      <div>
        <h2 id="resultado-titulo" className="text-lg font-semibold text-neutral-900">
          Resultado e ponto de equilíbrio
        </h2>
        <p className="text-sm text-neutral-600">Desde o início da loja, somando todos os pedidos pagos e todas as despesas.</p>
      </div>

      {/* Os 3 números */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Numero titulo="Já gastou" valor={formatBRL(r.despesasCents)} sub="todas as despesas lançadas" tom="falta" />
        <Numero titulo="Já recuperou" valor={sinal(r.sobrouCents)} sub="o que sobrou das vendas" tom={r.sobrouCents > 0 ? "bom" : "neutro"} />
        <Numero
          titulo="Falta para empatar"
          valor={empatou ? "Empatou" : formatBRL(r.faltaCents)}
          sub={empatou ? `lucro de ${formatBRL(r.resultadoCents)}` : "para as vendas pagarem tudo o que já foi gasto"}
          tom={empatou ? "bom" : "falta"}
        />
      </div>

      {/* Progresso até o empate */}
      <Card title={`${r.progressoPct}% do caminho até o empate`}>
        <div
          className="h-5 overflow-hidden rounded-full bg-red-100"
          role="progressbar"
          aria-label="Caminho até o empate"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={r.progressoPct}
        >
          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${r.progressoPct}%` }} />
        </div>
        <p className="mt-2 text-sm text-neutral-600">
          As vendas já devolveram {sinal(r.sobrouCents)} dos {formatBRL(r.despesasCents)} gastos.
        </p>
      </Card>

      {r.semCustoFabrica.length > 0 && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900" role="alert">
          <strong>Atenção:</strong> {r.semCustoFabrica.length === 1 ? "o pedido" : "os pedidos"}{" "}
          {r.semCustoFabrica.map((n) => `#${n}`).join(", ")} {r.semCustoFabrica.length === 1 ? "ainda não tem" : "ainda não têm"} o custo da
          fábrica (YouDraw). A conta da fábrica está incompleta: o que sobrou parece maior do que é.
        </p>
      )}

      {/* Cascata */}
      <Card title="Para onde foi o dinheiro">
        <ol className="space-y-3">
          {cascata.map((c) => (
            <li key={c.rotulo} className={cn("text-sm", c.total && "border-t border-neutral-200 pt-3")}>
              <div className="flex items-baseline justify-between gap-3">
                <span className={cn(c.total ? "font-semibold text-neutral-900" : "text-neutral-700")}>
                  {c.rotulo}
                  {c.nota && <span className="ml-1.5 rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-600">{c.nota}</span>}
                </span>
                <span
                  className={cn(
                    "shrink-0 whitespace-nowrap tabular-nums",
                    c.total && "text-base font-semibold",
                    c.tom === "falta" && "text-red-700",
                    c.tom === "bom" && c.total && "text-emerald-700",
                  )}
                >
                  {sinal(c.cents)}
                </span>
              </div>
              <div className="mt-1 h-3 overflow-hidden rounded bg-neutral-50">
                <div className={cn("h-full rounded", BARRA[c.tom])} style={{ width: `${c.cents ? Math.max(1.5, (Math.abs(c.cents) / escala) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs leading-relaxed text-neutral-500">
          {rotuloImposto(r.impostoPct)} estimado em {pctTexto(r.impostoPct)}% do que os clientes pagaram. Ajuste em “Premissas da conta”, logo abaixo.
        </p>
      </Card>

      {/* Premissas editáveis */}
      <Card title="Premissas da conta">
        <ActionForm action={savePremissasAction} submitLabel="Salvar">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Imposto e taxa estimados (%)">
              <input name="impostoPct" required inputMode="decimal" defaultValue={pctTexto(premissas.impostoPct)} className={inputClass} />
            </Field>
            <Field label="Sobra média por pedido antes do anúncio (R$)">
              <input name="margem" required inputMode="decimal" defaultValue={centsToInput(premissas.margemCents)} className={inputClass} />
            </Field>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-neutral-600">{IMPOSTO_E_TAXA_NOTA}</p>
        </ActionForm>
        <div className="mt-3 border-t border-neutral-100 pt-3">
          <ActionButton action={resetPremissasAction} confirm="Voltar para 1% e R$ 70?">
            Restaurar padrão
          </ActionButton>
        </div>
      </Card>

      {/* Quantos pedidos faltam */}
      <Card title="Quantos pedidos faltam para empatar">
        {empatou ? (
          <p className="text-sm text-emerald-800">Já empatou: cada pedido novo agora é lucro.</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {CENARIOS_ANUNCIO_CENTS.map((ads) => {
                const n = pedidosParaEmpatar(r.faltaCents, ads, premissas.margemCents);
                return (
                  <div key={ads} className="rounded-lg border border-neutral-200 p-4">
                    <p className="text-xs font-medium text-neutral-500">{ads === 0 ? "Sem anúncio" : `Anúncio a ${formatBRL(ads)} por pedido`}</p>
                    <p className={cn("mt-1 text-2xl font-semibold tabular-nums", n == null ? "text-red-700" : "text-neutral-900")}>
                      {n == null ? "Nunca empata" : `${n} ${n === 1 ? "pedido" : "pedidos"}`}
                    </p>
                    {n == null && <p className="mt-0.5 text-xs text-neutral-500">o anúncio custa mais do que sobra de cada pedido</p>}
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-neutral-500">
              Conta: o que falta ÷ (o que sobra de cada pedido − o anúncio por pedido). Supõe que sobram {formatBRL(premissas.margemCents)} por pedido
              (ajuste em “Premissas da conta”).
            </p>
          </>
        )}
      </Card>

      {/* Despesas por categoria */}
      {categorias.length > 0 && (
        <Card title="Despesas desde o início, por tipo">
          <ul className="space-y-2.5">
            {categorias.map((c) => (
              <li key={c.categoria} className="text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-neutral-700">{nomeCategoria[c.categoria] ?? c.categoria}</span>
                  <strong className="tabular-nums">{formatBRL(c.cents)}</strong>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded bg-neutral-100">
                  <div className="h-full rounded bg-red-400" style={{ width: `${Math.max(2, (c.cents / catMax) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Pedidos pagos */}
      <Card title={`Pedidos pagos (${pedidos.length})`}>
        {pedidos.length ? (
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full text-[13px] tabular-nums">
              <thead>
                <tr className="border-b text-left text-xs text-neutral-500">
                  <th className="px-1 py-1.5 font-medium">Pedido</th>
                  <th className="px-1 py-1.5 text-right font-medium">Cliente pagou</th>
                  <th className="px-1 py-1.5 text-right font-medium">Fábrica</th>
                  <th className="px-1 py-1.5 text-right font-medium">Sobrou*</th>
                </tr>
              </thead>
              <tbody>
                {pedidos.map((p) => (
                  <tr key={p.id} className="border-b last:border-0">
                    <td className="px-1 py-2">
                      <span className="block font-medium">#{p.numero}</span>
                      <span className="block text-xs text-neutral-500">{dia(p.pagoEm)}</span>
                    </td>
                    <td className="px-1 py-2 text-right">{formatBRL(p.receitaCents)}</td>
                    <td className={cn("px-1 py-2 text-right", p.fabricaCents == null && "text-amber-700")}>
                      {p.fabricaCents == null ? "sem custo" : formatBRL(p.fabricaCents)}
                    </td>
                    <td className="px-1 py-2 text-right font-medium">{p.fabricaCents == null ? "—" : sinal(p.receitaCents - p.fabricaCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 px-1 text-xs text-neutral-500">* antes do imposto e da taxa do Pix. Pedidos de teste ficam de fora.</p>
          </div>
        ) : (
          <p className="text-sm text-neutral-600">Ainda não há pedidos pagos.</p>
        )}
      </Card>
    </section>
  );
}

function Numero({ titulo, valor, sub, tom }: { titulo: string; valor: string; sub: string; tom: Tom }) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-white p-4",
        tom === "bom" && "border-emerald-300 bg-emerald-50",
        tom === "falta" && "border-red-200 bg-red-50",
      )}
    >
      <p className="text-xs font-medium text-neutral-600">{titulo}</p>
      <p className={cn("mt-1 text-3xl font-semibold tabular-nums", tom === "bom" && "text-emerald-800", tom === "falta" && "text-red-700")}>{valor}</p>
      <p className="mt-0.5 text-xs leading-snug text-neutral-600">{sub}</p>
    </div>
  );
}
