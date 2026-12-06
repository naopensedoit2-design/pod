import "server-only";
import type { PricingConfig } from "@/components/store/pricing";
import { effectivePixDiscount, isPixDiscountEnabled } from "./infinitepay";
import type { StoreSettings } from "./settings-schema";

/** Config de preço para a vitrine. O Pix da promoção em vigor entra no navegador (usePricing) e no servidor (pixPercentFor). */
export function getPricing(settings: StoreSettings): PricingConfig {
  return {
    pixDiscountPercent: effectivePixDiscount(settings),
    pixEnabled: isPixDiscountEnabled(settings),
    installmentsNoInterest: settings.sales.installmentsNoInterest,
    maxInstallments: settings.sales.maxInstallments,
    freeShippingThresholdCents: settings.sales.freeShippingThresholdCents,
  };
}
