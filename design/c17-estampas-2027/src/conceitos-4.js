const K = require("./kit.js");
const { tx, tw, fit, cap, arc, arcLen, rect, rrect, circ, ring, line, path, stroke, star4, starN, barcode, dots, knock } = K;
const W = 400, H = 520;
const rad = (d) => (d * Math.PI) / 180;
function mulberry(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// 16 — PAINEL DE PARTIDAS: placa de aeroporto com todos os voos atrasados.
function rrd(x, y, w, h, r) {
  return `M${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`;
}
function tile(x, y, w, h, ch, fill, font = "ibm-plex-mono", fw = 700) {
  // peça cheia com a letra vazada (sem fresta: a fresta lateral lia como hífen entre as letras); sem máscara: regra par-ímpar
  let d = rrd(x, y, w, h, 1.8);
  if (ch.trim()) d += K.T.text(K.F(font, fw), ch, { x: x + w / 2, y: y + h * 0.5 + h * 0.2, size: h * 0.62, anchor: "middle" }).d;
  return `<path d="${d}" fill="${fill}" fill-rule="evenodd"/>`;
}
function row(x0, y, text, cw, ch, gap, fill) {
  let s = "";
  [...text].forEach((c, i) => { if (c !== " ") s += tile(x0 + i * (cw + gap), y, cw, ch, c, fill); });
  return s;
}
const c16 = {
  id: "S27-16", nome: "Painel de partidas", bg: "#0F1B3D",
  back() {
    const cream = "#F1E8CF", org = "#FF6B2B";
    let s = "";
    s += tx("PARTIDAS", { font: "anton", x: 20, y: 56, size: 62, track: 40, fill: cream });
    s += tx("DEPARTURES", { font: "space-grotesk", w: 600, x: 380, y: 56, size: 8, track: 300, fill: org, anchor: "end" });
    s += rect(20, 70, 360, 1.4, cream);
    const cw = 12.4, chh = 23, gap = 2.0;
    const x0 = 20 + (360 - (25 * cw + 24 * gap)) / 2;
    const rows = [
      ["09:00", "CORRIDA", "ATRASADO", org],
      ["09:15", "ALONGAR", "ATRASADO", org],
      ["09:40", "CAFÉ", "EMBARCANDO", cream],
      ["10:30", "PÃO", "NO FORNO", cream],
      ["11:00", "CHEGADA", "SEM PREVISÃO", org],
    ];
    let y = 92;
    for (const [t, d, st, col] of rows) {
      const line25 = (t + " " + d.padEnd(7, " ") + " " + st.padEnd(12, " ")).slice(0, 25);
      // 5 + 1 + 7 + 1 + 12 = 26 colunas; ajusta largura da peça
      s += row(x0, y, t, cw, chh, gap, cream);
      s += row(x0 + 6 * (cw + gap), y, d, cw, chh, gap, cream);
      s += row(x0 + 14 * (cw + gap), y, st, cw, chh, gap, col);
      y += chh + 9;
    }
    s += tx("Informamos que o horário é apenas uma sugestão.", { font: "instrument-serif", st: "italic", x: 200, y: y + 34, size: 25, fill: cream, anchor: "middle", maxw: 350 });
    s += tx("AGRADECEMOS A COMPREENSÃO. E A PACIÊNCIA.", { font: "space-grotesk", w: 600, x: 200, y: y + 54, size: 6.2, track: 200, fill: org, anchor: "middle" });
    return K.doc(W + 40, H, s);
  },
  chest() {
    const org = "#FF6B2B";
    return K.doc(W, H, row(0, 0, "ATRASADO", 7.4, 12, 1.1, org));
  },
};

// 17 — CÓDIGO DE SINAIS: oito bandeiras do clube, cada uma com um significado.
function flag(i, x, y, s, C) {
  const { red, blue, yel, ink } = C;
  let f = "";
  const R = (a, b, w, h, c) => rect(x + a * s, y + b * s, w * s, h * s, c);
  switch (i) {
    case 0: f = `<path d="M${x},${y}H${x + s}L${x},${y + s}Z" fill="${red}"/>`; break; // diagonal
    case 1: f = R(0, 0, 1, 0.34, blue) + R(0, 0.66, 1, 0.34, blue); break; // listras
    case 2: f = R(0.5, 0, 0.5, 1, ink); break; // meia sombra
    case 3: f = R(0.38, 0, 0.24, 1, blue) + R(0, 0.38, 1, 0.24, blue); break; // cruz
    case 4: f = R(0, 0, 0.5, 0.5, red) + R(0.5, 0.5, 0.5, 0.5, red); break; // xadrez
    case 5: { // xícara de café com vapor (no lugar do círculo, que lembrava outra bandeira)
      const X = (a) => (x + a * s).toFixed(2), Y = (b) => (y + b * s).toFixed(2), L = (v) => (v * s).toFixed(2);
      const body = `M${X(0.26)},${Y(0.42)}H${X(0.68)}V${Y(0.58)}C${X(0.68)},${Y(0.72)} ${X(0.59)},${Y(0.79)} ${X(0.47)},${Y(0.79)}C${X(0.35)},${Y(0.79)} ${X(0.26)},${Y(0.72)} ${X(0.26)},${Y(0.58)}Z`;
      const sw = L(0.05);
      f = `<path d="${body}" fill="${red}"/>`
        + `<path d="M${X(0.68)},${Y(0.48)}H${X(0.73)}A${L(0.085)},${L(0.085)} 0 0 1 ${X(0.73)},${Y(0.65)}H${X(0.66)}" fill="none" stroke="${red}" stroke-width="${sw}" stroke-linecap="round"/>`
        + `<path d="M${X(0.17)},${Y(0.855)}H${X(0.77)}" fill="none" stroke="${red}" stroke-width="${sw}" stroke-linecap="round"/>`
        + `<path d="M${X(0.37)},${Y(0.35)}C${X(0.31)},${Y(0.29)} ${X(0.43)},${Y(0.24)} ${X(0.37)},${Y(0.17)}M${X(0.55)},${Y(0.35)}C${X(0.49)},${Y(0.29)} ${X(0.61)},${Y(0.24)} ${X(0.55)},${Y(0.17)}" fill="none" stroke="${red}" stroke-width="${sw}" stroke-linecap="round"/>`;
      break;
    }
    case 6: f = `<path d="M${x},${y + s}L${x + s / 2},${y}L${x + s},${y + s}Z" fill="${yel}"/>`; break; // triângulo
    case 7: f = R(0, 0, 0.34, 1, red) + R(0.34, 0, 0.32, 1, yel) + R(0.66, 0, 0.34, 1, blue); break; // tricolor
  }
  return f + rect(x, y, s, s, "none", `stroke="${ink}" stroke-width="1.3"`);
}
const c17 = {
  id: "S27-17", nome: "Código de sinais", bg: "#EFE9DA",
  back() {
    const C = { red: "#D8321B", blue: "#1F3FBE", yel: "#F2B91C", ink: "#17130F" };
    let s = "";
    s += tx("Código de sinais", { font: "instrument-serif", x: 20, y: 62, size: 62, fill: C.ink });
    s += tx("BANDEIRAS OFICIAIS DO LENTO ATHLETIC CLUB · HASTEADAS DURANTE O TREINO", { font: "space-grotesk", w: 600, x: 20, y: 84, size: 5.4, track: 110, fill: C.blue, maxw: 360 });
    const labels = ["Pausa", "Água", "Sombra", "Esperem", "Pão de queijo", "Café", "Alongar (curto)", "Última volta"];
    const sz = 80, gx = 13, x0 = 20, y0 = 110;
    labels.forEach((lb, i) => {
      const c = i % 4, r = Math.floor(i / 4);
      const x = x0 + c * (sz + gx), y = y0 + r * (sz + 62);
      s += flag(i, x, y, sz, C);
      s += tx(String(i + 1).padStart(2, "0"), { font: "ibm-plex-mono", w: 500, x, y: y + sz + 9, size: 5.6, fill: C.red });
      s += tx(lb, { font: "instrument-serif", x, y: y + sz + 29, size: 17, fill: C.ink, maxw: sz });
    });
    s += tx("Em caso de dúvida, hastear a nº 6.", { font: "instrument-serif", st: "italic", x: 20, y: 402, size: 26, fill: C.red });
    return K.doc(W, H, s);
  },
  chest() {
    const C = { red: "#D8321B", blue: "#1F3FBE", yel: "#F2B91C", ink: "#17130F" };
    let s = flag(5, 0, 0, 22, C);
    s += tx("Nº 6", { font: "ibm-plex-mono", w: 600, x: 28, y: 10, size: 5, fill: C.ink });
    s += tx("café", { font: "instrument-serif", st: "italic", x: 28, y: 20, size: 9.5, fill: C.red });
    return K.doc(W, H, s);
  },
};

// 18 — PASSAPORTE DO CLUBE: carimbos de uma tinta só, com desgaste.
function speckle(seed, x, y, w, h, n, rmin, rmax) {
  const r = mulberry(seed);
  let o = "";
  for (let i = 0; i < n; i++) o += circ(x + r() * w, y + r() * h, rmin + r() * (rmax - rmin), "#000");
  return o;
}
const c18 = {
  id: "S27-18", nome: "Passaporte do clube", bg: "#F0EADB",
  back() {
    const ink = "#1A3A8F", red = "#C9301D";
    let s = "";
    s += tx("PASSAPORTE", { font: "bodoni-moda", w: 700, x: 200, y: 44, size: 38, track: 140, fill: ink, anchor: "middle" });
    s += tx("DO LENTO ATHLETIC CLUB · VISTOS VÁLIDOS ATÉ O PRÓXIMO DOMINGO", { font: "space-grotesk", w: 600, x: 200, y: 62, size: 5.6, track: 120, fill: ink, anchor: "middle", maxw: 350 });
    // desgaste do carimbo: densidade proporcional à área; o texto miúdo (`plain`) fica sem desgaste para continuar legível
    const grain = (seed, x, y, w, h) => speckle(seed, x, y, w, h, Math.round(w * h * 0.0055), 0.4, 0.95);
    const stamp = (inner, rot, cx, cy, seed, w, h, plain = "") =>
      `<g transform="rotate(${rot} ${cx} ${cy})">${knock(inner, grain(seed, cx - w / 2, cy - h / 2, w, h), W, H + 60, [cx - w / 2 - 12, cy - h / 2 - 12, w + 24, h + 24])}${plain}</g>`;
    // 1. círculo grande
    const c1 = (cx, cy) => {
      let q = ring(cx, cy, 62, 3, ink) + ring(cx, cy, 56, 1, ink) + ring(cx, cy, 36, 1.4, ink);
      q += arc("PADARIA SÃO JORGE", { font: "archivo", w: 800, cx, cy, r: 41, size: 9.6, track: 120, fill: ink, center: 0 });
      q += arc("VISTO DE ENTRADA · 08:42 ·", { font: "archivo", w: 700, cx, cy, r: 49, size: 7, track: 140, fill: ink, center: 180, flip: true }).replace("<g fill", "<g fill");
      q += tx("PÃO", { font: "anton", x: cx, y: cy + 8, size: 24, fill: ink, anchor: "middle" });
      q += path(star4(cx, cy - 18, 5.5), ink);
      return q;
    };
    s += stamp(c1(112, 150), -9, 112, 150, 3, 130, 130);
    // 2. retângulo duplo
    const r2 = (cx, cy) => {
      let q = rect(cx - 74, cy - 32, 148, 64, "none", `stroke="${red}" stroke-width="2.6"`) + rect(cx - 69, cy - 27, 138, 54, "none", `stroke="${red}" stroke-width="0.9"`);
      q += tx("BANCO DA PRAÇA", { font: "anton", x: cx, y: cy - 2, size: 17, track: 50, fill: red, anchor: "middle" });
      const small = tx("SENTOU · 10:15 · SEM PRESSA", { font: "space-grotesk", w: 700, x: cx, y: cy + 16, size: 5.8, track: 110, fill: red, anchor: "middle" });
      return [q, small];
    };
    { const [a, b] = r2(272, 118); s += stamp(a, 7, 272, 118, 8, 150, 66, b); }
    // 3. círculo médio
    const c3 = (cx, cy) => {
      let q = ring(cx, cy, 50, 2.6, ink) + ring(cx, cy, 45, 0.9, ink);
      q += arc("CAFÉ COADO", { font: "archivo", w: 800, cx, cy, r: 28, size: 9.4, track: 160, fill: ink, center: 0 });
      const small = arc("2º CAFÉ DO DIA", { font: "archivo", w: 700, cx, cy, r: 36, size: 6.6, track: 160, fill: ink, center: 180, flip: true });
      q += tx("2×", { font: "anton", x: cx, y: cy + 10, size: 28, fill: ink, anchor: "middle" });
      return [q, small];
    };
    { const [a, b] = c3(286, 258); s += stamp(a, 12, 286, 258, 5, 104, 104, b); }
    // 4. oval / pílula
    const p4 = (cx, cy) => {
      let q = rrect(cx - 88, cy - 25, 176, 50, 25, "none", `stroke="${ink}" stroke-width="2.6"`);
      q += tx("APROVADO", { font: "anton", x: cx, y: cy + 4, size: 25, track: 80, fill: ink, anchor: "middle" });
      const small = tx("EM TUDO O QUE IMPORTA", { font: "space-grotesk", w: 700, x: cx, y: cy + 17, size: 5.2, track: 150, fill: ink, anchor: "middle" });
      return [q, small];
    };
    { const [a, b] = p4(104, 292); s += stamp(a, 4, 104, 292, 12, 180, 54, b); }
    // 5. losango/octógono com data
    const o5 = (cx, cy) => {
      let q = `<path d="${octa(cx, cy, 44)}" fill="none" stroke="${red}" stroke-width="2.6"/>`;
      q += tx("CHEGADA", { font: "archivo", w: 800, x: cx, y: cy - 7, size: 11, track: 100, fill: red, anchor: "middle" });
      q += tx("11:50", { font: "anton", x: cx, y: cy + 17, size: 24, fill: red, anchor: "middle" });
      const small = tx("(ATRASADO)", { font: "space-grotesk", w: 700, x: cx, y: cy + 29, size: 5, track: 140, fill: red, anchor: "middle" });
      return [q, small];
    };
    { const [a, b] = o5(150, 398); s += stamp(a, -6, 150, 398, 21, 100, 100, b); }
    // 6. círculo pequeno
    const c6 = (cx, cy) => {
      let q = ring(cx, cy, 38, 2.4, ink) + ring(cx, cy, 33.5, 0.8, ink);
      const small = arc("DOMINGO", { font: "archivo", w: 800, cx, cy, r: 21, size: 8, track: 200, fill: ink, center: 0 }) + arc("SEMPRE", { font: "archivo", w: 700, cx, cy, r: 25.5, size: 5.6, track: 240, fill: ink, center: 180, flip: true });
      q += tx("27", { font: "anton", x: cx, y: cy + 9, size: 26, fill: ink, anchor: "middle" });
      return [q, small];
    };
    { const [a, b] = c6(288, 398); s += stamp(a, -14, 288, 398, 31, 80, 80, b); }
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#1A3A8F";
    const cx = 30, cy = 30;
    let q = ring(cx, cy, 26, 1.6, ink) + ring(cx, cy, 23, 0.6, ink);
    q += arc("VISTO · LENTO ·", { font: "archivo", w: 800, cx, cy, r: 14, size: 5.2, track: 160, fill: ink, center: 0 });
    q += tx("OK", { font: "anton", x: cx, y: cy + 7, size: 19, fill: ink, anchor: "middle" });
    const small = arc("DOMINGO", { font: "archivo", w: 700, cx, cy, r: 18, size: 3.8, track: 240, fill: ink, center: 180, flip: true });
    return K.doc(W, H, knock(q, speckle(4, 2, 2, 56, 56, 18, 0.3, 0.6), W, H, [0, 0, 62, 62]) + small);
  },
};
function octa(cx, cy, r) {
  const p = [];
  for (let i = 0; i < 8; i++) { const a = rad(22.5 + i * 45); p.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`); }
  return `M${p.join("L")}Z`;
}

// 19 — A RAIA DE FORA: pista de oito raias; a de fora é a mais longa e a mais bonita.
const c19 = {
  id: "S27-19", nome: "A raia de fora", bg: "#C4502B",
  back() {
    const cream = "#F3E7CB", brown = "#2B140B", yel = "#F6C445";
    let s = "";
    const cx = 200, cy = 170, w0 = 350, h0 = 215, lane = 9.6;
    // raia 8 (de fora) preenchida
    const outer = K.stadium(cx, cy, w0, h0), inner8 = K.stadium(cx, cy, w0 - 2 * lane, h0 - 2 * lane);
    s += knock(`<path d="${outer}" fill="${yel}"/>`, `<path d="${inner8}" fill="#000"/>`, W, H);
    for (let i = 1; i <= 8; i++) {
      const w = w0 - 2 * lane * i, h = h0 - 2 * lane * i;
      s += `<path d="${K.stadium(cx, cy, w, h)}" fill="none" stroke="${cream}" stroke-width="${i === 8 ? 2.4 : 1.1}"/>`;
    }
    // números das raias, na reta de cima
    for (let i = 0; i < 8; i++) {
      const y = cy - h0 / 2 + lane * (i + 0.5) + 3.4;
      s += tx(String(8 - i), { font: "anton", x: cx + 90, y: y - 0.6, size: 6.4, fill: i === 0 ? brown : cream, anchor: "middle" });
    }
    // linha de chegada (xadrez) na reta de baixo
    for (let i = 0; i < 8; i++) for (let k = 0; k < 2; k++) {
      const x = cx - 100 + k * 4.8, y = cy + h0 / 2 - lane * (i + 1);
      if ((i + k) % 2 === 0) s += rect(x, y + 1, 4.8, lane - 2, cream);
    }
    // texto no campo
    s += tx("RAIA 8", { font: "anton", x: cx, y: cy + 18, size: 52, track: 40, fill: cream, anchor: "middle", maxw: 160 });
    s += tx("Sempre pela raia de fora.", { font: "instrument-serif", x: 200, y: 340, size: 46, fill: cream, anchor: "middle" });
    s += tx("É a mais longa. É a mais bonita.", { font: "instrument-serif", st: "italic", x: 200, y: 376, size: 33, fill: yel, anchor: "middle" });
    s += tx("PERCURSO 13% MAIS LONGO · 100% MAIS BONITO", { font: "space-grotesk", w: 600, x: 200, y: 404, size: 5.8, track: 170, fill: brown, anchor: "middle" });
    return K.doc(W, H, s);
  },
  chest() {
    const cream = "#F3E7CB", brown = "#2B140B", yel = "#F6C445";
    const cx = 36, cy = 22, w0 = 64, h0 = 38, lane = 3.2;
    let s = knock(`<path d="${K.stadium(cx, cy, w0, h0)}" fill="${yel}"/>`, `<path d="${K.stadium(cx, cy, w0 - 2 * lane, h0 - 2 * lane)}" fill="#000"/>`, W, H);
    for (let i = 2; i <= 5; i++) s += `<path d="${K.stadium(cx, cy, w0 - 2 * lane * i, h0 - 2 * lane * i)}" fill="none" stroke="${cream}" stroke-width="0.6"/>`;
    s += tx("8", { font: "anton", x: cx, y: cy + 5.2, size: 15, fill: cream, anchor: "middle" });
    return K.doc(W, H, s);
  },
};

// 20 — CLUBES FILIADOS: folha de patches de clubes inventados.
function circleBadge(cx, cy, r, c1, c2, topT, centerT, botT) {
  const off = r * (5 / 56); // anel externo proporcional (no peito o raio é menor)
  let holes = ring(cx, cy, r - off, 1, "#000") + ring(cx, cy, r * 0.58, 1, "#000");
  holes += arc(topT, { font: "archivo", w: 800, cx, cy, r: r * 0.64, size: r * 0.17, track: 100, fill: "#000", center: 0 });
  holes += arc(botT, { font: "archivo", w: 700, cx, cy, r: r * 0.72, size: r * 0.12, track: 160, fill: "#000", center: 180, flip: true });
  let s = knock(circ(cx, cy, r, c1), holes, W, H + 100);
  s += tx(centerT, { font: "anton", x: cx, y: cy + r * 0.2, size: r * 0.55, fill: c2, anchor: "middle", maxw: r * 1.0 });
  return s;
}
function shieldBadge(cx, cy, w, h, c1, c2, l1, l2, big) {
  const d = (() => { const x1 = cx - w / 2, x2 = cx + w / 2, top = cy - h / 2; return `M${x1},${top}H${x2}V${top + h * 0.6}C${x2},${top + h * 0.85} ${cx + w * 0.2},${top + h * 0.95} ${cx},${top + h}C${cx - w * 0.2},${top + h * 0.95} ${x1},${top + h * 0.85} ${x1},${top + h * 0.6}Z`; })();
  let s = `<path d="${d}" fill="${c1}"/>`;
  const holes = tx(l1, { font: "archivo", w: 800, x: cx, y: cy - h * 0.26, size: w * 0.105, track: 80, fill: "#000", anchor: "middle", maxw: w * 0.8 }) + tx(big, { font: "anton", x: cx, y: cy + h * 0.14, size: w * 0.42, fill: "#000", anchor: "middle", maxw: w * 0.7 }) + tx(l2, { font: "archivo", w: 700, x: cx, y: cy + h * 0.34, size: w * 0.075, track: 120, fill: "#000", anchor: "middle", maxw: w * 0.7 });
  return knock(s, holes, W, H + 100);
}
function hexBadge(cx, cy, r, c1, c2, l1, big, l2) {
  const p = []; for (let i = 0; i < 6; i++) { const a = rad(30 + i * 60); p.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`); }
  const hex = `M${p.join("L")}Z`;
  const q = []; for (let i = 0; i < 6; i++) { const a = rad(30 + i * 60); q.push(`${(cx + (r - 5) * Math.cos(a)).toFixed(2)},${(cy + (r - 5) * Math.sin(a)).toFixed(2)}`); }
  let s = knock(`<path d="${hex}" fill="${c1}"/>`, `<path d="M${q.join("L")}Z" fill="none" stroke="#000" stroke-width="1"/>` + tx(l1, { font: "archivo", w: 800, x: cx, y: cy - r * 0.45, size: r * 0.14, track: 100, fill: "#000", anchor: "middle", maxw: r * 1.06 }) + tx(big, { font: "anton", x: cx, y: cy + r * 0.22, size: r * 0.58, fill: "#000", anchor: "middle", maxw: r * 1.3 }) + tx(l2, { font: "archivo", w: 700, x: cx, y: cy + r * 0.5, size: r * 0.12, track: 120, fill: "#000", anchor: "middle", maxw: r * 1.3 }), W, H + 100);
  return s;
}
function squareBadge(cx, cy, w, h, c1, c2, l1, big, l2, r = 8) {
  const holes = rrect(cx - w / 2 + 4, cy - h / 2 + 4, w - 8, h - 8, r - 3, "none", 'stroke="#000" stroke-width="1"') + tx(l1, { font: "archivo", w: 800, x: cx, y: cy - h * 0.22, size: h * 0.1, track: 100, fill: "#000", anchor: "middle", maxw: w * 0.84 }) + tx(big, { font: "anton", x: cx, y: cy + h * 0.2, size: h * 0.46, fill: "#000", anchor: "middle", maxw: w * 0.8 }) + tx(l2, { font: "archivo", w: 700, x: cx, y: cy + h * 0.36, size: h * 0.075, track: 140, fill: "#000", anchor: "middle", maxw: w * 0.84 });
  return knock(rrect(cx - w / 2, cy - h / 2, w, h, r, c1), holes, W, H + 100);
}
const c20 = {
  id: "S27-20", nome: "Clubes filiados", bg: "#D9D3C3",
  back() {
    const navy = "#1B2C6B", red = "#C8321E", green = "#245B3F", yel = "#D8A21A", brown = "#3A2418";
    let s = "";
    s += tx("CLUBES FILIADOS", { font: "anton", x: 20, y: 52, size: 50, track: 30, fill: brown });
    s += tx("à Federação Lenta de Clubes · temporada 2027", { font: "instrument-serif", st: "italic", x: 20, y: 76, size: 19, fill: brown });
    const cell = 118, gx = 5, x0 = 24, y0 = 100;
    const pos = (i) => [x0 + (i % 3) * (cell + gx) + cell / 2, y0 + Math.floor(i / 3) * (cell + gx) + cell / 2];
    let p = pos(0); s += circleBadge(p[0], p[1], 56, red, yel, "CLUBE DO PÃO", "PÃO", "DE QUEIJO · 2027");
    p = pos(1); s += shieldBadge(p[0], p[1], 92, 108, navy, "#000", "SOCIEDADE AMIGOS", "DO SOFÁ", "SOFÁ");
    p = pos(2); s += hexBadge(p[0], p[1], 56, green, "#000", "BLOCO DOS", "ATRASADOS", "SÃO PAULO");
    p = pos(3); s += squareBadge(p[0], p[1], 104, 100, yel, "#000", "ASSOCIAÇÃO ATLÉTICA", "SOMBRA", "DA BOA", 10);
    p = pos(4); s += circleBadge(p[0], p[1], 56, green, yel, "LIGA DA CALÇADA", "L.C.", "NÃO PISE NA LINHA");
    p = pos(5); s += shieldBadge(p[0], p[1], 92, 108, red, "#000", "CLUBE DO ALONGAMENTO", "CURTO", "3S");
    p = pos(6); s += hexBadge(p[0], p[1], 56, brown, "#000", "SOCIEDADE PROTETORA", "CAFÉ", "COADO");
    p = pos(7); s += squareBadge(p[0], p[1], 104, 100, navy, "#000", "TURMA DO", "CHAPA", "PÃO NA CHAPA", 10);
    p = pos(8); s += circleBadge(p[0], p[1], 56, red, yel, "COMITÊ DA SONECA", "ZZZ", "OFICIAL");
    s += tx("Nenhum clube aqui tem pressa de se filiar.", { font: "instrument-serif", x: 20, y: 492, size: 24, fill: brown });
    return K.doc(W, H, s);
  },
  chest() {
    const red = "#C8321E", yel = "#D8A21A";
    return K.doc(W, H, circleBadge(30, 30, 24, red, yel, "FILIADO", "L", "LENTO · 27"));
  },
};
module.exports = [c16, c17, c18, c19, c20];
