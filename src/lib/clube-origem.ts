/** De onde veio cada pessoa da lista do clube (coluna `source` de `subscribers`), sem banco: painel, exportação e testes usam. */
export const CLUB_PURCHASE_SOURCE = "compra";

const ROTULOS: Record<string, string> = { [CLUB_PURCHASE_SOURCE]: "Compra", popup: "Pop-up", footer: "Rodapé", newsletter: "Site" };

export function clubSourceLabel(source: string): string {
  return ROTULOS[source] ?? source;
}
