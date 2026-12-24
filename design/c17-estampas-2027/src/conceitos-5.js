const K = require("./kit.js");
const { tx, tw, fit, cap, arc, arcLen, rect, rrect, circ, ring, line, path, stroke, star4, starN, barcode, dots, knock } = K;
const W = 400, H = 520;

// 21 — RÁPIDO DEMAIS: o recado nas costas de quem passa correndo.
const c21 = {
  id: "S27-21", nome: "Rápido demais", bg: "#B7B8B4",
  back() {
    const ink = "#1C1233", red = "#E4421F";
    let s = "";
    s += tx("Se você está lendo isto,", { font: "instrument-serif", st: "italic", x: 20, y: 46, size: 40, fill: ink });
    let y = 102; // o acento do Á sobe até a linha de cima: precisa de ar
    for (const t of ["RÁPIDO", "DEMAIS."]) {
      const sz = fit(t, 350, { font: "anton" });
      const ch = cap("anton", sz);
      s += tx(t, { font: "anton", x: 20, y: y + ch, size: sz, fill: t === "DEMAIS." ? red : ink });
      y += ch + 16;
    }
    s += rect(20, y + 2, 350, 1.6, ink);
    s += tx("Dê um passo para trás.", { font: "instrument-serif", x: 20, y: y + 42, size: 36, fill: ink });
    s += tx("Depois mais um.", { font: "instrument-serif", st: "italic", x: 20, y: y + 76, size: 36, fill: red });
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#1C1233", red = "#E4421F";
    let s = tx("devagar", { font: "instrument-serif", st: "italic", x: 0, y: 14, size: 17, fill: ink });
    const ax = tw("devagar", { font: "instrument-serif", st: "italic", size: 17 }) + 7; // seta depois da palavra, sem encostar no "r"
    s += stroke(`M${ax},3.4 V15 M${ax - 4},11.2 L${ax},15.4 L${ax + 4},11.2`, 1.4, red, 'stroke-linecap="round" stroke-linejoin="round"');
    return K.doc(W, H, s);
  },
};

// 22 — PRESSA × PRAZER: gráfico com o ponto em que a gente passa a gostar.
const c22 = {
  id: "S27-22", nome: "Pressa × prazer", bg: "#CDAA74",
  back() {
    const ink = "#2A1A10", red = "#B32A14";
    let s = "";
    s += tx("FIGURA 1", { font: "ibm-plex-mono", w: 600, x: 20, y: 24, size: 6.4, track: 160, fill: red });
    s += tx("Pressa × Prazer", { font: "instrument-serif", x: 20, y: 74, size: 56, fill: ink });
    // eixos
    const ox = 46, oy = 380, aw = 330, ah = 250;
    s += line(ox, oy, ox, oy - ah - 6, 1.6, ink) + line(ox, oy, ox + aw + 6, oy, 1.6, ink);
    s += `<path d="M${ox},${oy - ah - 12} l-3.6,8 h7.2z" fill="${ink}"/><path d="M${ox + aw + 12},${oy} l-8,-3.6 v7.2z" fill="${ink}"/>`;
    for (let i = 1; i <= 12; i++) s += line(ox + (aw / 12) * i, oy, ox + (aw / 12) * i, oy + 3.4, 1, ink);
    s += tx("SEMANAS DE CLUBE", { font: "ibm-plex-mono", w: 600, x: ox + aw, y: oy + 18, size: 5.2, track: 120, fill: ink, anchor: "end" });
    s += tx("0", { font: "ibm-plex-mono", w: 500, x: ox, y: oy + 18, size: 5.2, fill: ink, anchor: "middle" });
    s += tx("NÍVEL", { font: "ibm-plex-mono", w: 600, x: ox + 4, y: oy - ah - 14, size: 5.2, track: 120, fill: ink });
    // curvas (pressa desce, prazer sobe) e ponto de cruzamento
    const x0 = ox, x1 = ox + aw;
    const pressa = `M${x0},${oy - 214} C${x0 + 100},${oy - 205} ${x0 + 130},${oy - 90} ${x1},${oy - 34}`;
    const prazer = `M${x0},${oy - 30} C${x0 + 100},${oy - 44} ${x0 + 150},${oy - 170} ${x1},${oy - 224}`;
    s += stroke(pressa, 3.6, ink, 'stroke-linecap="round"');
    s += stroke(prazer, 3.6, red, 'stroke-linecap="round"');
    const cx = ox + 155, cy = oy - 122;
    s += line(cx, cy, cx, oy, 1.1, ink, 'stroke-dasharray="3 3"');
    s += ring(cx, cy, 9, 2.2, ink) + circ(cx, cy, 3.4, red);
    s += tx("você está aqui", { font: "instrument-serif", st: "italic", x: cx - 18, y: cy + 5, size: 18, fill: ink, anchor: "end" });
    s += tx("pressa", { font: "instrument-serif", x: ox + 14, y: oy - 222, size: 19, fill: ink });
    s += tx("prazer", { font: "instrument-serif", st: "italic", x: ox + aw - 6, y: oy - 232, size: 19, fill: red, anchor: "end" });
    s += tx("Fig. 1. O ponto em que passamos a gostar.", { font: "instrument-serif", st: "italic", x: 20, y: 440, size: 20, fill: ink });
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#2A1A10", red = "#B32A14";
    let s = stroke("M0,6 C14,8 18,22 34,26", 1.6, ink, 'stroke-linecap="round"') + stroke("M0,26 C14,24 20,10 34,6", 1.6, red, 'stroke-linecap="round"');
    s += ring(17, 16, 3.4, 1, ink) + circ(17, 16, 1.2, red);
    s += tx("você está aqui", { font: "instrument-serif", st: "italic", x: 40, y: 18, size: 7.2, fill: ink });
    return K.doc(W, H, s);
  },
};

// 23 — PÓS-TREINO: cardápio de restaurante fino, com "pressa: esgotado".
const c23 = {
  id: "S27-23", nome: "Cardápio pós-treino", bg: "#3A2417",
  back() {
    const cream = "#F0E2C4", gold = "#E0A93A";
    let s = "";
    s += tx("Pós-treino", { font: "yesteryear", x: 200, y: 84, size: 82, fill: cream, anchor: "middle" });
    s += rect(60, 108, 112, 1.1, gold) + path(star4(200, 108.5, 7), gold) + rect(228, 108, 112, 1.1, gold);
    const items = [
      ["Café coado", "8"],
      ["Pão na chapa", "12"],
      ["Pão de queijo (4)", "14"],
      ["Suco de laranja", "10"],
      ["Conversa fiada", "cortesia"],
      ["Pressa", "esgotado"],
    ];
    let y = 160;
    items.forEach(([n, p], i) => {
      const last = i >= 4;
      const col = i === 5 ? gold : cream;
      s += tx(n, { font: "cormorant-garamond", w: 600, x: 24, y, size: 27, fill: col });
      const price = i < 4 ? "R$ " + p : p;
      const pw = tw(price, { font: "cormorant-garamond", w: 600, st: last ? "italic" : "normal", size: 27 });
      const nw = tw(n, { font: "cormorant-garamond", w: 600, size: 27 });
      s += dots(24 + nw + 8, 376 - pw - 8, y - 1.6, 0.8, col, 5.2);
      s += tx(price, { font: "cormorant-garamond", w: 600, st: last ? "italic" : "normal", x: 376, y, size: 27, fill: col, anchor: "end" });
      y += 46;
    });
    s += rect(24, y - 12, 352, 0.9, gold);
    s += tx("Serviço não incluso. Pressa tampouco.", { font: "cormorant-garamond", w: 500, st: "italic", x: 200, y: y + 22, size: 21, fill: cream, anchor: "middle" });
    s += tx("MESA 27 · LENTO ATHLETIC CLUB", { font: "space-grotesk", w: 600, x: 200, y: y + 44, size: 5.6, track: 220, fill: gold, anchor: "middle" });
    return K.doc(W, H, s);
  },
  chest() {
    const cream = "#F0E2C4", gold = "#E0A93A";
    let s = tx("Conversa fiada", { font: "cormorant-garamond", w: 600, x: 0, y: 11, size: 10, fill: cream });
    const nw = tw("Conversa fiada", { font: "cormorant-garamond", w: 600, size: 10 });
    const pw = tw("cortesia", { font: "cormorant-garamond", w: 600, st: "italic", size: 10 });
    s += dots(nw + 2.4, 100 - pw - 2.4, 9.6, 0.34, cream, 2.1);
    s += tx("cortesia", { font: "cormorant-garamond", w: 600, st: "italic", x: 100, y: 11, size: 10, fill: gold, anchor: "end" });
    return K.doc(W, H, s);
  },
};

// 24 — LINE-UP: cartaz de festival com atrações de um domingo.
const c24 = {
  id: "S27-24", nome: "Line-up de domingo", bg: "#8FAA89",
  back() {
    const ink = "#1D2A1A", org = "#F25C1E", cream = "#F3EBD3";
    let s = "";
    s += tx("LENTO FESTIVAL 2027 · DOMINGO ÚNICO", { font: "space-grotesk", w: 700, x: 200, y: 20, size: 6.6, track: 190, fill: ink, anchor: "middle" });
    const sz1 = fit("SONECA", 350, { font: "anton" });
    const c1 = cap("anton", sz1);
    s += tx("SONECA", { font: "anton", x: 200, y: 30 + c1, size: sz1, fill: ink, anchor: "middle" });
    s += tx("AO VIVO · HEADLINER", { font: "space-grotesk", w: 700, x: 200, y: 30 + c1 + 17, size: 7, track: 300, fill: org, anchor: "middle" });
    let y = 30 + c1 + 52;
    const tiers = [
      ["CAFÉ COADO · PÃO NA CHAPA · SOL DA MANHÃ", 350, "archivo", 800],
      ["Alongamento curto  ✦  Conversa fiada", 350, "instrument-serif", 400],
      ["MAIS UM CAFÉ · BANCO DA PRAÇA · REDE", 350, "archivo", 700],
      ["sombra e água fresca (set acústico)", 350, "instrument-serif", 400],
    ];
    tiers.forEach(([t, w, f, wt], i) => {
      const txt = t.replace("  ✦  ", "  ·  ");
      let sz = fit(txt, w, { font: f, w: wt, st: f === "instrument-serif" && i === 3 ? "italic" : "normal" });
      sz = Math.min(sz, i % 2 === 0 ? 24 : 34);
      s += tx(txt, { font: f, w: wt, st: f === "instrument-serif" && i === 3 ? "italic" : "normal", x: 200, y, size: sz, fill: i === 3 ? org : ink, anchor: "middle", track: i % 2 === 0 ? 40 : 0, maxw: 350 });
      y += sz + 18;
    });
    s += rect(30, y - 2, 340, 1.4, ink);
    s += tx("Entrada franca. Saída lenta.", { font: "instrument-serif", x: 200, y: y + 44, size: 40, fill: ink, anchor: "middle" });
    s += tx("PORTÕES ABREM QUANDO CHEGAR · ENCERRAMENTO: QUANDO DER", { font: "space-grotesk", w: 600, x: 200, y: y + 64, size: 5.4, track: 130, fill: ink, anchor: "middle", maxw: 340 });
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#1D2A1A", org = "#F25C1E";
    let s = tx("SONECA", { font: "anton", x: 0, y: 20, size: 25, track: 40, fill: ink });
    s += tx("AO VIVO NO DOMINGO", { font: "space-grotesk", w: 700, x: 0, y: 28, size: 4.4, track: 200, fill: org });
    return K.doc(W, H, s);
  },
};

// 25 — VERBETE: o dicionário define "lento".
const c25 = {
  id: "S27-25", nome: "Verbete", bg: "#EEE9DC",
  back() {
    const ink = "#17130F", red = "#D12E1A";
    let s = "";
    s += tx("len·to", { font: "instrument-serif", x: 18, y: 112, size: 128, fill: ink });
    s += tx("[ len - to ]", { font: "ibm-plex-mono", w: 500, x: 22, y: 142, size: 13, fill: red });
    s += tx("adjetivo e substantivo masculino", { font: "instrument-serif", st: "italic", x: 22, y: 170, size: 20, fill: ink });
    s += rect(22, 184, 340, 1.4, ink);
    const defs = [
      ["1.", "que faz tudo no seu tempo."],
      ["2.", "que chega lá e ainda aproveita o caminho."],
      ["3.", "sócio do clube."],
    ];
    let y = 222;
    for (const [n, t] of defs) {
      s += tx(n, { font: "ibm-plex-mono", w: 600, x: 22, y, size: 12.5, fill: red });
      s += tx(t, { font: "instrument-serif", x: 48, y, size: 26.5, fill: ink, maxw: 316 });
      y += 40;
    }
    s += rect(22, y - 12, 340, 0.8, ink);
    s += tx("ETIM.", { font: "space-grotesk", w: 700, x: 22, y: y + 14, size: 6.4, track: 160, fill: red });
    s += tx("do latim lentus: flexível, tenaz, paciente.", { font: "instrument-serif", st: "italic", x: 62, y: y + 15, size: 17.5, fill: ink });
    s += tx("EX.", { font: "space-grotesk", w: 700, x: 22, y: y + 42, size: 6.4, track: 160, fill: red });
    s += tx("Chegou lento, saiu feliz.", { font: "instrument-serif", st: "italic", x: 48, y: y + 43, size: 17.5, fill: ink });
    s += tx("ANTÔN.", { font: "space-grotesk", w: 700, x: 22, y: y + 70, size: 6.4, track: 160, fill: red });
    s += tx("pressa.", { font: "instrument-serif", st: "italic", x: 66, y: y + 71, size: 17.5, fill: ink });
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#17130F", red = "#D12E1A";
    let s = tx("len·to", { font: "instrument-serif", x: 0, y: 20, size: 26, fill: ink });
    s += tx("adj. que chega lá.", { font: "instrument-serif", st: "italic", x: 1, y: 29, size: 8.4, fill: red });
    return K.doc(W, H, s);
  },
};
module.exports = [c21, c22, c23, c24, c25];
