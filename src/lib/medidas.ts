import guia from "../data/medidas-youdraw.json";

/**
 * Tabela de medidas da página do produto. Cada modelagem da YouDraw tem a sua (src/data/medidas-youdraw.json, do guia deles), e ela
 * mora no campo "Tabela de medidas" do produto: quem entra pela importação do painel já recebe a certa. Campo vazio = a página não
 * mostra tabela nenhuma, porque medida de outra peça é pior que nenhuma.
 */

const modelagens: Record<string, Record<string, number[]>> = guia.modelagens;

const cm = (n: number) => String(n).replace(".", ",");

/** O texto do campo para uma modelagem da YouDraw (`base_product`). Vazio se ela ainda não está no guia. */
export function medidasDaModelagem(modelagem: string | null | undefined): string {
  const nome = (modelagem ?? "").trim();
  if (!Object.hasOwn(modelagens, nome)) return "";
  const linhas = Object.entries(modelagens[nome]).map(([tamanho, [largura, comprimento]]) => `${tamanho} | ${cm(largura)} | ${cm(comprimento)}`);
  return ["Tamanho | Largura (cm) | Comprimento (cm)", ...linhas].join("\n");
}

/** O que a página mostra: só os tamanhos que a peça vende (o guia da modelagem pode ter mais). */
export function tabelaDeMedidas(sizeChart: string, tamanhos: string[]): string {
  const [topo, ...linhas] = sizeChart.split("\n").filter((l) => l.trim());
  if (!topo) return "";
  const vende = new Set(tamanhos.map((t) => t.trim().toUpperCase()));
  const daPeca = linhas.filter((l) => vende.has(l.split(/[|;\t]/)[0].trim().toUpperCase()));
  return [topo, ...(daPeca.length ? daPeca : linhas)].join("\n");
}
