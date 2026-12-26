"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Cabeçalho próprio do checkout: "Voltar", a logo e "Compra segura". Sem faixa de promoção, menu, busca nem carrinho
 * (o cabeçalho da loja some aqui pelo CSS `body:has([data-checkout-page]) .store-chrome`, em globals.css, com a marca do
 * CheckoutMarker abaixo): menos saídas no meio da compra e o primeiro campo mais perto do topo. A página do pedido usa o
 * mesmo cabeçalho enquanto o código Pix está na tela.
 */
export function CheckoutHeader({ logoUrl, logoHeight, name }: { logoUrl: string; logoHeight: number; name: string }) {
  const router = useRouter();
  return (
    <header className="border-b border-neutral-200 bg-surface">
      <div className="mx-auto grid h-14 max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-2 sm:px-4">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/produtos"))}
          className="flex h-11 items-center gap-1 justify-self-start px-2 text-[15px] text-neutral-800"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m15 18-6-6 6-6" />
          </svg>
          Voltar
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoUrl} alt={name} style={{ height: Math.min(logoHeight, 36) }} className="w-auto max-w-[140px] object-contain" />
        <p className="flex items-center gap-1.5 justify-self-end px-2 text-[13px] font-semibold text-neutral-800">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="4.5" y="10.5" width="15" height="10" rx="1.5" />
            <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
          </svg>
          Compra segura
        </p>
      </div>
    </header>
  );
}

/**
 * Marca da página do checkout para o CSS esconder o cabeçalho da loja. Vem já no HTML (sem piscar o cabeçalho) e sai no
 * "Voltar": com Cache Components o Next guarda a página do checkout escondida na memória e desliga os efeitos dela; sem
 * tirar a marca, o cabeçalho da loja (menu e carrinho) continuava sumido no produto até recarregar (corrigido em 19/12).
 */
export function CheckoutMarker() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.setAttribute("data-checkout-page", "");
    return () => el?.removeAttribute("data-checkout-page");
  }, []);
  return <div ref={ref} data-checkout-page hidden />;
}
