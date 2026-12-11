"use client";

import { cn } from "@/lib/format";
import { GIFT, bundleShowsGift, giftMissing, giftUnits } from "@/lib/promo";
import { usePromo } from "./promo-client";

/**
 * Brinde no carrinho e no checkout: "faltam N camisetas" ou a linha da ecobag grátis (regra em src/lib/promo.ts). No
 * progressivo o "faltam" fica com a barra das faixas ("Falta 1 peça para 20% OFF + ecobag de brinde"); aqui, só a linha.
 */
export function GiftNote({ lines, className }: { lines: readonly { title: string; quantity: number }[]; className?: string }) {
  const promo = usePromo();
  if (!GIFT || !lines.length) return null;
  const units = giftUnits(lines);
  if (units === 0) return null;
  const missing = giftMissing(units);
  if (missing > 0) {
    if (bundleShowsGift(promo?.bundle)) return null;
    return (
      <p className={cn("text-[13px]", className)}>
        🎁 Falta{missing > 1 ? "m" : ""} <strong>{missing} {missing === 1 ? "camiseta" : "camisetas"}</strong> para ganhar a <strong>{GIFT.title}</strong> de brinde.
      </p>
    );
  }
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={GIFT.image} alt="" className="aspect-[3/4] w-14 shrink-0 bg-white object-contain" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">🎁 {GIFT.title}</p>
        <p className="text-xs text-neutral-500">Brinde por levar {GIFT.minUnits} camisetas ou mais</p>
      </div>
      <p className="text-sm font-semibold text-green-700">Grátis</p>
    </div>
  );
}
