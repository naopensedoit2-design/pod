#!/usr/bin/env node
// Propostas de estampa de peito (dono, 10/12/2026: "algumas camisetas estão sem estampa no peito... logo normal ou uma
// mini estampa"). Onde dá, o peito é um pedaço do próprio desenho das costas (vetor); nas outras, a assinatura "Lento"
// da logo vetorial na cor da tinta da estampa. Saída: peito/*.png (300 DPI) e uma folha para aprovação.
const fs = require("fs");
const path = require("path");
const { render, sharp } = require("../tools/lib.js");
const M = require("../tools/mockup.js");
const PX_CM = 300 / 2.54;
const caixas = JSON.parse(fs.readFileSync(path.join(__dirname, "peito-caixas.json"), "utf8"));
const LOGO = fs.readFileSync(path.join(__dirname, "../../public/brand/lento-logo.svg"), "utf8");
const P = [...LOGO.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
const script = (cor) => `<g transform="rotate(-7 50 28)" fill="${cor}"><path d="${P[0]}"/><path d="${P[1]}"/></g>`;

const PECAS = [
  { id: "go-slow", tipo: "recorte", larg: 7.5, nota: "o atleta na rede, do oval das costas" },
  { id: "low-endurance-culture", tipo: "recorte", larg: 7, nota: "o selo Members Only com a rede entre coqueiros" },
  { id: "long-coffee-zero-hurry", tipo: "recorte", larg: 8.5, nota: "Lento + Social Club, do topo das costas" },
  { id: "espresso-yourself", tipo: "recorte", larg: 7.5, minStroke: 0.45, nota: "a moça na xícara, em miniatura" },
  { id: "running-late-club", tipo: "script", cor: "#1F3D9C", larg: 8.5, nota: "assinatura Lento em azul-marinho" },
  { id: "caipirinha", tipo: "script", cor: "#183D27", larg: 8.5, nota: "assinatura Lento no verde da estampa" },
  { id: "creative-juice", tipo: "script", cor: "#0040A0", larg: 8.5, nota: "assinatura Lento no azul da estampa" },
];

async function caixaScript() {
  // mede o "Lento" + traço em unidades da logo (render a 50 px por unidade e recorte)
  const K = 50, vb = [0, 0, 120, 70]; // quadro folgado: o traço passa do quadro original da logo
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(" ")}" width="${vb[2] * K}" height="${vb[3] * K}">${script("#000")}</svg>`;
  const { info } = await sharp(Buffer.from(s)).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  return [vb[0] - info.trimOffsetLeft / K, vb[1] - info.trimOffsetTop / K, info.width / K, info.height / K];
}

(async () => {
  fs.mkdirSync(path.join(__dirname, "peito"), { recursive: true });
  const sc = await caixaScript();
  const out = {};
  for (const p of PECAS) {
    let inner, vb;
    if (p.tipo === "recorte") {
      const svg = fs.readFileSync(path.join(__dirname, "vetor", `${p.id}.svg`), "utf8");
      inner = svg.slice(svg.indexOf(">") + 1, svg.lastIndexOf("</svg>"));
      const [x0, y0, x1, y1] = caixas[p.id].map((v) => v * 4);
      vb = [x0, y0, x1 - x0, y1 - y0];
    } else {
      inner = script(p.cor);
      vb = sc;
    }
    const pad = 0.03 * Math.max(vb[2], vb[3]);
    const k = (p.larg * PX_CM) / vb[2];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb[0] - pad} ${vb[1] - pad} ${vb[2] + 2 * pad} ${vb[3] + 2 * pad}" width="${Math.round((vb[2] + 2 * pad) * k)}" height="${Math.round((vb[3] + 2 * pad) * k)}">${inner}</svg>`;
    const r = await render(svg, path.join(__dirname, "peito", `${p.id}.png`));
    if (p.minStroke) {
      // miniatura de ilustração: engrossa só os traços abaixo do mínimo do DTF
      const { execFileSync } = require("child_process");
      const f = path.join(__dirname, "peito", `${p.id}.png`);
      execFileSync("python3", [path.join(__dirname, "../tools/min_stroke.py"), f, f, "--mm", String(p.minStroke)], { env: { ...process.env, PYTHONPATH: path.join(__dirname, "../tools/.pylib") } });
    }
    out[p.id] = { arte: `peito/${p.id}.png`, cm: [r.wcm, r.hcm], nota: p.nota };
    console.log(p.id, r.wcm, "×", r.hcm, "cm");
  }
  fs.writeFileSync(path.join(__dirname, "peito/peito.json"), JSON.stringify(out, null, 1));
  // folha: cada arte no tamanho real relativo (1 cm = 40 px) sobre off-white, com o nome
  const S = 40, cel = 12 * S, W = cel * 4, H = cel * 2;
  const tiles = [];
  for (const [i, [id, v]] of Object.entries(out).entries()) {
    const w = Math.round(v.cm[0] * S);
    const img = await sharp(path.join(__dirname, v.arte)).resize({ width: w }).png().toBuffer();
    const m = await sharp(img).metadata();
    tiles.push({ input: img, left: (i % 4) * cel + Math.round((cel - m.width) / 2), top: Math.floor(i / 4) * cel + Math.round((cel - m.height) / 2) });
  }
  await sharp({ create: { width: W, height: H, channels: 3, background: "#F3EFE6" } }).composite(tiles).jpeg({ quality: 88 })
    .toFile("/tmp/claude-0/-home-user-pod/123336b1-2bac-5872-b958-31b970bc37b6/scratchpad/peito-folha.jpg");
  // prévia de escala no peito (mockup liso da YouDraw, Off-White, peito esquerdo de quem veste)
  const prev = [];
  for (const id of ["go-slow", "espresso-yourself", "running-late-club"]) {
    const f = path.join(__dirname, out[id].arte);
    const pl = M.placement("40", "Off-White", "front", await M.artCm(f), { frontOffset: 10 });
    out[id].placement = pl;
    prev.push(await sharp(await M.previewOn("40", "Off-White", "front", f, pl)).resize(600, 600).png().toBuffer());
  }
  await sharp({ create: { width: 1800, height: 600, channels: 3, background: "#ffffff" } })
    .composite(prev.map((b, i) => ({ input: b, left: i * 600, top: 0 }))).jpeg({ quality: 88 })
    .toFile("/tmp/claude-0/-home-user-pod/123336b1-2bac-5872-b958-31b970bc37b6/scratchpad/peito-escala.jpg");
  fs.writeFileSync(path.join(__dirname, "peito/peito.json"), JSON.stringify(out, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
