/**
 * Lançamentos com data marcada (linha 300G e E08): fonte única das datas, dos preços que mudam e dos banners deles na home.
 * Sem dependência de servidor: serve à página, ao cron e aos testes (npm run test:lancamentos).
 *
 * Como cada um entra sozinho:
 * - o produto é criado como rascunho na publicação (scripts/migrate.mjs, applyLinha300g) e passa a ativo na data dele;
 * - quem aplica é src/lib/programacao.ts, uma vez só por lançamento, chamado pelo cron da meia-noite e "de carona" nas visitas;
 * - o banner entra quando a peça está à venda, logo depois do slide da promoção e antes dos banners do painel.
 *
 * Antecipados pelo dono em 29/12/2026: as camisetas e os banners entram todos nesse dia. O preço da E03 segue para 05/01, como
 * aprovado em 26/12; o da E01 foi antecipado em 01/01/2027 ("podemos reajustar o valor da E01 300g") para o dia em que o
 * desconto com pressa começa (src/lib/pressa.ts).
 */
import type { PromoSlide } from "./promo";

/** 00:00 em Brasília (UTC−3 o ano todo). */
const brasilia = (day: string) => Date.parse(`${day}T00:00:00-03:00`);

export const LINHA_300G_PATH = "/colecao/300g";
/** Dia em que as camisetas novas entraram à venda e a linha ganhou link na loja. */
export const LANCAMENTO = brasilia("2026-12-29");
export const LINHA_300G_START = LANCAMENTO;

export type LaunchPrice = { slug: string; fromCents: number; toCents: number };

export type Launch = {
  id: string;
  /** Início (ms), 00:00 em Brasília. */
  at: number;
  /** Produto que entra à venda nesse instante. */
  slug?: string;
  /** Preços que mudam nesse instante. Só muda quem ainda está em `fromCents`: preço trocado no painel fica como está. */
  prices?: readonly LaunchPrice[];
  /** Banner da home a partir daí. */
  slide?: PromoSlide;
  /** Espera uma conferência de gente: enquanto existir, não entra sozinho nem com a data vencida. */
  hold?: string;
};

export const E01_300G = "camiseta-e01-social-club-oversized-texture";
export const E03_300G = "camiseta-e03-nothing-to-prove-oversized-texture";
/** Endereço sem a frase da estampa: a Meta não aceita palavrão nem com asterisco, e o endereço vai junto em qualquer link. */
export const PACE_300G = "camiseta-ninguem-perguntou-o-pace-300g";
export const LUCKY_300G = "camiseta-lucky-300g";
export const NEW_LUXURY = "camiseta-new-luxury-boxy";
export const E08 = "camiseta-e08-oversized-suedine";

const PRECO_300G = 21990;

const slide = (id: number, s: { eyebrow: string; title: string; ctaLabel: string; href: string; file: string; bgColor: string; textColor: string }): PromoSlide => ({
  id,
  eyebrow: s.eyebrow,
  title: s.title,
  subtitle: "",
  ctaLabel: s.ctaLabel,
  href: s.href,
  imageDesktop: `/banners/${s.file}-desktop.jpg`,
  imageMobile: `/banners/${s.file}-mobile.jpg`,
  bgColor: s.bgColor,
  textColor: s.textColor,
});

/** Em ordem de data; no mesmo dia, na ordem em que os banners aparecem. */
export const LAUNCHES: readonly Launch[] = [
  {
    id: "new-luxury",
    at: LANCAMENTO,
    slug: NEW_LUXURY,
    slide: slide(-14, {
      eyebrow: "Lançamento",
      title: "O novo luxo tem corte boxy. Camiseta New Luxury Off-White de costas, em fundo vinho, com um recado escrito à caneta em vermelho. Marcas do corte: ombro caído e caimento reto",
      ctaLabel: "Ver a camiseta",
      href: `/produto/${NEW_LUXURY}`,
      file: "hero-5-new-luxury-v2",
      bgColor: "#5A0E1B",
      textColor: "#F1E9D8",
    }),
  },
  {
    id: "pace-300g",
    at: LANCAMENTO,
    slug: PACE_300G,
    slide: slide(-12, {
      eyebrow: "Lançamento",
      title: "Ninguém perguntou o pace. Camiseta F*CK THE PACE Off White de costas, com quatro corredores gregos de elmo e escudo. Malhão de 300 g/m²",
      ctaLabel: "Ver sem pressa",
      href: `/produto/${PACE_300G}`,
      file: "hero-2-ninguem-perguntou-o-pace",
      bgColor: "#1D4796",
      textColor: "#F1E9D8",
    }),
  },
  {
    id: "lucky-300g",
    at: LANCAMENTO,
    slug: LUCKY_300G,
    slide: slide(-13, {
      eyebrow: "Lançamento",
      title: "I'm not rich, just lucky. Camiseta Lucky Azul Mediterrâneo de costas, com um texto creme e a palavra Lucky em amarelo por cima",
      ctaLabel: "Ver a camiseta",
      href: `/produto/${LUCKY_300G}`,
      file: "hero-3-lucky",
      bgColor: "#F4C93B",
      textColor: "#1D4796",
    }),
  },
  {
    id: "linha-300g",
    at: LINHA_300G_START,
    slide: slide(-11, {
      eyebrow: "Linha nova",
      title: "Trezentos gramas. Nenhuma pressa. Camiseta Azul Mediterrâneo na frente de um número 300 gigante, em vermelho",
      ctaLabel: "Ver a linha",
      href: LINHA_300G_PATH,
      file: "hero-1-linha-300g",
      bgColor: "#F1E9D8",
      textColor: "#0D0D0D",
    }),
  },
  { id: "e08", at: LANCAMENTO, slug: E08 },
  { id: "preco-e01-300g", at: brasilia("2027-01-02"), prices: [{ slug: E01_300G, fromCents: 14990, toCents: PRECO_300G }] },
  { id: "precos-300g", at: brasilia("2027-01-05"), prices: [{ slug: E03_300G, fromCents: 19990, toCents: PRECO_300G }] },
];

/** Peças da página 300G, na ordem em que aparecem (só as que já estão à venda): a mais nova primeiro. */
export const LINHA_300G_SLUGS: readonly string[] = [LUCKY_300G, PACE_300G, E01_300G, E03_300G];

/**
 * Peças que ficam fora dos catálogos (Meta, Google e Pinterest): os carrosséis no ar mostram todo item do catálogo, e a
 * Meta reprova anúncio com palavrão, inclusive disfarçado com símbolo. Na loja elas vendem normalmente.
 */
export const OUT_OF_CATALOG: readonly string[] = [PACE_300G];

/** Lançamentos que já podem valer no instante `now`. */
export function dueLaunches(now: number): Launch[] {
  return LAUNCHES.filter((l) => !l.hold && l.at <= now);
}

/** Próxima data de lançamento depois de `now` (sem contar os que esperam conferência), ou null. */
export function nextLaunchAt(now: number): number | null {
  const next = LAUNCHES.filter((l) => !l.hold && l.at > now).map((l) => l.at);
  return next.length ? Math.min(...next) : null;
}

/** Produtos que decidem o banner: a página precisa saber quais já estão à venda. */
export const LAUNCH_SLUGS: readonly string[] = LAUNCHES.flatMap((l) => (l.slug && l.slide ? [l.slug] : []));

/** Banners dos lançamentos que já estão à venda, na ordem da lista. */
export function launchSlides(onSale: readonly string[]): PromoSlide[] {
  return LAUNCHES.flatMap((l) => (l.slide && !l.hold && (!l.slug || onSale.includes(l.slug)) ? [l.slide] : []));
}

const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "America/Sao_Paulo" });
const dayAndMonth = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });

/** "terça, 5 de janeiro" */
export function launchDay(at: number): string {
  return `${weekday.format(at).replace("-feira", "")}, ${dayAndMonth.format(at)}`;
}

/** Data da camiseta azul do banner da linha, enquanto ela não está à venda. */
export function blueArrives(onSale: readonly string[]): string | null {
  const pace = LAUNCHES.find((l) => l.slug === PACE_300G);
  return !pace || onSale.includes(PACE_300G) ? null : launchDay(pace.at);
}
