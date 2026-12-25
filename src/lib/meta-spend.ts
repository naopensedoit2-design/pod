import "server-only";
import { eq, inArray, like, sql } from "drizzle-orm";
import { db } from "@/db";
import { expenses, settings } from "@/db/schema";
import { brDay, GRAPH, isLentoCampaign, META_ACCOUNTS_FIXED, metaAccountIds, semToken, somaDias } from "./meta-ads-live.mjs";

/**
 * Gasto diário da Meta nas campanhas da LENTO vira despesa (categoria "anuncios", fonte "meta"), uma linha por conta e dia
 * (`meta:<conta>:<dia>`, atualizada a cada rodada). Precisa de META_ADS_ACCESS_TOKEN (token de usuário do sistema, ads_read).
 *
 * - Contas: SEMPRE a antiga (3765004703782009: ECL + LENTO + Luminar) e a nova (2217387879164974: só LENTO), mais qualquer id
 *   de META_AD_ACCOUNT_ID / META_AD_ACCOUNT_IDS (lista por vírgula), sem repetir.
 * - Na conta antiga, só campanhas com "lento" no nome, em qualquer caixa. Na nova, que é só da LENTO, todas (24/12: a campanha
 *   "Frio carrinho | antes do recesso" não tem LENTO no nome e ficava de fora). Nunca ECL nem Luminar. O filtro é feito no
 *   código (isLentoCampaign, em meta-ads-live.mjs), não no `filtering` da Graph API, que poderia diferenciar maiúsculas.
 * - Janela: de 02/12/2026 até hoje enquanto houver lotes manuais ou na 1ª leitura completa; depois, os últimos 7 dias.
 * - Lotes manuais (`lote:lento:2026-12-06_18` e `lote:lento:2026-12-19_23`, de quando a importação estava parada): saem só
 *   quando as contas foram lidas inteiras (todas, em reais), cobrindo todo o período dos lotes, e a soma diária de 06/12 até
 *   hoje é pelo menos metade do valor dos lotes. Tudo numa transação. Sem isso, os lotes ficam e os dias dentro do período
 *   deles NÃO são gravados (nada conta em dobro); os dias fora do período são gravados normalmente.
 * - Quem roda: o cron das 06:17 (/api/cron/sync) e, "de carona", cada consulta ao relatório de anúncios (ads-report.ts), no
 *   máximo uma vez por hora. O resultado da última rodada fica guardado (ultimaImportacao): o log da Vercel some em 1 hora.
 * O token nunca vai para o log.
 */

// Contas, filtro de campanha, dia de Brasília e limpeza de token são os mesmos do relatório ao vivo (cartão "Anúncios agora").
export { brDay, isLentoCampaign, META_ACCOUNTS_FIXED, metaAccountIds };

/** Início dos dados reais (primeiro dia com anúncio da LENTO). */
export const META_SINCE = "2026-12-02";
const MARK_FULL = "meta-gastos:leitura-completa:v1";

export type AccountRead = { id: string; ok: boolean; currency: string | null; error?: string; days: Map<string, number> };
type FetchLike = (url: string, init: { headers: Record<string, string>; signal?: AbortSignal; cache?: RequestCache }) => Promise<Response>;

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
        if (!r.date_start || !isLentoCampaign(r.campaign_name, account)) continue;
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

/** `ok`: as contas foram lidas inteiras e não sobrou lançamento manual, ou seja, o gasto real está todo nas despesas. */
async function syncMetaAdSpend(token: string, now: number): Promise<{ ok: boolean; summary: string }> {
  const accounts = metaAccountIds({ META_AD_ACCOUNT_ID: process.env.META_AD_ACCOUNT_ID, META_AD_ACCOUNT_IDS: process.env.META_AD_ACCOUNT_IDS });
  const hoje = brDay(now);

  const loteRows = await db.select({ ref: expenses.externalRef, cents: expenses.amountCents }).from(expenses).where(like(expenses.externalRef, "lote:lento:%"));
  const lotes = loteRows.map((l) => parseLote(l.ref ?? "", l.cents)).filter((l): l is Lote => Boolean(l));
  const [full] = await db.execute<{ ok: number }>(sql`select 1 as ok from data_patches where id = ${MARK_FULL}`);
  const range = { since: lotes.length || !full ? META_SINCE : somaDias(hoje, -6), until: hoje };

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
    `janela ${range.since} a ${range.until} · contas: ${contas} · diário LENTO desde ${META_SINCE.slice(8)}/${META_SINCE.slice(5, 7)}: ${brl(plan.totalDiarioCents)}` +
    ` · lotes tinham ${brl(plan.totalLotesCents)} · linhas: ${inserted} inseridas, ${updated} atualizadas · ${lotesTxt}`;
  return { ok: reads.every((r) => r.ok) && (!lotes.length || plan.removeLotes), summary };
}

export type Importacao = { em: string; origem: "cron" | "consulta"; ok: boolean; resumo: string };
/** Linha própria na tabela `settings` (não é a linha "store" das Configurações). */
const ROW = "meta-gastos";

/** Importa o gasto e guarda como foi, deu certo ou não. Nunca lança. Sem o token (prévia, máquina local) não guarda nada. */
export async function importarGastos(origem: Importacao["origem"], now = Date.now()): Promise<Importacao> {
  const token = process.env.META_ADS_ACCESS_TOKEN?.trim();
  if (!token) return { em: new Date(now).toISOString(), origem, ok: false, resumo: "sem META_ADS_ACCESS_TOKEN neste ambiente" };
  let r: { ok: boolean; summary: string };
  try {
    r = await syncMetaAdSpend(token, now);
  } catch (e) {
    // o erro vem do banco (a leitura da Meta não lança): a transação volta inteira e os lotes ficam
    const err = e as Error & { cause?: Error };
    r = { ok: false, summary: `falhou, nada mudou nas despesas: ${semToken(err?.cause?.message ?? err?.message ?? e)}` };
  }
  console[r.ok ? "log" : "error"](`[meta-gastos] ${origem}: ${r.summary}`);
  const data: Importacao = { em: new Date(now).toISOString(), origem, ok: r.ok, resumo: r.summary };
  const updatedAt = new Date(now);
  await db
    .insert(settings)
    .values({ id: ROW, data, updatedAt })
    .onConflictDoUpdate({ target: settings.id, set: { data, updatedAt } })
    .catch((e: Error) => console.error(`[meta-gastos] resultado não guardado: ${semToken(e?.message ?? e)}`));
  return data;
}

export async function ultimaImportacao(): Promise<Importacao | null> {
  const row = await db.query.settings.findFirst({ where: eq(settings.id, ROW) });
  return row ? (row.data as unknown as Importacao) : null;
}

/** De carona numa consulta: 1 vez por hora, ou de novo depois de 10 minutos se a última não entrou inteira. */
export const precisaImportar = (ultima: Importacao | null, now: number) => !ultima || now - Date.parse(ultima.em) >= (ultima.ok ? 60 : 10) * 60_000;
