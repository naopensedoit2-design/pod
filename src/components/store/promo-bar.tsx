"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { bundleMissing, promoLastDay, type BundleRule, type PromoPhase } from "@/lib/promo";
import { useNow, usePromo } from "./promo-client";

/**
 * Faixa do topo, linha perto do Comprar e aviso do Leve 2, conforme a promoção em vigor (src/lib/promo.ts).
 * - Black Lento prorrogada: contador até o fim da fase (10/12 23:59:59).
 * - Leve 2: sem contador. A faixa da Black some sozinha na virada.
 * - Sem promoção: as faixas do painel (`children`).
 */

const pad = (n: number) => String(n).padStart(2, "0");
function split(ms: number) {
  return [
    Math.floor(ms / 86_400_000),
    Math.floor((ms % 86_400_000) / 3_600_000),
    Math.floor((ms % 3_600_000) / 60_000),
    Math.floor((ms % 60_000) / 1000),
  ];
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
            className={cn(
              "flex h-[20px] items-center overflow-hidden bg-cream/[0.08] pr-[4px] pl-[5px] text-[11px] leading-none font-semibold text-cream tabular-nums ring-1 ring-cream/15 ring-inset",
              i === 3 && "max-[359px]:hidden",
            )}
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
        <span key={u.long} className="flex h-[19px] items-center overflow-hidden bg-black pr-[3px] pl-[4px] text-[11px] leading-none font-semibold text-cream tabular-nums sm:pr-[4px] sm:pl-[5px]">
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

/** Ponto vermelho "ao vivo". */
function LiveDot() {
  return (
    <span className="relative flex h-[7px] w-[7px] shrink-0" aria-hidden>
      <span className="black-ping absolute inset-0 rounded-full bg-brand" />
      <span className="relative h-[7px] w-[7px] rounded-full bg-brand" />
    </span>
  );
}

/** Mensagens que se alternam no celular, na mesma célula (sem pular largura). `step` vem do relógio compartilhado. */
function Rotator({ items, step, className }: { items: ReactNode[]; step: number; className?: string }) {
  const n = items.length;
  return (
    <span className={cn("grid", className)}>
      {items.map((it, i) => (
        <span
          key={i}
          aria-hidden={i !== 0}
          className={cn(
            "col-start-1 row-start-1 transition-[opacity,transform] duration-500",
            i === step ? "opacity-100" : i === (step + n - 1) % n ? "-translate-y-1 opacity-0" : "translate-y-1 opacity-0",
          )}
        >
          {it}
        </span>
      ))}
    </span>
  );
}

/**
 * Faixa do topo (uma linha, 44 px, link para /produtos). Durante a Black: "BLACK LENTO PRORROGADA · 20% OFF NO PIX +
 * FRETE GRÁTIS · TERMINA 10/12" com contador. No Leve 2: "LEVE 2: A 2ª PEÇA SAI COM 30% OFF · FRETE GRÁTIS PRA TODO
 * O BRASIL", sem contador. Sem promoção: `children` (faixas configuradas no painel).
 */
export function PromoTopBar({ children }: { children?: ReactNode }) {
  const promo = usePromo();
  if (!promo) return <>{children}</>;
  if (promo.bundle) return <BundleBar promo={promo} rule={promo.bundle} />;
  if (promo.endsAt != null) return <CountdownBar promo={promo} endsAt={promo.endsAt} />;
  return <>{children}</>;
}

function CountdownBar({ promo, endsAt }: { promo: PromoPhase; endsAt: number }) {
  const t = useNow();
  const left = t ? Math.max(0, endsAt - t) : null;
  const parts = left == null ? null : split(left);
  const step = t ? Math.floor(t / 3500) % 3 : 0;
  const pix = `${promo.pixDiscountPercent}% off`;
  const lastDay = promoLastDay(promo);

  return (
    <Link
      href="/produtos"
      className="group block bg-black text-cream"
      aria-label={`Black Lento prorrogada: ${pix} no Pix e frete grátis, termina ${lastDay}. Ver produtos`}
    >
      <div className="font-wide mx-auto flex h-11 max-w-[1600px] items-center justify-between gap-3 px-4 uppercase md:grid md:grid-cols-[1fr_auto_1fr] lg:px-12">
        {/* Marca da campanha */}
        <span className="flex min-w-0 items-center gap-2.5">
          <LiveDot />
          <span className="hidden text-[11px] font-extrabold tracking-[0.24em] whitespace-nowrap md:inline lg:tracking-[0.28em]">
            <span className="black-sweep lg:hidden">Black prorrogada</span>
            <span className="black-sweep hidden lg:inline">Black Lento prorrogada</span>
          </span>
          {/* Celular: nome, oferta e frete se alternam (3,5 s cada) */}
          <Rotator
            step={step}
            className="text-[9.5px] font-extrabold tracking-[0.14em] whitespace-nowrap min-[400px]:text-[10.5px] min-[400px]:tracking-[0.2em] md:hidden"
            items={[
              <span key="n" className="black-sweep">
                Black prorrogada
              </span>,
              <span key="p" className="text-cream">
                {pix} <span className="text-brand">no Pix</span>
              </span>,
              <span key="f" className="text-cream">
                Frete <span className="text-brand">grátis</span>
              </span>,
            ]}
          />
        </span>

        {/* Oferta (desktop) */}
        <span className="hidden items-center gap-2.5 text-[10.5px] tracking-[0.2em] whitespace-nowrap text-cream/85 md:flex lg:gap-3 lg:tracking-[0.24em]">
          <span>
            <strong className="font-extrabold text-cream">{pix}</strong> no Pix
          </span>
          <span className="font-extrabold text-brand" aria-hidden>
            +
          </span>
          <span>
            <strong className="font-extrabold text-cream">Frete grátis</strong>
          </span>
          <span className="ml-1 hidden text-cream/40 transition-colors group-hover:text-cream 2xl:inline" aria-hidden>
            Ver peças →
          </span>
        </span>

        {/* Prazo e contador */}
        <span className="flex shrink-0 items-center justify-end gap-3">
          <span className="relative -top-[4px] hidden text-[9px] tracking-[0.26em] whitespace-nowrap text-cream/55 lg:inline">Termina {lastDay}</span>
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

function BundleBar({ promo, rule }: { promo: PromoPhase; rule: BundleRule }) {
  const t = useNow();
  const step = t ? Math.floor(t / 4000) % 2 : 0;
  const offer = `a ${rule.every}ª peça sai com ${rule.percentOff}% off`;

  return (
    <Link href="/produtos" className="group block bg-black text-cream" aria-label={`${promo.label}: ${offer}. Frete grátis pra todo o Brasil. Ver produtos`}>
      <div className="font-wide mx-auto flex h-11 max-w-[1600px] items-center justify-center gap-2.5 px-4 uppercase lg:px-12">
        <LiveDot />
        {/* Desktop: uma linha só */}
        <span className="hidden items-center gap-3 text-[10.5px] tracking-[0.2em] whitespace-nowrap text-cream/85 md:flex lg:tracking-[0.24em]">
          <span>
            <strong className="black-sweep font-extrabold tracking-[0.28em]">{promo.label}:</strong>{" "}
            <strong className="font-extrabold text-cream">{offer}</strong>
          </span>
          <span className="h-[3px] w-[3px] rounded-full bg-brand" aria-hidden />
          <span>
            <strong className="font-extrabold text-cream">Frete grátis</strong> pra todo o Brasil
          </span>
          <span className="ml-1 hidden text-cream/40 transition-colors group-hover:text-cream xl:inline" aria-hidden>
            Ver peças →
          </span>
        </span>
        {/* Celular: oferta e frete se alternam (4 s) */}
        <Rotator
          step={step}
          className="text-[10px] font-extrabold tracking-[0.12em] whitespace-nowrap max-[359px]:text-[9px] max-[359px]:tracking-[0.06em] md:hidden"
          items={[
            <span key="o">
              <span className="black-sweep">{promo.label}:</span> <span className="text-cream">{offer}</span>
            </span>,
            <span key="f" className="text-cream">
              Frete <span className="text-brand">grátis</span> pra todo o Brasil
            </span>,
          ]}
        />
      </div>
    </Link>
  );
}

/**
 * Linha curta perto do Comprar, no carrinho e no checkout: contador da Black ou "Leve 2: a 2ª sai com 30% OFF".
 * `compact`: só o nome curto (gaveta do carrinho, que é estreita mesmo no desktop). `bundle={false}`: some no Leve 2.
 */
export function PromoLine({ className, compact = false, bundle = true }: { className?: string; compact?: boolean; bundle?: boolean }) {
  const promo = usePromo();
  if (!promo) return null;
  if (promo.bundle) {
    if (!bundle) return null;
    return (
      <p className={cn("font-wide flex items-center gap-1.5 text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase sm:text-[10px] sm:tracking-[0.2em]", className)}>
        <span className="h-[5px] w-[5px] shrink-0 rounded-full bg-brand" aria-hidden />
        <span>
          <strong className="font-extrabold text-black">{promo.label}:</strong> a {promo.bundle.every}ª sai com{" "}
          <strong className="font-extrabold text-black">{promo.bundle.percentOff}% OFF</strong>
        </span>
      </p>
    );
  }
  if (promo.endsAt == null) return null;
  return <CountdownLine endsAt={promo.endsAt} compact={compact} className={className} />;
}

function CountdownLine({ endsAt, compact, className }: { endsAt: number; compact: boolean; className?: string }) {
  const t = useNow();
  const left = t ? Math.max(0, endsAt - t) : null;
  if (left === 0) return null;
  const parts = left == null ? null : split(left);
  return (
    <p className={cn("font-wide flex items-center gap-2 text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase sm:gap-2.5 sm:text-[10px] sm:tracking-[0.2em]", className)}>
      <span className="flex items-center gap-1.5 whitespace-nowrap">
        <span className="h-[5px] w-[5px] rounded-full bg-brand" aria-hidden />
        <span>
          {compact ? (
            <strong className="font-extrabold text-black">Black prorrogada</strong>
          ) : (
            <>
              <strong className="font-extrabold text-black">
                Black <span className="hidden sm:inline">Lento </span>prorrogada
              </strong>{" "}
              <span className="hidden sm:inline">termina em</span>
            </>
          )}
        </span>
      </span>
      <Tiles parts={parts} variant="line" />
      {parts && <span className="sr-only">{srLeft(parts)}</span>}
    </p>
  );
}

/**
 * Aviso do Leve 2 com barra de progresso (carrinho e checkout). Com 1 peça: "Adicione mais 1 peça e ganhe 30% OFF na
 * de menor valor"; fechando o par, confirma o desconto.
 */
export function BundleProgress({ label, rule, units, discountedUnits, className }: { label: string; rule: BundleRule; units: number; discountedUnits: number; className?: string }) {
  if (units <= 0) return null;
  const missing = bundleMissing(units, rule);
  const progress = missing === 0 ? 100 : Math.round(((rule.every - missing) / rule.every) * 100);
  const peca = (n: number) => (n === 1 ? "peça" : "peças");
  const off = <strong>{rule.percentOff}% OFF</strong>;
  let msg: ReactNode;
  if (missing > 0 && discountedUnits === 0) {
    msg = (
      <>
        Adicione mais {missing} {peca(missing)} e ganhe {off} na de menor valor
      </>
    );
  } else if (missing > 0) {
    msg = (
      <>
        <strong>{label} ativado</strong> em {discountedUnits} {peca(discountedUnits)}. Adicione mais {missing} e ganhe {off} em outra
      </>
    );
  } else {
    msg = (
      <>
        <strong>{label} ativado:</strong> {off} {discountedUnits === 1 ? "na peça de menor valor" : `nas ${discountedUnits} peças de menor valor`} ✦
      </>
    );
  }
  return (
    <div className={className}>
      <p className="text-[14px] leading-snug">{msg}</p>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-200"
        role="progressbar"
        aria-label={`Progresso do ${label}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
