/**
 * Aba SALE (aprovada pelo dono em 20/12/2026): peças com preço reduzido de vez. Desde 22/12, a pedido do dono, mostram
 * riscado o preço que a loja cobrou antes da SALE (compare_at_cents). Só vale preço que já foi cobrado de verdade; o
 * riscado é só visual e não entra em conta nenhuma. Peça em SALE não é lançamento (is_new = false).
 * Fonte única de quais peças são SALE, usada no navegador e no servidor:
 * - ficam FORA do desconto progressivo e de qualquer regra de fase (não contam na quantidade nem ganham o %), fora do
 *   brinde e do cupom de membro que soma com a fase (src/lib/promo.ts); o Pix continua valendo;
 * - selo "Sale" nos cards e na página do produto (ProductBadges);
 * - listagem /produtos?sale=1, item "Sale" do menu e seção na home.
 * O preço novo está no banco (scripts/migrate.mjs, applySaleMoletons e applySaleMoletonsDe). Pelo endereço (slug), que o carrinho guardado no
 * aparelho já tem: um carrinho antigo também calcula certo.
 */
export const SALE_SLUGS: readonly string[] = ["moletom-e07-chess-dept-careca", "moletom-e02-run-club-capuz-boxy"];

export const SALE_LABEL = "Sale";

/** Aviso curto na página da peça, na sacola e no checkout. Mostrar pelo SaleNote, que some quando não há desconto. */
export const SALE_NOTE = "Item SALE: fora do desconto progressivo";

export function isSaleSlug(slug: string | null | undefined): boolean {
  return Boolean(slug) && SALE_SLUGS.includes(slug as string);
}
