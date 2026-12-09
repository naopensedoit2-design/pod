/**
 * Promoções da loja: fonte única de verdade, usada no servidor (total do pedido, link da InfinitePay, registro no
 * pedido) e no navegador (faixa do topo, banner, preços, carrinho e checkout). Sem dependência de servidor.
 *
 * Fuso: America/Sao_Paulo (UTC−3 o ano todo, sem horário de verão). A troca de fase acontece sozinha na hora certa:
 * o navegador decide pela hora atual (corrigida pela hora do servidor quando ele responde), o servidor decide na
 * hora do pedido, e o cache da vitrine vence na virada (src/lib/promo-server.ts + /api/cron/promo).
 *
 * Fases aprovadas pelo dono em 06/12/2026 ("pode aplicar a promoção B e depois A"):
 * - B, Black Lento prorrogada: até 10/12/2026 23:59:59. Pix 20% OFF, frete grátis (regra do painel, como antes).
 * - A, Leve 2: a partir de 11/12/2026 00:00. A cada 2 peças no carrinho, a de menor valor sai com 30% OFF
 *   (conta peça por peça: 2 → 1 com desconto, 3 → 1, 4 → 2; as ⌊n/2⌋ peças mais baratas). Pix 10% OFF sobre o
 *   subtotal já com o desconto. Frete grátis continua. Cupom NÃO acumula com o Leve 2: vale o maior desconto
 *   para o cliente (empate: Leve 2), e a tela explica qual foi usado.
 */
import type { Banner } from "@/db/schema";
import { pixPrice } from "./format";

export type PromoId = "black-prorrogada" | "leve2";

/** "A cada `every` peças, a de menor valor sai com `percentOff`% OFF." */
export type BundleRule = { every: number; percentOff: number };

/**
 * 1º slide do carrossel da home durante a fase (mesmo formato dos banners do painel). Artes v2 (aprovadas pelo dono em
 * 09/12/2026) em design/banners/v2/folha.js: banner-1 Black → hero-1-black-v2-*, banner-2 Leve 2 → hero-1-leve2-v2-*.
 * Os slides 2 (Plano de Sábado) e 3 (Run Club) vêm do banco (scripts/migrate.mjs, applyHeroV2).
 */
export type PromoSlide = Pick<Banner, "id" | "eyebrow" | "title" | "subtitle" | "ctaLabel" | "href" | "imageDesktop" | "imageMobile" | "bgColor" | "textColor">;

export type PromoPhase = {
  id: PromoId;
  /** Nome curto (painel, e-mails, pedido). */
  label: string;
  /** Início, inclusive (ms). null = já valendo. */
  startsAt: number | null;
  /** Fim, exclusivo (ms). null = sem data para acabar. */
  endsAt: number | null;
  /** Desconto no Pix durante a fase (sobre os produtos, depois do desconto da regra). */
  pixDiscountPercent: number;
  /** Regra "leve N". null = sem regra. */
  bundle: BundleRule | null;
  slide: PromoSlide;
};

/** Fim da Black Lento prorrogada (10/12/2026 23:59:59) = início do Leve 2 (11/12/2026 00:00), horário de Brasília. */
export const BLACK_PRORROGADA_END = Date.parse("2026-12-11T00:00:00-03:00");
export const LEVE2_START = BLACK_PRORROGADA_END;

export const PROMO_PHASES: readonly PromoPhase[] = [
  {
    id: "black-prorrogada",
    label: "Black Lento prorrogada",
    startsAt: null,
    endsAt: BLACK_PRORROGADA_END,
    pixDiscountPercent: 20,
    bundle: null,
    slide: {
      id: -1,
      eyebrow: "Black Lento",
      title:
        "Black Lento prorrogada: 20% off no Pix e frete grátis para todo o Brasil, termina 10/12. Duas pessoas de costas vestindo as camisetas E02 Run Club off-white e Plano de Sábado preta",
      subtitle: "Frete grátis pra todo o Brasil",
      ctaLabel: "Ver a coleção",
      href: "/produtos",
      imageDesktop: "/banners/hero-1-black-v2-desktop.jpg",
      imageMobile: "/banners/hero-1-black-v2-mobile.jpg",
      bgColor: "#0D0D0D",
      textColor: "#F1E9D8",
    },
  },
  {
    id: "leve2",
    label: "Leve 2",
    startsAt: LEVE2_START,
    endsAt: null,
    pixDiscountPercent: 10,
    bundle: { every: 2, percentOff: 30 },
    slide: {
      id: -2,
      eyebrow: "Leve 2",
      title:
        "Leve 2: a 2ª peça sai com 30% off (na de menor valor) e frete grátis para todo o Brasil. Duas pessoas de costas vestindo as camisetas E02 Run Club off-white e Plano de Sábado preta",
      subtitle: "Frete grátis pra todo o Brasil",
      ctaLabel: "Ver a coleção",
      href: "/produtos",
      imageDesktop: "/banners/hero-1-leve2-v2-desktop.jpg",
      imageMobile: "/banners/hero-1-leve2-v2-mobile.jpg",
      bgColor: "#F1E9D8",
      textColor: "#0D0D0D",
    },
  },
];

/** Fase valendo no instante `t` (ms), ou null. */
export function promoAt(t: number): PromoPhase | null {
  return PROMO_PHASES.find((p) => (p.startsAt == null || t >= p.startsAt) && (p.endsAt == null || t < p.endsAt)) ?? null;
}

export function promoById(id: string | null | undefined): PromoPhase | null {
  return (id && PROMO_PHASES.find((p) => p.id === id)) || null;
}

/** Próximo instante (ms) depois de `t` em que alguma fase começa ou termina; null se não muda mais. */
export function nextPromoChange(t: number): number | null {
  const edges = PROMO_PHASES.flatMap((p) => [p.startsAt, p.endsAt]).filter((x): x is number => x != null && x > t);
  return edges.length ? Math.min(...edges) : null;
}

const dayMonth = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

/** Último dia da fase como "10/12" (fim exclusivo à meia-noite → dia anterior). */
export function promoLastDay(p: PromoPhase): string | null {
  return p.endsAt == null ? null : dayMonth.format(new Date(p.endsAt - 1));
}

/** Primeiro dia da fase como "11/12". */
export function promoFirstDay(p: PromoPhase): string | null {
  return p.startsAt == null ? null : dayMonth.format(new Date(p.startsAt));
}

// ----------------------------------------------------------------------------- regra "leve 2"

export type PromoLineInput = { key: number; unitPriceCents: number; quantity: number };

export type BundleResult = {
  /** Total de peças no carrinho (unidade por unidade). */
  units: number;
  /** Peças que ganharam o desconto. */
  discountedUnits: number;
  discountCents: number;
  /** Por linha do carrinho (chave = variantId): peças com desconto e quanto. */
  byLine: Record<number, { units: number; discountCents: number }>;
};

/**
 * "A cada N peças, a de menor valor sai com X% OFF": as ⌊peças/N⌋ unidades mais baratas do carrinho ganham o
 * desconto (empate de preço: a que veio antes no carrinho). Desconto por peça arredondado ao centavo.
 */
export function bundleDiscount(lines: readonly PromoLineInput[], rule: BundleRule | null): BundleResult {
  const units: { key: number; price: number; order: number }[] = [];
  lines.forEach((l, order) => {
    for (let q = 0; q < Math.max(0, Math.floor(l.quantity)); q++) units.push({ key: l.key, price: l.unitPriceCents, order });
  });
  const res: BundleResult = { units: units.length, discountedUnits: 0, discountCents: 0, byLine: {} };
  if (!rule || rule.every < 2 || rule.percentOff <= 0) return res;
  const k = Math.floor(units.length / rule.every);
  const cheapest = [...units].sort((a, b) => a.price - b.price || a.order - b.order).slice(0, k);
  for (const u of cheapest) {
    const off = Math.round((u.price * rule.percentOff) / 100);
    res.discountCents += off;
    res.discountedUnits += 1;
    const cur = res.byLine[u.key] ?? { units: 0, discountCents: 0 };
    res.byLine[u.key] = { units: cur.units + 1, discountCents: cur.discountCents + off };
  }
  return res;
}

/** Quantas peças faltam para o próximo desconto da regra (0 = carrinho fechado em múltiplos de N ou vazio). */
export function bundleMissing(units: number, rule: BundleRule | null): number {
  if (!rule || units <= 0) return 0;
  const r = units % rule.every;
  return r === 0 ? 0 : rule.every - r;
}

// ----------------------------------------------------------------------------- resumo do carrinho

export type QuoteCoupon = { code: string; label: string; discountCents: number; freeShipping: boolean };

export type CartQuote = {
  promo: PromoPhase | null;
  subtotalCents: number;
  bundle: BundleResult;
  /** Desconto da regra aplicado (0 se não há regra, se o carrinho não fecha N peças ou se o cupom foi melhor). */
  bundleCents: number;
  /** Cupom aplicado (null se não há ou se a regra foi melhor). */
  coupon: QuoteCoupon | null;
  couponCents: number;
  /** Cupom informado, mas a regra deu mais desconto (não acumulam). */
  couponDropped: boolean;
  /** A regra valeria, mas o cupom deu mais desconto (não acumulam). */
  bundleDropped: boolean;
  discountCents: number;
  /** Produtos depois dos descontos (sem frete): o que vai para o link e para o pedido. */
  itemsCents: number;
  freeShippingCoupon: boolean;
  pixPercent: number;
  /** Produtos no Pix (o desconto do Pix nunca pega o frete). */
  pixItemsCents: number;
};

/**
 * Resumo do carrinho com a promoção da fase: o mesmo cálculo roda no navegador (o que o cliente vê) e no servidor
 * (o que é cobrado). `coupon` vem validado pelo servidor; `pixPercent` já é o efetivo (0 sem desconto no Pix).
 */
export function quoteCart(input: { lines: readonly PromoLineInput[]; promo: PromoPhase | null; coupon?: QuoteCoupon | null; pixPercent: number }): CartQuote {
  const subtotalCents = input.lines.reduce((s, l) => s + l.unitPriceCents * Math.max(0, Math.floor(l.quantity)), 0);
  const bundle = bundleDiscount(input.lines, input.promo?.bundle ?? null);
  let bundleCents = bundle.discountCents;
  let coupon = input.coupon ?? null;
  let couponDropped = false;
  let bundleDropped = false;
  if (coupon && bundleCents > 0) {
    // não acumulam: vale o maior desconto para o cliente (empate: a regra)
    if (coupon.discountCents > bundleCents) {
      bundleDropped = true;
      bundleCents = 0;
    } else {
      couponDropped = true;
      coupon = null;
    }
  }
  const couponCents = coupon && !coupon.freeShipping ? Math.max(0, Math.min(coupon.discountCents, subtotalCents - bundleCents)) : 0;
  const discountCents = bundleCents + couponCents;
  const itemsCents = subtotalCents - discountCents;
  const pixPercent = Math.max(0, input.pixPercent);
  return {
    promo: input.promo,
    subtotalCents,
    bundle,
    bundleCents,
    coupon,
    couponCents,
    couponDropped,
    bundleDropped,
    discountCents,
    itemsCents,
    freeShippingCoupon: Boolean(coupon?.freeShipping),
    pixPercent,
    pixItemsCents: pixPrice(itemsCents, pixPercent),
  };
}

// ----------------------------------------------------------------------------- pedido (painel, e-mails, página do pedido)

/** Nome da promoção gravada no pedido (orders.promo). */
export function promoOrderLabel(id: string): string {
  return promoById(id)?.label ?? id;
}

/** Rótulo da linha de desconto do pedido: "Leve 2", "Cupom MEMBRO10" ou "Desconto". */
export function orderDiscountLabel(o: { promo?: string | null; couponCode?: string | null }): string {
  if (o.promo) return promoOrderLabel(o.promo);
  if (o.couponCode) return `Cupom ${o.couponCode}`;
  return "Desconto";
}

/** Resumo das fases para o painel (ex.: "Black Lento prorrogada até 10/12 (Pix 20%) · Leve 2 a partir de 11/12 (Pix 10%)"). */
export function promoScheduleText(): string {
  return PROMO_PHASES.map((p) => {
    const from = promoFirstDay(p);
    const to = promoLastDay(p);
    const when = from && to ? `de ${from} a ${to}` : to ? `até ${to}` : from ? `a partir de ${from}` : "sem data";
    return `${p.label} ${when} (Pix ${p.pixDiscountPercent}%${p.bundle ? `, a cada ${p.bundle.every} peças a de menor valor com ${p.bundle.percentOff}% OFF` : ""})`;
  }).join(" · ");
}

// ----------------------------------------------------------------------------- brinde

/**
 * Brinde por quantidade (aprovado pelo dono em 09/12/2026): a partir de 3 camisetas no pedido, a Ecobag Sabadin vai
 * junto, de graça, no mesmo pacote da YouDraw. Fica fora das contas (Leve 2, cupom, Pix e link de pagamento).
 * Para desligar, troque por null.
 */
export const GIFT: { minUnits: number; ydSku: string; title: string; image: string } | null = {
  minUnits: 3,
  ydSku: "r9GciK7y",
  title: "Ecobag Sabadin",
  image: "/products/eco/ecobag-sabadin-1.webp",
};

/** Peças que contam para o brinde: só camisetas (pelo título do produto). */
export function giftUnits(lines: readonly { title: string; quantity: number }[]): number {
  return lines.reduce((n, l) => n + (/^camiseta/i.test(l.title.trim()) ? l.quantity : 0), 0);
}

/** Quantas camisetas faltam para o brinde (0 = já ganhou ou não há brinde). */
export function giftMissing(units: number): number {
  return GIFT ? Math.max(0, GIFT.minUnits - units) : 0;
}
