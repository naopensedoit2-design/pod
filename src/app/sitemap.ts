import type { MetadataRoute } from "next";
import { getActiveProductSlugs, getCategorySlugs, getPageSlugs } from "@/lib/catalog";
import { getBaseUrl } from "@/lib/site-url";

/** Mapa da loja para o Google e os outros buscadores: só o que está à venda, as coleções e as páginas de ajuda. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [base, products, categories, pages] = await Promise.all([getBaseUrl(), getActiveProductSlugs(1000), getCategorySlugs(), getPageSlugs()]);
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/produtos`, changeFrequency: "daily", priority: 0.9 },
    ...["300g", ...categories].map((slug) => ({ url: `${base}/colecao/${slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...products.map((slug) => ({ url: `${base}/produto/${slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...pages.map((slug) => ({ url: `${base}/p/${slug}`, changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
}
