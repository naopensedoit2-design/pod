import "server-only";
import { productPath } from "@/lib/color-path";
import { getFeedProducts } from "@/lib/meta-feed";
import { getSettings } from "@/lib/settings";
import { getBaseUrlFromRequest } from "@/lib/site-url";

/**
 * Catálogo em TSV para o Google Merchant Center (listagens gratuitas do Google Shopping) e o Pinterest.
 * Uma linha por cor e tamanho, agrupadas por produto (item_group_id); as plataformas buscam a URL sozinhas.
 * Diferenças do feed da Meta, de propósito:
 * - só o preço real (sem "de/por"): o Google suspende loja por preço de antes que não foi praticado;
 * - só peças que já saem com frete grátis (shipping 0): o frete das outras depende do CEP e daria divergência.
 */
const clean = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/[\t\r\n]+/g, " ").replace(/\s+/g, " ").trim();
const brl = (c: number) => `${(c / 100).toFixed(2)} BRL`;

export async function feedTsv(req: Request, canal: "google" | "pinterest"): Promise<Response> {
  const base = getBaseUrlFromRequest(req);
  const settings = await getSettings();
  const freeFrom = settings.sales.freeShippingThresholdCents;
  const img = (u: string) => (u.startsWith("http") ? u : `${base}/api/feed/img?u=${encodeURIComponent(u)}`);
  const head = ["id", "item_group_id", "title", "description", "availability", "condition", "price", "link", "image_link",
    "additional_image_link", "brand", "color", "size", "size_system", "gender", "age_group", "google_product_category",
    "identifier_exists", "shipping"];
  const lines = [head.join("\t")];
  for (const p of await getFeedProducts()) {
    const colors = p.variants.map((v) => v.color);
    for (const v of p.variants) {
      if (freeFrom > 0 && v.priceCents < freeFrom) continue; // frete por CEP: fora do catálogo gratuito
      const own = p.images.filter((i) => !i.color || i.color === v.color);
      const pics = (own.length ? own : p.images).map((i) => img(i.url));
      if (!pics.length) continue;
      const row = [
        v.sku,
        p.slug,
        clean(`${p.title} — ${v.color}`).slice(0, 150),
        (clean(p.description) || p.title).slice(0, 4900),
        canal === "google" ? (v.inStock ? "in_stock" : "out_of_stock") : v.inStock ? "in stock" : "out of stock",
        "new",
        brl(v.priceCents),
        `${base}${productPath(p.slug, v.color, colors)}?utm_source=${canal}&utm_medium=${canal === "google" ? "shopping" : "catalog"}`,
        pics[0],
        pics.slice(1, 10).join(","),
        "LENTO Social Club",
        clean(v.color),
        clean(v.size),
        "BR",
        "unisex",
        "adult",
        "Apparel & Accessories > Clothing > Shirts & Tops",
        "no",
        "BR:::0.00 BRL",
      ];
      lines.push(row.map((x) => clean(String(x))).join("\t"));
    }
  }
  return new Response(lines.join("\n") + "\n", {
    headers: { "Content-Type": "text/tab-separated-values; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" },
  });
}
