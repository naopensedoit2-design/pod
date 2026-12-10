#!/usr/bin/env node
// LOW CORTISOL CLUB (costas) + LENTO® Club (peito): letra de marcador "ingênua", desenhada por código.
// Cada letra é um esqueleto de traço único (como quem escreve com caneta de ponta redonda); o tremor da mão,
// a inclinação e o tamanho variam por letra com semente fixa, para a arte ser reproduzível.
// Referência de estilo (só o jeito de escrever e a cor, não o desenho das letras): "Nice Attitude Club".
// Uso: node gerar.js [semente-costas] [semente-peito]
const path = require("path");
const { render, cm } = require("../../tools/lib.js");

const INK = "#12118C"; // azul medido na referência (mediana da tinta: 17,16,137)
const STROKE = 0.07; // espessura do marcador em relação à altura da maiúscula (referência: ~6%)

// ---------- aleatório com semente ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- geometria dos traços (caixa: altura 1 = maiúscula, y para baixo, 0 = topo, 1 = linha de base) ----------
const L = (...p) => ({ kind: "line", p }); // polilinha (cantos vivos)
const S = (...p) => ({ kind: "smooth", p }); // curva suave passando pelos pontos
const A = (cx, cy, rx, ry, a0, a1) => ({ kind: "arc", cx, cy, rx, ry, a0, a1 }); // arco (graus; -90 = topo)

const G = {
  L: { w: 0.5, s: [L([0.03, 0], [0, 1], [0.5, 0.985])] },
  O: { w: 0.66, s: [A(0.33, 0.5, 0.33, 0.5, -78, -78 - 355)] }, // fecha em 355°, sem nó
  W: { w: 0.9, s: [L([0, 0.02], [0.21, 1], [0.45, 0.3], [0.68, 1], [0.9, 0])] },
  C: { w: 0.6, s: [A(0.34, 0.5, 0.34, 0.5, -40, -320)] },
  R: { w: 0.58, s: [L([0, 0], [0.01, 1]), S([0, 0.03], [0.3, 0], [0.52, 0.12], [0.54, 0.31], [0.36, 0.48], [0.03, 0.52]), L([0.22, 0.52], [0.58, 1])] },
  T: { w: 0.66, s: [L([0, 0.035], [0.66, 0]), L([0.34, 0.01], [0.32, 1])] },
  I: { w: 0.05, s: [L([0.025, 0], [0.025, 1])] },
  S: { w: 0.52, s: [S([0.5, 0.14], [0.34, 0.01], [0.1, 0.05], [0.03, 0.24], [0.23, 0.45], [0.45, 0.59], [0.52, 0.79], [0.37, 0.98], [0.12, 0.98], [0, 0.85])] },
  U: { w: 0.6, s: [S([0, 0], [0, 0.56], [0.05, 0.88], [0.3, 1], [0.55, 0.88], [0.6, 0.56], [0.6, 0])] },
  B: { w: 0.56, s: [L([0, 0], [0.01, 1]), S([0, 0.02], [0.3, 0], [0.47, 0.12], [0.45, 0.34], [0.22, 0.47], [0.03, 0.48]), S([0.05, 0.48], [0.37, 0.5], [0.56, 0.68], [0.5, 0.92], [0.25, 1], [0.01, 0.98])] },
  // E arredondado (como o da referência): um C com a barra do meio
  E: { w: 0.56, s: [A(0.33, 0.5, 0.33, 0.5, -42, -318), L([0.02, 0.5], [0.46, 0.47])] },
  N: { w: 0.62, s: [L([0, 1], [0.02, 0], [0.6, 1], [0.62, 0])] },
  // minúsculas para "Club": l alto, u e b na altura x (0,42 → 1)
  l: { w: 0.06, s: [L([0.03, -0.08], [0.03, 1])] },
  u: { w: 0.56, s: [S([0, 0.42], [0, 0.76], [0.06, 0.94], [0.28, 1], [0.5, 0.92], [0.56, 0.74], [0.56, 0.42]), L([0.56, 0.42], [0.57, 1])] },
  b: { w: 0.58, s: [L([0, -0.08], [0.01, 1]), S([0.02, 0.62], [0.24, 0.44], [0.5, 0.48], [0.58, 0.72], [0.46, 0.96], [0.2, 1], [0.01, 0.92])] },
};

// ---------- traço -> pontos ----------
function catmull(pts, n = 14) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function densify(pts, step = 0.02) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}
function strokePoints(st) {
  if (st.kind === "arc") {
    const pts = [], n = Math.ceil(Math.abs(st.a1 - st.a0) / 3);
    for (let k = 0; k <= n; k++) {
      const a = ((st.a0 + ((st.a1 - st.a0) * k) / n) * Math.PI) / 180;
      pts.push([st.cx + st.rx * Math.cos(a), st.cy + st.ry * Math.sin(a)]);
    }
    return pts;
  }
  return st.kind === "smooth" ? densify(catmull(st.p), 0.02) : densify(st.p, 0.02);
}

// tremor de mão: deslocamento suave perpendicular ao traço + leve sobra/falta nas pontas
function wobble(pts, r, amp) {
  const ph1 = r() * Math.PI * 2, ph2 = r() * Math.PI * 2, f1 = 1 + r() * 1.5, f2 = 3 + r() * 3;
  const len = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  let acc = 0;
  return pts.map((p, i) => {
    if (i) acc += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    const t = len ? acc / len : 0;
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const d = amp * Math.sin(ph1 + t * Math.PI * f1) + 0 * ph2 * f2; // só a onda longa (crítica de 09/12: a onda curta parecia filtro)
    return [p[0] + nx * d, p[1] + ny * d];
  });
}

function glyphPaths(ch, r, j) {
  const g = G[ch];
  if (!g) throw new Error(`sem desenho para "${ch}"`);
  const rot = ((r() - 0.5) * 2 * j.rot * Math.PI) / 180;
  const sx = 1 + (r() - 0.5) * 2 * j.sx, sy = 1 + (r() - 0.5) * 2 * j.sy, dy = (r() - 0.5) * 2 * j.dy;
  const cx = g.w / 2, cy = 0.5;
  const strokes = g.s.map((st) =>
    wobble(strokePoints(st), r, j.amp).map(([x, y]) => {
      const X = (x - cx) * sx, Y = (y - cy) * sy;
      return [cx + X * Math.cos(rot) - Y * Math.sin(rot), cy + dy + X * Math.sin(rot) + Y * Math.cos(rot)];
    }),
  );
  return { w: g.w * sx, strokes };
}

// pares que pedem aproximação (a barra do T deixa um buraco antes do O, como em qualquer tipo)
const KERN = { TO: -0.03, LT: -0.1, TI: -0.05, LO: -0.04, ub: 0.08 };

/** Uma linha de texto: devolve traços em unidades de maiúscula e a largura. */
function lineStrokes(str, r, j, gap = 0.15) {
  let x = 0, prev = "";
  const all = [];
  for (const ch of str) {
    if (ch === " ") { x += 0.5; prev = ""; continue; }
    x += KERN[prev + ch] ?? 0;
    prev = ch;
    const g = glyphPaths(ch, r, j);
    for (const s of g.strokes) all.push(s.map(([a, b]) => [a + x, b]));
    x += g.w + gap + (r() - 0.5) * 2 * j.gap;
  }
  return { strokes: all, w: x - gap };
}

function toPath(pts, k, ox, oy) {
  return "M" + pts.map(([x, y]) => `${(ox + x * k).toFixed(1)},${(oy + y * k).toFixed(1)}`).join("L");
}

/** Monta um bloco de linhas alinhadas à esquerda (desvio de mão de até 4 mm por linha) e renderiza a 300 DPI.
 * widthCm = largura da linha mais longa. Alinhado à esquerda para fugir do zigue-zague centrado da referência. */
async function bloco(lines, { seed, widthCm, out, lineGap = 1.4, jitter, extra = () => [], extraW = 0, align = "left" }) {
  const r = rng(seed);
  const L1 = lines.map((t) => lineStrokes(t.text, r, jitter, t.gap ?? 0.15));
  const maxW = Math.max(...L1.map((l) => l.w));
  const k = cm(widthCm) / maxW; // px por unidade de maiúscula
  const sw = STROKE * k;
  const pad = sw * 4 + k * 0.3;
  const W = Math.ceil(cm(widthCm) + extraW * k + pad * 2 + cm(0.8)), H = Math.ceil(k * (lines.length - 1) * lineGap + k * 1.2 + pad * 2);
  let d = "";
  L1.forEach((ln, i) => {
    // centralizado (dono, 10/12) com desvio de mão de até 4 mm; o peito continua à esquerda (ALINHAR=esq)
    const dev = (r() - 0.5) * 2 * cm(0.4);
    const ox = (align === "center" ? pad + ((maxW - ln.w) / 2) * k : pad) + cm(0.4) + dev, oy = pad + i * lineGap * k;
    for (const s of ln.strokes) d += toPath(s, k, ox, oy);
    for (const s of extra(i, ln, r, jitter)) d += toPath(s, k, ox, oy);
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><path d="${d}" fill="none" stroke="${INK}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return render(svg, out);
}

// ® desenhado à mão: círculo com um R pequeno dentro, alto à direita da linha
function registrado(ln, r, j) {
  const R = glyphPaths("R", r, { ...j, rot: 2 });
  const s = 0.42, cxr = ln.w + 0.4, cyr = 0.14;
  const circ = wobble(strokePoints(A(cxr, cyr, 0.33, 0.33, -70, -70 - 355)), r, j.amp * 0.4);
  const rr = R.strokes.map((st) => st.map(([x, y]) => [cxr - (R.w * s) / 2 + x * s, cyr - 0.5 * s + y * s]));
  return [circ, ...rr];
}

(async () => {
  const seedBack = +(process.argv[2] ?? 7), seedChest = +(process.argv[3] ?? 11);
  const dir = __dirname;
  const jit = { rot: 5, sx: 0.08, sy: 0.11, dy: 0.06, amp: 0.006, gap: 0.04 };

  const costas = await bloco(
    [{ text: "LOW" }, { text: "CORTISOL" }, { text: "CLUB" }],
    { seed: seedBack, widthCm: +(process.env.LARGURA ?? 35), out: path.resolve(dir, process.env.SAIDA ?? "costas.png"), jitter: jit, align: "center", lineGap: 1.3 },
  );
  const peito = await bloco(
    [{ text: "LENTO" }, { text: "Club", gap: 0.18 }],
    {
      seed: seedChest, widthCm: 7.4, out: path.resolve(dir, process.env.SAIDA_PEITO ?? "peito.png"), lineGap: 1.2, jitter: { ...jit, rot: 3.5 }, extraW: 0.8,
      extra: (i, ln, r, j) => (i === 0 && !process.env.SEM_R ? registrado(ln, r, j) : []), // SEM_R=1: sem o ® (se o INPI não concedeu)
    },
  );
  console.log(JSON.stringify({ costas, peito }));
})();
