/**
 * Resultado e ponto de equilíbrio do painel (Despesas), em contas simples e sem dado pessoal. Sem banco: a página passa os
 * pedidos pagos e as despesas, e o teste (npm run test:checkout) confere com números de exemplo.
 *
 * Desde o início: clientes pagaram − fábrica (YouDraw) − imposto e taxa do Pix (ESTIMADO) = sobrou das vendas;
 * sobrou − despesas = resultado. "Falta para empatar" = despesas − sobrou (nunca negativo).
 */

/**
 * Imposto + taxa do Pix sobre o que o cliente pagou, ESTIMADO: 6% de imposto (Simples, a confirmar) + 1% da InfinitePay no
 * Pix. Regime tributário a confirmar: mude só aqui.
 */
export const IMPOSTO_E_TAXA_PCT = 7;
export const IMPOSTO_E_TAXA_NOTA = "Estimado: 6% de imposto + 1% de taxa do Pix. Regime tributário a confirmar.";

/**
 * Quanto sobra, em média, de cada pedido novo depois da fábrica, do imposto e do frete (para "quantos pedidos faltam").
 * R$ 70: média entre um pedido de 1 e de 2 camisetas pagos no Pix, frete médio de R$ 18, preços de hoje (dez/2026).
 */
export const MARGEM_POR_PEDIDO_CENTS = 7000;

/** Cenários de "quantos pedidos faltam": custo de anúncio por pedido (0 = sem anúncio). */
export const CENARIOS_ANUNCIO_CENTS = [0, 3000, 6000] as const;

export type PedidoPago = { id: number; numero: number; pagoEm: Date | null; receitaCents: number; fabricaCents: number | null };

export type Resultado = {
  receitaCents: number;
  fabricaCents: number;
  impostoCents: number;
  sobrouCents: number;
  despesasCents: number;
  resultadoCents: number;
  /** Quanto do caminho até o empate já foi (0 a 100, inteiro para baixo). */
  progressoPct: number;
  faltaCents: number;
  /** Pedidos pagos sem o custo da fábrica: a conta da fábrica fica incompleta (aviso na tela). */
  semCustoFabrica: number[];
};

export function calcularResultado(pedidos: readonly PedidoPago[], despesasCents: number): Resultado {
  const receitaCents = pedidos.reduce((s, p) => s + p.receitaCents, 0);
  const fabricaCents = pedidos.reduce((s, p) => s + (p.fabricaCents ?? 0), 0);
  const impostoCents = Math.round((receitaCents * IMPOSTO_E_TAXA_PCT) / 100);
  const sobrouCents = receitaCents - fabricaCents - impostoCents;
  const resultadoCents = sobrouCents - despesasCents;
  const faltaCents = Math.max(0, despesasCents - sobrouCents);
  const progressoPct = despesasCents <= 0 ? 100 : Math.max(0, Math.min(100, Math.floor((Math.max(0, sobrouCents) / despesasCents) * 100)));
  return {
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
