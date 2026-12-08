// SAB — "Plano de Sábado" (linha Clube). Tipo condensado enorme por baixo, bilhete à mão por cima
// com os horários riscados e adiados. Arte em vetor: grava PNG 300 DPI (alfa binário) + SVG.
// Uso: node design/c06-clube/src/sabado.js            -> arte final em design/c06-clube/arte/
//      SKETCH=1 node design/c06-clube/src/sabado.js   -> só a prévia rápida em /tmp
const path = require("path");
const fs = require("fs");
const L = require("../../tools/lib.js");
const { catmullRom } = require("../../tools/flourish.js");
const T = L.T;

const OUT = path.join(__dirname, "../arte");
fs.mkdirSync(OUT, { recursive: true });

const BIG = T.font("big-shoulders-display", 900);
const HAND = T.font("reenie-beanie", 400);

// Cada combinação: malha real da YouDraw (bg = tom medido na foto do mockup), tinta do tipo grande (big),
// tinta do bilhete (hand) e vazado em volta do bilhete (halo) quando as duas tintas brigam.
const CREME = "#F1E9D8", TINTA = "#1E1A17", LARANJA = "#EE6A2E";
const MALHAS = {
  off: { malha: "Off-White", base: 40, bg: "#eeeadf", big: LARANJA, hand: TINTA, halo: 0, haloPeito: 1 },
  preta: { malha: "Preta", base: 40, bg: "#1b1a1f", big: LARANJA, hand: CREME, halo: L.MM * 1.1 },
  "branca-clube": { malha: "Branca", base: 40, bg: "#edeff4", big: "#2449B8", hand: "#C4252F", halo: L.MM * 1.1 },
  "off-verde": { malha: "Off-White", base: 40, bg: "#eeeadf", big: "#1F6B45", hand: TINTA, halo: L.MM * 1.1 },
  "off-rosa": { malha: "Off-White", base: 40, bg: "#eeeadf", big: "#F07AA3", hand: "#6A1B2E", halo: 0, haloPeito: 1 },
  chocolate: { malha: "Chocolate", base: 40, bg: "#583d36", big: "#E3A55F", hand: CREME, halo: L.MM * 1.1 },
  "preta-creme": { malha: "Preta", base: 40, bg: "#1b1a1f", big: CREME, hand: LARANJA, halo: L.MM * 1.1 },
  militar: { malha: "Verde Militar", base: 34, bg: "#373c28", big: "#F07A36", hand: CREME, halo: L.MM * 1.1 },
};
const SC = +(process.env.SCALE || 1); // 0.33 = esboço (~100 DPI) para a folha

// ---------- utilidades ----------
function fitLine(f, str, width, tracking = 0) {
  const t = T.text(f, str, { size: 1000, tracking });
  const bw = t.bbox.x2 - t.bbox.x1;
  const size = (width / bw) * 1000;
  const k = size / 1000;
  return { size, x: -t.bbox.x1 * k, top: t.bbox.y1 * k, bottom: t.bbox.y2 * k };
}

// riscado de caneta: dois traços rápidos que deixam o horário antigo legível
function strike(bb, { seed = 1 } = {}) {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280) - 0.5;
  const w = bb.x2 - bb.x1, h = bb.y2 - bb.y1;
  const ym = bb.y1 + h * 0.55;
  const line = (dy, tilt) => {
    const xL = bb.x1 - w * (0.08 + rnd() * 0.04), xR = bb.x2 + w * (0.06 + rnd() * 0.05);
    const pts = [[xL, ym + dy + tilt], [(xL + xR) / 2, ym + dy + rnd() * h * 0.05], [xR, ym + dy - tilt]];
    return "M" + catmullRom(pts, 24).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join("L");
  };
  return line(-h * 0.07, h * 0.1) + line(h * 0.11, h * 0.06);
}

function underline(x1, x2, y, sag = 0) {
  const pts = [[x1, y + sag * 0.3], [(x1 + x2) / 2, y + sag], [x2, y - sag * 0.6]];
  const c = catmullRom(pts, 30);
  return "M" + c.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join("L");
}

// ---------- COSTAS ----------
function costas(m) {
  const W = L.cm(34.4);
  const gap = L.cm(0.9);
  // bloco justificado: as três palavras com a mesma largura (RUN fica a mais alta)
  const words = ["LENTO", "RUN", "CLUB"];
  let y = 0;
  let big = "";
  for (const w of words) {
    const fl = fitLine(BIG, w, W, 10);
    const base = y - fl.top; // topo da letra encosta em y
    const t = T.text(BIG, w, { x: fl.x, y: base, size: fl.size, tracking: 10 });
    big += t.d;
    y = base + fl.bottom + gap;
  }
  const H = y - gap;

  // bilhete à mão: cinco linhas espalhadas na altura toda, como anotação em cima do cartaz
  const S = L.cm(5.0); // tamanho da letra manuscrita
  const thick = L.MM * 0.6; // engrossa a caneta para virar marcador
  const parts = [];
  const strokes = [];
  const put = (str, x, yy, size = S) => {
    const t = T.text(HAND, str, { x, y: yy, size });
    parts.push(t.d);
    return t;
  };
  const yy = (i) => H * (0.15 + i * 0.172);
  const x0 = W * 0.13;
  const sab = put("sábado", x0 + S * 1.2, yy(0));
  strokes.push(underline(sab.bbox.x1 - S * 0.08, sab.bbox.x2 + S * 0.3, sab.bbox.y2 + S * 0.1, S * 0.04));

  const a = put("6:30", x0 + S * 0.9, yy(1));
  strokes.push(strike(a.bbox, { seed: 3 }));
  put("8:50", a.bbox.x2 + S * 0.6, yy(1));
  put("corrida leve", x0 + S * 0.6, yy(2));

  const b = put("7:40", x0 + S * 0.95, yy(3));
  strokes.push(strike(b.bbox, { seed: 11 }));
  put("9:05", b.bbox.x2 + S * 0.6, yy(3));
  put("café sem pressa", x0, yy(4));

  const handD = parts.join("");
  const sw = thick * 2; // largura do traço de engrossar
  const scrW = S * 0.055; // largura do riscado
  const strokeD = strokes.join("");
  const rot = `rotate(-3 ${W / 2} ${H / 2})`;

  const handLayer = (fill, extra = 0) =>
    `<g transform="${rot}">` +
    `<path d="${handD}" fill="${fill}" stroke="${fill}" stroke-width="${sw + extra}" stroke-linejoin="round"/>` +
    `<path d="${strokeD}" fill="none" stroke="${fill}" stroke-width="${scrW + extra}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</g>`;

  const P = L.cm(3); // margem do canvas (render recorta)
  // letras grandes em linhas horizontais (retícula de linhas): película mais leve no DTF e o laranja vira fundo
  const LINES = process.env.SOLID ? null : { pitch: L.MM * 1.7, line: L.MM * 1.1 };
  const pat = LINES
    ? `<pattern id="ln" patternUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${LINES.pitch}"><rect x="${-P}" y="0" width="${W + 2 * P}" height="${LINES.line}" fill="${m.big}"/></pattern>`
    : "";
  const bigPaint = LINES ? "url(#ln)" : m.big;
  let defs = pat ? `<defs>${pat}</defs>` : "", bigFill = `<path d="${big}" fill="${bigPaint}"/>`;
  if (m.halo) {
    defs = `<defs>${pat}<mask id="k" maskUnits="userSpaceOnUse" x="${-P}" y="${-P}" width="${W + 2 * P}" height="${H + 2 * P}">` +
      `<rect x="${-P}" y="${-P}" width="${W + 2 * P}" height="${H + 2 * P}" fill="#fff"/>${handLayer("#000", m.halo * 2)}</mask></defs>`;
    bigFill = `<path d="${big}" fill="${bigPaint}" mask="url(#k)"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(W + 2 * P) * SC}" height="${(H + 2 * P) * SC}" viewBox="${-P} ${-P} ${W + 2 * P} ${H + 2 * P}">${defs}${bigFill}${handLayer(m.hand)}</svg>`;
  return { svg, W, H };
}

// ---------- PEITO ----------
function peito(m) {
  const W = L.cm(8.4);
  const fl = fitLine(BIG, "LENTO RUN CLUB", W, 20);
  const base = -fl.top;
  const t = T.text(BIG, "LENTO RUN CLUB", { x: fl.x, y: base, size: fl.size, tracking: 20 });
  const capH = fl.bottom - fl.top;
  const S = capH * 1.45;
  // "desde amanhã" à mão, alinhado à direita e encostando no pé das letras
  const probe = T.text(HAND, "desde amanhã", { size: S });
  const hx = W - (probe.bbox.x2 - probe.bbox.x1) - probe.bbox.x1 + S * 0.05;
  const h = T.text(HAND, "desde amanhã", { x: hx, y: base + capH * 1.05, size: S });
  const thick = L.MM * 0.25;
  const ul = underline(h.bbox.x1 + S * 0.02, h.bbox.x2 + S * 0.08, h.bbox.y2 + S * 0.06, S * 0.03);
  const Hh = h.bbox.y2 + S * 0.2;
  const rot = `rotate(-3 ${W / 2} ${Hh / 2})`;
  const hand = (fill, extra = 0) =>
    `<g transform="${rot}"><path d="${h.d}" fill="${fill}" stroke="${fill}" stroke-width="${thick * 2 + extra}" stroke-linejoin="round"/>` +
    `<path d="${ul}" fill="none" stroke="${fill}" stroke-width="${S * 0.06 + extra}" stroke-linecap="round"/></g>`;
  const P = L.cm(2);
  const VB = `${-P} ${-P} ${W + 2 * P} ${Hh + 2 * P}`;
  let defs = "", bigFill = `<path d="${t.d}" fill="${m.big}"/>`;
  if (m.halo || m.haloPeito) {
    defs = `<defs><mask id="k" maskUnits="userSpaceOnUse" x="${-P}" y="${-P}" width="${W + 2 * P}" height="${Hh + 2 * P}">` +
      `<rect x="${-P}" y="${-P}" width="${W + 2 * P}" height="${Hh + 2 * P}" fill="#fff"/>${hand("#000", L.MM * 0.6 * 2)}</mask></defs>`;
    bigFill = `<path d="${t.d}" fill="${m.big}" mask="url(#k)"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(W + 2 * P) * SC}" height="${(Hh + 2 * P) * SC}" viewBox="${VB}">${defs}${bigFill}${hand(m.hand)}</svg>`;
  return { svg };
}

(async () => {
  const only = process.env.ONLY ? process.env.ONLY.split(",") : Object.keys(MALHAS);
  const dir = SC < 1 ? path.join(__dirname, "../esboco") : OUT;
  fs.mkdirSync(dir, { recursive: true });
  for (const nome of only) {
    const m = MALHAS[nome];
    for (const [face, fn] of [["costas", costas], ["peito", peito]].filter(([f]) => !process.env.FACES || process.env.FACES.split(",").includes(f))) {
      const { svg } = fn(m);
      const base = `SAB-${face}-${nome}`;
      if (SC === 1) fs.writeFileSync(path.join(OUT, `${base}.svg`), svg.replace(/width="[^"]+" height="[^"]+" viewBox/, (x) => x));
      const r = await L.render(svg, path.join(dir, `${base}.png`), { dpi: 300 * SC });
      console.log(`${base}: ${r.wcm} × ${r.hcm} cm @ ${r.dpi} DPI`);
    }
  }
})();
