/**
 * Promoções da loja: fonte única de verdade, usada no servidor (total do pedido, link da InfinitePay, registro no
 * pedido) e no navegador (faixa do topo, banner, preços, carrinho e checkout). Sem dependência de servidor.
 *
 * Fuso: America/Sao_Paulo (UTC−3 o ano todo, sem horário de verão). A troca de fase acontece sozinha na hora certa:
 * o navegador decide pela hora atual (corrigida pela hora do servidor quando ele responde), o servidor decide na
 * hora do pedido, e o cache da vitrine vence na virada (src/lib/promo-server.ts + /api/cron/promo).
 *
 * Fases aprovadas pelo dono em 06/12/2026 ("pode aplicar a promoção B e depois A") e em 11/12/2026 (progressivo):
 * - B, Black Lento prorrogada: até 10/12/2026 23:59:59. Pix 20% OFF, frete grátis (regra do painel, como antes).
 * - A, Leve 2: de 11/12/2026 00:00 a 14/12/2026 23:59:59. A cada 2 peças no carrinho, a de menor valor sai com 30% OFF
 *   (conta peça por peça, ecobag inclusive: 2 → 1 com desconto, 3 → 1, 4 → 2; as ⌊n/2⌋ peças mais baratas). Pix 10%
 *   OFF sobre o subtotal já com o desconto. Frete grátis continua.
 * - Desconto progressivo (fim de ano): de 15/12/2026 00:00 a 31/12/2026 23:59:59. Sobre as camisetas do carrinho
 *   (cada uma, arredondado ao centavo): 2 peças 15% OFF, 3 peças 20% OFF (a ecobag de brinde do GIFT entra a partir de
 *   3 camisetas), 4 ou mais 25% OFF. Ecobag não conta nem ganha o desconto. Pix 10% OFF sobre o valor já com o
 *   desconto, como no Leve 2.
 * - Depois de 31/12: sem fase. Valem o Pix e as faixas do painel e os banners do banco; o brinde (GIFT) continua.
 * Cupom NÃO acumula com a regra da fase: vale o maior desconto para o cliente (empate: a regra), e a tela explica qual
 * foi usado.
 */
import { contaNaPressa, PRESSA } from "./pressa";
import type { Banner } from "@/db/schema";
import { pixPrice } from "./format";
import { isSaleSlug } from "./sale";

export type PromoId = "black-prorrogada" | "leve2" | "progressivo";

type RuleScope = {
  /** Só camisetas contam e ganham o desconto (a ecobag fica fora). Sem isso, conta toda peça do carrinho. */
  onlyShirts?: boolean;
};

/** "A cada `every` peças, a de menor valor sai com `percentOff`% OFF" (Leve 2). */
export type EveryRule = RuleScope & { kind: "every"; every: number; percentOff: number };

/** Faixa do desconto progressivo: a partir de `min` peças, `percent`% OFF. */
export type BundleTier = { min: number; percent: number };

/** Desconto progressivo: vale a maior faixa alcançada, em % sobre o subtotal das peças que contam. */
export type TiersRule = RuleScope & { kind: "tiers"; tiers: readonly BundleTier[] };

/** Regra de desconto da fase. */
export type BundleRule = EveryRule | TiersRule;

/**
 * 1º slide do carrossel da home durante a fase (mesmo formato dos banners do painel). Artes v2 (aprovadas pelo dono em
 * 09/12/2026) em design/banners/v2/folha.js: banner-1 Black → hero-1-black-v2-*, banner-2 Leve 2 → hero-1-leve2-v2-*,
 * Desconto progressivo → hero-1-unica-pressa-* (design/banners/v4/folha.js, últimos dias; antes, hero-1-progressivo-v3-*).
 * Os slides 2 (Plano de Sábado) e 3 (Run Club) vêm do banco (scripts/migrate.mjs, applyHeroV2).
 */
export type PromoSlide = Pick<Banner, "id" | "eyebrow" | "title" | "subtitle" | "ctaLabel" | "href" | "imageDesktop" | "imageMobile" | "bgColor" | "textColor"> & {
  /** Contador ao vivo escrito por cima da arte (hero.tsx) até este instante (ms). */
  countdownTo?: number;
};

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
  /** Regra de desconto da fase (leve N ou faixas). null = sem regra. */
  bundle: BundleRule | null;
  slide: PromoSlide;
};

/** Fim da Black Lento prorrogada (10/12/2026 23:59:59) = início do Leve 2 (11/12/2026 00:00), horário de Brasília. */
export const BLACK_PRORROGADA_END = Date.parse("2026-12-11T00:00:00-03:00");
export const LEVE2_START = BLACK_PRORROGADA_END;
/** Fim do Leve 2 (14/12/2026 23:59:59) = início do desconto progressivo (15/12/2026 00:00), horário de Brasília. */
export const PROGRESSIVO_START = Date.parse("2026-12-15T00:00:00-03:00");
export const LEVE2_END = PROGRESSIVO_START;
/** Fim do desconto progressivo: 31/12/2026 23:59:59 (fim exclusivo = 01/01/2027 00:00). Depois, sem fase. */
export const PROGRESSIVO_END = Date.parse("2027-01-01T00:00:00-03:00");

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
    endsAt: LEVE2_END,
    pixDiscountPercent: 10,
    bundle: { kind: "every", every: 2, percentOff: 30 },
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
  {
    id: "progressivo",
    label: "Desconto progressivo",
    startsAt: PROGRESSIVO_START,
    endsAt: PROGRESSIVO_END,
    pixDiscountPercent: 10,
    bundle: {
      kind: "tiers",
      tiers: [
        { min: 2, percent: 15 },
        { min: 3, percent: 20 },
        { min: 4, percent: 25 },
      ],
      onlyShirts: true,
    },
    slide: {
      id: -3,
      eyebrow: "Desconto progressivo",
      title:
        "A única pressa do ano. Desconto progressivo até 31/12, às 23h59: 2 peças 15% off, 3 peças 20% off, 4 ou mais 25% off. A partir de 3 peças, ecobag de brinde. Três camisetas de costas, em degraus: Manga Rosa Botânica, Torra Lenta e Running Late Club",
      subtitle: "Frete grátis pra todo o Brasil",
      ctaLabel: "Montar meu kit",
      href: "/produtos",
      imageDesktop: "/banners/hero-1-unica-pressa-desktop.jpg",
      imageMobile: "/banners/hero-1-unica-pressa-mobile.jpg",
      bgColor: "#C4252F",
      textColor: "#F1E9D8",
      countdownTo: PROGRESSIVO_END,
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

// ----------------------------------------------------------------------------- regra da fase (leve N ou faixas)

/** Peça de roupa pelo título ("Camiseta …", "Moletom …", "Baby Look …"): o que conta para o brinde e para as regras só de
 * camisetas. A ecobag fica fora. */
export function isShirt(title: string): boolean {
  return /^(camiseta|moletom|baby look)/i.test(title.trim());
}

/**
 * Linha do carrinho para as contas. `title`: título do produto (decide se a peça conta nas regras só de camisetas).
 * `slug`: endereço do produto; peça SALE (src/lib/sale.ts) fica fora de toda regra de fase, do brinde e do cupom que soma.
 */
export type PromoLineInput = { key: number; unitPriceCents: number; quantity: number; title: string; slug?: string };

/** Peça SALE: preço já reduzido, fica fora do desconto progressivo (e de qualquer regra de fase). */
export function isSaleLine(l: { slug?: string | null }): boolean {
  return isSaleSlug(l.slug);
}

export type BundleResult = {
  /** Peças que contam para a regra, unidade por unidade (nas regras só de camisetas, só as camisetas). */
  units: number;
  /** Peças que não contam (ex.: ecobag no desconto progressivo). */
  excludedUnits: number;
  /** Peças que ganharam o desconto. */
  discountedUnits: number;
  /** % da regra aplicado (0 = sem desconto). */
  percent: number;
  discountCents: number;
  /** Por linha do carrinho (chave = variantId): peças com desconto e quanto. */
  byLine: Record<number, { units: number; discountCents: number }>;
};

/** Maior faixa alcançada com `units` peças (null = nenhuma). */
export function tierFor(units: number, rule: TiersRule): BundleTier | null {
  let best: BundleTier | null = null;
  for (const t of rule.tiers) if (units >= t.min && (!best || t.min > best.min)) best = t;
  return best;
}

/** Próxima faixa depois de `units` peças (null = já está na última). */
export function nextTier(units: number, rule: TiersRule): BundleTier | null {
  let next: BundleTier | null = null;
  for (const t of rule.tiers) if (t.min > units && (!next || t.min < next.min)) next = t;
  return next;
}

/**
 * Desconto da regra da fase. Desconto por peça arredondado ao centavo (peças iguais saem com o mesmo preço).
 * - Leve N ("every"): as ⌊peças/N⌋ unidades mais baratas ganham o desconto (empate de preço: a que veio antes no
 *   carrinho).
 * - Faixas ("tiers"): todas as peças que contam ganham o % da maior faixa alcançada (= o % sobre o subtotal delas, a
 *   menos do arredondamento por peça).
 */
export function bundleDiscount(lines: readonly PromoLineInput[], rule: BundleRule | null): BundleResult {
  const all = lines.map((l, order) => ({
    key: l.key,
    price: l.unitPriceCents,
    qty: Math.max(0, Math.floor(l.quantity)),
    order,
    // SALE nunca conta (nem na regra que conta toda peça); nas regras só de camisetas, só as camisetas
    counts: !isSaleLine(l) && (!rule?.onlyShirts || isShirt(l.title)),
  }));
  const counted = all.filter((l) => l.counts && l.qty > 0);
  const res: BundleResult = {
    units: counted.reduce((n, l) => n + l.qty, 0),
    excludedUnits: all.reduce((n, l) => n + (l.counts ? 0 : l.qty), 0),
    discountedUnits: 0,
    percent: 0,
    discountCents: 0,
    byLine: {},
  };
  const give = (key: number, units: number, off: number) => {
    const cur = res.byLine[key] ?? { units: 0, discountCents: 0 };
    res.byLine[key] = { units: cur.units + units, discountCents: cur.discountCents + off };
    res.discountedUnits += units;
    res.discountCents += off;
  };
  if (!rule) return res;

  if (rule.kind === "every") {
    if (rule.every < 2 || rule.percentOff <= 0) return res;
    const units = counted.flatMap((l) => Array.from({ length: l.qty }, () => l));
    const k = Math.floor(units.length / rule.every);
    const cheapest = [...units].sort((a, b) => a.price - b.price || a.order - b.order).slice(0, k);
    for (const u of cheapest) give(u.key, 1, Math.round((u.price * rule.percentOff) / 100));
    if (k > 0) res.percent = rule.percentOff;
    return res;
  }

  const tier = tierFor(res.units, rule);
  if (!tier || tier.percent <= 0) return res;
  res.percent = tier.percent;
  for (const l of counted) give(l.key, l.qty, Math.round((l.price * tier.percent) / 100) * l.qty);
  return res;
}

/**
 * Quantas peças faltam para o próximo desconto da regra. Leve N: 0 = carrinho fechado em múltiplos de N ou vazio.
 * Faixas: 0 = já está na última faixa.
 */
export function bundleMissing(units: number, rule: BundleRule | null): number {
  if (!rule) return 0;
  const n = Math.max(0, units);
  if (rule.kind === "tiers") {
    const next = nextTier(n, rule);
    return next ? next.min - n : 0;
  }
  if (n === 0) return 0;
  const r = n % rule.every;
  return r === 0 ? 0 : rule.every - r;
}

export type TierStep = {
  min: number;
  percent: number;
  /** "2 peças" ou, na última, "4 ou mais". */
  name: string;
  /** Faixa em que o brinde (GIFT) entra. */
  gift: boolean;
};

/** Faixas para a tela, da menor para a maior. */
export function tierSteps(rule: TiersRule): TierStep[] {
  const tiers = [...rule.tiers].sort((a, b) => a.min - b.min);
  return tiers.map((t, i) => ({
    min: t.min,
    percent: t.percent,
    name: i === tiers.length - 1 && i > 0 ? `${t.min} ou mais` : `${t.min} ${t.min === 1 ? "peça" : "peças"}`,
    // o brinde conta camisetas: só entra na faixa quando a regra também conta só camisetas
    gift: Boolean(GIFT && rule.onlyShirts && t.min === GIFT.minUnits),
  }));
}

/** Faixas numa linha: "2 peças 15% · 3 peças 20% + ecobag · 4 ou mais 25%" (`long`: com OFF e "ecobag de brinde"). */
export function tiersText(rule: TiersRule, long = false): string {
  return tierSteps(rule)
    .map((s) => `${s.name} ${s.percent}%${long ? " OFF" : ""}${s.gift ? (long ? " + ecobag de brinde" : " + ecobag") : ""}`)
    .join(" · ");
}

/** A regra por extenso (painel, e-mails): "a cada 2 peças, a de menor valor sai com 30% OFF" ou as faixas. */
export function bundleRuleText(rule: BundleRule): string {
  if (rule.kind === "every") return `a cada ${rule.every} peças, a de menor valor sai com ${rule.percentOff}% OFF`;
  return `${tiersText(rule, true)}${rule.onlyShirts ? ", só camisetas" : ""}`;
}

/** A regra já fala do brinde (as faixas mostram "+ ecobag"): o aviso "faltam N camisetas" do brinde fica redundante. */
export function bundleShowsGift(rule: BundleRule | null | undefined): boolean {
  return rule?.kind === "tiers" && tierSteps(rule).some((s) => s.gift);
}

/**
 * Textos do painel que prometem desconto por quantidade ("Até 25% OFF levando mais") só valem enquanto a fase dá esse
 * desconto. Sem a regra, o item sai da tela sozinho, na mesma virada em que o carrinho para de dar o desconto.
 */
export function textFitsPromo(text: string, promo: Pick<PromoPhase, "bundle"> | null | undefined): boolean {
  if (promo?.bundle) return true;
  return !(/progressiv/i.test(text) || (/%/.test(text) && /levando|pe[çc]as?\b/i.test(text)));
}

// ----------------------------------------------------------------------------- resumo do carrinho

/**
 * `stack`: cupom de membro (ex.: CLUBE10) que SOMA com a regra da fase: `percent`% sobre o preço de lista das camisetas,
 * só em pedidos de até `maxUnits` camisetas. Com mais camisetas que isso o cupom não vale (a faixa da fase e a ecobag
 * já são o presente). Sem `stack`, vale o maior entre cupom e regra.
 */
export type QuoteCoupon = { code: string; label: string; discountCents: number; freeShipping: boolean; stack?: { percent: number; maxUnits: number } };

export type CartQuote = {
  promo: PromoPhase | null;
  subtotalCents: number;
  bundle: BundleResult;
  /** Desconto da regra aplicado (0 se não há regra, se o carrinho não chega ao mínimo de peças ou se o cupom foi melhor). */
  bundleCents: number;
  /** Cupom aplicado (null se não há ou se a regra foi melhor). */
  coupon: QuoteCoupon | null;
  couponCents: number;
  /** Cupom informado, mas a regra deu mais desconto (não acumulam). */
  couponDropped: boolean;
  /** A regra valeria, mas o cupom deu mais desconto (não acumulam). */
  bundleDropped: boolean;
  /** Cupom de membro (soma com a fase) não vale: o pedido tem mais camisetas que o limite dele. */
  stackLimit: boolean;
  /** Desconto com pressa aplicado (src/lib/pressa.ts) e em quantas camisetas. Não soma com a regra nem com cupom: vale o maior. */
  pressaCents: number;
  pressaUnits: number;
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
export function quoteCart(input: { lines: readonly PromoLineInput[]; promo: PromoPhase | null; coupon?: QuoteCoupon | null; pixPercent: number; pressaUnitCents?: number }): CartQuote {
  const subtotalCents = input.lines.reduce((s, l) => s + l.unitPriceCents * Math.max(0, Math.floor(l.quantity)), 0);
  const bundle = bundleDiscount(input.lines, input.promo?.bundle ?? null);
  let bundleCents = bundle.discountCents;
  let coupon = input.coupon ?? null;
  let couponDropped = false;
  let bundleDropped = false;
  let stackLimit = false;
  let stackCents = 0;
  if (coupon?.stack) {
    const shirts = input.lines.filter((l) => isShirt(l.title) && !isSaleLine(l));
    const shirtUnits = shirts.reduce((s, l) => s + Math.max(0, Math.floor(l.quantity)), 0);
    if (shirtUnits < 1 || shirtUnits > coupon.stack.maxUnits) {
      stackLimit = true;
      coupon = null;
    } else {
      stackCents = shirts.reduce((s, l) => s + Math.round((l.unitPriceCents * coupon!.stack!.percent) / 100) * Math.max(0, Math.floor(l.quantity)), 0);
    }
  } else if (coupon && bundleCents > 0) {
    // não acumulam: vale o maior desconto para o cliente (empate: a regra)
    if (coupon.discountCents > bundleCents) {
      bundleDropped = true;
      bundleCents = 0;
    } else {
      couponDropped = true;
      coupon = null;
    }
  }
  let couponCents = coupon?.stack
    ? Math.max(0, Math.min(stackCents, subtotalCents - bundleCents))
    : coupon && !coupon.freeShipping
      ? Math.max(0, Math.min(coupon.discountCents, subtotalCents - bundleCents))
      : 0;
  const naPressa = (input.pressaUnitCents ?? 0) > 0 ? input.lines.filter(contaNaPressa) : [];
  const pressaUnits = naPressa.reduce((n, l) => n + Math.max(0, Math.floor(l.quantity)), 0);
  let pressaCents = naPressa.reduce((s, l) => s + Math.min(input.pressaUnitCents ?? 0, l.unitPriceCents) * Math.max(0, Math.floor(l.quantity)), 0);
  if (pressaCents > 0 && bundleCents + couponCents > pressaCents) pressaCents = 0;
  else if (pressaCents > 0) {
    if (bundleCents > 0) bundleDropped = true;
    bundleCents = 0;
    if (coupon && !coupon.freeShipping) {
      couponDropped = true;
      coupon = null;
    }
    couponCents = 0;
  }
  const discountCents = bundleCents + couponCents + pressaCents;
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
    stackLimit,
    pressaCents,
    pressaUnits,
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
  return id === PRESSA.id ? PRESSA.label : (promoById(id)?.label ?? id);
}

/** Rótulo da linha de desconto do pedido: "Leve 2", "Cupom MEMBRO10" ou "Desconto". */
export function orderDiscountLabel(o: { promo?: string | null; couponCode?: string | null }): string {
  if (o.promo) return promoOrderLabel(o.promo);
  if (o.couponCode) return `Cupom ${o.couponCode}`;
  return "Desconto";
}

/** Resumo das fases para o painel (ex.: "Black Lento prorrogada até 10/12 (Pix 20%) · Leve 2 de 11/12 a 14/12 (Pix 10%, …)"). */
export function promoScheduleText(): string {
  return PROMO_PHASES.map((p) => {
    const from = promoFirstDay(p);
    const to = promoLastDay(p);
    const when = from && to ? `de ${from} a ${to}` : to ? `até ${to}` : from ? `a partir de ${from}` : "sem data";
    return `${p.label} ${when} (Pix ${p.pixDiscountPercent}%${p.bundle ? `, ${bundleRuleText(p.bundle)}` : ""})`;
  }).join(" · ");
}

// ----------------------------------------------------------------------------- brinde

/**
 * Brinde por quantidade (aprovado pelo dono em 09/12/2026): a partir de 3 camisetas no pedido, a Ecobag Sabadin vai
 * junto, de graça, no mesmo pedido da YouDraw (costuma sair em outro pacote). Vale em qualquer fase (no desconto progressivo, é o "+ ecobag" da faixa
 * de 3 peças). Fica fora das contas (regra da fase, cupom, Pix e link de pagamento). ENCERRADO pelo dono em 01/01/2027.
 * Para religar: { minUnits: 3, ydSku: "r9GciK7y", title: "Ecobag Sabadin", image: "/products/eco/v2/ecobag-sabadin-1-frente.webp" }.
 */
export const GIFT = null as { minUnits: number; ydSku: string; title: string; image: string } | null;

/** Peças que contam para o brinde: só camisetas (pelo título do produto), fora as SALE. */
export function giftUnits(lines: readonly { title: string; quantity: number; slug?: string | null }[]): number {
  return lines.reduce((n, l) => n + (isShirt(l.title) && !isSaleLine(l) ? l.quantity : 0), 0);
}

/** Quantas camisetas faltam para o brinde (0 = já ganhou ou não há brinde). */
export function giftMissing(units: number): number {
  return GIFT ? Math.max(0, GIFT.minUnits - units) : 0;
}

/** Ecobag que pode ir de brinde (src/lib/catalog.ts, getGiftOptions): ativa, fora da SALE, com SKU da YouDraw e estoque. */
export type GiftOption = { variantId: number; productId: number; slug: string; title: string; image: string | null; ydSku: string };

/**
 * Brinde do carrinho (24/12, o dono quer que a pessoa escolha a ecobag): null sem direito (menos de GIFT.minUnits camisetas
 * que contam) ou sem ecobag disponível; com direito, a escolhida se ela está entre as opções, senão a padrão (a do GIFT, se
 * disponível, ou a primeira). Mesma regra no navegador e no servidor (createOrderAction).
 */
export function resolveGift(
  lines: readonly { title: string; quantity: number; slug?: string | null }[],
  options: readonly GiftOption[],
  chosenVariantId: number | null | undefined,
): GiftOption | null {
  if (!GIFT || !options.length || giftUnits(lines) < GIFT.minUnits) return null;
  const escolhida = chosenVariantId ? options.find((o) => o.variantId === chosenVariantId) : undefined;
  return escolhida ?? options.find((o) => o.ydSku === GIFT.ydSku) ?? options[0];
}
