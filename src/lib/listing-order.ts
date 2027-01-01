import type { ProductCard } from "./catalog";

/**
 * Ordem de "Ver tudo" (/produtos sem filtro, sem busca e sem ordem escolhida), a página que os anúncios de vídeo abrem.
 * Sem isto a lista segue a data de criação: cada lançamento empurra as peças do anúncio para baixo, e em 25/12/2026 elas
 * estavam de 8 a 11 telas abaixo do topo, atrás de seis ecobags.
 */

/** Campanha "Desconto com pressa": as camisetas-picolé, a heroína primeiro (design/campanhas/pressa). */
const PICOLE = [
  "camiseta-go-slow-oversized-classic",
  "camiseta-manga-rosa-brasiliano-oversized-classic",
  "camiseta-torra-lenta-oversized-cotton",
  "camiseta-caipirinha-social-club-oversized-classic",
  "camiseta-caramelo-oversized-classic",
  "camiseta-creative-juice-oversized-classic",
] as const;

/** Peças que cada anúncio mostra, na ordem do vídeo. A chave é o utm_content do link do anúncio. */
export const AD_SLUGS: Readonly<Record<string, readonly string[]>> = {
  // V6 curto (design/ads/v3/video-v6-folha.jpg), nas campanhas Frio e Duet
  "v6-curto-prog": [
    "camiseta-e01-social-club-oversized-texture",
    "camiseta-e02-run-club-off-white-oversized-classic",
    "camiseta-manga-rosa-brasiliano-oversized-classic",
    "camiseta-torra-lenta-oversized-cotton",
    "camiseta-e03-nothing-to-prove-off-white-oversized-classic",
    "camiseta-e07-chess-dept-preta-oversized-classic",
  ],
  "picole-video": PICOLE,
  // o mesmo vídeo com duas trilhas: o nome diz qual música trouxe o pedido
  "picole-ilikeit": PICOLE,
  "picole-cleanexit": PICOLE,
  "picole-foto": PICOLE,
  "picole-story": PICOLE,
};

const isEcobag = (p: ProductCard) => /^ecobag/i.test(p.title.trim());

/**
 * Quem chega por um anúncio vê primeiro as peças dele; para todo mundo, as ecobags vão para o fim. O resto continua na ordem
 * da loja, sem perder nem repetir produto. Peça do anúncio esgotada fica no lugar dela, não abre a página.
 */
export function listingOrder(products: ProductCard[], utmContent?: string): ProductCard[] {
  const slugs = (utmContent && Object.hasOwn(AD_SLUGS, utmContent) && AD_SLUGS[utmContent]) || [];
  const first = slugs.flatMap((slug) => products.filter((p) => p.slug === slug && !p.soldOut));
  const rest = products.filter((p) => !first.includes(p));
  return [...first, ...rest.filter((p) => !isEcobag(p)), ...rest.filter(isEcobag)];
}
