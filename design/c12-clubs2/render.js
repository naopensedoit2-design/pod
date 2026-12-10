#!/usr/bin/env node
// Renderiza os vetores (vetor/*.svg) a 300 DPI no tamanho final das costas e calcula a posição na YouDraw.
// Teto de tamanho = a área que o dono usou ao aumentar a Creative Juice na Oversized Classic (base 40):
// largura até 0,414 e altura até 0,522 do mockup (≈ 38 × 48 cm), centralizada, topo em 0,173.
const fs = require("fs");
const path = require("path");
const { render } = require("../tools/lib.js");
const M = require("../tools/mockup.js");

const BASE = "40";
const MAX_W = 0.414, MAX_H = 0.522, TOPO = 0.173, CENTRO = 0.5;
const CM_POR_UNIDADE = M.BASES[BASE].cm_per_px * 1000; // cm que 1,0 do mockup representa
const DPI = 300, PX_CM = DPI / 2.54;
const T = require("../tools/type.js");

// Textos reescritos em fonte de verdade (coordenadas em px do original; o vetor está a 4×).
// Espresso: "be brewed." original tinha traços abaixo do mínimo do DTF e sumia ("bc brcw cd.").
const TEXTOS = {
  "espresso-yourself": [
    { str: "be brewed.", fonte: "playfair-display", peso: 500, estilo: "italic", fill: "#8E1D20", x: 668, base: 509, alturaB: 88, largura: 541 },
  ],
};
function textoExtra(nome) {
  return (TEXTOS[nome] || [])
    .map((t) => {
      const f = T.font(t.fonte, t.peso, t.estilo);
      const asc = -T.text(f, "b", { size: 1000 }).bbox.y1;
      const size = (1000 * t.alturaB * 4) / asc;
      const nat = T.text(f, t.str, { size });
      const gaps = t.str.length - 1;
      const tracking = Math.max(0, Math.min(40, (((t.largura * 4 - (nat.bbox.x2 - nat.bbox.x1)) / gaps) / size) * 1000));
      const r = T.text(f, t.str, { size, tracking });
      const dx = t.x * 4 - r.bbox.x1;
      console.log(`  texto "${t.str}": ${t.fonte} ${t.peso} ${t.estilo}, corpo ${(size / 4).toFixed(1)} px do original, tracking ${tracking.toFixed(0)}`);
      return `<path transform="translate(${dx.toFixed(1)} ${t.base * 4})" d="${r.d}" fill="${t.fill}"/>`;
    })
    .join("");
}

(async () => {
  const info = JSON.parse(fs.readFileSync(path.join(__dirname, "vetor/info.json"), "utf8"));
  fs.mkdirSync(path.join(__dirname, "artes"), { recursive: true });
  const out = {};
  for (const [nome, v] of Object.entries(info)) {
    const r = v.proporcao; // largura / altura
    let w = MAX_W, h = MAX_W / r;
    if (h > MAX_H) { h = MAX_H; w = MAX_H * r; }
    const wcm = w * CM_POR_UNIDADE, hcm = h * CM_POR_UNIDADE;
    const svg0 = fs.readFileSync(path.join(__dirname, v.svg), "utf8").replace("</svg>", textoExtra(nome) + "</svg>");
    // folga de 2% em volta (as curvas do vetor passam um pouco da caixa de pixels); o render recorta justo depois
    const [vx, vy, vw, vh] = svg0.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
    const p = 0.02 * Math.max(vw, vh);
    const k = (wcm * PX_CM) / vw; // px finais por unidade do vetor
    const svg = svg0
      .replace(/viewBox="[^"]+"/, `viewBox="${vx - p} ${vy - p} ${vw + 2 * p} ${vh + 2 * p}"`)
      .replace(/width="\d+" height="\d+"/, `width="${Math.round((vw + 2 * p) * k)}" height="${Math.round((vh + 2 * p) * k)}"`);
    const r1 = await render(svg, path.join(__dirname, "artes", `${nome}.png`));
    const placement = { x: +(CENTRO - w / 2).toFixed(4), y: TOPO, width: +w.toFixed(4), height: +(w / (r1.w / r1.h)).toFixed(4) };
    out[nome] = { arte: `artes/${nome}.png`, px: [r1.w, r1.h], cm: [r1.wcm, r1.hcm], placement };
    console.log(nome, JSON.stringify(out[nome]));
  }
  fs.writeFileSync(path.join(__dirname, "artes/placements.json"), JSON.stringify(out, null, 1));
})();
