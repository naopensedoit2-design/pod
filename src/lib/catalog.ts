import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, desc, eq, gt, ilike, isNotNull, ne, or, sql, type SQL, inArray } from "drizzle-orm";
import { db } from "@/db";
import { banners, categories, pages, productImages, products, variants } from "@/db/schema";
import { variantLabel } from "./format";
import { GIFT, type GiftOption } from "./promo";
import { isSaleSlug } from "./sale";

export type ProductCard = {
  id: number;
  slug: string;
  title: string;
  priceCents: number;
  compareAtCents: number | null;
  tags: string[];
  isNew: boolean;
  image: string | null;
  /** Foto com modelo, de costas, na mesma cor da capa: aparece no hover (desktop) ou alterna sozinha (toque). */
  modelImage: string | null;
  /** O outro lado da peça, na mesma cor (capa de costas → frente; ecobag de frente → verso): no hover, quando não há modelo. */
  otherSideImage: string | null;
  colors: { name: string; hex: string | null }[];
  soldOut: boolean;
};

export type ListOptions = {
  category?: string;
  sort?: string;
  q?: string;
  ofertas?: boolean;
  novidades?: boolean;
  destaques?: boolean;
  limit?: number;
  excludeId?: number;
  /** Só estes produtos (pelo endereço), na ordem pedida. */
  slugs?: string[];
};

export { sortSizes } from "./sizes";
import { sortSizes as sortSizesLocal } from "./sizes";

type CardRow = typeof products.$inferSelect & {
  images: { url: string; alt: string; color: string }[];
  variants: { option1: string; option1Hex: string | null; stock: number | null }[];
};

/** Foto com modelo (pasta /modelos/ ou alt "com modelo") de costas, sem ser detalhe. */
function isModelBack(img: { url: string; alt: string }) {
  const text = `${img.url} ${img.alt}`.toLowerCase();
  const isModel = img.url.includes("/modelos/") || text.includes("com modelo");
  return isModel && text.includes("costas") && !text.includes("detalhe");
}

/** Foto plana do lado que a capa não mostra. */
function isOtherSide(cover: { url: string; alt: string }, img: { url: string; alt: string }) {
  const text = (i: { url: string; alt: string }) => `${i.url} ${i.alt}`.toLowerCase();
  const t = text(img);
  if (t.includes("detalhe") || t.includes("/modelos/") || t.includes("com modelo")) return false;
  return /costas|verso/.test(text(cover)) ? t.includes("frente") : /costas|verso/.test(t);
}

function toCard(p: CardRow): ProductCard {
  const colors: ProductCard["colors"] = [];
  for (const v of p.variants) {
    if (v.option1 && !colors.some((c) => c.name === v.option1)) colors.push({ name: v.option1, hex: v.option1Hex });
  }
  const soldOut = p.variants.length > 0 && p.variants.every((v) => v.stock !== null && v.stock <= 0);
  const cover = p.images[0];
  const sameColor = cover ? p.images.filter((i) => i !== cover && (i.color ?? "") === (cover.color ?? "")) : [];
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    priceCents: p.priceCents,
    compareAtCents: p.compareAtCents,
    tags: p.tags,
    isNew: p.isNew,
    image: cover?.url ?? null,
    modelImage: sameColor.find(isModelBack)?.url ?? null,
    otherSideImage: sameColor.find((i) => isOtherSide(cover, i))?.url ?? null,
    colors,
    soldOut,
  };
}

export async function listProducts(opts: ListOptions = {}): Promise<ProductCard[]> {
  "use cache";
  cacheTag("products");
  cacheLife("max");

  const where: SQL[] = [eq(products.status, "active")];
  if (opts.category) {
    const cat = await db.query.categories.findFirst({ where: eq(categories.slug, opts.category) });
    if (!cat) return [];
    where.push(eq(products.categoryId, cat.id));
  }
  if (opts.ofertas) where.push(and(isNotNull(products.compareAtCents), gt(products.compareAtCents, products.priceCents))!);
  if (opts.novidades) where.push(eq(products.isNew, true));
  if (opts.destaques) where.push(eq(products.isFeatured, true));
  if (opts.excludeId) where.push(ne(products.id, opts.excludeId));
  if (opts.slugs) where.push(opts.slugs.length ? inArray(products.slug, opts.slugs) : sql`false`);
  if (opts.q) {
    const term = `%${opts.q.trim()}%`;
    where.push(or(ilike(products.title, term), ilike(products.description, term), sql`array_to_string(${products.tags}, ' ') ilike ${term}`)!);
  }

  let orderBy;
  switch (opts.sort) {
    case "menor-preco":
      orderBy = [asc(products.priceCents)];
      break;
    case "maior-preco":
      orderBy = [desc(products.priceCents)];
      break;
    case "novidades":
      orderBy = [desc(products.createdAt)];
      break;
    case "mais-vendidos":
      orderBy = [desc(products.salesCount), desc(products.isFeatured), asc(products.sortOrder)];
      break;
    default:
      orderBy = [asc(products.sortOrder), desc(products.isFeatured), desc(products.createdAt)];
  }

  const rows = await db.query.products.findMany({
    where: and(...where),
    orderBy,
    limit: opts.limit ?? 120,
    with: {
      images: { columns: { url: true, alt: true, color: true }, orderBy: [asc(productImages.sortOrder), asc(productImages.id)], limit: 40 },
      variants: {
        columns: { option1: true, option1Hex: true, stock: true },
        where: eq(variants.isActive, true),
        orderBy: [asc(variants.sortOrder), asc(variants.id)],
      },
    },
  });
  return rows.map(toCard);
}

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheTag("products");
  cacheLife("max");

  const p = await db.query.products.findFirst({
    // "unlisted" (oculto): abre e vende pelo link, mas fica fora da vitrine, da busca e das listas
    where: and(eq(products.slug, slug), inArray(products.status, ["active", "unlisted"])),
    with: {
      category: true,
      images: { orderBy: [asc(productImages.sortOrder), asc(productImages.id)] },
      variants: {
        where: eq(variants.isActive, true),
        orderBy: [asc(variants.sortOrder), asc(variants.id)],
      },
    },
  });
  if (!p) return null;
  return {
    id: p.id,
    slug: p.slug,
    status: p.status,
    title: p.title,
    description: p.description,
    priceCents: p.priceCents,
    compareAtCents: p.compareAtCents,
    tags: p.tags,
    isNew: p.isNew,
    option1Name: p.option1Name,
    option2Name: p.option2Name,
    sizeChart: p.sizeChart,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    category: p.category ? { id: p.category.id, name: p.category.name, slug: p.category.slug } : null,
    images: p.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt, color: i.color })),
    variants: p.variants.map((v) => ({
      id: v.id,
      option1: v.option1,
      option1Hex: v.option1Hex,
      option2: v.option2,
      priceCents: v.priceCents ?? p.priceCents,
      stock: v.stock,
      sku: v.sku,
    })),
  };
}

export async function getActiveProductSlugs(limit = 40): Promise<string[]> {
  "use cache";
  cacheTag("products");
  cacheLife("max");
  const rows = await db
    .select({ slug: products.slug })
    .from(products)
    .where(eq(products.status, "active"))
    .orderBy(desc(products.salesCount), asc(products.sortOrder))
    .limit(limit);
  return rows.map((r) => r.slug);
}

export async function getCategories() {
  "use cache";
  cacheTag("categories");
  cacheLife("max");
  return db.query.categories.findMany({
    where: eq(categories.isActive, true),
    orderBy: [asc(categories.sortOrder), asc(categories.name)],
  });
}

export async function getCategoryBySlug(slug: string) {
  "use cache";
  cacheTag("categories");
  cacheLife("max");
  const c = await db.query.categories.findFirst({
    where: and(eq(categories.slug, slug), eq(categories.isActive, true)),
  });
  return c ?? null;
}

export async function getBanners() {
  "use cache";
  cacheTag("banners");
  cacheLife("max");
  return db.query.banners.findMany({
    where: eq(banners.isActive, true),
    orderBy: [asc(banners.sortOrder), asc(banners.id)],
  });
}

export async function getFooterPages() {
  "use cache";
  cacheTag("pages");
  cacheLife("max");
  return db
    .select({ slug: pages.slug, title: pages.title })
    .from(pages)
    .where(and(eq(pages.isPublished, true), eq(pages.showInFooter, true)))
    .orderBy(asc(pages.sortOrder), asc(pages.title));
}

export async function getPage(slug: string) {
  "use cache";
  cacheTag("pages");
  cacheLife("max");
  const p = await db.query.pages.findFirst({ where: and(eq(pages.slug, slug), eq(pages.isPublished, true)) });
  return p ?? null;
}

export async function getPageSlugs(): Promise<string[]> {
  "use cache";
  cacheTag("pages");
  cacheLife("max");
  const rows = await db.select({ slug: pages.slug }).from(pages).where(eq(pages.isPublished, true));
  return rows.map((r) => r.slug);
}

export async function getCategorySlugs(): Promise<string[]> {
  "use cache";
  cacheTag("categories");
  cacheLife("max");
  const rows = await db.select({ slug: categories.slug }).from(categories).where(eq(categories.isActive, true));
  return rows.map((r) => r.slug);
}

/** Opção de compra rápida (sacola → "Complete o pedido"): uma variação por tamanho da primeira cor do produto. */
export type QuickAddOption = { variantId: number; color: string; size: string; label: string; priceCents: number; stock: number | null };

/** Variações ativas, por produto, para o "+" das sugestões da sacola: a primeira cor e os tamanhos dela, em ordem. */
export async function getQuickAddOptions(productIds: number[]): Promise<Record<number, QuickAddOption[]>> {
  "use cache";
  cacheTag("products");
  cacheLife("max");
  if (!productIds.length) return {};
  const rows = await db.query.products.findMany({
    where: inArray(products.id, productIds),
    columns: { id: true, priceCents: true },
    with: { variants: { where: eq(variants.isActive, true), orderBy: [asc(variants.sortOrder), asc(variants.id)] } },
  });
  const out: Record<number, QuickAddOption[]> = {};
  for (const p of rows) {
    const cor = p.variants[0]?.option1 ?? "";
    const daCor = p.variants.filter((v) => v.option1 === cor);
    const ordem = sortSizesLocal(daCor.map((v) => v.option2));
    out[p.id] = daCor
      .sort((a, b) => ordem.indexOf(a.option2) - ordem.indexOf(b.option2))
      .map((v) => ({
        variantId: v.id,
        color: v.option1,
        size: v.option2,
        label: variantLabel(v.option1, v.option2),
        priceCents: v.priceCents ?? p.priceCents,
        stock: v.stock,
      }));
  }
  return out;
}

/** Ecobags que podem ir de brinde, sem cache (o servidor confere na hora do pedido). Uma opção por produto (a 1ª variação). */
export async function queryGiftOptions(): Promise<GiftOption[]> {
  const rows = await db.query.products.findMany({
    where: and(eq(products.status, "active"), ilike(products.title, "ecobag%")),
    orderBy: [asc(products.sortOrder), asc(products.id)],
    columns: { id: true, slug: true, title: true },
    with: {
      images: { columns: { url: true }, orderBy: [asc(productImages.sortOrder), asc(productImages.id)], limit: 1 },
      variants: { where: and(eq(variants.isActive, true), isNotNull(variants.ydSku)), orderBy: [asc(variants.sortOrder), asc(variants.id)] },
    },
  });
  const out: GiftOption[] = [];
  for (const p of rows) {
    if (isSaleSlug(p.slug)) continue;
    const v = p.variants.find((x) => x.ydSku && (x.stock === null || x.stock > 0));
    if (!v?.ydSku) continue;
    out.push({ variantId: v.id, productId: p.id, slug: p.slug, title: p.title.split(" — ")[0].trim(), image: p.images[0]?.url ?? null, ydSku: v.ydSku });
  }
  // a padrão (GIFT.ydSku) primeiro
  return out.sort((a, b) => Number(b.ydSku === GIFT?.ydSku) - Number(a.ydSku === GIFT?.ydSku));
}

/** O mesmo, em cache (tag "products"), para a sacola e o checkout. */
export async function getGiftOptions(): Promise<GiftOption[]> {
  "use cache";
  cacheTag("products");
  cacheLife("max");
  return queryGiftOptions();
}
