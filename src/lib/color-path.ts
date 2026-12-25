import { slugify } from "./format";

/**
 * Endereço da página do produto já aberto numa cor: /produto/<peça>/<cor>. É o link dos catálogos (Meta, Google e
 * Pinterest), que têm um item por cor: quem toca no cartão da peça preta precisa cair na peça preta, e não na cor da capa.
 */
export const colorSlug = (color: string) => slugify(color);

/** Cor do produto que corresponde ao pedaço do endereço; null quando não existe (a página abre na cor da capa). */
export function colorFromSlug(colors: readonly string[], slug: string | undefined): string | null {
  if (!slug) return null;
  return colors.find((c) => colorSlug(c) === slug) ?? null;
}

/** Só leva a cor no endereço quando a peça tem mais de uma. */
export function productPath(slug: string, color: string, colors: Iterable<string>): string {
  const cor = colorSlug(color);
  const varias = new Set([...colors].filter(Boolean)).size > 1;
  return varias && cor ? `/produto/${slug}/${cor}` : `/produto/${slug}`;
}
