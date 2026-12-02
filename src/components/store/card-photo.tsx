"use client";

import { useEffect, useRef, useState } from "react";
import { ProductImage } from "./product-image";

/** Tempos do toque (sem mouse): espera, fade para o modelo, segura, volta e repete. */
const WAIT_MS = 1200;
const HOLD_MS = 2500;
const MAX_STAGGER_MS = 1500;

type Props = {
  src: string;
  alt: string;
  /** Foto com modelo de costas, na mesma cor da capa. Sem ela, o card é só a capa. */
  modelSrc?: string | null;
  sizes: string;
  eager?: boolean;
  className?: string;
};

/**
 * Foto do card: capa (plana, costas) e, por cima, a foto com modelo na mesma proporção.
 * - Mouse (hover + pointer fine): troca no hover, só com CSS (`.card-model` em globals.css).
 * - Toque: com o card ≥ 60% visível, alterna sozinho entre plana e modelo, com atraso aleatório por card.
 * - prefers-reduced-motion: no toque não anima.
 * A foto com modelo só entra no DOM (e baixa) quando o card chega perto da tela.
 */
export function CardPhoto({ src, alt, modelSrc, sizes, eager = false, className }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [on, setOn] = useState(false);

  // Monta a foto com modelo só quando o card está perto da tela.
  useEffect(() => {
    const el = ref.current;
    if (!modelSrc || !el || near) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [modelSrc, near]);

  // Toque: alterna enquanto o card estiver visível.
  useEffect(() => {
    const el = ref.current;
    if (!modelSrc || !el || !loaded) return;
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const stagger = Math.random() * MAX_STAGGER_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    const stop = () => {
      running = false;
      clearTimeout(timer);
      setOn(false);
    };
    const cycle = (delay: number) => {
      timer = setTimeout(() => {
        if (!running) return;
        setOn(true);
        timer = setTimeout(() => {
          if (!running) return;
          setOn(false);
          cycle(WAIT_MS + 300);
        }, HOLD_MS + 300);
      }, delay);
    };
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.6);
        if (visible && !running) {
          running = true;
          cycle(stagger + WAIT_MS);
        } else if (!visible && running) {
          stop();
        }
      },
      { threshold: [0, 0.6] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, [modelSrc, loaded]);

  return (
    <span ref={ref} className="absolute inset-0 block">
      <ProductImage src={src} alt={alt} sizes={sizes} eager={eager} className={className} />
      {modelSrc && near && (
        <span className="card-model absolute inset-0 block bg-white" data-on={on || undefined} aria-hidden>
          <ProductImage src={modelSrc} alt="" decorative sizes={sizes} className={className} onLoad={() => setLoaded(true)} />
        </span>
      )}
    </span>
  );
}
