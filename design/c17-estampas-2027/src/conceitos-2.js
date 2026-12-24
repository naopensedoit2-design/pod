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
  id: "S27-06", nome: "Escudo", bg: "#5A1424",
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
    const ink = "#17130F", org = "#F2531D", blue = "#1F3FBF", green = "#4E9360", cream = "#EEE7D6";
    let s = "";
    s += tx("PERCURSO OFICIAL", { font: "anton", x: 20, y: 62, size: 54, track: 20, fill: ink });
    s += tx("5 KM · 3 CAFÉS · ZERO PRESSA", { font: "space-grotesk", w: 600, x: 20, y: 82, size: 7.2, track: 170, fill: blue });
    const mx = 20, my = 98, mw = 360, mh = 318;
    const rnd = mulberry(11);
    const cx0 = mx + mw / 2, cy0 = my + mh / 2;
    // ruas: posições com espaçamento irregular
    const vx = [], hy = [];
    let x = -120; while (x < mw + 120) { vx.push(x); x += 34 + rnd() * 34; }
    let y = -120; while (y < mh + 120) { hy.push(y); y += 30 + rnd() * 30; }
    const clipId = "mapclip";
    s += `<clipPath id="${clipId}"><rect x="${mx}" y="${my}" width="${mw}" height="${mh}"/></clipPath>`;
    let m = "";
    const px = (i) => mx + vx[i], py = (j) => my + hy[j];
    const blockFill = (i, j, col, extra = "") => `<rect x="${px(i) + 2.4}" y="${py(j) + 2.4}" width="${vx[i + 1] - vx[i] - 4.8}" height="${hy[j + 1] - hy[j] - 4.8}" fill="${col}" ${extra}/>`;
    const X = vx.map((v, i) => [v, i]).filter(([v]) => v > 24 && v < mw - 24).map(([, i]) => i);
    const Y = hy.map((v, i) => [v, i]).filter(([v]) => v > 24 && v < mh - 24).map(([, i]) => i);
    const gx = (k) => X[Math.min(k, X.length - 1)], gy = (k) => Y[Math.min(k, Y.length - 1)];
    const yl = Y.length - 1;
    // parque e quarteirão azul
    m += blockFill(gx(3), gy(yl - 1) , green) + blockFill(gx(4), gy(yl - 1), green);
    for (let k = 0; k < 16; k++) m += circ(px(gx(3)) + 6 + rnd() * (vx[gx(4) + 1] - vx[gx(3)] - 12), py(gy(yl - 1)) + 6 + rnd() * (hy[gy(yl - 1) + 1] - hy[gy(yl - 1)] - 12), 1.5, cream);
    m += blockFill(gx(1), gy(1), blue);
    for (let i = 0; i < vx.length; i++) m += line(mx + vx[i], my - 80, mx + vx[i], my + mh + 80, i % 3 === 0 ? 4.2 : 1.4, ink);
    for (let j = 0; j < hy.length; j++) m += line(mx - 80, my + hy[j], mx + mw + 80, my + hy[j], j % 3 === 0 ? 4.2 : 1.4, ink);
    for (let i = 0; i < vx.length; i += 3) m += line(mx + vx[i], my - 80, mx + vx[i], my + mh + 80, 1.1, cream);
    for (let j = 0; j < hy.length; j += 3) m += line(mx - 80, my + hy[j], mx + mw + 80, my + hy[j], 1.1, cream);
    // rio
    let riv = `M${mx - 60},${my + 280} C${mx + 60},${my + 330} ${mx + 140},${my + 236} ${mx + 230},${my + 270} S${mx + 330},${my + 330} ${mx + mw + 60},${my + 286}`;
    m += stroke(riv, 15, blue, 'stroke-linecap="round"');
    m += stroke(riv, 3.2, cream, 'stroke-linecap="round" stroke-dasharray="1 8"');
    // rota
    const P = (i, j) => [mx + vx[i], my + hy[j]];
    const pts = [[gx(1), gy(yl)], [gx(1), gy(yl - 2)], [gx(3), gy(yl - 2)], [gx(3), gy(yl - 4)], [gx(5), gy(yl - 4)], [gx(5), gy(1)]];
    const rp = pts.map(([i, j]) => P(i, j).map((v) => v.toFixed(1)).join(",")).join(" L");
    m += `<path d="M${rp}" fill="none" stroke="${cream}" stroke-width="10.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    m += `<path d="M${rp}" fill="none" stroke="${org}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
    const stopsIdx = [0, 2, 3, 4, 5];
    const stops = stopsIdx.map((k, n) => [pts[k][0], pts[k][1], String(n + 1)]);
    m += tx("Rua do Sossego", { font: "instrument-serif", st: "italic", x: mx + 24, y: my + hy[gy(0)] - 5, size: 11, fill: ink });
    m += tx("Av. Devagar", { font: "instrument-serif", st: "italic", x: mx + 150, y: my + hy[gy(2)] - 5.5, size: 12, fill: ink });
    m += tx("Rio Calmo", { font: "instrument-serif", st: "italic", x: mx + 60, y: my + 308, size: 10, fill: cream });
    m += tx("Parque da Soneca", { font: "instrument-serif", st: "italic", x: px(gx(3)) + 6, y: py(gy(yl - 1)) + 12, size: 9.5, fill: cream });
    s += `<g clip-path="url(#${clipId})">${m}</g>`;
    s += rect(mx - 2.5, my - 2.5, mw + 5, 2.5, ink) + rect(mx - 2.5, my + mh, mw + 5, 2.5, ink) + rect(mx - 2.5, my - 2.5, 2.5, mh + 5, ink) + rect(mx + mw, my - 2.5, 2.5, mh + 5, ink);
    // pinos
    for (const [i, j, n] of stops) {
      const [qx, qy] = P(i, j);
      s += knock(circ(qx, qy, 11, ink), tx(n, { font: "anton", x: qx, y: qy + 5.4, size: 15.5, fill: "#000", anchor: "middle" }), W, H);
    }
    const leg = [["1", "Largada, atrasada"], ["2", "Café"], ["3", "Café de novo"], ["4", "Banco da praça"], ["5", "Padaria (chegada)"]];
    const ly = my + mh + 34;
    leg.forEach(([n, t], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const lx = 20 + col * 190, yy = ly + row * 27;
      s += knock(circ(lx + 8, yy - 5, 8.6, ink), tx(n, { font: "anton", x: lx + 8, y: yy - 0.4, size: 12, fill: "#000", anchor: "middle" }), W, H);
      s += tx(t, { font: "instrument-serif", x: lx + 24, y: yy, size: 18, fill: ink });
    });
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
