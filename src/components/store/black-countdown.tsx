"use client";

import { useSyncExternalStore, type ReactNode } from "react";

/** Fim da Black Lento: 07/12/2026 23:59 (America/Sao_Paulo, UTC-3). */
export const BLACK_END = Date.parse("2026-12-07T23:59:00-03:00");

let now = 0;
const subs = new Set<() => void>();
let timer: number | undefined;
function subscribe(cb: () => void) {
  subs.add(cb);
  if (timer === undefined) {
    now = Date.now();
    timer = window.setInterval(() => {
      now = Date.now();
      subs.forEach((f) => f());
    }, 1000);
  }
  return () => {
    subs.delete(cb);
    if (!subs.size && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

/** Milissegundos até o fim; null no servidor/hidratação (nada renderiza, sem mismatch). */
export function useBlackLeft(): number | null {
  const t = useSyncExternalStore(subscribe, () => now || Date.now(), () => 0);
  if (!t) return null;
  return Math.max(0, BLACK_END - t);
}

const pad = (n: number) => String(n).padStart(2, "0");
export function formatLeft(ms: number) {
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${d > 0 ? `${d}d ` : ""}${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** Faixa fina no topo; depois do fim some e mostra `children` (a faixa de promoção do painel). */
export function BlackBar({ children }: { children?: ReactNode }) {
  const left = useBlackLeft();
  if (left === null) return null;
  if (left === 0) return <>{children}</>;
  return (
    <div className="flex min-h-7 flex-wrap items-center justify-center gap-x-2 bg-black px-3 py-0.5 text-center text-[10px] leading-tight font-bold text-white sm:text-[12px] sm:tracking-wide">
      <span>BLACK LENTO · 20% OFF NO PIX + FRETE GRÁTIS · TERMINA 07/12</span>
      <span className="tabular-nums text-brand">{formatLeft(left)}</span>
    </div>
  );
}

/** Linha curta com o contador (perto do Comprar e no carrinho). */
export function BlackLine({ className }: { className?: string }) {
  const left = useBlackLeft();
  if (!left) return null;
  return (
    <p className={`text-[12px] font-medium text-neutral-700 ${className ?? ""}`}>
      Black Lento termina em <span className="tabular-nums font-bold text-black">{formatLeft(left)}</span>
    </p>
  );
}
