// Conferência das contas da promoção (src/lib/promo.ts), as mesmas do navegador e do servidor.
// Uso: npm run test:promo   (sai com erro se alguma conta não bater)
import { strict as assert } from "node:assert";
import { installmentsFor, priceLines, resolvePricing, type PricingConfig } from "../src/components/store/pricing";
import { formatBRL } from "../src/lib/format";
import {
  LEVE2_START,
  PROGRESSIVO_END,
  PROGRESSIVO_START,
  bundleMissing,
  bundleRuleText,
  GIFT,
  giftUnits,
  resolveGift,
  type GiftOption,
  nextPromoChange,
  promoAt,
  promoFirstDay,
  promoLastDay,
  promoScheduleText,
  quoteCart,
  tiersText,
  type PromoLineInput,
  type QuoteCoupon,
  type TiersRule,
} from "../src/lib/promo";

const at = (iso: string) => Date.parse(iso);
const CLASSIC = 11990;
const TEXTURE = 18625;
const ECOBAG = 6990;
const CAM = "Camiseta Plano de Sábado — Oversized Classic";
const ECO = "Ecobag Sabadin — Lento Run Club";
const line = (key: number, unitPriceCents: number, quantity = 1, title = CAM): PromoLineInput => ({ key, unitPriceCents, quantity, title });
const eco = (key: number, quantity = 1) => line(key, ECOBAG, quantity, ECO);
let n = 0;
/** `money`: mostra o valor em reais no relatório. */
function check(name: string, got: unknown, want: unknown, money = false) {
  assert.deepEqual(got, want, `${name}: veio ${JSON.stringify(got)}, esperado ${JSON.stringify(want)}`);
  n++;
  console.log(`ok  ${name}: ${money && typeof got === "number" ? formatBRL(got) : JSON.stringify(got)}`);
}

// --- fases e virada (horário de Brasília)
const B = promoAt(at("2026-12-06T12:00:00-03:00"));
const A = promoAt(at("2026-12-11T00:00:00-03:00"));
const P = promoAt(at("2026-12-15T12:00:00-03:00"));
check("06/12 12:00 → Black prorrogada", B?.id, "black-prorrogada");
check("10/12 23:59:59 → Black prorrogada", promoAt(at("2026-12-10T23:59:59.999-03:00"))?.id, "black-prorrogada");
check("11/12 00:00 → Leve 2", A?.id, "leve2");
check("14/12 23:59:59 → Leve 2", promoAt(at("2026-12-14T23:59:59.999-03:00"))?.id, "leve2");
check("15/12 00:00 → Desconto progressivo", promoAt(PROGRESSIVO_START)?.id, "progressivo");
check("31/12 23:59:59 → Desconto progressivo", promoAt(at("2026-12-31T23:59:59.999-03:00"))?.id, "progressivo");
check("01/01 00:00 → sem fase", promoAt(at("2027-01-01T00:00:00-03:00")), null);
check("virada Black → Leve 2 = 11/12 03:00 UTC", new Date(LEVE2_START).toISOString(), "2026-12-11T03:00:00.000Z");
check("virada Leve 2 → progressivo = 15/12 03:00 UTC", new Date(PROGRESSIVO_START).toISOString(), "2026-12-15T03:00:00.000Z");
check("fim do progressivo = 01/01 03:00 UTC", new Date(PROGRESSIVO_END).toISOString(), "2027-01-01T03:00:00.000Z");
check("próxima virada a partir de 06/12", nextPromoChange(at("2026-12-06T12:00:00-03:00")), LEVE2_START);
check("próxima virada a partir de 11/12", nextPromoChange(LEVE2_START), PROGRESSIVO_START);
check("próxima virada a partir de 15/12", nextPromoChange(PROGRESSIVO_START), PROGRESSIVO_END);
check("sem virada depois de 01/01", nextPromoChange(PROGRESSIVO_END), null);
check("Pix Black / Leve 2 / progressivo", [B?.pixDiscountPercent, A?.pixDiscountPercent, P?.pixDiscountPercent], [20, 10, 10]);
check("datas do Leve 2 e do progressivo", [promoFirstDay(A!), promoLastDay(A!), promoFirstDay(P!), promoLastDay(P!)], ["11/12", "14/12", "15/12", "31/12"]);
check("faixas do progressivo (texto da faixa)", tiersText(P!.bundle as TiersRule), "2 peças 15% · 3 peças 20% · 4 ou mais 25%");
check("regra do Leve 2 por extenso", bundleRuleText(A!.bundle!), "a cada 2 peças, a de menor valor sai com 30% OFF");
check("painel: programação com o progressivo", promoScheduleText().includes("Desconto progressivo de 15/12 a 31/12 (Pix 10%, 2 peças 15% OFF"), true);

// --- Fase B: 1 Classic no Pix = R$ 95,92
const b1 = quoteCart({ lines: [line(1, CLASSIC)], promo: B, pixPercent: B!.pixDiscountPercent });
check("B: 1 Classic no Pix", b1.pixItemsCents, 9592, true);
check("B: 1 Classic no cartão", b1.itemsCents, CLASSIC, true);
check("B: 2 Classic sem Leve 2", quoteCart({ lines: [line(1, CLASSIC, 2)], promo: B, pixPercent: 20 }).bundleCents, 0);

// --- Fase A (Leve 2), sem mudança
const a2 = quoteCart({ lines: [line(1, CLASSIC, 2)], promo: A, pixPercent: A!.pixDiscountPercent });
check("A: Leve 2 em 2 Classic (30% de 119,90)", a2.bundleCents, 3597, true);
check("A: 2 Classic no cartão = 119,90 + 83,93", a2.itemsCents, 20383, true);
check("A: 2 Classic no Pix = (119,90 + 83,93) × 0,9", a2.pixItemsCents, 18345, true);

const a2b = quoteCart({ lines: [line(7, TEXTURE), line(1, CLASSIC)], promo: A, pixPercent: 10 });
check("A: Texture + Classic → desconto na Classic", a2b.bundle.byLine[1], { units: 1, discountCents: 3597 });
check("A: Texture + Classic no Pix = (186,25 + 83,93) × 0,9", a2b.pixItemsCents, 24316, true);

const a3 = quoteCart({ lines: [line(1, CLASSIC, 3)], promo: A, pixPercent: 10 });
check("A: 3 Classic no cartão = 119,90 × 2 + 83,93", a3.itemsCents, 32373, true);
check("A: 3 Classic → 1 peça com desconto", a3.bundle.discountedUnits, 1);

const a4 = quoteCart({ lines: [line(7, TEXTURE, 2), line(1, CLASSIC), line(2, CLASSIC)], promo: A, pixPercent: 10 });
check("A: 4 peças → 2 com desconto (as 2 mais baratas)", [a4.bundle.discountedUnits, a4.bundleCents], [2, 7194]);

const a1 = quoteCart({ lines: [line(1, CLASSIC)], promo: A, pixPercent: 10 });
check("A: 1 peça → sem desconto, Pix 10%", [a1.bundleCents, a1.pixItemsCents], [0, 10791]);
const aEco = quoteCart({ lines: [line(1, CLASSIC), eco(9)], promo: A, pixPercent: 10 });
check("A: Classic + ecobag → o Leve 2 conta a ecobag (como hoje): 30% nela", [aEco.bundle.units, aEco.bundle.byLine[9]], [2, { units: 1, discountCents: 2097 }]);

// --- cupom não acumula com o Leve 2: vale o maior desconto
const pct = (p: number, subtotal: number, code = `CUPOM${p}`): QuoteCoupon => ({ code, label: `${p}% OFF`, discountCents: Math.round((subtotal * p) / 100), freeShipping: false });
const c1 = quoteCart({ lines: [line(1, CLASSIC, 2)], promo: A, coupon: pct(10, 2 * CLASSIC), pixPercent: 10 });
check("A: 2 Classic + cupom 10% → vale o Leve 2", [c1.bundleCents, c1.couponCents, c1.couponDropped], [3597, 0, true]);
const c2 = quoteCart({ lines: [line(7, TEXTURE, 2), line(1, CLASSIC)], promo: A, coupon: pct(10, 2 * TEXTURE + CLASSIC), pixPercent: 10 });
check("A: 2 Texture + Classic + cupom 10% → vale o cupom", [c2.bundleCents, c2.couponCents, c2.bundleDropped], [0, 4924, true]);
const c3 = quoteCart({ lines: [line(1, CLASSIC)], promo: A, coupon: pct(10, CLASSIC), pixPercent: 10 });
check("A: 1 Classic + cupom 10% → cupom (sem Leve 2)", [c3.couponCents, c3.couponDropped], [1199, false]);
const c4 = quoteCart({ lines: [line(1, CLASSIC)], promo: B, coupon: pct(10, CLASSIC), pixPercent: 20 });
check("B: cupom continua valendo com o Pix 20%", [c4.couponCents, c4.pixItemsCents], [1199, 8633]);

// --- Desconto progressivo (15/12 a 31/12): sobre o subtotal das camisetas
const q = (lines: PromoLineInput[], coupon: QuoteCoupon | null = null, promo = P) => quoteCart({ lines, promo, coupon, pixPercent: promo?.pixDiscountPercent ?? 10 });
const p1 = q([line(1, CLASSIC)]);
check("P: 1 peça → sem desconto, Pix 10%", [p1.bundleCents, p1.itemsCents, p1.pixItemsCents], [0, 11990, 10791]);
const p2 = q([line(1, CLASSIC, 2)]);
check("P: 2 Classic → 15% em cada (17,99 × 2)", [p2.bundle.percent, p2.bundleCents], [15, 3598]);
check("P: 2 Classic no cartão = 101,91 × 2", p2.itemsCents, 20382, true);
check("P: 2 Classic no Pix = 203,82 × 0,9", p2.pixItemsCents, 18344, true);
check("P: peças iguais saem com o mesmo preço", [p2.bundle.byLine[1]], [{ units: 2, discountCents: 3598 }]);
const p3 = q([line(1, CLASSIC, 3)]);
check("P: 3 Classic → 20% em cada (23,98 × 3)", [p3.bundle.percent, p3.bundleCents], [20, 7194]);
check("P: 3 Classic no cartão", p3.itemsCents, 28776, true);
check("P: 3 Classic no Pix = 287,76 × 0,9", p3.pixItemsCents, 25898, true);
check("P: 3 Classic contam 3 camisetas", giftUnits([{ title: CAM, quantity: 3 }]) >= 3, true);
const p4 = q([line(1, CLASSIC, 4)]);
check("P: 4 Classic → 25% em cada (29,98 × 4)", [p4.bundle.percent, p4.bundleCents, p4.itemsCents], [25, 11992, 35968]);
check("P: 4 Classic no Pix = 359,68 × 0,9", p4.pixItemsCents, 32371, true);
const p6 = q([line(1, CLASSIC, 4), line(7, TEXTURE, 2)]);
check("P: 6 peças (4 Classic + 2 Texture) → 25% em cada", [p6.bundle.units, p6.bundle.percent, p6.bundleCents], [6, 25, 21304]);
check("P: 6 peças por linha (29,98 × 4 e 46,56 × 2)", [p6.bundle.byLine[1], p6.bundle.byLine[7]], [
  { units: 4, discountCents: 11992 },
  { units: 2, discountCents: 9312 },
]);
check("P: 6 peças no cartão = 852,10 − 213,04", p6.itemsCents, 63906, true);
check("P: 6 peças no Pix = 639,06 × 0,9", p6.pixItemsCents, 57515, true);
const pMix = q([line(7, TEXTURE), line(1, CLASSIC)]);
check("P: Texture + Classic → 15% em cada (27,94 + 17,99)", [pMix.bundleCents, pMix.bundle.byLine[7].discountCents, pMix.bundle.byLine[1].discountCents], [4593, 2794, 1799]);

// ecobag não conta nem ganha o desconto
const pe1 = q([line(1, CLASSIC), eco(9)]);
check("P: Classic + ecobag → 1 peça, sem desconto", [pe1.bundle.units, pe1.bundle.excludedUnits, pe1.bundleCents], [1, 1, 0]);
const pe2 = q([line(1, CLASSIC, 2), eco(9)]);
check("P: 2 Classic + ecobag → 15% só nas camisetas", [pe2.bundle.units, pe2.bundleCents, pe2.bundle.byLine[9]], [2, 3598, undefined]);
check("P: 2 Classic + ecobag no cartão = 239,80 − 35,98 + 69,90", pe2.itemsCents, 27372, true);
const pe3 = q([eco(9, 2), line(1, CLASSIC, 3)]);
check("P: 3 Classic + 2 ecobags → 20% só nas camisetas", [pe3.bundle.units, pe3.bundle.excludedUnits, pe3.bundleCents], [3, 2, 7194]);
check("P: brinde não conta as ecobags (2 Classic + ecobag)", giftUnits([{ title: CAM, quantity: 2 }, { title: ECO, quantity: 1 }]), 2);
const pe0 = q([eco(9, 2)]);
check("P: só ecobags → sem desconto", [pe0.bundle.units, pe0.bundleCents], [0, 0]);

// quantas faltam para a próxima faixa
check("P: faltam (0, 1, 2, 3, 4, 6 peças)", [0, 1, 2, 3, 4, 6].map((u) => bundleMissing(u, P!.bundle)), [2, 1, 1, 1, 0, 0]);
check("A: faltam (1, 2, 3 peças)", [1, 2, 3].map((u) => bundleMissing(u, A!.bundle)), [1, 0, 1]);

// cupom não soma com o progressivo: vale o maior (empate: a regra); o Pix soma por cima
const pc1 = q([line(1, CLASSIC, 2)], pct(10, 2 * CLASSIC));
check("P: 2 Classic + cupom 10% (23,98) → vale o progressivo (35,98)", [pc1.bundleCents, pc1.couponCents, pc1.couponDropped, pc1.bundleDropped], [3598, 0, true, false]);
const pc2 = q([line(1, CLASSIC, 2)], pct(30, 2 * CLASSIC));
check("P: 2 Classic + cupom 30% (71,94) → vale o cupom", [pc2.bundleCents, pc2.couponCents, pc2.couponDropped, pc2.bundleDropped], [0, 7194, false, true]);
check("P: 2 Classic + cupom 30% no Pix = 167,86 × 0,9", pc2.pixItemsCents, 15107, true);
const pc3 = q([line(1, CLASSIC, 2)], { code: "IGUAL", label: "R$ 35,98", discountCents: 3598, freeShipping: false });
check("P: empate (cupom de 35,98) → vale o progressivo", [pc3.bundleCents, pc3.couponCents, pc3.couponDropped], [3598, 0, true]);
const pc4 = q([line(1, CLASSIC, 4)], pct(20, 4 * CLASSIC));
check("P: 4 Classic + cupom 20% → vale o progressivo (25%)", [pc4.bundleCents, pc4.couponCents, pc4.couponDropped], [11992, 0, true]);
const pc5 = q([line(1, CLASSIC)], pct(10, CLASSIC));
check("P: 1 Classic + cupom 10% → cupom (sem regra)", [pc5.bundleCents, pc5.couponCents, pc5.couponDropped], [0, 1199, false]);

// --- viradas: o mesmo carrinho de um lado e do outro da meia-noite
const tres = [line(1, CLASSIC, 3)];
const antes = promoAt(at("2026-12-14T23:59:59.999-03:00"));
const depois = promoAt(PROGRESSIVO_START);
check("14/12 23:59:59 → 3 Classic no Leve 2 (1 peça com 30%)", q(tres, null, antes).bundleCents, 3597, true);
check("15/12 00:00 → 3 Classic no progressivo (20%)", q(tres, null, depois).bundleCents, 7194, true);
const comEco = [line(1, CLASSIC, 2), eco(9)];
check("14/12 → 2 Classic + ecobag no Leve 2 (30% na ecobag)", q(comEco, null, antes).bundleCents, 2097, true);
check("15/12 → 2 Classic + ecobag no progressivo (15% nas camisetas)", q(comEco, null, depois).bundleCents, 3598, true);

const fim = promoAt(at("2026-12-31T23:59:59.999-03:00"));
const ano = promoAt(PROGRESSIVO_END);
const painel: PricingConfig = { pixDiscountPercent: 10, pixEnabled: true, pixInStore: false, installmentsNoInterest: 3, installmentsNoInterestHigh: 6, installmentsHighFromCents: 19900, maxInstallments: 12, freeShippingThresholdCents: 9000 };
check("31/12 23:59:59 → 3 Classic com 20%", q(tres, null, fim).bundleCents, 7194, true);
const q01 = quoteCart({ lines: tres, promo: ano, pixPercent: resolvePricing(painel, ano).pixDiscountPercent });
check("01/01 00:00 → sem regra: 3 Classic sem desconto", [q01.promo, q01.bundleCents, q01.itemsCents], [null, 0, 35970]);
check("01/01 00:00 → Pix do painel (10% em produção)", q01.pixItemsCents, 32373, true);
check("01/01 00:00 → cupom volta a valer sozinho", quoteCart({ lines: tres, promo: ano, coupon: pct(10, 3 * CLASSIC), pixPercent: 10 }).couponCents, 3597, true);
check("01/01 00:00 → a conta de camisetas não muda", giftUnits([{ title: CAM, quantity: 3 }]) >= 3, true);

// Cupom de membro CLUBE10 (17/12/2026): soma com o progressivo, só até 2 camisetas
const M: QuoteCoupon = { code: "CLUBE10", label: "+10% de membro", discountCents: 0, freeShipping: false, stack: { percent: 10, maxUnits: 2 } };
const m1 = q([line(1, CLASSIC)], M);
check("CLUBE10: 1 Classic → 10% (R$ 11,99), sem faixa da fase", [m1.bundleCents, m1.couponCents, m1.itemsCents, m1.stackLimit], [0, 1199, 10791, false]);
const m2 = q([line(1, CLASSIC, 2)], M);
check("CLUBE10: 2 Classic → 15% da fase + 10% (soma 25%)", [m2.bundleCents, m2.couponCents, m2.discountCents, m2.itemsCents], [3598, 2398, 5996, 17984]);
check("CLUBE10: 2 Classic → Pix sobre o valor já com os dois descontos", m2.pixItemsCents, 16186, true);
const m3 = q([line(1, CLASSIC, 3)], M);
check("CLUBE10: 3 Classic → não vale (só a faixa de 20%)", [m3.coupon, m3.couponCents, m3.stackLimit, m3.bundleCents], [null, 0, true, 7194]);
const m4 = q([line(1, CLASSIC, 2), eco(9)], M);
check("CLUBE10: 2 Classic + ecobag paga → ecobag fora do cupom", [m4.couponCents, m4.stackLimit], [2398, false]);
const m5 = q([line(1, CLASSIC, 2)], M, null);
check("CLUBE10: fora de promoção também vale 10%", [m5.bundleCents, m5.couponCents], [0, 2398]);

// --- Aba SALE (20/12/2026, src/lib/sale.ts): moletons com preço reduzido ficam fora do progressivo, do brinde e do CLUBE10
const SALE_E07 = 19990;
const sale = (key: number, quantity = 1): PromoLineInput => ({ key, unitPriceCents: SALE_E07, quantity, title: "Moletom E07 Chess Dept. — Careca", slug: "moletom-e07-chess-dept-careca" });
const molNormal = (key: number, quantity = 1): PromoLineInput => ({ key, unitPriceCents: SALE_E07, quantity, title: "Moletom E07 Chess Dept. — Careca", slug: "outro-moletom" });
const s1 = q([sale(1), line(2, CLASSIC)]);
check("SALE: 1 moletom SALE + 1 camiseta → progressivo não conta o moletom (sem desconto)", [s1.bundle.units, s1.bundle.excludedUnits, s1.bundleCents], [1, 1, 0]);
check("SALE: 1 moletom SALE + 1 camiseta → total 319,80, Pix 10% sobre tudo", [s1.itemsCents, s1.pixItemsCents], [31980, 28782]);
const s2 = q([sale(1), line(2, CLASSIC, 2)]);
check("SALE: moletom SALE + 2 camisetas → 15% só nas camisetas", [s2.bundle.units, s2.bundle.percent, s2.bundleCents, s2.bundle.byLine[1]], [2, 15, 3598, undefined]);
check("SALE: moletom SALE + 2 camisetas no cartão = 199,90 + 203,82", s2.itemsCents, 40372, true);
const s3 = q([sale(1, 2), line(2, CLASSIC)]);
check("SALE: 2 moletons SALE + 1 camiseta → não chega à faixa de 2 peças", [s3.bundle.units, s3.bundleCents], [1, 0]);
check("SALE: o mesmo moletom fora da SALE conta normalmente", q([molNormal(1), line(2, CLASSIC)]).bundle.units, 2);
check("SALE: brinde não conta o moletom SALE (2 camisetas + SALE = 2)", giftUnits([{ title: CAM, quantity: 2 }, { title: "Moletom E07 Chess Dept. — Careca", quantity: 1, slug: "moletom-e07-chess-dept-careca" }]), 2);
const sL = quoteCart({ lines: [sale(1), line(2, CLASSIC)], promo: A, coupon: null, pixPercent: 10 });
check("SALE: regra que conta toda peça (Leve 2) também deixa o SALE de fora", [sL.bundle.units, sL.bundleCents], [1, 0]);
const sM = q([sale(1), line(2, CLASSIC)], M);
check("SALE: CLUBE10 que soma não dá desconto no moletom SALE (só na camiseta)", [sM.couponCents, sM.stackLimit], [1199, false]);
check("SALE: só moletom SALE com CLUBE10 → cupom não vale", [q([sale(1)], M).coupon, q([sale(1)], M).stackLimit], [null, true]);

// --- Brinde escolhido (24/12): o cliente escolhe a ecobag; o servidor confere com a mesma regra
const ECOS: GiftOption[] = [
  { variantId: 501, productId: 51, slug: "ecobag-sabadin-lento-run-club", title: "Ecobag Sabadin", image: null, ydSku: "r9GciK7y" },
  { variantId: 502, productId: 52, slug: "ecobag-espresso-yourself", title: "Ecobag Espresso Yourself", image: null, ydSku: "ESP1" },
  { variantId: 503, productId: 53, slug: "ecobag-claramente", title: "Ecobag Claramente", image: null, ydSku: "CLA1" },
];
const tresCam = [{ title: CAM, quantity: 3 }];
if (GIFT) check("brinde: 3 camisetas e escolha válida → a escolhida", resolveGift(tresCam, ECOS, 503)?.variantId, 503);
if (GIFT) check("brinde: escolha inválida (não é ecobag disponível) → a padrão (Sabadin)", resolveGift(tresCam, ECOS, 999)?.variantId, 501);
if (GIFT) check("brinde: sem escolha → a padrão, mesmo fora da 1ª posição", resolveGift(tresCam, [ECOS[1], ECOS[0]], null)?.variantId, 501);
if (GIFT) check("brinde: padrão indisponível → a primeira da lista", resolveGift(tresCam, [ECOS[2], ECOS[1]], null)?.variantId, 503);
if (GIFT) check("brinde: 2 camisetas → sem direito, mesmo escolhendo", resolveGift([{ title: CAM, quantity: 2 }], ECOS, 502), null);
if (GIFT) check("brinde: moletom SALE não conta para o direito", resolveGift([{ title: CAM, quantity: 2 }, { title: "Moletom E07 Chess Dept. — Careca", quantity: 1, slug: "moletom-e07-chess-dept-careca" }], ECOS, 502), null);
if (GIFT) check("brinde: ecobags no carrinho não contam", resolveGift([{ title: CAM, quantity: 2 }, { title: "Ecobag Sabadin", quantity: 3 }], ECOS, 502), null);
if (GIFT) check("brinde: sem ecobag disponível → sem brinde", resolveGift(tresCam, [], 502), null);
check("brinde encerrado em 01/01/2027: 3 camisetas não levam ecobag", GIFT ? null : resolveGift(tresCam, ECOS, 502), null);

// Parcelas sem juros: 3x até R$ 198,99; 6x a partir de R$ 199 (decisões do dono: 15/12, o 6x só cabe na margem em pedido maior; 02/01, R$ 199 em
// vez de R$ 200, porque com o desconto com pressa a peça de R$ 219,90 e 2 camisetas Classic paravam centavos abaixo)
check("parcelas: R$ 119,90 → 3x sem juros", installmentsFor(11990, painel), 3);
check("parcelas: R$ 198,99 → 3x sem juros", installmentsFor(19899, painel), 3);
check("parcelas: R$ 199,00 → 6x sem juros", installmentsFor(19900, painel), 6);
check("parcelas: R$ 219,90 com R$ 20 de desconto → 6x de R$ 33,32", priceLines(19990, painel).installmentLabel, "ou 6x de R$ 33,32 sem juros");
check("parcelas: 2 camisetas Classic com o desconto, R$ 199,80 → 6x de R$ 33,30", priceLines(19980, painel).installmentLabel, "ou 6x de R$ 33,30 sem juros");
check("parcelas: R$ 239,80 → 6x de R$ 39,97", priceLines(23980, painel).installmentLabel, "ou 6x de R$ 39,97 sem juros");
check("parcelas: R$ 60 → 2x (parcela mínima R$ 30)", installmentsFor(6000, painel), 2);

console.log(`\n${n} conferências ok.`);
