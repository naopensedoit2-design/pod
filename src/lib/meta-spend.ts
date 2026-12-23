import "server-only";
import { inArray, like, sql } from "drizzle-orm";
import { db } from "@/db";
import { expenses } from "@/db/schema";

/**
 * Gasto diário da Meta nas campanhas da LENTO vira despesa (categoria "anuncios", fonte "meta"), uma linha por conta e dia
 * (`meta:<conta>:<dia>`, atualizada a cada rodada). Precisa de META_ADS_ACCESS_TOKEN (token de usuário do sistema, ads_read).
 *
 * - Contas: SEMPRE a antiga (3765004703782009: ECL + LENTO + Luminar) e a nova (2217387879164974: só LENTO), mais qualquer id
 *   de META_AD_ACCOUNT_ID / META_AD_ACCOUNT_IDS (lista por vírgula), sem repetir.
 * - Só campanhas com "lento" no nome, em qualquer caixa, e nunca com ECL ou Luminar no nome. O filtro é feito AQUI (não no
 *   `filtering` da Graph API, para não depender de o CONTAIN diferenciar maiúsculas). O nome da conta não entra na conta.
 * - Janela: de 02/12/2026 até hoje enquanto houver lotes manuais ou na 1ª leitura completa; depois, os últimos 7 dias.
 * - Lotes manuais (`lote:lento:2026-12-06_18` e `lote:lento:2026-12-19_23`, de quando a importação estava parada): saem só
 *   quando as contas foram lidas inteiras (todas, em reais), cobrindo todo o período dos lotes, e a soma diária de 06/12 até
 *   hoje é pelo menos metade do valor dos lotes. Tudo numa transação. Sem isso, os lotes ficam e os dias dentro do período
 *   deles NÃO são gravados (nada conta em dobro); os dias fora do período são gravados normalmente.
 * O token nunca vai para o log.
 */

export const META_ACCOUNTS_FIXED = ["3765004703782009", "2217387879164974"] as const;
/** Início dos dados reais (primeiro dia com anúncio da LENTO). */
export const META_SINCE = "2026-12-02";
const MARK_FULL = "meta-gastos:leitura-completa:v1";
const GRAPH = process.env.META_GRAPH_VERSION ? `https://graph.facebook.com/${process.env.META_GRAPH_VERSION.replace(/^\/|\/$/g, "")}` : "https://graph.facebook.com";

/** Contas a ler: as duas fixas + as do env, só dígitos, sem repetir. */
export function metaAccountIds(env: { META_AD_ACCOUNT_ID?: string; META_AD_ACCOUNT_IDS?: string }): string[] {
  const extra = [env.META_AD_ACCOUNT_ID, env.META_AD_ACCOUNT_IDS]
    .filter(Boolean)
    .join(",")
    .split(/[,;\s]+/)
    .map((s) => s.trim().replace(/^act_/i, ""))
    .filter((s) => /^\d{5,}$/.test(s));
  return [...new Set([...META_ACCOUNTS_FIXED, ...extra])];
}

/** Campanha da LENTO: "lento" no nome (qualquer caixa) e nada de ECL ou Luminar. */
export function isLentoCampaign(name: string | null | undefined): boolean {
  const n = (name ?? "").toLowerCase();
  return n.includes("lento") && !/\becl\b/.test(n) && !n.includes("luminar");
}

/** Dia em Brasília (AAAA-MM-DD). */
export function brDay(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export type AccountRead = { id: string; ok: boolean; currency: string | null; error?: string; days: Map<string, number> };
type FetchLike = (url: string, init: { headers: Record<string, string>; signal?: AbortSignal; cache?: RequestCache }) => Promise<Response>;

/** Tira do texto de erro qualquer coisa parecida com token (nunca vai para o log). */
const semToken = (s: string) => s.replace(/EAA[A-Za-z0-9]+/g, "[token]").replace(/access_token=[^&\s"]+/g, "access_token=[token]").slice(0, 200);

/**
 * Lê o gasto diário por campanha de uma conta, com paginação, e soma por dia só as campanhas da LENTO (em centavos).
 * Nunca lança: o erro volta em `error` (e `ok: false`).
 */
export async function readAccountSpend(account: string, range: { since: string; until: string }, token: string, fetchImpl: FetchLike = fetch): Promise<AccountRead> {
  const days = new Map<string, number>();
  let currency: string | null = null;
  const url = new URL(`${GRAPH}/act_${account}/insights`);
  url.searchParams.set("level", "campaign");
  url.searchParams.set("time_increment", "1");
  url.searchParams.set("time_range", JSON.stringify(range));
  url.searchParams.set("fields", "campaign_name,spend,date_start,account_currency");
  url.searchParams.set("limit", "500");
  let next: string | null = url.toString();
  try {
    for (let page = 0; next; page++) {
      if (page >= 50) throw new Error("paginação longa demais (50 páginas)");
      const res = await fetchImpl(next, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${semToken(await res.text())}`);
      const json = (await res.json()) as {
        data?: { campaign_name?: string; spend?: string; date_start?: string; account_currency?: string }[];
        paging?: { next?: string };
        error?: { message?: string };
      };
      if (json.error) throw new Error(semToken(json.error.message ?? "erro da Graph API"));
      for (const r of json.data ?? []) {
        if (r.account_currency) currency = r.account_currency;
        if (!r.date_start || !isLentoCampaign(r.campaign_name)) continue;
        days.set(r.date_start, (days.get(r.date_start) ?? 0) + Math.round(Number(r.spend ?? 0) * 100));
      }
      next = json.paging?.next ?? null;
    }
    if (currency && currency !== "BRL") return { id: account, ok: false, currency, error: `moeda ${currency} (só BRL é somado)`, days: new Map() };
    return { id: account, ok: true, currency, days };
  } catch (e) {
    return { id: account, ok: false, currency, error: semToken((e as Error).message ?? String(e)), days: new Map() };
  }
}

export type Lote = { ref: string; cents: number; from: string; to: string };

/** "lote:lento:2026-12-06_18" → de 2026-12-06 a 2026-12-18. */
export function parseLote(ref: string, cents: number): Lote | null {
  const m = /^lote:lento:(\d{4})-(\d{2})-(\d{2})_(\d{2})$/.exec(ref);
  if (!m) return null;
  return { ref, cents, from: `${m[1]}-${m[2]}-${m[3]}`, to: `${m[1]}-${m[2]}-${m[4]}` };
}

export type SwapPlan = {
  /** Linhas a gravar (conta, dia, centavos). */
  rows: { account: string; day: string; cents: number }[];
  removeLotes: boolean;
  motivo: string;
  /** Soma diária (LENTO, todas as contas lidas) de 02/12 até hoje. */
  totalDiarioCents: number;
  totalLotesCents: number;
};

/**
 * Decide o que gravar e se os lotes saem (lógica pura, testada em npm run test:checkout).
 * `range`: a janela pedida à Meta; `hoje`: dia de hoje em Brasília.
 */
export function planMetaSwap(reads: readonly AccountRead[], lotes: readonly Lote[], range: { since: string; until: string }): SwapPlan {
  const all = reads.flatMap((r) => [...r.days].map(([day, cents]) => ({ account: r.id, day, cents })));
  const totalDiarioCents = all.filter((r) => r.day >= META_SINCE).reduce((s, r) => s + r.cents, 0);
  const totalLotesCents = lotes.reduce((s, l) => s + l.cents, 0);
  const dentroDosLotes = (day: string) => lotes.some((l) => day >= l.from && day <= l.to);
  if (!lotes.length) return { rows: all.filter((r) => r.cents > 0), removeLotes: false, motivo: "sem lotes", totalDiarioCents, totalLotesCents };

  const inicio = lotes.reduce((m, l) => (l.from < m ? l.from : m), lotes[0].from);
  const fim = lotes.reduce((m, l) => (l.to > m ? l.to : m), lotes[0].to);
  let motivo = "";
  const falhou = reads.filter((r) => !r.ok);
  if (falhou.length) motivo = `leitura incompleta (${falhou.map((r) => `${r.id}: ${r.error}`).join("; ")})`;
  else if (range.since > inicio || range.until < fim) motivo = `a janela lida (${range.since} a ${range.until}) não cobre os lotes (${inicio} a ${fim})`;
  else {
    const reaisNoPeriodo = all.filter((r) => r.day >= inicio).reduce((s, r) => s + r.cents, 0);
    if (reaisNoPeriodo * 2 < totalLotesCents)
      motivo = `soma diária desde ${inicio} (R$ ${(reaisNoPeriodo / 100).toFixed(2)}) é menos da metade dos lotes (R$ ${(totalLotesCents / 100).toFixed(2)}): token sem acesso a alguma campanha?`;
  }
  if (motivo) {
    // lotes ficam: dias dentro do período deles não são gravados (nada conta em dobro)
    return { rows: all.filter((r) => r.cents > 0 && !dentroDosLotes(r.day)), removeLotes: false, motivo, totalDiarioCents, totalLotesCents };
  }
  return { rows: all.filter((r) => r.cents > 0), removeLotes: true, motivo: "dias reais cobrem o período dos lotes", totalDiarioCents, totalLotesCents };
}

const brl = (c: number) => `R$ ${(c / 100).toFixed(2).replace(".", ",")}`;

export async function syncMetaAdSpend(now = Date.now()): Promise<{ days: number; skipped?: string; summary?: string }> {
  const token = process.env.META_ADS_ACCESS_TOKEN;
  if (!token) return { days: 0, skipped: "META_ADS_ACCESS_TOKEN não configurado" };
  const accounts = metaAccountIds({ META_AD_ACCOUNT_ID: process.env.META_AD_ACCOUNT_ID, META_AD_ACCOUNT_IDS: process.env.META_AD_ACCOUNT_IDS });
  const hoje = brDay(now);

  const loteRows = await db.select({ ref: expenses.externalRef, cents: expenses.amountCents }).from(expenses).where(like(expenses.externalRef, "lote:lento:%"));
  const lotes = loteRows.map((l) => parseLote(l.ref ?? "", l.cents)).filter((l): l is Lote => Boolean(l));
  const [full] = await db.execute<{ ok: number }>(sql`select 1 as ok from data_patches where id = ${MARK_FULL}`);
  const range = { since: lotes.length || !full ? META_SINCE : addDays(hoje, -6), until: hoje };

  const reads = await Promise.all(accounts.map((a) => readAccountSpend(a, range, token)));
  const plan = planMetaSwap(reads, lotes, range);

  let inserted = 0;
  let updated = 0;
  await db.transaction(async (tx) => {
    for (const r of plan.rows) {
      const [res] = await tx
        .insert(expenses)
        .values({
          date: new Date(`${r.day}T12:00:00-03:00`),
          category: "anuncios",
          description: `Anúncios Meta (campanhas LENTO · conta ${r.account})`,
          amountCents: r.cents,
          recurrence: "unica",
          source: "meta",
          externalRef: `meta:${r.account}:${r.day}`,
        })
        .onConflictDoUpdate({ target: expenses.externalRef, set: { amountCents: sql`excluded.amount_cents`, category: "anuncios", source: "meta" } })
        .returning({ inserted: sql<boolean>`(xmax = 0)` });
      if (res?.inserted) inserted++;
      else updated++;
    }
    if (plan.removeLotes && lotes.length) await tx.delete(expenses).where(inArray(expenses.externalRef, lotes.map((l) => l.ref)));
    if (reads.every((r) => r.ok) && range.since <= META_SINCE) await tx.execute(sql`insert into data_patches (id) values (${MARK_FULL}) on conflict do nothing`);
  });

  const contas = reads.map((r) => `${r.id} ${r.ok ? `ok${r.currency ? ` (${r.currency})` : ""}` : `ERRO: ${r.error}`}`).join(", ");
  const lotesTxt = !lotes.length ? "nenhum lote" : plan.removeLotes ? `lotes removidos (${lotes.map((l) => l.ref).join(", ")})` : `lotes mantidos (${plan.motivo})`;
  const summary =
    `[meta-gastos] janela ${range.since} a ${range.until} · contas: ${contas} · diário LENTO desde ${META_SINCE.slice(8)}/${META_SINCE.slice(5, 7)}: ${brl(plan.totalDiarioCents)}` +
    ` · lotes tinham ${brl(plan.totalLotesCents)} · linhas: ${inserted} inseridas, ${updated} atualizadas · ${lotesTxt}`;
  console.log(summary);
  return { days: plan.rows.length, summary };
}
