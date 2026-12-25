import { productPath } from "@/lib/color-path";
import { getFeedProducts } from "@/lib/meta-feed";
import { getBaseUrlFromRequest } from "@/lib/site-url";

/**
 * Catálogo para a Meta (Facebook/Instagram): CSV com uma linha por cor e tamanho, agrupadas por produto
 * (item_group_id). A Meta busca esta URL sozinha (agenda diária) — produto novo na loja entra no anúncio sem trabalho manual.
 */
const brl = (c: number) => `${(c / 100).toFixed(2)} BRL`;
const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 4900);

export async function GET(req: Request) {
  const base = getBaseUrlFromRequest(req);
  const img = (u: string) => (u.startsWith("http") ? u : `${base}/api/feed/img?u=${encodeURIComponent(u)}`);
  const head = ["id", "item_group_id", "title", "description", "availability", "condition", "price", "sale_price", "link", "image_link",
    "additional_image_link", "brand", "color", "size", "gender", "age_group", "google_product_category"];
  const lines = [head.join(",")];
  for (const p of await getFeedProducts()) {
    const colors = p.variants.map((v) => v.color);
    for (const v of p.variants) {
      const own = p.images.filter((i) => !i.color || i.color === v.color);
      const pics = (own.length ? own : p.images).map((i) => img(i.url));
      if (!pics.length) continue; // a Meta recusa item sem foto
      const onSale = p.compareAtCents && p.compareAtCents > v.priceCents;
      lines.push([
        v.sku, p.slug, `${p.title} — ${v.color}`.slice(0, 150), plain(p.description) || p.title,
        v.inStock ? "in stock" : "out of stock", "new",
        brl(onSale ? p.compareAtCents! : v.priceCents), onSale ? brl(v.priceCents) : "",
        `${base}${productPath(p.slug, v.color, colors)}?utm_source=meta&utm_medium=catalog`, pics[0], pics.slice(1, 10).join(","),
        "LENTO Social Club", v.color, v.size, "unisex", "adult", "Apparel & Accessories > Clothing > Shirts & Tops",
      ].map((x) => esc(String(x))).join(","));
    }
  }
  return new Response(lines.join("\n") + "\n", {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" },
  });
}
