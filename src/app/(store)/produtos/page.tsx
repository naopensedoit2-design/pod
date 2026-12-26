import type { Metadata } from "next";
import { Suspense } from "react";
import { BenefitsBar } from "@/components/store/benefits-bar";
import { Breadcrumb, GridSkeleton, ListingGrid, ListingHeader } from "@/components/store/listing";
import { getCategories, listProducts } from "@/lib/catalog";
import { listingOrder } from "@/lib/listing-order";
import { getSettings } from "@/lib/settings";
import { SALE_LABEL, SALE_SLUGS } from "@/lib/sale";
import { LINHA_300G_PATH } from "@/lib/lancamentos";
import { isLinha300gLive } from "@/lib/promo-server";
import { getPricing } from "@/lib/pricing-server";
import bannerAvif from "@/data/banner-avif.json";

const AVIF = bannerAvif as Record<string, string>;
const avifOf = (src: string) => (AVIF[src] ? `${src.replace(/\.jpg$/, ".avif")}?v=${AVIF[src]}` : null);

/** Faixa "Noite" (fotos de modelo) no topo de "Ver tudo": só na listagem sem filtro nem busca. */
function NightStrip() {
  const d = "/banners/faixa-noite-desktop.jpg";
  const m = "/banners/faixa-noite-mobile.jpg";
  return (
    <picture>
      {avifOf(m) && <source media="(max-width: 767px)" type="image/avif" srcSet={avifOf(m)!} />}
      {avifOf(d) && <source media="(min-width: 768px)" type="image/avif" srcSet={avifOf(d)!} />}
      <source media="(max-width: 767px)" srcSet={m} />
      <img
        src={d}
        alt="Fotos de costas de pessoas vestindo camisetas LENTO à noite na rua, com o logo Lento Social Club"
        width={1920}
        height={420}
        fetchPriority="high"
        className="block h-auto w-full"
      />
    </picture>
  );
}

export const metadata: Metadata = { title: "Produtos" };

async function Results({ searchParams }: { searchParams: PageProps<"/produtos">["searchParams"] }) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const q = get("q")?.slice(0, 80);
  // Aba SALE (src/lib/sale.ts). "ofertas=1" (links antigos, faixa do painel) cai na mesma lista.
  const sale = get("sale") === "1" || get("ofertas") === "1";
  const novidades = get("novidades") === "1";
  const categoria = get("categoria");
  const sort = get("ordem") ?? (novidades ? "novidades" : undefined);

  const [settings, products, categories, linha300g] = await Promise.all([
    getSettings(),
    sale ? listProducts({ slugs: [...SALE_SLUGS], sort }) : listProducts({ q, novidades, sort, category: categoria }),
    getCategories(),
    isLinha300gLive(),
  ]);
  const title = q ? `Busca: “${q}”` : sale ? SALE_LABEL : novidades ? settings.home.newArrivalsTitle : "Ver tudo";
  const chips = [
    { label: "Tudo", href: "/produtos", active: !sale && !novidades && !categoria && !q },
    { label: "Lançamentos", href: "/produtos?novidades=1", active: novidades },
    ...(linha300g ? [{ label: "300G", href: LINHA_300G_PATH, active: false }] : []),
    { label: SALE_LABEL, href: "/produtos?sale=1", active: sale },
    ...categories.map((c) => ({ label: c.name, href: `/colecao/${c.slug}`, active: categoria === c.slug })),
  ];
  const plain = !q && !sale && !novidades && !categoria;
  // Página que os anúncios abrem: as peças do anúncio primeiro e as ecobags no fim (src/lib/listing-order.ts)
  const shown = plain && !sort ? listingOrder(products, get("utm_content")) : products;
  return (
    <>
      {plain && <NightStrip />}
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: title }]} />
      <ListingHeader title={title} count={shown.length} chips={chips} />
      <ListingGrid products={shown} pricing={getPricing(settings)} />
    </>
  );
}

export default async function ProductsPage(props: PageProps<"/produtos">) {
  const settings = await getSettings();
  return (
    <>
      <BenefitsBar benefits={settings.bars.benefits} />
      <Suspense
        fallback={
          <div className="pt-24">
            <GridSkeleton />
          </div>
        }
      >
        <Results searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
