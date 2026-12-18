"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { safeLocal } from "@/lib/safe-storage";
import { useCart } from "./cart-store";
import { NewsletterForm } from "./newsletter-form";

const KEY = "lento-club-popup";
const DAYS = 7;

function seen() {
  try {
    if (document.cookie.includes(`${KEY}=1`)) return true;
    const t = Number(safeLocal.getItem(KEY) ?? 0);
    return t > 0 && Date.now() - t < DAYS * 864e5;
  } catch {
    return false;
  }
}

function markSeen() {
  safeLocal.setItem(KEY, String(Date.now())); // bloqueado: fica na memória da aba e no cookie
  document.cookie = `${KEY}=1; max-age=${DAYS * 86400}; path=/; samesite=lax`;
}

/** "Entre pro clube", só na home: saída pelo topo no desktop; no celular após 25 s ou 50% de rolagem. Uma vez a cada 7 dias. */
export function ClubPopup({ percent }: { percent: number }) {
  const pathname = usePathname();
  const cartOpen = useCart((s) => s.open);
  const [open, setOpen] = useState(false);
  // Só na home (18/12, aprovado pelo dono): nunca no produto, na sacola, no checkout nem no pedido, onde interrompia a compra.
  const blocked = pathname !== "/" || cartOpen;

  useEffect(() => {
    if (blocked || open || seen()) return;
    const show = () => {
      if (seen() || useCart.getState().open) return;
      markSeen();
      setOpen(true);
    };
    const desktop = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (desktop) {
      const onOut = (e: MouseEvent) => {
        if (!e.relatedTarget && e.clientY <= 0) show();
      };
      document.addEventListener("mouseout", onOut);
      return () => document.removeEventListener("mouseout", onOut);
    }
    const timer = window.setTimeout(show, 25000);
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max >= 0.5) show();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [blocked, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open || blocked) return null;
  return (
    <div className="animate-fade-in fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="club-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[460px] bg-black px-7 pt-10 pb-8 text-cream sm:px-10"
      >
        <button type="button" onClick={() => setOpen(false)} aria-label="Fechar" className="absolute top-3 right-4 text-2xl leading-none text-cream/70 hover:text-cream">
          ×
        </button>
        <p className="font-wide text-[11px] tracking-[0.3em] text-brand uppercase">✦ Members only ✦</p>
        <h2 id="club-title" className="font-wide mt-3 text-3xl leading-tight font-extrabold tracking-wide uppercase">
          Entre pro clube.
        </h2>
        <p className="mt-2 text-base text-cream/85">Ganhe {percent}% na primeira compra.</p>
        <div className="mt-6">
          <NewsletterForm dark source="popup" cta="Quero meu cupom" stack />
        </div>
        <button type="button" onClick={() => setOpen(false)} className="mt-4 text-xs text-cream/50 underline underline-offset-4 hover:text-cream/80">
          Agora não
        </button>
      </div>
    </div>
  );
}
