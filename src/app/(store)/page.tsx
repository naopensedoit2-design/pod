import Link from "next/link";
import { BenefitsBar } from "@/components/store/benefits-bar";
import { HeroCarousel } from "@/components/store/hero";
import { ProductGrid } from "@/components/store/product-card";
import type { PricingConfig } from "@/components/store/pricing";
import { getBanners, listProducts, type ProductCard } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { SALE_LABEL, SALE_SLUGS } from "@/lib/sale";
import { LAUNCH_SLUGS, launchSlides } from "@/lib/lancamentos";
import { allTeesRow, bestSellersRow, HOME_TOP_SLUGS, newArrivalsRow } from "@/lib/home-sections";
import { getPricing } from "@/lib/pricing-server";
import { getStoreReviews } from "@/lib/reviews";
import { StoreReviews } from "@/components/store/store-reviews";

/** Banners antigos da Black com "termina 07/12" na arte: o 1º slide da promoção agora vem de src/lib/promo.ts. */
const OLD_BLACK_BANNERS = new Set(["/banners/hero-1-black-desktop.jpg", "/banners/banner-black-desktop.jpg"]);

function Section({ title, href, products, pricing, priority = 0 }: { title: string; href: string; products: ProductCard[]; pricing: PricingConfig; priority?: number }) {
  if (!products.length) return null;
  return (
    <section className="mt-12 lg:mt-16">
      <div className="mx-auto mb-6 flex max-w-[1600px] items-end justify-between px-4 lg:px-12">
        <h2 className="font-wide text-lg font-extrabold tracking-[0.12em] uppercase lg:text-2xl">{title}</h2>
        <Link href={href} className="font-wide text-[11px] tracking-[0.18em] uppercase underline underline-offset-4">
          Ver tudo
        </Link>
      </div>
      <div className="mx-auto max-w-[1600px] lg:px-12">
        <ProductGrid products={products} pricing={pricing} priorityCount={priority} center />
      </div>
    </section>
  );
}

export default async function HomePage() {
  const settings = await getSettings();
  const pinSlug = settings.home.pinnedProductSlug.trim();
  const [banners, flaggedNew, newest, topo, porVendas, storeReviews, pinned, emOrdem, sale, launched] = await Promise.all([
    getBanners(),
    listProducts({ novidades: true }),
    listProducts({ sort: "novidades", limit: 24 }),
    listProducts({ slugs: [...HOME_TOP_SLUGS] }),
    listProducts({ sort: "mais-vendidos" }),
    getStoreReviews(),
    pinSlug ? listProducts({ slugs: [pinSlug], limit: 1 }) : Promise.resolve([]),
    listProducts(),
    listProducts({ slugs: [...SALE_SLUGS] }),
    listProducts({ slugs: [...LAUNCH_SLUGS] }),
  ]);
  // Mais vendidos abre a página; o produto fixo (Configurações → Página inicial) continua em 1º lugar na primeira seção.
  // Lançamentos vem embaixo, sem repetir o que já apareceu e com no máximo 2 ecobags. Regras em src/lib/home-sections.ts.
  const maisVendidos = bestSellersRow(pinned[0], topo, porVendas);
  const novidades = newArrivalsRow(flaggedNew, newest, maisVendidos);
  const todas = allTeesRow(emOrdem);
  const pricing = getPricing(settings);
  const { home, brand } = settings;

  return (
    <>
      {/* título da página para o Google e os leitores de tela: na tela quem fala são os banners */}
      <h1 className="sr-only">{settings.seo.title}</h1>
      <HeroCarousel slides={banners.filter((b) => !OLD_BLACK_BANNERS.has(b.imageDesktop ?? ""))} launches={launchSlides(launched.map((p) => p.slug))} />
      <BenefitsBar benefits={settings.bars.benefits} />

      <Section title={home.bestSellersTitle} href="/produtos?ordem=mais-vendidos" products={maisVendidos} pricing={pricing} priority={2} />
      <Section title={home.newArrivalsTitle} href="/produtos?novidades=1" products={novidades} pricing={pricing} />

      {home.showClubRules && (
        <section className="mt-16 bg-cream">
          <div className="mx-auto grid max-w-[1600px] items-center gap-10 px-6 py-14 lg:grid-cols-2 lg:px-12 lg:py-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={brand.emblemUrl} alt={brand.name} loading="lazy" className="mx-auto w-full max-w-[520px]" />
            <div className="text-center lg:text-left">
              <p className="font-wide text-[11px] tracking-[0.3em] text-brand-2 uppercase">✦ Club rules ✦</p>
              <ol className="mt-6 space-y-4">
                {home.clubRules.map((rule, i) => (
                  <li key={i} className="font-wide text-xl font-extrabold tracking-[0.08em] text-brand-2 uppercase lg:text-[26px] 2xl:text-3xl">
                    <span className="mr-3 text-brand">{String(i + 1).padStart(2, "0")}</span>
                    {rule}
                  </li>
                ))}
              </ol>
              <Link
                href="/produtos"
                className="font-wide mt-8 inline-flex h-12 items-center bg-btn px-8 text-xs font-bold tracking-[0.22em] text-btn-ink uppercase"
              >
                Entrar no clube
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Aba SALE (src/lib/sale.ts): só as peças com preço reduzido */}
      <Section title={SALE_LABEL} href="/produtos?sale=1" products={sale} pricing={pricing} />
      <Section title="Todas as camisetas" href="/produtos" products={todas} pricing={pricing} />
      <StoreReviews data={storeReviews} />
    </>
  );
}
