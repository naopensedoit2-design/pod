#!/usr/bin/env node
// Altinha · "SÓ O SOL PODE CAIR." Cartaz no estilo tipográfico suíço (anos 60), feito em vetor.
// Ideia: a única regra da altinha é não deixar a bola cair. A bola (pequena, azul) está lá em cima e não cai;
// o sol (grande, vermelho) se põe no horizonte: é a única coisa que pode cair.
// Uso: NODE_NO_WARNINGS=1 node poster.js  →  artes/so-o-sol-pode-cair.png (300 DPI) + vetor/so-o-sol-pode-cair.svg
const fs = require("fs");
const path = require("path");
const { render } = require("../tools/lib.js");
const T = require("../tools/type.js");

const PX = 300 / 25.4; // px por mm a 300 DPI
const NAVY = "#1F3D9C", RED = "#C4252F";
const W = 378; // largura da arte em mm (teto das costas: ~381 × 481 mm)

const BLACK = T.font("archivo", 900);
const BOLD = T.font("archivo", 800);
for (const [f, s] of [[BLACK, "SÓ O SOL PODE CAIR."], [BOLD, "ALTINHA LENTO REGRA ÚNICA DA"]]) {
  const falta = T.missingGlyphs(f, s);
  if (falta.length) throw new Error("glifos faltando: " + falta.join(""));
}
const capH = (f, size) => -T.text(f, "H", { size }).bbox.y1;
const sizeForCap = (f, cap) => (cap * 100) / capH(f, 100);

const el = [];
const rect = (x, y, w, h, fill) => el.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`);
const txt = (f, s, o, fill) => {
  const r = T.text(f, s, o);
  el.push(`<path d="${r.d}" fill="${fill}"/>`);
  return r;
};

// 1. Cabeçalho: ALTINHA à esquerda, LENTO à direita, fio grosso embaixo
const metaSize = sizeForCap(BOLD, 6.2);
txt(BOLD, "ALTINHA", { x: 0, y: 8, size: metaSize, tracking: 160 }, NAVY);
txt(BOLD, "LENTO", { x: W, y: 8, size: metaSize, tracking: 160, anchor: "end" }, NAVY);
rect(0, 13, W, 2, NAVY);

// 2. A bola: pequena, no alto à direita (não cai)
function bola(cx, cy, r) {
  // bola clássica vista de frente para um pentágono: pentágono central, 5 pentágonos em volta (cortados pela borda),
  // costuras do centro até eles e as bordas dos hexágonos entre pentágonos vizinhos
  const P = (ox, oy, R, rot) =>
    Array.from({ length: 5 }, (_, k) => {
      const a = ((rot + 72 * k) * Math.PI) / 180;
      return [ox + R * Math.cos(a), oy + R * Math.sin(a)];
    });
  const poly = (pts) => "M" + pts.map((p) => p.map((v) => v.toFixed(3)).join(" ")).join("L") + "Z";
  const sw = r * 0.075;
  const line = (a, b) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${NAVY}" stroke-width="${sw}" stroke-linecap="round"/>`;
  const centro = P(cx, cy, r * 0.34, -90);
  const d = r * 0.86, p = r * 0.3;
  const fora = [];
  for (let k = 0; k < 5; k++) {
    const ang = -90 + 72 * k, a = (ang * Math.PI) / 180;
    // vértice 0 aponta para o centro; 1 e 4 são os laterais
    fora.push(P(cx + d * Math.cos(a), cy + d * Math.sin(a), p, ang + 180));
  }
  const g = [];
  for (let k = 0; k < 5; k++) {
    g.push(`<path d="${poly(fora[k])}" fill="${NAVY}"/>`);
    g.push(line(centro[k], fora[k][0]));
    // borda do hexágono entre o pentágono k e o k+1: lateral de k voltada para k+1 → lateral de k+1 voltada para k
    const viz = fora[(k + 1) % 5];
    const ladoK = [fora[k][1], fora[k][4]].sort((u, v) => Math.hypot(u[0] - viz[0][0], u[1] - viz[0][1]) - Math.hypot(v[0] - viz[0][0], v[1] - viz[0][1]))[0];
    const ladoV = [viz[1], viz[4]].sort((u, v) => Math.hypot(u[0] - fora[k][0][0], u[1] - fora[k][0][1]) - Math.hypot(v[0] - fora[k][0][0], v[1] - fora[k][0][1]))[0];
    g.push(line(ladoK, ladoV));
  }
  return (
    `<clipPath id="bola"><circle cx="${cx}" cy="${cy}" r="${r - sw / 2}"/></clipPath>` +
    `<path d="${poly(centro)}" fill="${NAVY}"/>` +
    `<g clip-path="url(#bola)">${g.join("")}</g>` +
    `<circle cx="${cx}" cy="${cy}" r="${r - sw / 2}" fill="none" stroke="${NAVY}" stroke-width="${sw * 1.25}"/>`
  );
}
const BOLA = { cx: W - 52, cy: 78, r: 27 };
el.push(bola(BOLA.cx, BOLA.cy, BOLA.r));

// 3. O sol: meio disco vermelho apoiado no horizonte (cai)
const HZ = 302; // linha do horizonte (topo do fio)
const SOL = { cx: 138, R: 128 };
// listras horizontais iguais em vez de bloco chapado: o DTF é película, área grande pesa, esquenta e racha
const LIN = 4, VAO = 2.4; // mm (20 períodos de 6,4 mm = raio de 128 mm)
const listras = [];
for (let yb = HZ - VAO; yb > HZ - SOL.R - 0.01; yb -= LIN + VAO) listras.push(`<rect x="${SOL.cx - SOL.R - 1}" y="${(yb - LIN).toFixed(3)}" width="${2 * SOL.R + 2}" height="${LIN}" fill="${RED}"/>`);
el.push(`<clipPath id="sol"><path d="M${SOL.cx - SOL.R} ${HZ} A${SOL.R} ${SOL.R} 0 0 1 ${SOL.cx + SOL.R} ${HZ} Z"/></clipPath><g clip-path="url(#sol)">${listras.join("")}</g>`);
rect(0, HZ, W, 5.5, NAVY);

// 4. Título: SÓ O SOL / PODE CAIR. (a 2ª linha ocupa a largura toda)
const tr = -22;
const largura100 = T.text(BLACK, "PODE CAIR.", { size: 100, tracking: tr });
const S = (100 * W) / (largura100.bbox.x2 - largura100.bbox.x1);
const cap = capH(BLACK, S);
const l1 = T.text(BLACK, "SÓ O SOL", { size: S, tracking: tr });
const topoAcento = -l1.bbox.y1; // altura acima da linha de base, com o acento do Ó
const base1 = HZ + 5.5 + 11 + topoAcento;
const base2 = base1 + cap * 1.16;
const dx1 = -T.text(BLACK, "S", { size: S }).bbox.x1; // alinhamento ótico à esquerda
const dx2 = -T.text(BLACK, "P", { size: S }).bbox.x1;
txt(BLACK, "SÓ O SOL", { x: dx1, y: base1, size: S, tracking: tr }, NAVY);
const l2 = txt(BLACK, "PODE CAIR", { x: dx2, y: base2, size: S, tracking: tr }, NAVY);
// o ponto final em vermelho: um sol pequenininho
const pt = T.text(BLACK, ".", { x: dx2 + l2.width + (tr / 1000) * S, y: base2, size: S }).bbox;
const rp = ((pt.x2 - pt.x1) * 1.12) / 2; // ponto redondo, do tamanho do ponto da fonte
el.push(`<circle cx="${(pt.x1 + pt.x2) / 2}" cy="${base2 - rp}" r="${rp}" fill="${RED}"/>`);

// 5. Linha de apoio
const base3 = base2 + 19;
txt(BOLD, "REGRA ÚNICA DA ALTINHA", { x: dx2 * (metaSize / S), y: base3, size: metaSize, tracking: 160 }, NAVY);

// SVG em mm, com folga de 6 mm (o render recorta justo)
const H = base3 + 4, P = 6;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-P} ${-P} ${W + 2 * P} ${H + 2 * P}" width="${Math.round((W + 2 * P) * PX)}" height="${Math.round((H + 2 * P) * PX)}">${el.join("")}</svg>`;

(async () => {
  for (const d of ["artes", "vetor"]) fs.mkdirSync(path.join(__dirname, d), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "vetor/so-o-sol-pode-cair.svg"), svg);
  const r = await render(svg, path.join(__dirname, "artes/so-o-sol-pode-cair.png"));
  console.log(JSON.stringify({ corpo_titulo_mm: +S.toFixed(1), altura_maiuscula_mm: +cap.toFixed(1), largura_l2_mm: +(l2.width).toFixed(1), ...r }));
})();
