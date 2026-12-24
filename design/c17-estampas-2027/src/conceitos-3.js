const K = require("./kit.js");
const { tx, tw, fit, cap, arc, arcLen, rect, rrect, circ, ring, line, path, stroke, star4, starN, barcode, dots, knock } = K;
const W = 400, H = 520;
const rad = (d) => (d * Math.PI) / 180;
function mulberry(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Linha "à mão": passa por pontos com pequeno desvio, curvas suaves. */
function hand(pts, jit, sw, col, rnd, extra = "") {
  const p = pts.map(([x, y]) => [x + (rnd() - 0.5) * jit, y + (rnd() - 0.5) * jit]);
  let d = `M${p[0][0].toFixed(2)},${p[0][1].toFixed(2)}`;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i];
    const mx = (x0 + x1) / 2 + (rnd() - 0.5) * jit * 0.8, my = (y0 + y1) / 2 + (rnd() - 0.5) * jit * 0.8;
    d += ` Q${mx.toFixed(2)},${my.toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}`;
  }
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
}
function handBox(x, y, s, sw, col, rnd) {
  return hand([[x, y], [x + s, y + 0.6], [x + s - 0.4, y + s], [x + 0.4, y + s - 0.4], [x + 0.2, y - 0.8]], 1.8, sw, col, rnd);
}

// 11 — LISTA DE HOJE: bilhete escrito à mão, com tudo riscado menos o que importa.
const c11 = {
  id: "S27-11", nome: "Lista de hoje", bg: "#F3F0E8",
  back() {
    const ink = "#1B2FA8";
    const rnd = mulberry(5);
    let s = "";
    s += tx("Lista de hoje:", { font: "nothing-you-could-do", x: 24, y: 76, size: 54, fill: ink });
    s += hand([[22, 96], [150, 92], [300, 97], [360, 93]], 3, 2.6, ink, rnd);
    s += hand([[40, 106], [200, 103], [330, 107]], 3, 1.8, ink, rnd);
    const items = [
      ["correr 5 km", true, false],
      ["responder tudo", true, false],
      ["ser produtivo", true, false],
      ["café", false, true],
      ["ficar de boa", false, true],
    ];
    let y = 168;
    for (const [t, strike, check] of items) {
      s += handBox(26, y - 26, 28, 2.4, ink, rnd);
      s += tx(t, { font: "reenie-beanie", x: 74, y: y - 1, size: 60, fill: ink });
      const w = tw(t, { font: "reenie-beanie", size: 60 });
      if (strike) {
        s += hand([[70, y - 17], [74 + w * 0.5, y - 21], [80 + w, y - 15]], 2.6, 2.2, ink, rnd);
      }
      if (check) {
        s += hand([[28, y - 12], [38, y + 3], [66, y - 46]], 3, 4, ink, rnd);
      }
      y += 62;
    }
    // sublinhado duplo e carinha no último
    const wl = tw("ficar de boa", { font: "reenie-beanie", size: 60 });
    s += hand([[72, y - 46], [74 + wl * 0.5, y - 41], [80 + wl, y - 48]], 3, 3, ink, rnd);
    s += hand([[76, y - 38], [74 + wl * 0.5, y - 33], [84 + wl, y - 39]], 3, 2.2, ink, rnd);
    s += tx("(feito)", { font: "nothing-you-could-do", x: 270, y: y + 22, size: 30, fill: ink });
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#1B2FA8";
    const rnd = mulberry(9);
    let s = handBox(2, 4, 18, 1.8, ink, rnd);
    s += hand([[4, 14], [9, 21], [24, -4]], 1.5, 2.6, ink, rnd);
    s += tx("feito.", { font: "reenie-beanie", x: 30, y: 21, size: 30, fill: ink });
    return K.doc(W, H, s);
  },
};

// 12 — MARATONA DO QUARTEIRÃO: camiseta de prova, com a distância em metros e patrocinadores inventados.
const c12 = {
  id: "S27-12", nome: "Maratona do Quarteirão", bg: "#131313",
  back() {
    const yel = "#F3C316", wh = "#F2EDE0";
    let s = "";
    s += tx("LENTO ATHLETIC CLUB APRESENTA", { font: "space-grotesk", w: 600, x: 200, y: 18, size: 6.6, track: 170, fill: wh, anchor: "middle" });
    let y = 26;
    for (const [i, t] of ["MARATONA DO", "QUARTEIRÃO"].entries()) {
      const sz = fit(t, 340, { font: "anton" });
      s += tx(t, { font: "anton", x: 200, y: y + cap("anton", sz), size: sz, fill: wh, anchor: "middle" });
      y += cap("anton", sz) + (i === 0 ? 22 : 12); // o til do Ã sobe até a linha de cima: precisa de ar
    }
    // faixa amarela com a distância
    const by = y + 6, bh = 70;
    const band = rect(30, by, 340, bh, yel);
    s += knock(band, tx("42,195 METROS", { font: "anton", x: 200, y: by + bh / 2 + 18, size: 50, track: 30, fill: "#000", anchor: "middle", maxw: 320 }), W, H);
    s += tx("DISTÂNCIA OFICIAL · MEDIDA COM PASSOS · CRONOMETRADA POR UM RELÓGIO DE PADARIA", { font: "space-grotesk", w: 500, x: 200, y: by + bh + 14, size: 4.9, track: 80, fill: wh, anchor: "middle", maxw: 340 });
    // apoio
    let ay = by + bh + 42;
    s += tx("APOIO", { font: "space-grotesk", w: 700, x: 30, y: ay, size: 6.4, track: 200, fill: yel });
    s += rect(66, ay - 2.4, 304, 1, yel);
    ay += 14;
    const cw = 164, ch = 50, gap = 12;
    const logos = [
      (x, y) => tx("Padaria", { font: "yesteryear", x: x + cw / 2, y: y + 26, size: 25, fill: wh, anchor: "middle" }) + tx("SÃO JORGE", { font: "space-grotesk", w: 700, x: x + cw / 2, y: y + 40, size: 6, track: 250, fill: wh, anchor: "middle" }),
      (x, y) => ring(x + 34, y + 25, 17, 1.6, wh) + tx("CAFÉ", { font: "bodoni-moda", w: 700, x: x + 34, y: y + 24, size: 8.6, track: 80, fill: wh, anchor: "middle" }) + tx("LENTO", { font: "bodoni-moda", w: 700, x: x + 34, y: y + 33, size: 6.2, track: 80, fill: wh, anchor: "middle" }) + tx("Torrado devagar", { font: "cormorant-garamond", w: 500, st: "italic", x: x + 60, y: y + 30, size: 13, fill: wh }),
      (x, y) => tx("SOMBRA", { font: "anton", x: x + cw / 2, y: y + 28, size: 26, track: 60, fill: wh, anchor: "middle" }) + tx("& ÁGUA FRESCA", { font: "space-grotesk", w: 700, x: x + cw / 2, y: y + 40, size: 6, track: 180, fill: yel, anchor: "middle" }),
      (x, y) => path(star4(x + 24, y + 25, 15), wh) + tx("Sono", { font: "instrument-serif", st: "italic", x: x + 46, y: y + 24, size: 22, fill: wh }) + tx("BRASILEIRO S.A.", { font: "space-grotesk", w: 700, x: x + 46, y: y + 37, size: 5.4, track: 150, fill: wh }),
      (x, y) => rect(x + 12, y + 10, 30, 30, wh) + tx("PÃO", { font: "archivo-black", x: x + 27, y: y + 30, size: 11, fill: "#000", anchor: "middle" }) + tx("na chapa", { font: "caveat-brush", x: x + 52, y: y + 30, size: 21, fill: wh }),
      (x, y) => tx("Banco da", { font: "dm-serif-display", x: x + cw / 2, y: y + 24, size: 16, fill: wh, anchor: "middle" }) + tx("PRAÇA", { font: "anton", x: x + cw / 2, y: y + 42, size: 18, track: 200, fill: yel, anchor: "middle" }),
    ];
    logos.forEach((fn, i) => {
      const cx = 30 + (i % 2) * (cw + gap + 4), cy = ay + Math.floor(i / 2) * (ch + gap);
      s += rect(cx, cy, cw + 2, ch, "none", `stroke="${wh}" stroke-width="0.9"`);
      s += fn(cx, cy);
    });
    return K.doc(W, H, s);
  },
  chest() {
    const yel = "#F3C316", wh = "#F2EDE0";
    let s = tx("FINISHER", { font: "anton", x: 0, y: 22, size: 26, track: 40, fill: wh });
    s += rect(0, 28, tw("FINISHER", { font: "anton", size: 26, track: 40 }), 1.1, yel);
    s += tx("42,195 m · MARATONA DO QUARTEIRÃO", { font: "space-grotesk", w: 600, x: 0, y: 37, size: 3.9, track: 100, fill: yel });
    return K.doc(W, H, s);
  },
};

// 13 — TEMPORADA 2027: 52 jogos, todos em casa. Calendário só com os domingos.
const c13 = {
  id: "S27-13", nome: "52 jogos em casa", bg: "#1F4A35",
  back() {
    const cream = "#EFE7D1", yel = "#F2C21E";
    const months = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
    let s = "";
    s += tx("TEMPORADA", { font: "space-grotesk", w: 600, x: 20, y: 22, size: 7, track: 200, fill: yel });
    // Anton: maiúscula/algarismo = 0,86 do corpo. 2027 de corpo 86 ocupa 74 mm de altura; a coluna da direita parte da largura real dele
    s += tx("2027", { font: "anton", x: 20, y: 110, size: 86, fill: cream });
    const rx = 20 + tw("2027", { font: "anton", size: 86 }) + 26, rw = 380 - rx;
    s += tx("52 jogos.", { font: "instrument-serif", x: rx, y: 80, size: 34, fill: cream, maxw: rw });
    s += tx("Todos em casa.", { font: "instrument-serif", st: "italic", x: rx, y: 114, size: 34, fill: yel, maxw: rw });
    const sp = 13.2, mw = sp * 7, gapx = (360 - 3 * mw) / 2;
    const top = 150;
    for (let m = 0; m < 12; m++) {
      const col = m % 3, row = Math.floor(m / 3);
      const ox = 20 + col * (mw + gapx), oy = top + row * 80;
      s += tx(months[m], { font: "space-grotesk", w: 700, x: ox, y: oy, size: 5.2, track: 160, fill: cream });
      const first = new Date(2027, m, 1);
      const days = new Date(2027, m + 1, 0).getDate();
      const off = (first.getDay() + 6) % 7; // semana começa na segunda
      for (let d = 1; d <= days; d++) {
        const k = off + d - 1, c = k % 7, r = Math.floor(k / 7);
        const x = ox + c * sp + sp / 2, y = oy + 10 + r * 10;
        if (c === 6) s += circ(x, y, 3.9, yel);
        else s += circ(x, y, 1.15, cream);
      }
    }
    s += circ(26, 487, 3.9, yel);
    s += tx("domingo, jogo em casa. mando de campo: a calçada.", { font: "cormorant-garamond", w: 500, st: "italic", x: 36, y: 491, size: 14, fill: cream });
    return K.doc(W, 540, s);
  },
  chest() {
    const cream = "#EFE7D1", yel = "#F2C21E";
    let s = "";
    const sp = 6.2;
    const m = 0;
    const first = new Date(2027, m, 1), days = 31, off = (first.getDay() + 6) % 7;
    for (let d = 1; d <= days; d++) {
      const k = off + d - 1, c = k % 7, r = Math.floor(k / 7);
      const x = c * sp + 2, y = r * sp + 4;
      s += c === 6 ? circ(x, y, 1.9, yel) : circ(x, y, 0.8, cream);
    }
    // texto em duas linhas (numa só ficava com 2 mm de altura de letra, no limite do DTF)
    s += tx("52 JOGOS", { font: "space-grotesk", w: 700, x: 47, y: 8, size: 5.2, track: 140, fill: cream });
    s += tx("TODOS EM CASA", { font: "space-grotesk", w: 700, x: 47, y: 14.5, size: 5.2, track: 140, fill: cream, maxw: 43 });
    s += tx("2027", { font: "anton", x: 47, y: 31, size: 15, fill: yel });
    return K.doc(W, H, s);
  },
};

// 14 — SEM PRESSA: letra cursiva por cima de um bloco de palavras pesadas (correr, conversar, comer).
const c14 = {
  id: "S27-14", nome: "Correr, conversar, comer", bg: "#F2C94C",
  back() {
    const blue = "#1D3FBE", red = "#E0381C";
    let s = "";
    const lines = ["CORRER", "CONVERSAR", "COMER"];
    let blk = "", y = 30, y3 = 0;
    lines.forEach((t, i) => {
      const sz = fit(t, 330, { font: "archivo-black" });
      const ch = cap("archivo-black", sz);
      if (i === 2) y3 = y;
      blk += tx(t, { font: "archivo-black", x: 30, y: y + ch, size: sz, fill: blue });
      y += ch + (i === 1 ? 52 : 16);
    });
    const ssz = fit("Sem pressa", 290, { font: "mr-dafoe" });
    const sy = y3 - 14;
    const script = tx("Sem pressa", { font: "mr-dafoe", x: 200, y: sy, size: ssz, fill: red, anchor: "middle", rot: -7, ox: 200, oy: sy });
    const outline = tx("Sem pressa", { font: "mr-dafoe", x: 200, y: sy, size: ssz, fill: "#000", anchor: "middle", rot: -7, ox: 200, oy: sy, stroke: "#000", sw: 7 });
    s += knock(blk, outline, W, H);
    s += script;
    s += tx("PELA ORDEM", { font: "space-grotesk", w: 700, x: 30, y: y + 22, size: 8.2, track: 260, fill: blue });
    s += tx("LENTO SOCIAL CLUB · DESDE O DOMINGO", { font: "space-grotesk", w: 600, x: 360, y: y + 22, size: 6.2, track: 140, fill: blue, anchor: "end" });
    return K.doc(W, H, s);
  },
  chest() {
    const blue = "#1D3FBE", red = "#E0381C";
    let s = tx("CORRER · CONVERSAR · COMER", { font: "archivo-black", x: 0, y: 12, size: 7.4, fill: blue });
    s += tx("Sem pressa", { font: "mr-dafoe", x: 4, y: 30, size: 22, fill: red, rot: -5, ox: 4, oy: 30 });
    return K.doc(W, H, s);
  },
};

// 15 — CAMISA 00: nome e número de reserva de luxo.
const c15 = {
  id: "S27-15", nome: "Camisa 00", bg: "#D63B1E",
  back() {
    const cream = "#F4E8CC", navy = "#14224F";
    let s = "";
    const cx = 200;
    s += arc("LENTO", { font: "ultra", cx, cy: 258, r: 205, size: 70, track: 80, fill: navy, center: 0 }).replace(/<g fill/, '<g transform="translate(3.4 3.4)" fill');
    s += arc("LENTO", { font: "ultra", cx, cy: 258, r: 205, size: 70, track: 80, fill: cream, center: 0 });
    const num = "00";
    const sz = fit(num, 340, { font: "ultra" });
    const ch = cap("ultra", sz);
    const ny = 160 + ch;
    s += tx(num, { font: "ultra", x: cx + 7, y: ny + 7, size: sz, fill: navy, anchor: "middle" });
    s += tx(num, { font: "ultra", x: cx, y: ny, size: sz, fill: cream, anchor: "middle" });
    s += tx("RESERVA DE LUXO", { font: "space-grotesk", w: 700, x: cx, y: ny + 38, size: 10.5, track: 300, fill: cream, anchor: "middle" });
    s += tx("ATHLETIC CLUB · 2027", { font: "space-grotesk", w: 600, x: cx, y: ny + 58, size: 6.6, track: 240, fill: navy, anchor: "middle" });
    return K.doc(W, H, s);
  },
  chest() {
    const cream = "#F4E8CC", navy = "#14224F";
    let s = tx("00", { font: "ultra", x: 31, y: 33, size: 38, fill: navy, anchor: "middle" });
    s += tx("00", { font: "ultra", x: 29, y: 31, size: 38, fill: cream, anchor: "middle" });
    return K.doc(W, H, s);
  },
};
module.exports = [c11, c12, c13, c14, c15];
