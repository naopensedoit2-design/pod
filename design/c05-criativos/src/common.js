// Utilidades da C05: fontes, paleta, render e prévias.
const path = require("path");
const TOOLS = path.join(__dirname, "../../tools");
const L = require(path.join(TOOLS, "lib.js"));
const F = require(path.join(TOOLS, "flourish.js"));
const { T, cm, MM } = L;
const OUT = path.join(__dirname, "../final");

// Paleta da coleção (tintas). Malhas: hex da YouDraw.
const INK = {
  bic: "#1F3FA0",        // caneta esferográfica azul
  creme: "#F1E9D8",
  tinta: "#1E1A17",
  vermelhoPadaria: "#C8261E",
  marromForno: "#5A2E16",
  laranjaPainel: "#E5771E",
  branco: "#FFFFFF",
};

/** Texto em vetor: devolve {svg, ...t}. opts: x, y, size, tracking, anchor. */
function txt(family, weight, str, opts, fill, style = "normal") {
  const f = T.font(family, weight, style);
  const t = T.text(f, str, opts);
  return { svg: `<path d="${t.d}" fill="${fill}"/>`, f, ...t };
}
/** Tamanho de fonte para o texto ocupar `width` px. */
const fit = (family, weight, str, width, tracking = 0, style = "normal") => L.fitSize(family, weight, str, width, tracking, style);

/** Traço de caneta irregular (largura quase constante) passando pelos pontos. */
function pen(points, w = 14, jitter = 0.12, fill = "#000") {
  return `<g fill="${fill}">` + F.flourish(points, { min: w * (1 - jitter), max: w * (1 + jitter), pen: "pointed", taperIn: 0.03, taperOut: 0.06 }).svg + "</g>";
}

function svgDoc(W, H, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${Math.round(W)}" height="${Math.round(H)}" viewBox="0 0 ${Math.round(W)} ${Math.round(H)}">${body}</svg>`;
}

async function render(name, W, H, body) {
  const r = await L.render(svgDoc(W, H, body), path.join(OUT, name));
  console.log(`${name}: ${r.wcm} x ${r.hcm} cm (${r.w}x${r.h}px)`);
  return r;
}

module.exports = { L, F, T, cm, MM, INK, txt, fit, pen, svgDoc, render, OUT, TOOLS };
