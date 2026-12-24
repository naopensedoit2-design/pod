const K = require("./kit.js");
const path_ = require("path");
const { b64 } = require("../../tools/lib.js");
const { tx, tw, fit, cap, rect, circ, ring, line, path, stroke, star4, knock } = K;
const W = 400, H = 520;
const fontes = path_.join(__dirname, "..", "fontes");
const img = (file, x, y, w, h) => `<image href="${b64(path_.join(fontes, file))}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;

// 26 — ESTUDO DO MOVIMENTO LENTO: oito quadros de um corredor (Muybridge, 1887, domínio público) em linóleo de uma tinta.
const c26 = {
  id: "S27-26", nome: "Estudo do movimento lento", bg: "#2A1B14",
  back() {
    const cream = "#F1E6CC", org = "#F26B2B";
    let s = "";
    s += tx("ESTUDO DO MOVIMENTO LENTO", { font: "space-grotesk", w: 700, x: 29, y: 22, size: 7.2, track: 200, fill: cream });
    s += tx("PLACA 60 · MUYBRIDGE, 1887 · DOMÍNIO PÚBLICO", { font: "space-grotesk", w: 500, x: 371, y: 22, size: 5, track: 140, fill: cream, anchor: "end" });
    s += rect(29, 29, 342, 1.2, cream);
    const gy = 38, cw = 78, ch = 88, gx = 10, gyy = 14; // mesma grade do muybridge.py: 4 x 2 células
    s += img("muy-grade-tinta.png", 29, gy, 4 * cw + 3 * gx, 2 * ch + gyy);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const n = r * 4 + c + 1;
      s += tx(String(n).padStart(2, "0"), { font: "ibm-plex-mono", w: 500, x: 29 + c * (cw + gx) + cw / 2, y: gy + r * (ch + gyy) + ch + 9, size: 5.6, fill: n === 6 ? org : cream, anchor: "middle" });
    }
    const ty = gy + 2 * ch + gyy + 62;
    s += tx("Oito quadros.", { font: "instrument-serif", x: 29, y: ty, size: 58, fill: cream });
    s += tx("Nenhuma pressa.", { font: "instrument-serif", st: "italic", x: 29, y: ty + 52, size: 58, fill: org });
    return K.doc(W, H, s);
  },
  chest() {
    const cream = "#F1E6CC", org = "#F26B2B";
    let s = img("muy-q8-tinta.png", 0, 0, 58, 59.6);
    s += tx("QUADRO 06 / 08", { font: "space-grotesk", w: 600, x: 62, y: 53, size: 4.6, track: 110, fill: org });
    s += tx("ainda chegando", { font: "instrument-serif", st: "italic", x: 62, y: 46, size: 8, fill: cream });
    return K.doc(W, H, s);
  },
};
module.exports = [c26];
