import { Suspense } from "react";
import { StoreHeader } from "@/components/store/header";
import { StoreFooter } from "@/components/store/footer";
import { paymentCredit } from "@/components/store/pricing";
import { CartDrawer, type CartSuggestion } from "@/components/store/cart-drawer";
import { AbaRenovada } from "@/components/store/aba-renovada";
import { ClubPopup } from "@/components/store/club-popup";
import { HelpButton } from "@/components/store/help-button";
import { PromoProvider } from "@/components/store/promo-client";
import { PressaProvider } from "@/components/store/pressa-client";
import { TrackingScripts } from "@/components/store/tracking";
import { MetaPixelInline } from "@/components/store/meta-pixel-inline";
import { getCategories, getFooterPages, getGiftOptions, getQuickAddOptions, listProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { getPricing } from "@/lib/pricing-server";
import { getServerPressa, getServerPromoId, promoSimulatedNow } from "@/lib/promo-server";

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const [settings, pages, categories, topSellers, promoId, pressaAberta] = await Promise.all([
    getSettings(),
    getFooterPages(),
    getCategories(),
    // Alimenta o "Complete o pedido" do carrinho (a seção "Mais vendidos" da home tem regra própria: src/lib/home-sections.ts).
    listProducts({ sort: "mais-vendidos", limit: 8 }),
    // Promoção do HTML gerado no servidor; o navegador confere pela hora atual e troca sozinho na virada.
    getServerPromoId(),
    // Desconto com pressa (src/lib/pressa.ts): começa e termina sozinho.
    getServerPressa(),
  ]);
  const pricing = getPricing(settings);
  const picks = topSellers.filter((p) => p.image && !p.soldOut).slice(0, 6);
  // "+" das sugestões: tamanhos da primeira cor de cada produto (mesma consulta em cache, tag "products")
  const [quick, giftOptions] = await Promise.all([getQuickAddOptions(picks.map((p) => p.id)), getGiftOptions()]);
  const suggestions: CartSuggestion[] = picks.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    priceCents: p.priceCents,
    compareAtCents: p.compareAtCents,
    image: p.image!,
    modelImage: p.modelImage,
    options: (quick[p.id] ?? []).filter((o) => o.stock === null || o.stock > 0),
  }));
  return (
    <PromoProvider initial={promoId} simulatedNow={promoSimulatedNow()}>
      <PressaProvider aberta={pressaAberta}>
      <MetaPixelInline pixelId={settings.tracking.metaPixelId} />
      <StoreHeader settings={settings} />
      <main className="min-h-[50vh]">{children}</main>
      <StoreFooter settings={settings} pages={pages} categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} paymentNote={paymentCredit(pricing)} />
      <CartDrawer pricing={pricing} suggestions={suggestions} deliveryDaysMax={settings.sales.deliveryDaysMax} giftOptions={giftOptions} />
      {/* usePathname no popup: no Suspense para não travar a pré-renderização (Cache Components) */}
      {settings.club.popupEnabled && (
        <Suspense fallback={null}>
          <ClubPopup percent={settings.club.percent} />
        </Suspense>
      )}
      <HelpButton whatsapp={settings.company.whatsapp} storeName={settings.brand.name} />
      <AbaRenovada />
      <TrackingScripts {...settings.tracking} />
      </PressaProvider>
    </PromoProvider>
  );
}
