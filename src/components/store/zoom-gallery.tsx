"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

/** Fotos da loja já em WebP no tamanho final (public/products). */
const ORIGINAL_WEBP = /^\/products\/[^?]+\.webp$/;

type Img = { id: number; url: string; alt: string };

/**
 * Visualizador em tela cheia: abre na foto tocada, passa com setas/teclado/arrasto e,
 * ao tocar/clicar na foto, amplia 2,5x no ponto escolhido (para ver o detalhe da estampa e do tecido).
 */
export function ZoomGallery({ images, start, onClose }: { images: Img[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [touchX, setTouchX] = useState<number | null>(null);
  const go = (d: number) => {
    setZoom(null);
    setI((v) => (v + d + images.length) % images.length);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const img = images[i];
  return (
    <div role="dialog" aria-label="Fotos do produto" className="fixed inset-0 z-[90] flex flex-col bg-white">
      <div className="flex items-center justify-between px-4 py-3 text-[12px] tracking-[0.12em] uppercase">
        <span className="tabular-nums">
          {i + 1}/{images.length}
        </span>
        <span className="hidden text-neutral-500 sm:inline">{zoom ? "Toque para afastar" : "Toque na foto para ampliar"}</span>
        <button type="button" onClick={onClose} className="text-2xl leading-none" aria-label="Fechar">
          ×
        </button>
      </div>
      <div
        className={`relative flex-1 overflow-hidden ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
        onClick={(e) => {
          if (zoom) return setZoom(null);
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseMove={(e) => {
          if (!zoom) return;
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (zoom || touchX === null) return;
          const dx = e.changedTouches[0].clientX - touchX;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          setTouchX(null);
        }}
      >
        <div
          className="absolute inset-0 transition-transform duration-200"
          style={zoom ? { transform: "scale(2.5)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        >
          {/* Foto da loja (/products, WebP de 1500 px e 70 a 160 KB): o zoom mostra o original, sem transformação, com o
              máximo de detalhe para ampliar. Outras origens: a mesma qualidade da galeria (90 na principal), reaproveitando a URL. */}
          <Image
            key={img.id}
            src={img.url}
            alt={img.alt}
            fill
            sizes="100vw"
            quality={i === 0 ? 90 : 75}
            unoptimized={ORIGINAL_WEBP.test(img.url)}
            className="object-contain"
            priority
          />
        </div>
      </div>
      {images.length > 1 && (
        <div className="flex items-center justify-between px-4 py-3">
          <button type="button" onClick={() => go(-1)} className="px-3 py-2 text-xl" aria-label="Foto anterior">
            ←
          </button>
          <div className="flex gap-1.5">
            {images.map((x, k) => (
              <button
                key={x.id}
                type="button"
                aria-label={`Foto ${k + 1}`}
                onClick={() => {
                  setZoom(null);
                  setI(k);
                }}
                className={`h-1.5 w-6 ${k === i ? "bg-black" : "bg-neutral-300"}`}
              />
            ))}
          </div>
          <button type="button" onClick={() => go(1)} className="px-3 py-2 text-xl" aria-label="Próxima foto">
            →
          </button>
        </div>
      )}
    </div>
  );
}
