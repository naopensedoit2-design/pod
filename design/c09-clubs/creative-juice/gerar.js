#!/usr/bin/env node
// CREATIVE JUICE (costas): arte do dono refeita para impressão. Ajuste pedido: "o copo ficou muito grande".
// O copo e as laranjas foram pintados de novo em 4K (Higgsfield, GPT Image 2.6, a partir da arte original) e ficaram
// com 22 cm de altura; o "Creative Juice" em caligrafia azul passa por cima, como no original, e vira o herói.
// Uso: node gerar.js
const path = require("path");
const { render, cm, T, b64, sharp } = require("../../tools/lib.js");
const F = require("../../tools/flourish.js");

const BLUE = "#1D3FAE", RED = "#C4252F";
const W = cm(32);

(async () => {
  const ill = path.join(__dirname, "recorte.png");
  const m = await sharp(ill).metadata();
  const illH = cm(+(process.env.COPO ?? 22)), illW = (illH * m.width) / m.height;
  const top = cm(2.2);
  const illX = (W - illW) / 2;

  const script = T.font("pinyon-script", 400);
  const serif = T.font("fraunces", 600);

  // "Creative" e "Juice" em duas linhas desencontradas, por cima do copo
  const sz = (cm(27) / T.text(script, "Creative", { size: 1000 }).width) * 1000;
  const c1 = T.text(script, "Creative", { x: W / 2 - cm(1.2), y: top + illH * 0.34, size: sz, anchor: "middle" });
  const c2 = T.text(script, "Juice", { x: W / 2 + cm(2.4), y: top + illH * 0.6, size: sz, anchor: "middle" });
  // floreios: laço entrando pela esquerda do C e cauda saindo do "e" de Juice
  const f1 = F.flourish([[c1.bbox.x1 + cm(1.5), c1.bbox.y2 - cm(1)], [c1.bbox.x1 - cm(1.2), c1.bbox.y2 + cm(0.6)], [c1.bbox.x1 - cm(0.4), c1.bbox.y2 + cm(2.2)], [W / 2 - cm(4), c1.bbox.y2 + cm(1.4)], [W / 2 + cm(6), c1.bbox.y2 + cm(0.2)], [c1.bbox.x2 + cm(1.2), c1.bbox.y1 + cm(1.2)]], { min: 9, max: 42 });
  const f2 = F.flourish([[c2.bbox.x2 - cm(0.6), c2.bbox.y2 - cm(1.3)], [c2.bbox.x2 + cm(1.4), c2.bbox.y2 - cm(0.2)], [W / 2 + cm(2), c2.bbox.y2 + cm(1.4)], [illX - cm(1), c2.bbox.y2 + cm(1.8)], [illX - cm(2.5), c2.bbox.y2 + cm(0.6)]], { min: 9, max: 40 });

  const yTag = top + illH + cm(2.6);
  const tagSize = (cm(19) / T.text(serif, "Freshly squeezed ideas", { size: 1000 }).width) * 1000;
  const t1 = T.text(serif, "Freshly squeezed ideas", { x: W / 2, y: yTag, size: tagSize, anchor: "middle" });
  const t2 = T.text(serif, "No deadlines added · Lento", { x: W / 2, y: yTag + cm(1.7), size: tagSize * 0.45, anchor: "middle" });

  const H = Math.ceil(t2.bbox.y2 + cm(2));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${Math.ceil(W)}" height="${H}">
  <image href="${b64(ill)}" x="${illX}" y="${top}" width="${illW}" height="${illH}"/>
  <g fill="${BLUE}"><path d="${c1.d}" stroke="${BLUE}" stroke-width="${cm(0.07)}" stroke-linejoin="round"/><path d="${c2.d}" stroke="${BLUE}" stroke-width="${cm(0.07)}" stroke-linejoin="round"/>${f1.svg}${f2.svg}</g>
  <g fill="${RED}"><path d="${t1.d}"/><path d="${t2.d}"/></g></svg>`;
  const r = await render(svg, path.resolve(__dirname, process.env.SAIDA ?? "costas.png"));
  console.log(JSON.stringify(r));
})();
