"use client";

import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/format";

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

/** Relógio compartilhado (1 s); 0 no servidor e na hidratação (nada dependente da hora renderiza, sem mismatch). */
function useNow(): number {
  return useSyncExternalStore(subscribe, () => now || Date.now(), () => 0);
}

/** Milissegundos até o fim; null no servidor/hidratação. */
export function useBlackLeft(): number | null {
  const t = useNow();
  if (!t) return null;
  return Math.max(0, BLACK_END - t);
}

const pad = (n: number) => String(n).padStart(2, "0");
function split(ms: number) {
  return [
    Math.floor(ms / 86_400_000),
    Math.floor((ms % 86_400_000) / 3_600_000),
    Math.floor((ms % 3_600_000) / 60_000),
    Math.floor((ms % 60_000) / 1000),
  ];
}
export function formatLeft(ms: number) {
  const [d, h, m, s] = split(ms);
  return `${d > 0 ? `${d}d ` : ""}${pad(h)}:${pad(m)}:${pad(s)}`;
}

const UNITS = [
  { long: "Dias", short: "d" },
  { long: "Horas", short: "h" },
  { long: "Min", short: "m" },
  { long: "Seg", short: "s" },
];

/** Dois algarismos; cada um desliza de cima quando muda (a key remonta só o algarismo que trocou). */
function Digits({ value }: { value: number | null }) {
  if (value == null) return <span className="invisible">00</span>;
  return (
    <>
      {pad(value)
        .split("")
        .map((c, i) => (
          <span key={`${i}-${c}`} className="black-tick inline-block">
            {c}
          </span>
        ))}
    </>
  );
}

/** Contador em tiles. `parts` null = placeholder com a mesma largura (antes do mount). */
function Tiles({ parts, variant }: { parts: number[] | null; variant: "bar" | "bar-compact" | "line" }) {
  if (variant === "bar") {
    return (
      <span className="flex items-start gap-[5px]" aria-hidden>
        {UNITS.map((u, i) => (
          <span key={u.long} className="flex items-start gap-[5px]">
            {i > 0 && <span className="flex h-[19px] items-center text-[11px] leading-none text-cream/35">:</span>}
            <span className="flex w-[26px] flex-col items-center whitespace-nowrap">
              <span className="flex h-[19px] w-[26px] items-center justify-center overflow-hidden bg-cream/[0.08] text-[11.5px] leading-none font-semibold text-cream tabular-nums ring-1 ring-cream/15 ring-inset">
                <Digits value={parts?.[i] ?? null} />
              </span>
              <span className="mt-[2px] text-[6.5px] leading-none font-medium tracking-[0.2em] text-cream/45 uppercase">{u.long}</span>
            </span>
          </span>
        ))}
      </span>
    );
  }
  if (variant === "bar-compact") {
    return (
      <span className="flex items-center gap-[3px]" aria-hidden>
        {UNITS.map((u, i) => (
          <span
            key={u.long}
            className="flex h-[20px] items-center overflow-hidden bg-cream/[0.08] pr-[4px] pl-[5px] text-[11px] leading-none font-semibold text-cream tabular-nums ring-1 ring-cream/15 ring-inset"
          >
            <Digits value={parts?.[i] ?? null} />
            <span className="ml-[2px] text-[9px] font-medium text-cream/50 normal-case">{u.short}</span>
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-[3px] align-middle" aria-hidden>
      {UNITS.map((u, i) => (
        <span key={u.long} className="flex h-[19px] items-center overflow-hidden bg-black pr-[3px] pl-[4px] sm:pr-[4px] sm:pl-[5px] text-[11px] leading-none font-semibold text-cream tabular-nums">
          <Digits value={parts?.[i] ?? null} />
          <span className="ml-[2px] text-[9px] font-medium text-cream/55 normal-case">{u.short}</span>
        </span>
      ))}
    </span>
  );
}

function srLeft(parts: number[]) {
  const [d, h, m] = parts;
  return `Termina em ${d} dias, ${h} horas e ${m} minutos`;
}

/**
 * Faixa da Black no topo (uma linha, 44 px), link para /produtos. Antes do mount mostra a estrutura com o
 * contador vazio (mesma largura). Depois do fim some e mostra `children` (faixas configuradas no painel).
 */
export function BlackBar({ children }: { children?: ReactNode }) {
  const t = useNow();
  const left = t ? Math.max(0, BLACK_END - t) : null;
  if (left === 0) return <>{children}</>;
  const parts = left == null ? null : split(left);
  // Celular: "BLACK LENTO" e a oferta se alternam a cada 4 s (derivado do relógio, sem outro timer).
  const showOffer = t ? Math.floor(t / 4000) % 2 === 1 : false;

  return (
    <Link href="/produtos" className="group block bg-black text-cream" aria-label="Black Lento: 20% off no Pix e frete grátis. Ver produtos">
      <div className="font-wide mx-auto flex h-11 max-w-[1600px] items-center justify-between gap-3 px-4 uppercase md:grid md:grid-cols-[1fr_auto_1fr] lg:px-12">
        {/* Marca da campanha */}
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="relative flex h-[7px] w-[7px] shrink-0" aria-hidden>
            <span className="black-ping absolute inset-0 rounded-full bg-brand" />
            <span className="relative h-[7px] w-[7px] rounded-full bg-brand" />
          </span>
          {/* Desktop: fixo. Celular: alterna com a oferta, os dois na mesma célula (sem pular largura). */}
          <span className="hidden text-[11px] font-extrabold tracking-[0.28em] whitespace-nowrap md:inline">
            <span className="black-sweep">Black Lento</span>
          </span>
          <span className="grid text-[10.5px] font-extrabold tracking-[0.22em] whitespace-nowrap md:hidden">
            <span className={cn("col-start-1 row-start-1 transition-[opacity,transform] duration-500", showOffer ? "-translate-y-1 opacity-0" : "opacity-100")}>
              <span className="black-sweep">Black Lento</span>
            </span>
            <span
              className={cn("col-start-1 row-start-1 text-cream transition-[opacity,transform] duration-500", showOffer ? "opacity-100" : "translate-y-1 opacity-0")}
              aria-hidden
            >
              20% off <span className="text-brand">Pix</span>
            </span>
          </span>
        </span>

        {/* Oferta (desktop) */}
        <span className="hidden items-center gap-3 text-[10.5px] tracking-[0.24em] whitespace-nowrap text-cream/85 md:flex">
          <span>
            <strong className="font-extrabold text-cream">20% off</strong> no Pix
          </span>
          <span className="h-[3px] w-[3px] rounded-full bg-brand" aria-hidden />
          <span>
            <strong className="font-extrabold text-cream">Frete grátis</strong>
          </span>
          <span className="ml-1 hidden text-cream/40 transition-colors group-hover:text-cream xl:inline" aria-hidden>
            Ver peças →
          </span>
        </span>

        {/* Contador */}
        <span className="flex shrink-0 items-center justify-end gap-3">
          <span className="relative -top-[4px] hidden text-[9px] tracking-[0.26em] whitespace-nowrap text-cream/55 lg:inline">Termina em</span>
          <span className="hidden md:block">
            <Tiles parts={parts} variant="bar" />
          </span>
          <span className="md:hidden">
            <Tiles parts={parts} variant="bar-compact" />
          </span>
          {parts && <span className="sr-only">{srLeft(parts)}</span>}
        </span>
      </div>
    </Link>
  );
}

/** Linha curta com o contador em tiles (perto do Comprar e no carrinho). */
export function BlackLine({ className }: { className?: string }) {
  const left = useBlackLeft();
  if (left === 0) return null;
  const parts = left == null ? null : split(left);
  return (
    <p className={cn("font-wide flex items-center gap-2 text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase sm:gap-2.5 sm:text-[10px] sm:tracking-[0.2em]", className)}>
      <span className="flex items-center gap-1.5 whitespace-nowrap">
        <span className="h-[5px] w-[5px] rounded-full bg-brand" aria-hidden />
        <span>
          <strong className="font-extrabold text-black">Black Lento</strong> <span className="max-[359px]:hidden">termina em</span>
        </span>
      </span>
      <Tiles parts={parts} variant="line" />
      {parts && <span className="sr-only">{srLeft(parts)}</span>}
    </p>
  );
}
