import "server-only";
import { after } from "next/server";
import { sqlClient } from "@/db";
import { pedidosPagosResultado } from "./growth-queries.mjs";
import { metaAccountIds, relatorioAnuncios } from "./meta-ads-live.mjs";
import { importarGastos, precisaImportar, ultimaImportacao, type Importacao } from "./meta-spend";

type Leitura = Awaited<ReturnType<typeof relatorioAnuncios>>;
/** `importacao`: a última vez que o gasto da Meta entrou nas despesas do painel (null = ainda não rodou). */
export type AdsReport = Leitura & { importacao: Importacao | null };

/** Abrir o painel várias vezes seguidas não pode estourar o limite de leituras da Meta: por 30 s vale a mesma leitura. */
const VALID_MS = 30_000;
let last: { at: number; report: Leitura } | null = null;

/**
 * Saldo, gasto e campanhas da LENTO agora (cartão "Anúncios agora" e /api/relatorio/anuncios). De carona, depois da resposta,
 * põe o gasto da Meta nas despesas se já passou da hora: o Hobby só tem cron diário, e assim o resultado do mês não atrasa.
 */
export async function getAdsReport(): Promise<AdsReport> {
  const importacao = await ultimaImportacao();
  if (precisaImportar(importacao, Date.now())) after(() => importarGastos("consulta"));
  return { ...(await lerAgora()), importacao };
}

async function lerAgora(): Promise<Leitura> {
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
