// Conferência das contas da promoção (src/lib/promo.ts), as mesmas do navegador e do servidor.
// Uso: npm run test:promo   (sai com erro se alguma conta não bater)
import { strict as assert } from "node:assert";
import { formatBRL } from "../src/lib/format";
import { LEVE2_START, nextPromoChange, promoAt, quoteCart, type PromoLineInput, type QuoteCoupon } from "../src/lib/promo";

const at = (iso: string) => Date.parse(iso);
const CLASSIC = 11990;
const TEXTURE = 18625;
const line = (key: number, unitPriceCents: number, quantity = 1): PromoLineInput => ({ key, unitPriceCents, quantity });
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
check("06/12 12:00 → Black prorrogada", B?.id, "black-prorrogada");
check("10/12 23:59:59 → Black prorrogada", promoAt(at("2026-12-10T23:59:59.999-03:00"))?.id, "black-prorrogada");
check("11/12 00:00 → Leve 2", A?.id, "leve2");
check("31/12 → Leve 2 (sem data de fim)", promoAt(at("2026-12-31T12:00:00-03:00"))?.id, "leve2");
check("virada = 11/12 03:00 UTC", new Date(LEVE2_START).toISOString(), "2026-12-11T03:00:00.000Z");
check("próxima virada a partir de 06/12", nextPromoChange(at("2026-12-06T12:00:00-03:00")), LEVE2_START);
check("sem virada depois de 11/12", nextPromoChange(LEVE2_START), null);
check("Pix Black / Leve 2", [B?.pixDiscountPercent, A?.pixDiscountPercent], [20, 10]);

// --- Fase B: 1 Classic no Pix = R$ 95,92
const b1 = quoteCart({ lines: [line(1, CLASSIC)], promo: B, pixPercent: B!.pixDiscountPercent });
check("B: 1 Classic no Pix", b1.pixItemsCents, 9592, true);
check("B: 1 Classic no cartão", b1.itemsCents, CLASSIC, true);
check("B: 2 Classic sem Leve 2", quoteCart({ lines: [line(1, CLASSIC, 2)], promo: B, pixPercent: 20 }).bundleCents, 0);

// --- Fase A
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

// --- cupom não acumula com o Leve 2: vale o maior desconto
const membro10 = (subtotal: number): QuoteCoupon => ({ code: "MEMBRO10", label: "10% OFF", discountCents: Math.round(subtotal * 0.1), freeShipping: false });
const c1 = quoteCart({ lines: [line(1, CLASSIC, 2)], promo: A, coupon: membro10(2 * CLASSIC), pixPercent: 10 });
check("A: 2 Classic + MEMBRO10 → vale o Leve 2", [c1.bundleCents, c1.couponCents, c1.couponDropped], [3597, 0, true]);
const c2 = quoteCart({ lines: [line(7, TEXTURE, 2), line(1, CLASSIC)], promo: A, coupon: membro10(2 * TEXTURE + CLASSIC), pixPercent: 10 });
check("A: 2 Texture + Classic + MEMBRO10 → vale o cupom", [c2.bundleCents, c2.couponCents, c2.bundleDropped], [0, 4924, true]);
const c3 = quoteCart({ lines: [line(1, CLASSIC)], promo: A, coupon: membro10(CLASSIC), pixPercent: 10 });
check("A: 1 Classic + MEMBRO10 → cupom (sem Leve 2)", [c3.couponCents, c3.couponDropped], [1199, false]);
const c4 = quoteCart({ lines: [line(1, CLASSIC)], promo: B, coupon: membro10(CLASSIC), pixPercent: 20 });
check("B: cupom continua valendo com o Pix 20%", [c4.couponCents, c4.pixItemsCents], [1199, 8633]);

console.log(`\n${n} conferências ok.`);
