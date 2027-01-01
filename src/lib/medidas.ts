/**
 * Qual tabela de medidas a página do produto mostra. Peça com tabela própria (campo "Tabela de medidas" do painel) usa a dela; um
 * espaço no campo esconde a tabela. A padrão da loja é de camiseta: baby look, moletom e ecobag ficam sem tabela até terem a própria,
 * porque medida de outra peça é pior que nenhuma.
 */
export function tabelaDeMedidas(produto: { title: string; sizeChart: string }, padrao: string): string {
  if (produto.sizeChart) return produto.sizeChart;
  return /^camiseta\b/i.test(produto.title.trim()) ? padrao : "";
}
