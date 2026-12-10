#!/usr/bin/env node
// CAIPIRINHA SOCIAL CLUB (costas). Mesma linguagem do "X Club" com bebida realista, composição nossa:
// três linhas em serifa itálica condensada (Instrument Serif Italic) alinhadas à esquerda, em verde-garrafa,
// e o copo pintado (Higgsfield, GPT Image 2.6, no estilo do Creative Juice) entrando à direita de SOCIAL / CLUB.
const path = require("path");
const { render, cm, T, b64, sharp } = require("../../tools/lib.js");

const INK = process.env.TINTA ?? "#183D27";
const W = cm(30);

(async () => {
  const serif = T.font("instrument-serif", 400, "italic");
  const textW = cm(+(process.env.LARGURA ?? 27)); // largura de CAIPIRINHA
  const size = (textW / T.text(serif, "CAIPIRINHA", { size: 1000, tracking: -10 }).width) * 1000;
  const cap = (serif.tables.os2.sCapHeight / serif.unitsPerEm) * size;
  const x0 = cm(1.5), y0 = cm(1.5) + cap, pitch = cap * 1.08;
  const l = ["CAIPIRINHA", "SOCIAL", "CLUB"].map((t, i) => T.text(serif, t, { x: x0, y: y0 + i * pitch, size, tracking: -10 }));

  const ill = path.join(__dirname, "recorte.png");
  const m = await sharp(ill).metadata();
  // o copo fica abaixo de CAIPIRINHA e à direita de SOCIAL, sem cobrir letra nenhuma
  const illY = l[0].bbox.y2 + cm(0.5);
  const illH = l[2].bbox.y2 + cm(1.2) - illY, illW = (illH * m.width) / m.height;
  const illX = Math.max(l[1].bbox.x2, l[2].bbox.x2) + cm(0.6);

  const Wc = Math.ceil(Math.max(W, illX + illW + cm(1))), H = Math.ceil(Math.max(l[2].bbox.y2, illY + illH) + cm(1.5));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wc}" height="${H}">
  <g fill="${INK}">${l.map((t) => `<path d="${t.d}"/>`).join("")}</g>
  <image href="${b64(ill)}" x="${illX}" y="${illY}" width="${illW}" height="${illH}"/></svg>`;
  const r = await render(svg, path.resolve(__dirname, process.env.SAIDA ?? "costas.png"));
  console.log(JSON.stringify(r));
})();
