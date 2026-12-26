"use client";

import { cn } from "@/lib/format";
import { isSaleSlug, SALE_NOTE } from "@/lib/sale";
import { usePromo } from "./promo-client";

/** Aviso da peça SALE. Só aparece enquanto há desconto por quantidade: sem ele, não há do que ficar de fora. */
export function SaleNote({ slug, className }: { slug?: string | null; className?: string }) {
  const promo = usePromo();
  if (!promo?.bundle || !isSaleSlug(slug)) return null;
  return <span className={cn("block font-semibold text-brand", className)}>{SALE_NOTE}</span>;
}
