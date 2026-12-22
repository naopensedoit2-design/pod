"use client";

import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { cn, formatBRL } from "@/lib/format";
import {
  GIFT,
  bundleMissing,
  nextTier,
  promoLastDay,
  tierFor,
  tierSteps,
  tiersText,
  type BundleResult,
  type BundleRule,
  type EveryRule,
  type PromoPhase,
  type TierStep,
  type TiersRule,
} from "@/lib/promo";
import { useNow, usePromo } from "./promo-client";

/**
 * Faixa do topo, linha perto do Comprar e aviso da regra da fase, conforme a promoção em vigor (src/lib/promo.ts).
 * - Black Lento prorrogada: contador até o fim da fase (10/12 23:59:59).
 * - Leve 2: sem contador. A faixa da Black some sozinha na virada.
 * - Desconto progressivo (15/12 a 31/12): as faixas "2 peças 15% · 3 peças 20% + ecobag · 4 ou mais 25%".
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
 * O BRASIL", sem contador. No progressivo: "DESCONTO PROGRESSIVO: 2 PEÇAS 15% · 3 PEÇAS 20% + ECOBAG · 4 OU MAIS 25%".
 * Sem promoção: `children` (faixas configuradas no painel).
 */
export function PromoTopBar({ children, freeShippingFromCents = 0 }: { children?: ReactNode; freeShippingFromCents?: number }) {
  const promo = usePromo();
  if (!promo) return <>{children}</>;
  if (promo.bundle?.kind === "tiers") return <TiersBar promo={promo} rule={promo.bundle} freeFrom={freeShippingFromCents} />;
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

function BundleBar({ promo, rule }: { promo: PromoPhase; rule: EveryRule }) {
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

/** "2 peças 15%" / "3 peças 20% + ecobag" (faixa do topo); `pct`: classe do número. */
function stepText(s: TierStep, pct: string) {
  return (
    <>
      {s.name} <strong className={pct}>{s.percent}%</strong>
      {s.gift && (
        <>
          {" "}
          <span className="text-brand">+</span> ecobag
        </>
      )}
    </>
  );
}

/**
 * Faixa do desconto progressivo. Desktop: as faixas numa linha (frete grátis e o último dia nas telas largas).
 * Celular: "até 25% off", as primeiras faixas e a última com o frete se alternam (3,5 s cada).
 */
function TiersBar({ promo, rule, freeFrom }: { promo: PromoPhase; rule: TiersRule; freeFrom: number }) {
  const t = useNow();
  const step = t ? Math.floor(t / 3500) % 4 : 0;
  // Mesmo texto da sacola (TrustSeals): o frete grátis tem piso (a ecobag sozinha paga frete), então a faixa diz qual.
  // Mínimo simbólico no painel (até R$ 1: o 0 desliga o frete grátis) = frete grátis em todo pedido: não mostra "acima de R$ 1".
  const acima = freeFrom > 100 ? ` acima de ${formatBRL(freeFrom).replace(/,00$/, "")}` : "";
  const steps = tierSteps(rule);
  const top = steps[steps.length - 1];
  const lastDay = promoLastDay(promo);
  if (!top) return null;

  return (
    <Link
      href="/produtos"
      className="group block bg-black text-cream"
      aria-label={`${promo.label}${lastDay ? ` até ${lastDay}` : ""}: ${tiersText(rule, true)}. Frete grátis${acima} pra todo o Brasil. Ver produtos`}
    >
      <div className="font-wide mx-auto flex h-11 max-w-[1600px] items-center justify-center gap-2.5 px-4 uppercase lg:px-12">
        <LiveDot />
        {/* Desktop: uma linha só */}
        <span className="hidden items-center gap-2.5 text-[10px] tracking-[0.12em] whitespace-nowrap text-cream/85 md:flex lg:gap-3 lg:text-[10.5px] lg:tracking-[0.2em]">
          <strong className="black-sweep font-extrabold tracking-[0.16em] lg:tracking-[0.28em]">{promo.label}:</strong>
          {steps.map((s, i) => (
            <Fragment key={s.min}>
              {i > 0 && <span className="h-[3px] w-[3px] shrink-0 rounded-full bg-brand" aria-hidden />}
              <span>{stepText(s, "font-extrabold text-cream")}</span>
            </Fragment>
          ))}
          <span className="hidden h-[3px] w-[3px] shrink-0 rounded-full bg-brand xl:inline-block" aria-hidden />
          <span className="hidden xl:inline">
            <strong className="font-extrabold text-cream">Frete grátis{acima || " pra todo o Brasil"}</strong>
            {lastDay && <span className="text-cream/55"> · até {lastDay}</span>}
          </span>
          <span className="ml-1 hidden text-cream/40 transition-colors group-hover:text-cream 2xl:inline" aria-hidden>
            Ver peças →
          </span>
        </span>
        {/* Celular: a oferta, as faixas e o frete se alternam */}
        <Rotator
          step={step}
          className="text-[10px] font-extrabold tracking-[0.1em] whitespace-nowrap max-[359px]:text-[9px] max-[359px]:tracking-[0.04em] md:hidden"
          items={[
            <span key="o">
              <span className="black-sweep">{promo.label}:</span> <span className="text-cream">até {top.percent}% off</span>
            </span>,
            <span key="f" className="text-cream">
              {steps.slice(0, -1).map((s, i) => (
                <Fragment key={s.min}>
                  {i > 0 && " · "}
                  {stepText(s, "font-extrabold text-brand")}
                </Fragment>
              ))}
            </span>,
            <span key="t" className="text-cream">
              {stepText(top, "font-extrabold text-brand")}
            </span>,
            <span key="g" className="text-cream">
              Frete <span className="text-brand">grátis</span>
              {acima || " pra todo o Brasil"}
            </span>,
          ]}
        />
      </div>
    </Link>
  );
}

/**
 * Linha curta perto do Comprar, no carrinho e no checkout: contador da Black, "Leve 2: a 2ª sai com 30% OFF" ou o selo
 * das faixas do progressivo. `compact`: só o nome curto (gaveta do carrinho, que é estreita mesmo no desktop).
 * `bundle={false}`: some nas promoções com regra (Leve 2, progressivo). `shirt={false}`: a peça não conta para a regra
 * (ecobag no progressivo), então o selo não aparece.
 */
export function PromoLine({
  className,
  compact = false,
  bundle = true,
  shirt = true,
}: {
  className?: string;
  compact?: boolean;
  bundle?: boolean;
  shirt?: boolean;
}) {
  const promo = usePromo();
  if (!promo) return null;
  if (promo.bundle) {
    if (!bundle || (promo.bundle.onlyShirts && !shirt)) return null;
    if (promo.bundle.kind === "tiers") return <TiersBadge promo={promo} rule={promo.bundle} className={className} />;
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

/** Selo do progressivo (perto do Comprar e no checkout): nome, último dia e as faixas lado a lado. */
function TiersBadge({ promo, rule, className }: { promo: PromoPhase; rule: TiersRule; className?: string }) {
  const steps = tierSteps(rule);
  const lastDay = promoLastDay(promo);
  if (!steps.length) return null;
  return (
    <div className={cn("font-wide", className)}>
      <p className="flex items-center gap-1.5 text-[9.5px] tracking-[0.12em] text-neutral-600 uppercase sm:text-[10px] sm:tracking-[0.2em]">
        <span className="h-[5px] w-[5px] shrink-0 rounded-full bg-brand" aria-hidden />
        <span>
          <strong className="font-extrabold text-black">{promo.label}</strong>
          {lastDay && <> até {lastDay}</>}
        </span>
      </p>
      <ol
        className="mt-1.5 grid divide-x divide-black/15 border border-black/15 bg-white"
        style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
        aria-label={tiersText(rule, true)}
      >
        {steps.map((s) => (
          <li key={s.min} className="flex flex-col items-center justify-center px-1 py-2 text-center uppercase">
            <span className="text-[9px] leading-none tracking-[0.12em] text-neutral-600">{s.name}</span>
            <span className="mt-1 text-[13px] leading-none font-extrabold tracking-[0.02em] text-black">{s.percent}% off</span>
            {s.gift && <span className="mt-1 text-[9px] leading-none font-bold tracking-[0.08em] text-brand">+ ecobag</span>}
          </li>
        ))}
      </ol>
    </div>
  );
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
 * Aviso da regra da fase com barra de progresso (carrinho e checkout): Leve 2 ("Adicione mais 1 peça e ganhe 30% OFF
 * na de menor valor") ou progressivo ("Falta 1 peça para 20% OFF + ecobag de brinde", "Você ganhou 25% OFF").
 */
export function BundleProgress({
  label,
  rule,
  bundle,
  className,
}: {
  label: string;
  rule: BundleRule;
  bundle: Pick<BundleResult, "units" | "excludedUnits" | "discountedUnits">;
  className?: string;
}) {
  if (rule.kind === "tiers") return <TiersProgress label={label} rule={rule} units={bundle.units} excluded={bundle.excludedUnits} className={className} />;
  return <EveryProgress label={label} rule={rule} units={bundle.units} discountedUnits={bundle.discountedUnits} className={className} />;
}

const peca = (n: number) => (n === 1 ? "peça" : "peças");

/** Leve 2: com 1 peça, "Adicione mais 1 peça e ganhe 30% OFF na de menor valor"; fechando o par, confirma o desconto. */
function EveryProgress({ label, rule, units, discountedUnits, className }: { label: string; rule: EveryRule; units: number; discountedUnits: number; className?: string }) {
  if (units <= 0) return null;
  const missing = bundleMissing(units, rule);
  const progress = missing === 0 ? 100 : Math.round(((rule.every - missing) / rule.every) * 100);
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

/**
 * Progressivo: a mensagem ("Falta 1 peça para 20% OFF + ecobag de brinde", "Você ganhou 15% OFF. Falta 1 peça para…",
 * "Você ganhou 25% OFF + ecobag de brinde"), uma barra em degraus (um trecho por faixa) e as faixas embaixo, com as
 * alcançadas em destaque. Com ecobag no carrinho, avisa que só as camisetas contam.
 */
function TiersProgress({ label, rule, units, excluded, className }: { label: string; rule: TiersRule; units: number; excluded: number; className?: string }) {
  const steps = tierSteps(rule);
  if (!steps.length) return null;
  const cur = tierFor(units, rule);
  const next = nextTier(units, rule);
  const nextStep = next ? steps.find((s) => s.min === next.min) : undefined;
  const missing = next ? next.min - units : 0;
  const giftWon = Boolean(GIFT && rule.onlyShirts && units >= GIFT.minUnits);
  const goal = nextStep && (
    <strong>
      {nextStep.percent}% OFF{nextStep.gift ? " + ecobag de brinde" : ""}
    </strong>
  );
  const falta = (
    <>
      Falta{missing > 1 ? "m" : ""} {missing} {peca(missing)} para {goal}
    </>
  );
  let msg: ReactNode;
  if (!cur) {
    msg = units === 0 && nextStep ? <>Leve {nextStep.min} {peca(nextStep.min)} e ganhe {goal}</> : falta;
  } else {
    const won = (
      <strong>
        Você ganhou {cur.percent}% OFF{giftWon ? " + ecobag de brinde" : ""}
      </strong>
    );
    msg = next ? (
      <>
        {won}. {falta}
      </>
    ) : (
      <>{won} ✦</>
    );
  }
  const top = steps[steps.length - 1].min;
  const cols = { gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` };
  return (
    <div className={className}>
      <p className="text-[14px] leading-snug">{msg}</p>
      <div
        className="mt-2 grid gap-1"
        style={cols}
        role="progressbar"
        aria-label={`Progresso do ${label}`}
        aria-valuemin={0}
        aria-valuemax={top}
        aria-valuenow={Math.min(units, top)}
        aria-valuetext={`${units} ${peca(units)}: ${tiersText(rule, true)}`}
      >
        {steps.map((s, i) => {
          const from = i === 0 ? 0 : steps[i - 1].min;
          const fill = Math.max(0, Math.min(1, (units - from) / Math.max(1, s.min - from)));
          return (
            <div key={s.min} className="h-2 overflow-hidden rounded-full bg-neutral-200">
              <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${Math.round(fill * 100)}%` }} />
            </div>
          );
        })}
      </div>
      <ol className="font-wide mt-1.5 grid gap-1 uppercase" style={cols} aria-hidden>
        {steps.map((s) => (
          <li key={s.min} className={cn("text-[9.5px] leading-[1.25] tracking-[0.06em]", units >= s.min ? "font-extrabold text-black" : "text-neutral-500")}>
            {s.name}
            <br />
            {s.percent}% off
            {s.gift && <span className="block text-brand">+ ecobag</span>}
          </li>
        ))}
      </ol>
      {excluded > 0 && <p className="mt-1.5 text-[12px] text-neutral-500">Itens SALE e ecobags ficam fora do desconto.</p>}
    </div>
  );
}
