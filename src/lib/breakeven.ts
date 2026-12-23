/**
 * Resultado e ponto de equilíbrio do painel (Despesas), em contas simples e sem dado pessoal. Sem banco: a página passa os
 * pedidos pagos, as despesas e as premissas (Configurações → finance, editáveis no próprio bloco), e o teste
 * (npm run test:checkout) confere com números de exemplo.
 *
 * Desde o início: clientes pagaram − fábrica (YouDraw) − imposto e taxa (ESTIMADO, % editável) = sobrou das vendas;
 * sobrou − despesas = resultado. "Falta para empatar" = despesas − sobrou (nunca negativo).
 */

/**
 * Valores iniciais das premissas (o que o dono salvar no painel manda). 24/12: sem CNPJ não há imposto sobre a venda, só a
 * taxa do Pix da InfinitePay (1%).
 */
export const IMPOSTO_E_TAXA_PCT_PADRAO = 1;
/**
 * Quanto sobra, em média, de cada pedido novo depois da fábrica, do imposto e do frete (para "quantos pedidos faltam").
 * R$ 70: média entre um pedido de 1 e de 2 camisetas pagos no Pix, frete médio de R$ 18, preços de hoje (dez/2026).
 */
export const MARGEM_POR_PEDIDO_CENTS = 7000;
/** Limites do que o painel aceita. */
export const IMPOSTO_E_TAXA_MAX_PCT = 30;
export const MARGEM_MAX_CENTS = 50_000;

export const IMPOSTO_E_TAXA_NOTA =
  "Sem CNPJ não há imposto sobre a venda: só a taxa do Pix (1%). Quando abrir o CNPJ, ajuste aqui. MEI paga uma guia fixa por mês, não um percentual.";

/** Rótulo da linha da cascata: só a taxa do Pix até 1%; acima disso, imposto e taxa. */
export function rotuloImposto(pct: number): string {
  return pct <= 1 ? "Taxa do Pix" : "Imposto e taxa";
}

/** Cenários de "quantos pedidos faltam": custo de anúncio por pedido (0 = sem anúncio). */
export const CENARIOS_ANUNCIO_CENTS = [0, 3000, 6000] as const;

export type Premissas = { impostoPct: number; margemCents: number };
export const PREMISSAS_PADRAO: Premissas = { impostoPct: IMPOSTO_E_TAXA_PCT_PADRAO, margemCents: MARGEM_POR_PEDIDO_CENTS };

/** Número digitado com vírgula ou ponto ("1,5", "1.5", "70", "70,00"). null = inválido. */
function numero(raw: string): number | null {
  const s = raw.trim().replace(/^R\$\s*/i, "");
  if (!/^\d{1,6}([.,]\d{1,2})?$/.test(s)) return null;
  return Number(s.replace(",", "."));
}

/** Lê e valida o que o dono digitou no painel: 0 a 30 % e R$ 0 a 500. */
export function lerPremissas(impostoRaw: string, margemRaw: string): { ok: true; premissas: Premissas } | { ok: false; erro: string } {
  const pct = numero(impostoRaw);
  if (pct == null || pct < 0 || pct > IMPOSTO_E_TAXA_MAX_PCT) return { ok: false, erro: `Imposto e taxa: use um número de 0 a ${IMPOSTO_E_TAXA_MAX_PCT} (ex.: 1 ou 1,5).` };
  const reais = numero(margemRaw);
  if (reais == null || reais < 0 || reais * 100 > MARGEM_MAX_CENTS) return { ok: false, erro: `Sobra por pedido: use um valor de R$ 0 a R$ ${MARGEM_MAX_CENTS / 100} (ex.: 70 ou 70,50).` };
  return { ok: true, premissas: { impostoPct: Math.round(pct * 100) / 100, margemCents: Math.round(reais * 100) } };
}

export type PedidoPago = { id: number; numero: number; pagoEm: Date | null; receitaCents: number; fabricaCents: number | null };

export type Resultado = {
  impostoPct: number;
  receitaCents: number;
  fabricaCents: number;
  impostoCents: number;
  sobrouCents: number;
  despesasCents: number;
  resultadoCents: number;
  /** Quanto do caminho até o empate já foi (0 a 100, arredondado; nunca 100 enquanto falta algo). */
  progressoPct: number;
  faltaCents: number;
  /** Pedidos pagos sem o custo da fábrica: a conta da fábrica fica incompleta (aviso na tela). */
  semCustoFabrica: number[];
};

export function calcularResultado(pedidos: readonly PedidoPago[], despesasCents: number, impostoPct: number = IMPOSTO_E_TAXA_PCT_PADRAO): Resultado {
  const receitaCents = pedidos.reduce((s, p) => s + p.receitaCents, 0);
  const fabricaCents = pedidos.reduce((s, p) => s + (p.fabricaCents ?? 0), 0);
  const impostoCents = Math.round((receitaCents * impostoPct) / 100);
  const sobrouCents = receitaCents - fabricaCents - impostoCents;
  const resultadoCents = sobrouCents - despesasCents;
  const faltaCents = Math.max(0, despesasCents - sobrouCents);
  const bruto = despesasCents <= 0 ? 100 : Math.max(0, Math.min(100, Math.round((Math.max(0, sobrouCents) / despesasCents) * 100)));
  const progressoPct = faltaCents > 0 ? Math.min(99, bruto) : 100;
  return {
    impostoPct,
    receitaCents,
    fabricaCents,
    impostoCents,
    sobrouCents,
    despesasCents,
    resultadoCents,
    progressoPct,
    faltaCents,
    semCustoFabrica: pedidos.filter((p) => p.fabricaCents == null).map((p) => p.numero),
  };
}

/** Pedidos que faltam para empatar: ceil(falta / (margem − anúncio por pedido)). null = nunca empata (a margem não cobre o anúncio). */
export function pedidosParaEmpatar(faltaCents: number, anuncioPorPedidoCents: number, margemCents = MARGEM_POR_PEDIDO_CENTS): number | null {
  if (faltaCents <= 0) return 0;
  const porPedido = margemCents - anuncioPorPedidoCents;
  if (porPedido <= 0) return null;
  return Math.ceil(faltaCents / porPedido);
}
