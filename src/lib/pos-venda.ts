import type { Order } from "@/db/schema";
import type { StoreSettings } from "./settings-schema";

/**
 * Pós-venda "dobradinha": o e-mail "a caminho" leva o bilhete (pesquisa de 1 toque "como você ficou sabendo da LENTO?")
 * e quem responde destrava a recompensa. Código, texto e percentual da recompensa ficam só aqui.
 * Fase 2 (ainda não): a recompensa vira "saldo do clube" (cupom pessoal por cliente, valor que sobe e gasto mínimo);
 * aí muda só recompensaPesquisa().
 */

// ----------------------------------------------------------------------------- recompensa da pesquisa (fase 1)

/** Percentual do cupom de quem responde (o cupom em si fica no painel, em Cupons). */
const RECOMPENSA_PERCENTUAL = 10;
/** Código quando o painel não tem cupom de agradecimento (Configurações → Vendas → thankYouCouponCode). */
const RECOMPENSA_CUPOM_PADRAO = "VOLTA10";
const ASSINATURA = "Equipe LENTO";

export type Recompensa = { codigo: string; percentual: number; texto: string };

/** A recompensa de hoje, sem gravar nada. */
export function recompensaVigente(settings: StoreSettings): Recompensa {
  return {
    codigo: settings.sales.thankYouCouponCode.trim() || RECOMPENSA_CUPOM_PADRAO,
    percentual: RECOMPENSA_PERCENTUAL,
    texto: `${RECOMPENSA_PERCENTUAL}% OFF na próxima compra`,
  };
}

/**
 * Recompensa de quem respondeu a pesquisa do pedido. Hoje: o cupom fixo da loja (VOLTA10, 10%). Fase 2: gera ou aumenta
 * o cupom pessoal do cliente (saldo do clube) e devolve esse código. A rota /api/pesquisa grava o que vier daqui no
 * evento "pesquisa" e a página do pedido mostra o que foi gravado.
 */
export async function recompensaPesquisa(order: Pick<Order, "id" | "email">, settings: StoreSettings): Promise<Recompensa> {
  return recompensaVigente(settings);
}

/** Recompensa gravada no evento da pesquisa (data.recompensa), se houver. */
export function recompensaDoEvento(data: unknown): Recompensa | null {
  const r = (data as { recompensa?: Partial<Recompensa> } | null)?.recompensa;
  if (!r || typeof r.codigo !== "string" || typeof r.texto !== "string" || typeof r.percentual !== "number") return null;
  return { codigo: r.codigo, percentual: r.percentual, texto: r.texto };
}

// ----------------------------------------------------------------------------- pesquisa "como você ficou sabendo"

/** Botões do bilhete, na ordem do e-mail: a chave vai no link e no evento; o rótulo, no botão e no histórico. */
export const PESQUISA_OPCOES = [
  { chave: "indicacao", rotulo: "Amigo ou indicação" },
  { chave: "instagram", rotulo: "Instagram" },
  { chave: "anuncio", rotulo: "Anúncio" },
  { chave: "google", rotulo: "Google ou site" },
  { chave: "outro", rotulo: "Outro" },
] as const;

export type RespostaPesquisa = (typeof PESQUISA_OPCOES)[number]["chave"];

/** Rótulo de uma resposta válida, ou null (só as 5 opções contam). */
export function rotuloPesquisa(chave: string | null | undefined): string | null {
  return PESQUISA_OPCOES.find((o) => o.chave === chave)?.rotulo ?? null;
}

/** Link de 1 toque do bilhete. */
export function linkPesquisa(baseUrl: string, token: string, chave: RespostaPesquisa) {
  return `${baseUrl}/api/pesquisa/${encodeURIComponent(token)}?r=${chave}`;
}

/** Tipos de evento do pedido (order_events) do pós-venda. */
export const EVENTO_A_CAMINHO = "a_caminho"; // 1º envio do "a caminho": o envio automático não repete
export const EVENTO_PESQUISA = "pesquisa"; // resposta do bilhete: só a primeira de cada pedido

/** Status do pedido em que o "a caminho" faz sentido: pago e ainda não entregue. */
export const A_CAMINHO_STATUS: readonly string[] = ["paid", "in_production", "shipped"];

// ----------------------------------------------------------------------------- e-mails

/** O que os e-mails do pós-venda precisam (src/lib/email-templates.ts). */
export type PosVendaConfig = { surveyCoupon: string; surveyPercent: number; assinatura: string };

export function posVendaConfig(settings: StoreSettings): PosVendaConfig {
  const r = recompensaVigente(settings);
  return { surveyCoupon: r.codigo, surveyPercent: r.percentual, assinatura: ASSINATURA };
}
