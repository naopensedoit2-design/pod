// Monta uma ficha 4:5 (1080 x 1350) por estampa, pensada para o celular: número, nome, costas, peito e a ideia em uma frase.
// Uso: node src/ficha.js   (lê arte/*.png, escreve fichas/*.jpg)
const path = require("path");
const fs = require("fs");
const { sharp } = require("../../tools/lib.js");
const K = require("./kit.js");
const meta = require("./meta.js");
const ARTE = path.join(__dirname, "..", "arte"), OUT = path.join(__dirname, "..", "fichas");
fs.mkdirSync(OUT, { recursive: true });
const mods = fs.readdirSync(__dirname).filter((f) => /^conceitos-\d+\.js$/.test(f)).sort();
const all = mods.flatMap((m) => require("./" + m));

const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
function wrap(str, o, maxw) {
  const words = str.split(" "); const lines = []; let cur = "";
  for (const w of words) { const t = cur ? cur + " " + w : w; if (K.tw(t, o) > maxw && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}
async function fit(file, w, h) {
  const buf = await sharp(file).resize({ width: w, height: h, fit: "inside", kernel: "lanczos3" }).png().toBuffer();
  const m = await sharp(buf).metadata();
  return { buf, w: m.width, h: m.height };
}
(async () => {
  for (const c of all) {
    const dark = lum(c.bg) < 0.5;
    const ink = dark ? "#F4ECD8" : "#1A1612";
    const soft = dark ? "#F4ECD8" : "#1A1612";
    const m = meta[c.id];
    const num = c.id.slice(-2);
    const back = path.join(ARTE, `${c.id}-costas.png`), chest = path.join(ARTE, `${c.id}-peito.png`);
    const bm = await sharp(back).metadata(), cm = await sharp(chest).metadata();
    const bcm = (bm.width / 300) * 2.54, bhc = (bm.height / 300) * 2.54;
    const ccm = (cm.width / 300) * 2.54, chc = (cm.height / 300) * 2.54;
    // costas: caixa 960 x 765, começando abaixo do rótulo
    const B = await fit(back, 960, 765);
    const bx = Math.round((1080 - B.w) / 2), by = 196 + Math.round((765 - B.h) / 2);
    // peito: caixa 440 x 220, ampliado em relação ao real (indicado no rótulo)
    const C = await fit(chest, 440, 230);
    const cx = 60 + Math.round((440 - C.w) / 2), cy = 1030 + Math.round((230 - C.h) / 2);
    let t = "";
    t += K.tx(num, { font: "anton", x: 60, y: 108, size: 86, fill: ink });
    t += K.tx(c.nome, { font: "instrument-serif", st: "italic", x: 60 + K.tw(num, { font: "anton", size: 86 }) + 24, y: 108, size: 54, fill: ink, maxw: 1020 - 60 - K.tw(num, { font: "anton", size: 86 }) - 24 });
    t += K.tx(`COSTAS  ·  ${bcm.toFixed(0)} × ${bhc.toFixed(0)} CM`, { font: "space-grotesk", w: 600, x: 60, y: 152, size: 17, track: 160, fill: soft, opacity: 0.8 });
    t += K.rect(60, 985, 960, 1.6, soft, 'opacity="0.35"');
    t += K.tx(`PEITO  ·  ${ccm.toFixed(0)} × ${chc.toFixed(0)} CM (AMPLIADO)`, { font: "space-grotesk", w: 600, x: 60, y: 1022, size: 17, track: 160, fill: soft, opacity: 0.8 });
    // ideia
    const o = { font: "instrument-serif", size: 35 };
    const lines = wrap(m.ideia, o, 480).slice(0, 6);
    lines.forEach((ln, i) => { t += K.tx(ln, { ...o, x: 540, y: 1075 + i * 42, fill: ink }); });
    const ly = 1075 + lines.length * 42 + 14;
    t += K.tx(`MALHA: ${m.malha}`.toUpperCase(), { font: "space-grotesk", w: 600, x: 540, y: Math.min(ly + 8, 1310), size: 14, track: 90, fill: soft, opacity: 0.8, maxw: 480 });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350">${t}</svg>`;
    const textPng = await sharp(Buffer.from(svg)).png().toBuffer();
    await sharp({ create: { width: 1080, height: 1350, channels: 3, background: c.bg } })
      .composite([{ input: B.buf, left: bx, top: by }, { input: C.buf, left: cx, top: cy }, { input: textPng, left: 0, top: 0 }])
      .jpeg({ quality: 90 }).toFile(path.join(OUT, `${c.id}.jpg`));
    console.log("ficha", c.id);
  }
})();
