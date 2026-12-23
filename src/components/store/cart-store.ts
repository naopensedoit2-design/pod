"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { safeLocal } from "@/lib/safe-storage";

export type CartLine = {
  variantId: number;
  productId: number;
  slug: string;
  title: string;
  variantLabel: string;
  image: string | null;
  unitPriceCents: number;
  quantity: number;
  maxQuantity: number | null;
};

type CartState = {
  lines: CartLine[];
  open: boolean;
  hydrated: boolean;
  add: (line: CartLine) => void;
  setQuantity: (variantId: number, quantity: number) => void;
  remove: (variantId: number) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
  /** Atualiza o preço unitário das linhas com o preço atual do servidor (variantId → centavos). */
  reprice: (prices: Record<number, number>) => void;
  /** Ecobag escolhida como brinde (variação); null = a padrão. O servidor confere (resolveGift). */
  giftVariantId: number | null;
  setGift: (variantId: number | null) => void;
};

const MAX_PER_LINE = 20;

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      open: false,
      hydrated: false,
      giftVariantId: null,
      setGift: (giftVariantId) => set({ giftVariantId }),
      add: (line) =>
        set((s) => {
          const existing = s.lines.find((l) => l.variantId === line.variantId);
          const cap = Math.min(MAX_PER_LINE, line.maxQuantity ?? MAX_PER_LINE);
          if (existing) {
            return {
              open: true,
              lines: s.lines.map((l) =>
                l.variantId === line.variantId ? { ...l, ...line, quantity: Math.min(cap, l.quantity + line.quantity) } : l,
              ),
            };
          }
          return { open: true, lines: [...s.lines, { ...line, quantity: Math.min(cap, line.quantity) }] };
        }),
      setQuantity: (variantId, quantity) =>
        set((s) => ({
          lines: s.lines
            .map((l) =>
              l.variantId === variantId
                ? { ...l, quantity: Math.max(0, Math.min(quantity, Math.min(MAX_PER_LINE, l.maxQuantity ?? MAX_PER_LINE))) }
                : l,
            )
            .filter((l) => l.quantity > 0),
        })),
      remove: (variantId) => set((s) => ({ lines: s.lines.filter((l) => l.variantId !== variantId) })),
      clear: () => set({ lines: [] }),
      setOpen: (open) => set({ open }),
      reprice: (prices) =>
        set((s) => ({
          lines: s.lines.map((l) => (typeof prices[l.variantId] === "number" && prices[l.variantId] !== l.unitPriceCents ? { ...l, unitPriceCents: prices[l.variantId] } : l)),
        })),
    }),
    {
      name: "loja-carrinho",
      // Armazenamento que nunca lança (src/lib/safe-storage.ts): se o navegador recusar o localStorage, o carrinho segue
      // valendo na memória da aba em vez de derrubar a loja (sem isso o persist some e `persist.rehydrate` quebra).
      storage: createJSONStorage(() => safeLocal),
      skipHydration: true,
      partialize: (s) => ({ lines: s.lines, giftVariantId: s.giftVariantId }),
      onRehydrateStorage: () => () => {
        useCart.setState({ hydrated: true });
      },
    },
  ),
);

/** Linhas no formato do cálculo da promoção (src/lib/promo.ts); o título decide se a peça conta (só camisetas). */
export function promoLines(lines: CartLine[]) {
  return lines.map((l) => ({ key: l.variantId, unitPriceCents: l.unitPriceCents, quantity: l.quantity, title: l.title, slug: l.slug }));
}

export function cartSubtotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity, 0);
}
