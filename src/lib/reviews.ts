import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { reviews } from "@/db/schema";

export type PublicReview = {
  id: string;
  name: string;
  city: string | null;
  rating: number;
  body: string;
  source: string;
  createdAt: string;
};

export type ProductReviews = { average: number; count: number; items: PublicReview[] };

/** "Maria Silva Souza" → "Maria S." */
export function shortName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? "";
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

/** Avaliações aprovadas de um produto (só o que já passou pela revisão do painel). */
export async function getProductReviews(productId: number): Promise<ProductReviews> {
  "use cache";
  cacheTag("reviews");
  cacheLife("max");
  try {
    const rows = await db
      .select()
      .from(reviews)
      .where(and(eq(reviews.productId, productId), eq(reviews.status, "approved")))
      .orderBy(desc(reviews.createdAt))
      .limit(100);
    const count = rows.length;
    const average = count ? rows.reduce((s, r) => s + r.rating, 0) / count : 0;
    return {
      average,
      count,
      items: rows.map((r) => ({
        id: r.id,
        name: shortName(r.name),
        city: r.city,
        rating: r.rating,
        body: r.body,
        source: r.source,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch {
    return { average: 0, count: 0, items: [] };
  }
}
