import "server-only";
import { installmentsFor, type PricingConfig } from "@/components/store/pricing";
import { effectivePixDiscount, isPixDiscountEnabled, isPixInStore } from "./infinitepay";
import type { StoreSettings } from "./settings-schema";

/** Config de preço para a vitrine. O Pix da promoção em vigor entra no navegador (usePricing) e no servidor (pixPercentFor). */
/** Parcelas sem juros que a InfinitePay garante para um pedido (mesma regra da vitrine: 3x, ou 6x a partir de R$ 199). */
export function assuredInstallments(totalCents: number, settings: StoreSettings): number {
  return installmentsFor(totalCents, getPricing(settings));
}

export function getPricing(settings: StoreSettings): PricingConfig {
  return {
    pixDiscountPercent: effectivePixDiscount(settings),
    pixEnabled: isPixDiscountEnabled(settings),
    pixInStore: isPixInStore(settings),
    installmentsNoInterest: settings.sales.installmentsNoInterest,
    installmentsNoInterestHigh: settings.sales.installmentsNoInterestHigh,
    installmentsHighFromCents: settings.sales.installmentsHighFromCents,
    maxInstallments: settings.sales.maxInstallments,
    freeShippingThresholdCents: settings.sales.freeShippingThresholdCents,
  };
}
