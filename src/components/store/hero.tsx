"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/format";
import { PRESSA, PRESSA_SLIDE } from "@/lib/pressa";
import type { PromoSlide } from "@/lib/promo";
import { usePressa, usePressaAberta } from "./pressa-client";
import { useNow, usePromo } from "./promo-client";
import bannerAvif from "@/data/banner-avif.json";

// Banners com versão AVIF (scripts/banners-avif.mjs, roda no build): ≈ 4x menores; o JPG fica de reserva.
const AVIF = bannerAvif as Record<string, string>;
const avifOf = (src: string | null | undefined) =>
  src && AVIF[src] ? `${src.replace(/\.(jpe?g|png)$/i, ".avif")}?v=${AVIF[src]}` : null;

type Slide = PromoSlide;

/** Tempo de cada banner (pedido do dono, 29/12/2026), o do que tem contador (mais para ler) e a folga depois que a pessoa mexe. */
const AUTO_MS = 3000;
const COUNTDOWN_MS = 4000;
const AFTER_TOUCH_MS = 7000;

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Contador ao vivo no vão que a arte deixa para ele (design/banners/v4/folha.js, `relogio`): as medidas são as da arte, em
 * proporção da largura do banner (cqw), por isso acompanham qualquer tela. Só aparece no navegador, com a hora dele.
 */
function Countdown({ to }: { to: number }) {
  const now = useNow();
  const left = Math.floor((to - now) / 1000);
  if (!now || left <= 0) return null;
  const days = Math.floor(left / 86_400);
  const parts: [string, string][] = [
    ...(days ? [[String(days), days === 1 ? "dia" : "dias"] as [string, string]] : []),
    [pad(Math.floor(left / 3600) % 24), "horas"],
    [pad(Math.floor(left / 60) % 60), "min"],
    [pad(left % 60), "seg"],
  ];
  return (
    <span
      aria-hidden
      className="absolute top-[32.3%] left-[6.48%] flex gap-[1.85cqw] [--col:11.85cqw] [--leg:2.13cqw] [--u:10.37cqw] md:top-[67.78%] md:left-[4.79%] md:gap-[1.25cqw] md:[--col:5.21cqw] md:[--leg:0.89cqw] md:[--u:5cqw]"
    >
      {parts.map(([n, label]) => (
        <span key={label.slice(0, 3)} className="block w-(--col)">
          <span className="font-wide block text-[length:var(--u)] leading-[0.9] font-extrabold text-[#F4C93B]" style={{ fontStretch: "62%" }}>
            {n}
          </span>
          <span className="font-wide mt-[calc(var(--u)*0.08)] block text-[length:var(--leg)] leading-tight font-extrabold tracking-[0.08em] uppercase">{label}</span>
        </span>
      ))}
    </span>
  );
}

function Arrow({ side, onClick }: { side: "prev" | "next"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "prev" ? "Banner anterior" : "Próximo banner"}
      className={cn(
        "absolute top-1/2 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-black shadow-md transition hover:scale-105 hover:bg-white lg:flex xl:h-12 xl:w-12",
        side === "prev" ? "left-1 xl:left-2.5" : "right-1 xl:right-2.5",
      )}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 xl:h-6 xl:w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={side === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
      </svg>
    </button>
  );
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Carrossel da home. O 1º slide é o da promoção em vigor (src/lib/promo.ts) ou o do desconto com pressa (some para quem já comprou
 * com ele, porque é uma vez por CPF; quem viu derreter continua vendo, porque amanhã tem outro) e sai sozinho na virada; depois vêm os dos lançamentos à venda (src/lib/lancamentos.ts) e os do painel. Passa sozinho a cada 3 s, em volta contínua: no fim há
 * uma cópia do 1º, e ao chegar nela a posição volta ao começo sem ninguém ver.
 */
export function HeroCarousel({ slides: panelSlides, launches = [] }: { slides: Slide[]; launches?: Slide[] }) {
  const promo = usePromo();
  const aberta = usePressaAberta();
  const minha = usePressa();
  const pressa = PRESSA.banner && aberta && (!minha || minha.unitCents > 0 || minha.outro);
  const slides = [...(promo ? [promo.slide] : []), ...(pressa ? [PRESSA_SLIDE] : []), ...launches, ...panelSlides];
  const n = slides.length;
  const [index, setIndex] = useState(0);
  const timed = Boolean(slides[index]?.countdownTo);
  const [stopped, setStopped] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [loaded, setLoaded] = useState(false);
  /** Muda a cada passo ou toque: rearma o relógio. */
  const [turn, setTurn] = useState(0);
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const holdUntil = useRef(0);
  const leavingCopy = useRef(false);

  const go = useCallback(
    (to: number) => {
      const el = track.current;
      if (!el) return;
      const behavior = reducedMotion() ? "instant" : "smooth";
      if (to < 0) {
        // do 1º para trás: parte da cópia que fica no fim
        leavingCopy.current = true;
        el.scrollTo({ left: n * el.clientWidth, behavior: "instant" });
        requestAnimationFrame(() => el.scrollTo({ left: (n - 1) * el.clientWidth, behavior }));
      } else el.scrollTo({ left: to * el.clientWidth, behavior });
    },
    [n],
  );

  const touched = () => {
    holdUntil.current = Date.now() + AFTER_TOUCH_MS;
    setTurn((t) => t + 1);
  };
  const byHand = (to: number) => {
    touched();
    go(to);
  };

  useEffect(() => {
    if (stopped || !onScreen || n < 2 || reducedMotion()) return;
    const id = window.setTimeout(
      () => {
        if (document.visibilityState === "visible") go(index + 1);
        setTurn((t) => t + 1);
      },
      Math.max(timed ? COUNTDOWN_MS : AUTO_MS, holdUntil.current - Date.now()),
    );
    return () => window.clearTimeout(id);
  }, [index, turn, stopped, onScreen, go, n, timed]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    // os outros banners só começam a baixar depois que a página abriu
    const ready = () => setLoaded(true);
    if (document.readyState === "complete") ready();
    else window.addEventListener("load", ready, { once: true });
    return () => {
      io.disconnect();
      window.removeEventListener("load", ready);
    };
  }, []);

  if (!n) return null;
  const shown = n > 1 ? [...slides, slides[0]] : slides;

  return (
    <section
      ref={root}
      className="relative"
      aria-roledescription="carrossel"
      aria-label="Destaques"
      onTouchStart={touched}
      onKeyDown={(e) => {
        if (n < 2 || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
        e.preventDefault();
        byHand(e.key === "ArrowLeft" ? index - 1 : index + 1);
      }}
    >
      <div
        ref={track}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          const at = el.scrollLeft / el.clientWidth;
          if (leavingCopy.current) {
            if (at < n - 0.5) leavingCopy.current = false;
          } else if (n > 1 && at >= n - 0.005) el.scrollTo({ left: 0, behavior: "instant" });
          setIndex(Math.round(at) % n);
        }}
      >
        {shown.map((s, i) => {
          const copy = i === n;
          return (
            <Link
              key={copy ? "copia" : s.id}
              href={s.href || "/produtos"}
              className="@container relative block w-full shrink-0 snap-start snap-always"
              style={{ background: s.bgColor, color: s.textColor }}
              aria-label={s.title || `Banner ${i + 1}`}
              aria-hidden={copy || undefined}
              tabIndex={copy ? -1 : undefined}
            >
              {s.imageDesktop || s.imageMobile ? (
                <picture>
                  {s.imageMobile && avifOf(s.imageMobile) && <source media="(max-width: 767px)" type="image/avif" srcSet={avifOf(s.imageMobile)!} />}
                  {s.imageMobile && <source media="(max-width: 767px)" srcSet={s.imageMobile} />}
                  {avifOf(s.imageDesktop) && <source media={s.imageMobile ? "(min-width: 768px)" : undefined} type="image/avif" srcSet={avifOf(s.imageDesktop)!} />}
                  <img
                    src={s.imageDesktop ?? s.imageMobile ?? ""}
                    alt={s.title}
                    loading={i === 0 || (loaded && i <= index + 2) ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : "auto"}
                    decoding={i === 0 ? "sync" : "async"}
                    className="block aspect-[4/5] w-full object-cover md:aspect-[16/6]"
                  />
                </picture>
              ) : (
                <div className="relative flex aspect-[4/5] flex-col items-center justify-center overflow-hidden px-6 text-center md:aspect-[16/6]">
                  <span aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "14px 14px" }} />
                  {s.eyebrow && <p className="font-wide relative text-[11px] tracking-[0.3em] uppercase opacity-70 md:text-xs">{s.eyebrow}</p>}
                  <h2 className="relative mt-4 text-[28px] leading-tight font-bold md:text-5xl">{s.title}</h2>
                  {s.subtitle && <p className="relative mt-3 max-w-xl text-sm opacity-85 md:text-lg">{s.subtitle}</p>}
                  {s.ctaLabel && <span className="relative mt-5 text-xl font-medium underline underline-offset-4 md:text-2xl">{s.ctaLabel}</span>}
                </div>
              )}
              {s.countdownTo && <Countdown to={s.countdownTo} />}
            </Link>
          );
        })}
      </div>
      {n > 1 && (
        <>
          <Arrow side="prev" onClick={() => byHand(index - 1)} />
          <Arrow side="next" onClick={() => byHand(index + 1)} />
          <div className="absolute bottom-2 left-1/2 flex lg:bottom-1 -translate-x-1/2 items-center rounded-full bg-black/45 px-2">
            {slides.map((s, i) => (
              <button key={s.id} type="button" onClick={() => byHand(i)} aria-label={`Ir para o banner ${i + 1} de ${n}`} aria-current={i === index || undefined} className="group flex h-8 cursor-pointer lg:h-7 items-center px-1 lg:px-1.5">
                <span className={cn("block h-1.5 rounded-full transition-all", i === index ? "w-6 bg-white lg:w-9" : "w-2.5 bg-white/55 group-hover:bg-white lg:w-5")} />
              </button>
            ))}
            <button type="button" onClick={() => setStopped((v) => !v)} aria-label={stopped ? "Voltar a passar os banners" : "Parar de passar os banners"} className="flex h-8 w-7 cursor-pointer lg:h-7 items-center justify-center text-white">
              <svg viewBox="0 0 12 12" className="h-3 w-3" fill="currentColor" aria-hidden>
                <path d={stopped ? "M3 1.5v9l7-4.5z" : "M2.5 1.5h2.4v9H2.5zM7.1 1.5h2.4v9H7.1z"} />
              </svg>
            </button>
          </div>
        </>
      )}
    </section>
  );
}
