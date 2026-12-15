#!/usr/bin/env node
// Renderiza os vetores (vetor/*.svg) a 300 DPI nas costas: largura até 30 cm e altura até 40 cm, o que bater primeiro.
// Depois: python3 cores.py final/*.png (cada pixel na cor exata da tinta, alfa binário).
const fs = require("fs");
const path = require("path");
const { render } = require("../tools/lib.js");

const MAX_W = 30, MAX_H = 40, PX_CM = 300 / 2.54;

(async () => {
  const info = JSON.parse(fs.readFileSync(path.join(__dirname, "vetor/info.json"), "utf8"));
  const so = process.argv.slice(2);
  fs.mkdirSync(path.join(__dirname, "final"), { recursive: true });
  for (const [nome, v] of Object.entries(info)) {
    if (so.length && !so.includes(nome)) continue;
    let wcm = MAX_W, hcm = MAX_W / v.proporcao;
    if (hcm > MAX_H) { hcm = MAX_H; wcm = MAX_H * v.proporcao; }
    const svg0 = fs.readFileSync(path.join(__dirname, v.svg), "utf8");
    const [vx, vy, vw, vh] = svg0.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
    const p = 0.02 * Math.max(vw, vh); // folga: as curvas passam um pouco da caixa de pixels; o render recorta justo
    const k = (wcm * PX_CM) / vw;
    const svg = svg0
      .replace(/viewBox="[^"]+"/, `viewBox="${vx - p} ${vy - p} ${vw + 2 * p} ${vh + 2 * p}"`)
      .replace(/width="\d+" height="\d+"/, `width="${Math.round((vw + 2 * p) * k)}" height="${Math.round((vh + 2 * p) * k)}"`);
    const r = await render(svg, path.join(__dirname, "final", `${nome}.png`));
    console.log(nome, JSON.stringify({ px: [r.w, r.h], cm: [r.wcm, r.hcm] }));
  }
})();
