"use client";

import { useEffect, useId, useRef } from "react";

const AZUL = "#1F3D9C";
const VERMELHO = "#C4252F";
const CREME = "#FFF6E4";
const CHAO = 244;
const BASE = 174;

/**
 * Poça do picolé derretido; cresce de 0 a 1. Contorno irregular e as cores escorrendo cada uma para um lado: círculos um dentro do
 * outro pareciam um alvo.
 */
function poca(t: number) {
  const k = (0.18 + 0.82 * t).toFixed(3);
  const cores =
    t > 0.35
      ? `<path d="M34 236C30 229 46 227 58 229C70 230 78 226 90 228C98 230 92 236 82 237C70 239 40 241 34 236Z" fill="${CREME}"/><path d="M108 243C112 237 126 239 138 236C150 233 162 235 160 241C157 247 136 249 122 249C112 249 105 248 108 243Z" fill="${VERMELHO}"/><path d="M60 247C64 244 76 245 84 247C88 249 78 251 70 251C63 251 57 249 60 247Z" fill="${CREME}"/>`
      : "";
  const respingos = t > 0.75 ? `<ellipse cx="17" cy="226" rx="5" ry="3" fill="${AZUL}"/><ellipse cx="183" cy="228" rx="4" ry="2.6" fill="${VERMELHO}"/>` : "";
  return `<g transform="translate(100 ${CHAO}) scale(${k}) translate(-100 -${CHAO})"><path d="M14 240C10 230 30 230 42 226C54 221 72 226 88 223C106 219 124 225 142 223C160 221 178 227 184 235C190 245 172 250 156 251C142 252 134 257 116 256C98 256 92 252 74 254C50 257 20 252 14 240Z" fill="${AZUL}"/>${cores}</g>${respingos}`;
}

/** O desenho num instante. `p`: quanto ainda há (1 a 0). `t`: tempo do movimento. Com p = 0, sobra o palito de pé na poça. */
function desenho(p: number, t: number, id: string, gelo: boolean, parado: boolean) {
  if (p <= 0.001) {
    return `${poca(1)}<rect x="78" y="8" width="44" height="234" rx="22" fill="#E3B981" stroke="#6b4316" stroke-width="5"/><text transform="translate(108.3 118) rotate(-90)" text-anchor="middle" textLength="172" lengthAdjust="spacingAndGlyphs" font-family="Archivo Variable, sans-serif" font-weight="900" font-size="24" fill="#4a2c0a">SEM PRESSA</text><path d="M72 236C79 229 88 235 98 232C108 228 117 233 128 237C133 243 116 247 100 247C84 247 67 243 72 236Z" fill="${AZUL}"/>`;
  }
  const x = 100;
  const w = 62 * (0.52 + 0.48 * Math.sqrt(p));
  const top = 10 + (1 - p) * 126;
  const h = BASE - top;
  const r = Math.min(w, h * 0.62);
  const o = (i: number) => (gelo ? 0 : Math.sin(t * 1.4 + i * 2) * 3 * (1.2 - p));
  const n = (v: number) => v.toFixed(1);
  const corpo = `M${n(x - w)} ${BASE - 6}Q${n(x - w - 3)} ${n((top + BASE) / 2)} ${n(x - w + 3 + o(1))} ${n(top + r)}C${n(x - w + 5)} ${n(top + r * 0.25 + o(2))} ${n(x - w * 0.5)} ${n(top + o(3))} ${x} ${n(top + o(4))}S${n(x + w - 5)} ${n(top + r * 0.25 + o(5))} ${n(x + w - 3 + o(6))} ${n(top + r)}Q${n(x + w + 3)} ${n((top + BASE) / 2)} ${n(x + w)} ${BASE - 6}Q${x} ${BASE + 8} ${n(x - w)} ${BASE - 6}Z`;
  const onda = (y: number, a: number) => `M20 ${n(y)}q20 ${-a} 40 0t40 0 40 0 40 0V${BASE + 14}H20Z`;
  let gotas = "";
  if (!gelo) {
    for (let i = 0; i < 5; i++) {
      const f = (t * 0.24 + i * 0.37) % 1;
      const dx = x - w + 12 + (i * (2 * w - 24)) / 4;
      const l = 9 + (13 + 12 * (1 - p)) * Math.min(1, f * 1.5) * (0.55 + 0.45 * Math.sin(i * 9) ** 2);
      gotas += `<rect x="${n(dx - 5.5)}" y="${BASE - 12}" width="11" height="${n(l + 6)}" rx="5.5"/>`;
      if (f > 0.66 && !parado) {
        const q = (f - 0.66) / 0.34;
        gotas += `<circle cx="${n(dx)}" cy="${n(BASE + l + (CHAO - 4 - BASE - l) * q * q)}" r="6.5"/>`;
      }
    }
    gotas = `<filter id="${id}l" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="2.6"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8"/></filter><g filter="url(#${id}l)" fill="${AZUL}"><rect x="${n(x - w + 5)}" y="${BASE - 16}" width="${n(2 * w - 10)}" height="17" rx="7"/>${gotas}</g>`;
  }
  return (
    (gelo ? `<ellipse cx="100" cy="${CHAO - 2}" rx="16" ry="3.5" fill="${AZUL}" opacity=".5"/>` : poca(1 - p)) +
    `<rect x="79" y="120" width="42" height="${CHAO - 123}" rx="21" fill="#E3B981" stroke="#6b4316" stroke-width="5"/>${gotas}` +
    `<clipPath id="${id}c"><path d="${corpo}"/></clipPath><g clip-path="url(#${id}c)"><rect x="20" y="0" width="160" height="190" fill="${VERMELHO}"/><path d="${onda(top + h * 0.36, 7)}" fill="${CREME}"/><path d="${onda(top + h * 0.64, -7)}" fill="${AZUL}"/></g>` +
    `<path d="M${n(x - w + 14)} ${BASE - 20}V${n(Math.min(BASE - 26, top + r))}" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".5"/>` +
    (gelo
      ? `<rect x="22" y="4" width="156" height="216" rx="20" fill="#8fd0ff" opacity=".34" stroke="#fff" stroke-width="5"/><path d="M40 44l34-28M40 72l64-54M152 204l14-12M134 206l32-28" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".9"/>`
      : "")
  );
}

/**
 * O picolé do desconto com pressa. `p`: quanto do desconto ainda há (1 = inteiro, 0 = só o palito). Com `vivo`, ele se mexe por
 * 4 s ao aparecer e por 2,5 s a cada real que cai; no resto do tempo fica parado. Com movimento reduzido, só troca a figura.
 */
export function Picole({ p, gelo = false, vivo = false, className }: { p: number; gelo?: boolean; vivo?: boolean; className?: string }) {
  const id = useId().replace(/[^\w]/g, "");
  const ref = useRef<SVGSVGElement>(null);
  const atual = useRef({ p, t: 1, aberto: false });
  useEffect(() => {
    if (!vivo) return;
    const a = atual.current;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pinta = () => ref.current && (ref.current.innerHTML = desenho(a.p, a.t, id, gelo, calmo));
    if (calmo) {
      a.p = p;
      pinta();
      return;
    }
    let quadro = 0;
    let antes = 0;
    let resta = a.aberto ? 2.5 : 4;
    a.aberto = true;
    const roda = (ms: number) => {
      quadro = requestAnimationFrame(roda);
      const dt = (ms - antes) / 1000;
      if (dt < 0.033) return;
      antes = ms;
      const s = Math.min(dt, 0.1);
      a.t += s;
      a.p += (p - a.p) * Math.min(1, s * 3);
      resta -= s;
      if (resta <= 0) {
        a.p = p;
        cancelAnimationFrame(quadro);
      }
      pinta();
    };
    quadro = requestAnimationFrame(roda);
    return () => cancelAnimationFrame(quadro);
  }, [p, vivo, gelo, id]);
  // eslint-disable-next-line react-hooks/refs
  return <svg ref={ref} viewBox="8 0 184 260" aria-hidden className={className} dangerouslySetInnerHTML={{ __html: desenho(vivo ? atual.current.p : p, atual.current.t, id, gelo, false) }} />;
}
