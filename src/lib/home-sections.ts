import type { ProductCard } from "./catalog";
import { isSaleSlug } from "./sale";

/**
 * Regras das seções de produtos da página inicial (aprovadas pelo dono em 23/12/2026): Mais vendidos em cima,
 * Lançamentos embaixo e só camisetas em "Todas as camisetas".
 */

/**
 * Camisetas que já venderam para cliente, na ordem em que abrem a página. A lista é fixa porque o contador do banco
 * (sales_count) também soma o brinde e as compras do próprio dono, e por isso punha a Ecobag Sabadin em 1º.
 */
export const HOME_TOP_SLUGS: readonly string[] = [
  "camiseta-e02-run-club-off-white-oversized-classic",
  "camiseta-low-endurance-culture-oversized-classic",
  "camiseta-running-late-club-oversized-classic",
  "camiseta-manga-rosa-botanica-oversized-classic",
];

/** Máximo de ecobags em Lançamentos. */
const MAX_ECOBAGS = 2;
const ROW_LIMIT = 8;

const isEcobag = (p: ProductCard) => /^ecobag/i.test(p.title.trim());
const isTee = (p: ProductCard) => /^camiseta/i.test(p.title.trim());

function unique(list: ProductCard[]): ProductCard[] {
  const seen = new Set<number>();
  return list.filter((p) => !seen.has(p.id) && Boolean(seen.add(p.id)));
}

/** Produto fixo, depois as que já venderam, completando com outras camisetas (as que não são lançamento primeiro). */
export function bestSellersRow(pinned: ProductCard | undefined, top: ProductCard[], bySales: ProductCard[]): ProductCard[] {
  const ordered = HOME_TOP_SLUGS.flatMap((slug) => top.filter((p) => p.slug === slug));
  const tees = bySales.filter((p) => isTee(p) && !isSaleSlug(p.slug));
  return unique([...(pinned ? [pinned] : []), ...ordered, ...tees.filter((p) => !p.isNew), ...tees]).slice(0, ROW_LIMIT);
}

/**
 * Marcados como novidade primeiro, completando com os mais recentes; sem SALE e sem repetir `shown`.
 * No máximo 2 ecobags, sempre no fim da fileira.
 */
export function newArrivalsRow(flagged: ProductCard[], newest: ProductCard[], shown: ProductCard[]): ProductCard[] {
  const limit = flagged.length > 4 ? ROW_LIMIT : 4;
  const shownIds = new Set(shown.map((p) => p.id));
  const all = unique([...flagged, ...newest]).filter((p) => !shownIds.has(p.id) && !isSaleSlug(p.slug));
  const ecobags = all.filter(isEcobag).slice(0, MAX_ECOBAGS);
  return [...all.filter((p) => !isEcobag(p)).slice(0, limit - ecobags.length), ...ecobags];
}

/** "Todas as camisetas": só camiseta à venda, na ordem da loja (sem ecobag, moletom ou baby look, que têm lugar próprio). */
export function allTeesRow(products: ProductCard[]): ProductCard[] {
  return products.filter((p) => isTee(p) && !p.soldOut).slice(0, 12);
}
