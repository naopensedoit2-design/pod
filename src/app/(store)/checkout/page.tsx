import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { getGiftOptions } from "@/lib/catalog";
import { getPricing } from "@/lib/pricing-server";
import { isPaymentTestMode } from "@/lib/infinitepay";
import { deliveryPromiseText } from "@/lib/format";
import { CheckoutForm } from "./checkout-form";
import { CheckoutHeader, CheckoutMarker } from "./checkout-header";

export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false } };

export default async function CheckoutPage() {
  const [settings, giftOptions] = await Promise.all([getSettings(), getGiftOptions()]);
  return (
    <>
      {/* marca a página: o CSS esconde o cabeçalho da loja (faixa, menu, busca, carrinho) e entra o cabeçalho do checkout */}
      <CheckoutMarker />
      <CheckoutHeader logoUrl={settings.brand.logoUrl} logoHeight={settings.brand.logoHeight} name={settings.brand.name} />
      <CheckoutForm
        pricing={getPricing(settings)}
        testMode={isPaymentTestMode(settings)}
        whatsapp={settings.company.whatsapp}
        delivery={deliveryPromiseText(settings.sales.deliveryDaysMin, settings.sales.deliveryDaysMax)}
        deliveryDaysMax={settings.sales.deliveryDaysMax}
        giftOptions={giftOptions}
      />
    </>
  );
}
