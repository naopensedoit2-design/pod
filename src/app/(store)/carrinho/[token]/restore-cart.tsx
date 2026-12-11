"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useCart, type CartLine } from "@/components/store/cart-store";

/**
 * Link "Finalizar compra" do e-mail de checkout abandonado: junta as peças ao carrinho deste navegador (sem apagar o que
 * já estiver nele), preenche o e-mail do checkout se estiver vazio e leva direto ao checkout.
 */
export function RestoreCart({ lines, email }: { lines: CartLine[]; email: string }) {
  const router = useRouter();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void (async () => {
      await useCart.persist.rehydrate();
      const merged = [...useCart.getState().lines];
      for (const l of lines) {
        const i = merged.findIndex((m) => m.variantId === l.variantId);
        if (i >= 0) merged[i] = { ...merged[i], ...l, quantity: Math.max(merged[i].quantity, l.quantity) };
        else merged.push(l);
      }
      useCart.setState({ lines: merged, open: false });
      try {
        const saved = JSON.parse(localStorage.getItem("loja-checkout") ?? "{}") as Record<string, string>;
        if (!saved.email) localStorage.setItem("loja-checkout", JSON.stringify({ ...saved, email }));
      } catch {
        // armazenamento indisponível: o cliente digita o e-mail
      }
      router.replace("/checkout");
    })();
  }, [lines, email, router]);

  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="font-wide text-sm font-bold tracking-[0.16em] uppercase">Separando sua seleção…</p>
      <Link href="/checkout" className="mt-4 inline-block text-xs underline underline-offset-4">
        Ir para o checkout
      </Link>
    </div>
  );
}
