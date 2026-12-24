const K = require("./kit.js");
const { tx, tw, fit, cap, arc, arcLen, rect, rrect, circ, ring, line, path, stroke, star4, starN, barcode, dots, knock } = K;
const W = 400, H = 520;
const rad = (d) => (d * Math.PI) / 180;

/** Contorno de escudo: topo reto, laterais retas e ponta curva. */
function shield(cx, top, w, h) {
  const x1 = cx - w / 2, x2 = cx + w / 2, s = h * 0.58;
  return `M${x1},${top}H${x2}V${top + s}C${x2},${top + s + h * 0.22} ${cx + w * 0.22},${top + h * 0.9} ${cx},${top + h}C${cx - w * 0.22},${top + h * 0.9} ${x1},${top + s + h * 0.22} ${x1},${top + s}Z`;
}
/** Ramo de louro (lado esquerdo; o direito é o espelho). Folhas em pares, apontando no sentido do crescimento. */
function laurelLeft(cx, cy, rx, ry, a0, a1, n, lw, lh, fill) {
  let o = "";
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = a0 + (a1 - a0) * t;
    const px = cx + rx * Math.cos(rad(a)), py = cy + ry * Math.sin(rad(a));
    const tang = (Math.atan2(ry * Math.cos(rad(a)), -rx * Math.sin(rad(a))) * 180) / Math.PI;
    const k0 = 1 - 0.28 * t;
    for (const k of [-1, 1]) {
      const ang = tang + k * 34;
      o += `<ellipse rx="${(lw * k0).toFixed(2)}" ry="${(lh * k0).toFixed(2)}" fill="${fill}" transform="translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${ang.toFixed(1)}) translate(${(lw * k0).toFixed(2)} 0)"/>`;
    }
  }
  // haste
  let d = "";
  for (let i = 0; i <= 24; i++) {
    const a = a0 + ((a1 - a0) * i) / 24;
    d += `${i ? "L" : "M"}${(cx + rx * Math.cos(rad(a))).toFixed(2)},${(cy + ry * Math.sin(rad(a))).toFixed(2)}`;
  }
  return o + `<path d="${d}" fill="none" stroke="${fill}" stroke-width="2.2" stroke-linecap="round"/>`;
}
function laurel(cx, cy, rx, ry, a0, a1, n, lw, lh, fill) {
  const left = laurelLeft(cx, cy, rx, ry, a0, a1, n, lw, lh, fill);
  return left + `<g transform="translate(${2 * cx} 0) scale(-1 1)">${left}</g>`;
}

let cid = 0;
/** Brasão: moldura, chefe com estrela vazada, faixas e faixa dourada com LENTO vazado. */
function crest(cx, top, w, h, cream, gold, withText = true) {
  const t = w * 0.05;
  const outer = shield(cx, top, w, h);
  const inner = shield(cx, top + t, w - 2 * t, h - 2.2 * t);
  let s = knock(`<path d="${outer}" fill="${cream}"/>`, `<path d="${inner}" fill="#000"/>`, 500, 600);
  const id = `cc${++cid}`;
  s += `<clipPath id="${id}"><path d="${inner}"/></clipPath><g clip-path="url(#${id})">`;
  const x1 = cx - w / 2;
  const chiefB = top + h * 0.27, bandY = top + h * 0.44, bandH = h * 0.145, bandB = bandY + bandH, bottom = top + h;
  // chefe com estrela vazada
  s += knock(rect(x1, top, w, chiefB - top, cream), `<path d="${starN(cx, top + (chiefB - top) * 0.56, (chiefB - top) * 0.36, 5, 0.42)}" fill="#000"/>`, 500, 600);
  // faixas verticais alternadas, fora da faixa dourada
  const n = 6, sw = w / n;
  for (let i = 0; i < n; i += 2) {
    s += rect(x1 + i * sw, chiefB + 0.01, sw, bandY - chiefB, cream);
    s += rect(x1 + i * sw, bandB, sw, bottom - bandB, cream);
  }
  // faixa dourada
  const band = rect(x1, bandY, w, bandH, gold);
  if (withText) {
    const th = bandH * 0.62;
    const sz = th / 0.86;
    s += knock(band, tx("LENTO", { font: "anton", x: cx, y: bandY + bandH / 2 + th / 2, size: sz, track: 150, fill: "#000", anchor: "middle" }), 500, 600);
  } else s += band;
  s += "</g>";
  return s;
}
// 06 — ESCUDO: o brasão do clube, com divisa em latim "Festina lente" (apressa-te devagar).
const c06 = {
  id: "S27-06", nome: "Escudo", bg: "#5A1424", peitoCm: 7.5,
  back() {
    const cream = "#F1E3C3", gold = "#E3B040";
    let s = "";
    const cx = 200;
    s += arc("LENTO ATHLETIC CLUB", { font: "bodoni-moda", w: 700, cx, cy: 236, r: 176, size: 24, track: 210, fill: cream });
    s += laurel(cx, 246, 118, 124, 96, 205, 10, 14, 5.2, gold);
    s += crest(cx, 122, 176, 224, cream, gold);
    const ry = 388;
    const rib = `<path d="M58,${ry}H342L326,${ry + 21}L342,${ry + 42}H58L74,${ry + 21}Z" fill="${gold}"/>`;
    s += knock(rib, tx("FESTINA LENTE", { font: "bodoni-moda", w: 700, x: cx, y: ry + 28, size: 20, track: 160, fill: "#000", anchor: "middle" }), 500, 600);
    s += tx("apressa-te devagar", { font: "cormorant-garamond", w: 500, st: "italic", x: cx, y: ry + 72, size: 20, fill: cream, anchor: "middle" });
    s += tx("FUNDADO EM 2027 · SEMPRE ATRASADOS", { font: "space-grotesk", w: 600, x: cx, y: ry + 98, size: 6.6, track: 170, fill: gold, anchor: "middle" });
    return K.doc(W, H, s);
  },
  chest() {
    const cream = "#F1E3C3", gold = "#E3B040";
    return K.doc(W, H, crest(60, 20, 44, 56, cream, gold, false));
  },
};

// 07 — PÓDIO: três degraus iguais. Todos em 1º lugar.
const c07 = {
  id: "S27-07", nome: "Pódio de domingo", bg: "#F0B7C5",
  back() {
    const red = "#D2321C", ink = "#2A1210";
    let s = "";
    s += tx("Pódio de domingo", { font: "instrument-serif", x: 200, y: 62, size: 60, fill: ink, anchor: "middle" });
    s += tx("CATEGORIA: QUEM VEIO", { font: "space-grotesk", w: 600, x: 200, y: 84, size: 7, track: 190, fill: ink, anchor: "middle" });
    const bw = 104, gap = 6, by = 118, bh = 216, x0 = 200 - (3 * bw + 2 * gap) / 2;
    for (let i = 0; i < 3; i++) {
      const x = x0 + i * (bw + gap);
      s += knock(rect(x, by, bw, bh, red), tx("1", { font: "anton", x: x + bw / 2, y: by + 168, size: 176, fill: "#000", anchor: "middle" }), W, H);
      s += tx(["2º", "1º", "3º"][i], { font: "instrument-serif", st: "italic", x: x + bw / 2, y: by + bh + 22, size: 17, fill: ink, anchor: "middle", opacity: 0.0 });
    }
    s += rect(x0 - 12, by + bh, 3 * bw + 2 * gap + 24, 3.2, ink);
    s += tx("Todos em 1º lugar.", { font: "instrument-serif", x: 200, y: 398, size: 40, fill: ink, anchor: "middle" });
    s += tx("Ninguém olhando o relógio.", { font: "instrument-serif", st: "italic", x: 200, y: 436, size: 33, fill: red, anchor: "middle" });
    return K.doc(W, H, s);
  },
  chest() {
    const red = "#D2321C";
    let s = "";
    for (let i = 0; i < 3; i++) {
      const x = 4 + i * 21;
      s += knock(rect(x, 6, 19, 24, red), tx("1", { font: "anton", x: x + 9.5, y: 26, size: 22, fill: "#000", anchor: "middle" }), W, H);
    }
    s += rect(0, 30, 65, 0.9, "#2A1210");
    return K.doc(W, H, s);
  },
};

// 08 — HORÁRIO DE DOMINGO: mostrador com a frase no aro.
const c08 = {
  id: "S27-08", nome: "Horário de domingo", bg: "#B9D6EA",
  back() {
    const navy = "#14285E", red = "#E2371F";
    let s = "";
    const cx = 200, cy = 212, R = 178;
    s += ring(cx, cy, R, 2.4, navy);
    s += ring(cx, cy, R - 38, 1.3, navy);
    const phrase = "O TEMPO NÃO É DINHEIRO · O TEMPO É DOMINGO · SEM PRESSA · ";
    const size = 17.5, base = R - 27, rm = base + size * 0.36;
    const len = arcLen(phrase, { font: "bodoni-moda", w: 700, size, track: 0 });
    const circ0 = 2 * Math.PI * rm;
    const trk = ((circ0 - len) / (phrase.length - 0.0)) / size * 1000;
    s += arc(phrase, { font: "bodoni-moda", w: 700, cx, cy, r: base, size, track: trk, fill: navy });
    for (let i = 0; i < 60; i++) {
      const a = rad(i * 6), big = i % 5 === 0;
      const r1 = R - 50, r2 = R - (big ? 68 : 60);
      s += line(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1, cx + Math.sin(a) * r2, cy - Math.cos(a) * r2, big ? 2.6 : 0.9, navy);
    }
    for (const [n, a] of [["12", 0], ["3", 90], ["6", 180], ["9", 270]]) {
      const rr = R - 96;
      const x = cx + Math.sin(rad(a)) * rr, y = cy - Math.cos(rad(a)) * rr;
      s += tx(n, { font: "bodoni-moda", w: 700, x, y: y + 11.5, size: 33, fill: navy, anchor: "middle" });
    }
    s += tx("DOM", { font: "space-grotesk", w: 700, x: cx, y: cy + 54, size: 8, track: 220, fill: red, anchor: "middle" });
    const hand = (ang, len, w, col, tail = 0.12) => line(cx - Math.sin(rad(ang)) * len * tail, cy + Math.cos(rad(ang)) * len * tail, cx + Math.sin(rad(ang)) * len, cy - Math.cos(rad(ang)) * len, w, col, 'stroke-linecap="round"');
    s += hand(305, 70, 7, navy);
    s += hand(60, 104, 4.6, navy);
    s += hand(180, 108, 1.8, red, 0.25);
    s += circ(cx, cy, 6, red);
    s += tx("Horário de domingo", { font: "instrument-serif", st: "italic", x: cx, y: 460, size: 40, fill: navy, anchor: "middle" });
    s += tx("(vale a semana inteira)", { font: "cormorant-garamond", w: 500, x: cx, y: 488, size: 18, fill: navy, anchor: "middle" });
    return K.doc(W, H, s);
  },
  chest() {
    const navy = "#14285E", red = "#E2371F";
    const cx = 30, cy = 30, R = 26;
    let s = ring(cx, cy, R, 1.1, navy);
    for (let i = 0; i < 12; i++) {
      const a = rad(i * 30);
      s += line(cx + Math.sin(a) * (R - 3), cy - Math.cos(a) * (R - 3), cx + Math.sin(a) * (R - (i % 3 ? 6 : 8)), cy - Math.cos(a) * (R - (i % 3 ? 6 : 8)), i % 3 ? 0.8 : 1.4, navy);
    }
    const hand = (ang, len, w, col) => line(cx, cy, cx + Math.sin(rad(ang)) * len, cy - Math.cos(rad(ang)) * len, w, col, 'stroke-linecap="round"');
    s += hand(305, 10, 1.8, navy) + hand(60, 15, 1.3, navy) + circ(cx, cy, 1.5, red);
    s += tx("DOM", { font: "space-grotesk", w: 700, x: cx, y: cy + 15, size: 3.4, track: 200, fill: red, anchor: "middle" });
    return K.doc(W, H, s);
  },
};

// 09 — PERCURSO OFICIAL: mapa de bairro em linhas, com 3 cafés.
function mulberry(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const c09 = {
  id: "S27-09", nome: "Percurso oficial", bg: "#EEE7D6",
  back() {
    // Linha de metrô em vez de mapa de ruas: o mapa travava em nome de rua cortado por linha. Aqui cada parada é uma estação.
    const ink = "#17130F", org = "#F2531D", blue = "#1F3FBF";
    let s = "";
    s += tx("PERCURSO OFICIAL", { font: "anton", x: 20, y: 62, size: 54, track: 20, fill: ink });
    s += tx("5 KM · 3 CAFÉS · ZERO PRESSA", { font: "space-grotesk", w: 600, x: 20, y: 82, size: 7.2, track: 170, fill: blue });
    const lx = 64, ry = 124;                 // eixo da linha e selo da linha
    const ys = [182, 240, 298, 356, 414];    // estações
    const st = [
      ["LARGADA", "(atrasada)", "KM 0"],
      ["CAFÉ", "só um", "KM 1"],
      ["CAFÉ DE NOVO", "agora com pão", "KM 2"],
      ["BANCO DA PRAÇA", "sentou", "KM 3"],
      ["PADARIA", "(chegada)", "KM 5"],
    ];
    // trechos da linha (antes das estações, para o anel ficar por cima)
    s += rect(lx - 4, ry + 12, 8, ys[0] - 12 - (ry + 12), org);
    for (let i = 0; i < ys.length - 1; i++) s += rect(lx - 4, ys[i] + 11, 8, ys[i + 1] - 11 - (ys[i] + 11), org);
    // selo da linha
    s += knock(circ(lx, ry, 14, ink), tx("5", { font: "anton", x: lx, y: ry + 6.2, size: 20, fill: "#000", anchor: "middle" }), W, H, [lx - 20, ry - 20, 40, 40]);
    s += tx("LINHA 5 · LENTA", { font: "archivo", w: 800, x: lx + 28, y: ry + 4.6, size: 13, track: 130, fill: ink });
    st.forEach(([name, sub, km], i) => {
      const cy = ys[i], last = i === st.length - 1;
      if (last) s += ring(lx, cy, 11.5, 3.6, ink) + circ(lx, cy, 5.4, org);
      else s += ring(lx, cy, 10, 3.6, ink);
      s += tx(name, { font: "anton", x: lx + 32, y: cy + 4.4, size: 30, track: 20, fill: last ? org : ink, maxw: 250 });
      s += tx(sub, { font: "instrument-serif", st: "italic", x: lx + 32, y: cy + 21.6, size: 15.5, fill: ink });
      s += tx(km, { font: "space-grotesk", w: 700, x: 380, y: cy + 3.6, size: 8.4, track: 160, fill: ink, anchor: "end" });
    });
    s += rect(20, 450, 360, 1.6, ink);
    s += tx("Esta linha não tem expresso.", { font: "instrument-serif", st: "italic", x: 20, y: 488, size: 31, fill: ink });
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#17130F", org = "#F2531D";
    let s = knock(circ(16, 16, 13, ink), tx("5", { font: "anton", x: 16, y: 22, size: 19, fill: "#000", anchor: "middle" }), W, H);
    s += tx("VOCÊ ESTÁ AQUI.", { font: "space-grotesk", w: 700, x: 36, y: 14, size: 5.6, track: 150, fill: ink });
    s += tx("FIQUE.", { font: "space-grotesk", w: 700, x: 36, y: 22, size: 5.6, track: 150, fill: org });
    return K.doc(W, H, s);
  },
};

// 10 — ESCALA DE VELOCIDADE: da palavra apertada e pesada à palavra solta e fininha.
const c10 = {
  id: "S27-10", nome: "Escala de velocidade", bg: "#F2EEE4",
  back() {
    const ink = "#15120F", red = "#E5391E";
    const words = [["CORRE.", 900, -20, 1], ["TROTA.", 700, 20, 2], ["ANDA.", 500, 90, 3], ["PASSEIA.", 300, 200, 4], ["PARA.", 100, 420, 5]];
    let s = "";
    s += tx("ESCALA LENTO DE VELOCIDADE", { font: "space-grotesk", w: 600, x: 20, y: 22, size: 6.6, track: 170, fill: ink });
    s += tx("DE 1 A 5", { font: "space-grotesk", w: 600, x: 380, y: 22, size: 6.6, track: 170, fill: ink, anchor: "end" });
    let y = 36;
    const capH = 58;
    for (const [t, w, tr, n] of words) {
      const size = capH / 0.7;
      const last = n === 5;
      s += tx(t, { font: "big-shoulders-display", w, x: 20, y: y + capH + 2, size, track: tr, fill: last ? red : ink, maxw: 355 });
      y += capH + 24;
    }
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#15120F", red = "#E5391E";
    let s = tx("PARA.", { font: "big-shoulders-display", w: 100, x: 0, y: 24, size: 30, track: 260, fill: red });
    s += tx("5 / 5", { font: "ibm-plex-mono", w: 500, x: 0, y: 35, size: 4.4, fill: ink });
    return K.doc(W, H, s);
  },
};
module.exports = [c06, c07, c08, c09, c10];
