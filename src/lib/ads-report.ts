import "server-only";
import { sqlClient } from "@/db";
import { pedidosPagosResultado } from "./growth-queries.mjs";
import { metaAccountIds, relatorioAnuncios } from "./meta-ads-live.mjs";

export type AdsReport = Awaited<ReturnType<typeof relatorioAnuncios>>;

/** Abrir o painel várias vezes seguidas não pode estourar o limite de leituras da Meta: por 30 s vale a mesma leitura. */
const VALID_MS = 30_000;
let last: { at: number; report: AdsReport } | null = null;

/** Saldo, gasto e campanhas da LENTO agora (cartão "Anúncios agora" e /api/relatorio/anuncios). */
export async function getAdsReport(): Promise<AdsReport> {
  if (last && Date.now() - last.at < VALID_MS) return last.report;
  const pedidos = await pedidosPagosResultado(sqlClient);
  const report = await relatorioAnuncios({
    token: process.env.META_ADS_ACCESS_TOKEN,
    contas: metaAccountIds({ META_AD_ACCOUNT_ID: process.env.META_AD_ACCOUNT_ID, META_AD_ACCOUNT_IDS: process.env.META_AD_ACCOUNT_IDS }),
    pedidos,
  });
  last = { at: Date.now(), report };
  return report;
}
