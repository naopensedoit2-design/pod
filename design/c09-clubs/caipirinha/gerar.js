#!/usr/bin/env node
// CAIPIRINHA SOCIAL CLUB (costas inteiras). v2 após o dono (10/12): "aumentar o copo, distribuir melhor as palavras,
// preencher bem as costas". Composição em três andares, 32 cm de largura:
//   CAIPIRINHA (largura cheia, serifa itálica condensada)
//   copo pintado grande no centro (encosta por trás da linha de cima)
//   SOCIAL CLUB (largura cheia)
const path = require("path");
const { render, cm, T, b64, sharp } = require("../../tools/lib.js");

const INK = process.env.TINTA ?? "#183D27";
const W = cm(+(process.env.LARGURA ?? 32));

(async () => {
  const serif = T.font("instrument-serif", 400, "italic");
  const fit = (s, w, tr) => (w / T.text(serif, s, { size: 1000, tracking: tr }).width) * 1000;
  const m0 = cm(0.6);
  const s1 = fit("CAIPIRINHA", W - 2 * m0, -10);
  const cap1 = (serif.tables.os2.sCapHeight / serif.unitsPerEm) * s1;
  const l1 = T.text(serif, "CAIPIRINHA", { x: W / 2, y: m0 + cap1, size: s1, tracking: -10, anchor: "middle" });

  const ill = path.join(__dirname, "recorte.png");
  const m = await sharp(ill).metadata();
  const illH = cm(+(process.env.COPO ?? 22)), illW = (illH * m.width) / m.height;
  const illY = l1.bbox.y2 - cm(1.2); // o gelo e o limão sobem por trás da base da linha de cima
  const illX = (W - illW) / 2 + cm(1);

  const s2 = fit("SOCIAL CLUB", W - 2 * m0, 0);
  const cap2 = (serif.tables.os2.sCapHeight / serif.unitsPerEm) * s2;
  const l2 = T.text(serif, "SOCIAL CLUB", { x: W / 2, y: illY + illH + cm(0.8) + cap2, size: s2, tracking: 0, anchor: "middle" });

  const H = Math.ceil(l2.bbox.y2 + m0);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(W)}" height="${H}">
  <image href="${b64(ill)}" x="${illX}" y="${illY}" width="${illW}" height="${illH}"/>
  <g fill="${INK}"><path d="${l1.d}"/><path d="${l2.d}"/></g></svg>`;
  const r = await render(svg, path.resolve(__dirname, process.env.SAIDA ?? "costas.png"));
  console.log(JSON.stringify(r));
})();
