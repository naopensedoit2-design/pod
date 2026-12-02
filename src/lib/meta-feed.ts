import "server-only";
import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { productImages, products, variants } from "@/db/schema";

export type FeedProduct = {
  slug: string;
  title: string;
  description: string;
  priceCents: number;
  compareAtCents: number | null;
  images: { url: string; color: string }[];
  variants: { sku: string; color: string; size: string; priceCents: number; inStock: boolean }[];
};

/** Produtos ativos (só "active": ocultos e arquivados ficam fora do catálogo da Meta). Atualiza com a tag "products". */
export async function getFeedProducts(): Promise<FeedProduct[]> {
  "use cache";
  cacheTag("products");
  cacheLife("hours");
  const rows = await db.query.products.findMany({
    where: eq(products.status, "active"),
    orderBy: [asc(products.sortOrder), asc(products.id)],
    with: {
      images: { orderBy: [asc(productImages.sortOrder), asc(productImages.id)] },
      variants: { where: eq(variants.isActive, true), orderBy: [asc(variants.sortOrder), asc(variants.id)] },
    },
  });
  return rows.map((p) => ({
    slug: p.slug,
    title: p.title,
    description: p.description,
    priceCents: p.priceCents,
    compareAtCents: p.compareAtCents,
    images: p.images.map((i) => ({ url: i.url, color: i.color ?? "" })),
    variants: p.variants.map((v) => ({
      sku: v.sku || `${p.slug}-${v.id}`,
      color: v.option1,
      size: v.option2,
      priceCents: v.priceCents ?? p.priceCents,
      inStock: v.stock === null || v.stock > 0,
    })),
  }));
}
