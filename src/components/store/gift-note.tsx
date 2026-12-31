"use client";

import { useState } from "react";
import { cn } from "@/lib/format";
import { GIFT, bundleShowsGift, giftMissing, giftUnits, resolveGift, type GiftOption } from "@/lib/promo";
import { useCart } from "./cart-store";
import { usePromo } from "./promo-client";

/**
 * Brinde no carrinho e no checkout (regra em src/lib/promo.ts): "faltam N camisetas" ou o cartão "Seu brinde", em
 * destaque, com a ecobag escolhida (foto e nome) e "Trocar" para escolher outra entre as disponíveis (24/12). A escolha
 * fica no carrinho e vai no pedido; o servidor confere (resolveGift). No progressivo o "faltam" fica com a barra das faixas.
 */
export function GiftNote({
  lines,
  options = [],
  className,
}: {
  lines: readonly { title: string; quantity: number; slug?: string }[];
  /** Ecobags que podem ir de brinde (getGiftOptions); vazio = mostra o brinde padrão, sem escolha. */
  options?: GiftOption[];
  className?: string;
}) {
  const promo = usePromo();
  const giftVariantId = useCart((s) => s.giftVariantId);
  const setGift = useCart((s) => s.setGift);
  const [trocando, setTrocando] = useState(false);
  if (!GIFT || !lines.length) return null;
  const units = giftUnits(lines);
  if (units === 0) return null;
  const missing = giftMissing(units);
  if (missing > 0) {
    if (bundleShowsGift(promo?.bundle)) return null;
    return (
      <p className={cn("text-[13px]", className)}>
        🎁 Falta{missing > 1 ? "m" : ""} <strong>{missing} {missing === 1 ? "camiseta" : "camisetas"}</strong> para ganhar uma <strong>ecobag</strong> de brinde.
      </p>
    );
  }
  const brinde = resolveGift(lines, options, giftVariantId);
  const nome = brinde?.title ?? GIFT.title;
  const foto = brinde?.image ?? GIFT.image;
  return (
    <div className={className}>
      <div className="border-2 border-emerald-600 bg-emerald-50 p-3">
        <p className="font-wide text-[11px] font-extrabold tracking-[0.16em] text-emerald-800 uppercase">🎁 Seu brinde</p>
        <div className="mt-2 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={foto} alt="" className="aspect-[3/4] w-14 shrink-0 bg-white object-contain" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">{nome}</p>
            <p className="text-xs text-neutral-600">Grátis por levar {GIFT.minUnits} camisetas ou mais. Pode chegar em um pacote separado.</p>
          </div>
          {options.length > 1 && (
            <button
              type="button"
              onClick={() => setTrocando((v) => !v)}
              aria-expanded={trocando}
              className="h-10 shrink-0 border border-emerald-700 bg-white px-3 text-xs font-bold tracking-wide text-emerald-900 uppercase"
            >
              {trocando ? "Fechar" : "Trocar"}
            </button>
          )}
        </div>
        {options.length > 1 && !trocando && <p className="mt-2 text-xs text-emerald-900">Dá para escolher outra ecobag: toque em “Trocar”.</p>}
        {trocando && (
          <ul className="mt-3 grid grid-cols-3 gap-2" aria-label="Escolha a ecobag do brinde">
            {options.map((o) => {
              const ativa = o.variantId === brinde?.variantId;
              return (
                <li key={o.variantId}>
                  <button
                    type="button"
                    aria-pressed={ativa}
                    onClick={() => {
                      setGift(o.variantId);
                      setTrocando(false);
                    }}
                    className={cn("block w-full border bg-white p-1.5 text-left", ativa ? "border-2 border-emerald-700" : "border-neutral-300 hover:border-black")}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {o.image && <img src={o.image} alt="" className="aspect-[3/4] w-full bg-white object-contain" />}
                    <span className="mt-1 block text-[11px] leading-tight font-medium">{o.title.replace(/^Ecobag\s+/i, "")}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
