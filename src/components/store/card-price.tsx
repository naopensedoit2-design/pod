"use client";

import { formatBRL } from "@/lib/format";
import { priceLines, type PricingConfig } from "./pricing";
import { usePricing } from "./promo-client";

/** Preço do card da vitrine ("de" riscado, "R$ X no pix" e parcelas), com o Pix da promoção em vigor. */
export function CardPrice({ priceCents, compareAtCents, pricing }: { priceCents: number; compareAtCents: number | null; pricing: PricingConfig }) {
  const p = priceLines(priceCents, usePricing(pricing));
  return (
    <>
      <p className="mt-0.5 text-[13px] sm:text-[14px]">
        {compareAtCents && compareAtCents > priceCents && (
          <>
            <span className="sr-only">de </span>
            <s className="mr-1.5 text-neutral-500">{formatBRL(compareAtCents)}</s>
          </>
        )}
        <strong>
          {formatBRL(p.hasPix ? p.pix : priceCents)}
          {p.hasPix && " no pix"}
        </strong>
      </p>
      <p className="text-[12px] text-neutral-500">{p.installmentLabel}</p>
    </>
  );
}
