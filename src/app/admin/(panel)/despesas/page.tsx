import type { Metadata } from "next";
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db, sqlClient } from "@/db";
import { expenses, orders, type Expense } from "@/db/schema";
import { ActionButton } from "@/components/admin/action-button";
import { ActionForm } from "@/components/admin/form-state";
import { Card, Field, PageHeader, Pill, inputClass } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getSettingsFresh } from "@/lib/settings";
import { calcularResultado } from "@/lib/breakeven";
import { centsToInput, formatBRL } from "@/lib/format";
import { despesasPorCategoria, pedidosPagosResultado } from "@/lib/growth-queries.mjs";
import { deleteExpenseAction, saveExpenseAction } from "./actions";
import { ResultadoEquilibrio } from "./resultado";

export const metadata: Metadata = { title: "Despesas" };

const CATS: Record<string, string> = {
  anuncios: "Anúncios",
  ferramentas: "Ferramentas",
  dominio: "Domínio",
  amostras: "Amostras e pedidos teste",
  frete: "Frete",
  impostos: "Impostos e taxas",
  outros: "Outros",
};
const RECS: Record<string, string> = { unica: "Única", mensal: "Mensal", anual: "Anual" };
const ymd = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

function ExpenseFields({ e }: { e?: Expense }) {
  return (
    <div className="grid gap-3 sm:grid-cols-5">
      {e && <input type="hidden" name="id" value={e.id} />}
      <Field label="Data">
        <input name="date" type="date" required defaultValue={ymd(e?.date ?? new Date())} className={inputClass} />
      </Field>
      <Field label="Categoria">
        <select name="category" defaultValue={e?.category ?? "anuncios"} className={inputClass}>
          {Object.entries(CATS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </Field>
      <Field label="Valor (R$)">
        <input name="amount" required defaultValue={e ? centsToInput(e.amountCents) : ""} placeholder="0,00" inputMode="decimal" className={inputClass} />
      </Field>
      <Field label="Recorrência">
        <select name="recurrence" defaultValue={e?.recurrence ?? "unica"} className={inputClass}>
          {Object.entries(RECS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </Field>
      <Field label="Descrição">
        <input name="description" defaultValue={e?.description} placeholder="Ex.: domínio lentoclub.com.br" className={inputClass} />
      </Field>
    </div>
  );
}

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await requireAdmin();
  const { mes } = await searchParams;
  // Resultado desde o início (bloco do topo): pedidos pagos (mesmo critério de /admin/crescimento) e todas as despesas
  const [pagos, categorias, [{ lotes }]] = await Promise.all([
    pedidosPagosResultado(sqlClient),
    despesasPorCategoria(sqlClient),
    db.select({ lotes: sql<number>`count(*)::int` }).from(expenses).where(sql`${expenses.externalRef} like 'lote:%'`),
  ]);
  const { finance } = await getSettingsFresh();
  const resultado = calcularResultado(pagos, categorias.reduce((s, c) => s + c.cents, 0), finance.impostoPct);
  const now = new Date();
  const [y, m] = /^\d{4}-\d{2}$/.test(mes ?? "") ? mes!.split("-").map(Number) : [Number(ymd(now).slice(0, 4)), Number(ymd(now).slice(5, 7))];
  const start = new Date(`${y}-${String(m).padStart(2, "0")}-01T00:00:00-03:00`);
  const end = new Date(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01T00:00:00-03:00`);
  const prev = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
  const next = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;
  const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(start.getTime() + 864e5));

  const rows = await db.query.expenses.findMany({
    where: and(gte(expenses.date, start), lt(expenses.date, end)),
    orderBy: [desc(expenses.date), desc(expenses.id)],
  });
  const [sales] = await db
    .select({
      revenue: sql<number>`coalesce(sum(coalesce(${orders.paidAmountCents}, ${orders.totalCents})), 0)::int`,
      production: sql<number>`coalesce(sum(${orders.ydCostCents}), 0)::int`,
      count: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(
      and(
        eq(orders.paymentStatus, "paid"),
        gte(orders.createdAt, start),
        lt(orders.createdAt, end),
        // mesmo critério do resultado do topo e de /admin/crescimento: fora os pedidos de teste
        sql`${orders.paymentProvider} <> 'teste' and coalesce(nullif(lower(${orders.utm}->>'utm_source'), ''), 'sem-utm') <> 'teste'`,
      ),
    );

  const total = rows.reduce((a, r) => a + r.amountCents, 0);
  const byCat = Object.entries(
    rows.reduce<Record<string, number>>((acc, r) => ((acc[r.category] = (acc[r.category] ?? 0) + r.amountCents), acc), {}),
  ).sort((a, b) => b[1] - a[1]);
  const result = sales.revenue - sales.production - total;

  return (
    <>
      <PageHeader
        title="Despesas e resultado"
        description="Quanto já foi gasto, quanto as vendas já devolveram e quanto falta para empatar. Embaixo, as despesas mês a mês."
      />
      <ResultadoEquilibrio r={resultado} pedidos={pagos} categorias={categorias} nomeCategoria={CATS} premissas={finance} />
      <h2 className="mb-3 text-lg font-semibold text-neutral-900">Mês a mês</h2>
      <div className="mb-4 flex items-center gap-3 text-sm">
        <a href={`?mes=${prev}`} className="rounded border px-3 py-1">←</a>
        <span className="font-semibold capitalize">{label}</span>
        <a href={`?mes=${next}`} className="rounded border px-3 py-1">→</a>
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        {[
          ["Vendas pagas", formatBRL(sales.revenue), `${sales.count} pedido(s)`],
          ["Custo de produção", formatBRL(sales.production), "YouDraw (peça + frete)"],
          ["Despesas", formatBRL(total), `${rows.length} lançamento(s)`],
          ["Resultado", formatBRL(result), result >= 0 ? "lucro" : "prejuízo"],
        ].map(([t, v, h]) => (
          <div key={t} className="rounded-lg border bg-white p-4">
            <p className="text-xs text-neutral-500">{t}</p>
            <p className={`mt-1 text-xl font-semibold ${t === "Resultado" && result < 0 ? "text-red-600" : ""}`}>{v}</p>
            <p className="text-xs text-neutral-500">{h}</p>
          </div>
        ))}
      </div>
      {byCat.length > 0 && (
        <Card title="Por categoria">
          <ul className="space-y-1 text-sm">
            {byCat.map(([c, v]) => (
              <li key={c} className="flex justify-between">
                <span>{CATS[c] ?? c}</span>
                <span className="font-medium">{formatBRL(v)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {lotes > 0 && (
        <p className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          <strong>Anúncios lançados em lotes (06/12 a 23/12).</strong> A importação diária da Meta troca os lotes pelos dias reais sozinha, quando ler as
          duas contas inteiras.
        </p>
      )}
      <div className="mt-4 space-y-4">
        <Card title="Nova despesa">
          <ActionForm action={saveExpenseAction} submitLabel="Registrar" resetOnSuccess>
            <ExpenseFields />
          </ActionForm>
        </Card>
        {rows.map((e) => (
          <Card
            key={e.id}
            title={
              <span className="flex flex-wrap items-center gap-2">
                {formatBRL(e.amountCents)}
                <Pill tone="gray">{CATS[e.category] ?? e.category}</Pill>
                {e.recurrence !== "unica" && <Pill tone="gray">{RECS[e.recurrence]}</Pill>}
                {e.source === "meta" && <Pill tone="green">automático</Pill>}
                <span className="text-xs font-normal text-neutral-500">
                  {ymd(e.date).split("-").reverse().join("/")} · {e.description}
                </span>
              </span>
            }
            actions={
              <ActionButton action={deleteExpenseAction.bind(null, e.id)} variant="danger" confirm="Excluir esta despesa?">
                Excluir
              </ActionButton>
            }
          >
            <details>
              <summary className="cursor-pointer text-sm text-neutral-600">Editar</summary>
              <div className="mt-4">
                <ActionForm action={saveExpenseAction}>
                  <ExpenseFields e={e} />
                </ActionForm>
              </div>
            </details>
          </Card>
        ))}
      </div>
    </>
  );
}
