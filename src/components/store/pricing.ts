import { formatBRL, pixPrice } from "@/lib/format";
import type { PromoPhase } from "@/lib/promo";

export type PricingConfig = {
  /** Desconto no Pix fora das promoções (painel), já zerado quando o Pix não pode ter desconto. */
  pixDiscountPercent: number;
  /** O desconto no Pix pode ser aplicado de verdade (API Key da InfinitePay ou modo de teste)? */
  pixEnabled: boolean;
  installmentsNoInterest: number;
  maxInstallments: number;
  freeShippingThresholdCents: number;
};

/** Pix da promoção em vigor (src/lib/promo.ts) no lugar do valor do painel. Mesma regra do servidor (pixPercentFor). */
export function resolvePricing(cfg: PricingConfig, promo: Pick<PromoPhase, "pixDiscountPercent"> | null): PricingConfig {
  const pct = cfg.pixEnabled ? (promo ? promo.pixDiscountPercent : cfg.pixDiscountPercent) : 0;
  return pct === cfg.pixDiscountPercent ? cfg : { ...cfg, pixDiscountPercent: pct };
}

/** Parcela mínima para exibir o parcelamento sem juros. */
const MIN_INSTALLMENT_CENTS = 3000;

export function installmentsFor(priceCents: number, cfg: PricingConfig): number {
  return Math.max(1, Math.min(cfg.installmentsNoInterest, Math.floor(priceCents / MIN_INSTALLMENT_CENTS)));
}

export function priceLines(priceCents: number, cfg: PricingConfig) {
  const n = installmentsFor(priceCents, cfg);
  return {
    pix: pixPrice(priceCents, cfg.pixDiscountPercent),
    hasPix: cfg.pixDiscountPercent > 0,
    installments: n,
    installmentLabel: n > 1 ? `ou ${n}x de ${formatBRL(Math.ceil(priceCents / n))} sem juros` : `ou ${formatBRL(priceCents)} no cartão`,
  };
}
