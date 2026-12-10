#!/usr/bin/env node
// Grava as 5 marcas de peito a 300 DPI (8,5 cm de largura; a etiqueta DEPT. com 7 cm) a partir de vetor.svg.
const fs = require("fs");
const path = require("path");
const { render } = require("../../tools/lib.js");
const PX_CM = 300 / 2.54;
const LARG = { "nap-club": 9, "pedal-club": 10.5, "beach-club": 7.5, "coffee-club": 6.5, "slow-run-club": 7 };
const FINOS = ["pedal-club", "slow-run-club"];
(async () => {
  const svg0 = fs.readFileSync(path.join(__dirname, "vetor.svg"), "utf8");
  const inner = svg0.slice(svg0.indexOf(">") + 1, svg0.lastIndexOf("</svg>"));
  const marcas = JSON.parse(fs.readFileSync(path.join(__dirname, "marcas.json"), "utf8"));
  for (const [nome, [x0, y0, x1, y1]] of Object.entries(marcas)) {
    const w = x1 - x0, h = y1 - y0, pad = 0.03 * Math.max(w, h), k = ((LARG[nome] ?? 8.5) * PX_CM) / w;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0 - pad} ${y0 - pad} ${w + 2 * pad} ${h + 2 * pad}" width="${Math.round((w + 2 * pad) * k)}" height="${Math.round((h + 2 * pad) * k)}">${inner}</svg>`;
    const f = path.join(__dirname, `LENTO-${nome}.png`);
    const r = await render(svg, f);
    if (FINOS.includes(nome)) {
      // contorno e moldura finos: engrossa só o que está abaixo do mínimo do DTF
      require("child_process").execFileSync("python3", [path.join(__dirname, "../../tools/min_stroke.py"), f, f, "--mm", "0.45"], { env: { ...process.env, PYTHONPATH: path.join(__dirname, "../../tools/.pylib") } });
    }
    console.log(nome, r.wcm, "×", r.hcm, "cm");
  }
})();
