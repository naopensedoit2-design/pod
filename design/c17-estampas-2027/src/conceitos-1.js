const K = require("./kit.js");
const { tx, tw, fit, cap, arc, rect, rrect, circ, ring, line, path, stroke, star4, barcode, dots, knock } = K;
const W = 400, H = 520;

// 01 — RITMO OFICIAL: o pace "mais lento permitido" é exigido; o rápido é convidado a sair.
const c01 = {
  id: "S27-01", nome: "Ritmo oficial", bg: "#1E3FBF",
  back() {
    const cream = "#F4EBD6", org = "#FF5B22";
    let s = "";
    s += tx("LENTO ATHLETIC CLUB", { font: "space-grotesk", w: 600, x: 10, y: 20, size: 7.2, track: 160, fill: cream });
    s += tx("TEMPORADA 27", { font: "space-grotesk", w: 600, x: 350, y: 20, size: 7.2, track: 160, fill: cream, anchor: "end" });
    s += rect(10, 28, 340, 1.6, cream);
    const num = "9:00";
    const sz = fit(num, 326, { font: "anton" });
    const capH = cap("anton", sz);
    s += tx(num, { font: "anton", x: 180, y: 38 + capH, size: sz, fill: cream, anchor: "middle" });
    let y = 38 + capH + 30;
    s += tx("POR QUILÔMETRO", { font: "anton", x: 10, y, size: 26, track: 40, fill: org });
    s += rect(10, y + 12, 340, 1.6, cream);
    y += 44;
    s += tx("Ritmo oficial do clube.", { font: "instrument-serif", x: 10, y, size: 25, fill: cream });
    y += 26;
    s += tx("Quem correr mais rápido será convidado", { font: "instrument-serif", st: "italic", x: 10, y, size: 25, fill: cream, maxw: 330 });
    y += 26;
    s += tx("a tomar um café.", { font: "instrument-serif", st: "italic", x: 10, y, size: 25, fill: cream });
    return K.doc(W, H, s);
  },
  chest() {
    const cream = "#F4EBD6", org = "#FF5B22";
    let s = tx("9:00", { font: "anton", x: 0, y: 48, size: 56, fill: cream });
    s += tx("/KM", { font: "anton", x: 0 + tw("9:00", { font: "anton", size: 56 }) + 4, y: 48, size: 22, fill: org });
    s += tx("RITMO OFICIAL", { font: "space-grotesk", w: 600, x: 0, y: 62, size: 5.4, track: 150, fill: cream });
    return K.doc(160, 100, s);
  },
};

// 02 — CORRIDA DE DOMINGO: o número de peito (bib) com percurso "até a padaria".
const c02 = {
  id: "S27-02", nome: "Número de peito", bg: "#EEE6D3",
  back() {
    const ink = "#17130F", red = "#D8321B";
    let s = "";
    const x0 = 14, y0 = 20, bw = 332, bh = 330;
    let base = rrect(x0, y0, bw, bh, 10, ink);
    let holes = rrect(x0 + 5, y0 + 5, bw - 10, bh - 10, 6, "#000");
    s += knock(base, holes, W, H);
    for (const [px, py] of [[x0 + 16, y0 + 16], [x0 + bw - 16, y0 + 16], [x0 + 16, y0 + bh - 16], [x0 + bw - 16, y0 + bh - 16]]) {
      s += ring(px, py, 4.2, 1.6, ink);
    }
    s += tx("LENTO ATHLETIC CLUB", { font: "archivo", w: 800, x: x0 + 34, y: y0 + 32, size: 9, track: 90, fill: ink });
    s += tx("CORRIDA DE DOMINGO · 27", { font: "archivo", w: 500, x: x0 + bw - 34, y: y0 + 32, size: 9, track: 90, fill: ink, anchor: "end" });
    s += rect(x0 + 34, y0 + 42, bw - 68, 1.8, ink);
    const num = "001";
    const sz = fit(num, bw - 90, { font: "anton" });
    const ch = cap("anton", sz);
    s += tx(num, { font: "anton", x: x0 + bw / 2, y: y0 + 54 + ch, size: sz, fill: red, anchor: "middle" });
    let yb = y0 + 54 + ch + 22;
    s += rect(x0 + 34, yb - 10, bw - 68, 1.8, ink);
    s += tx("PERCURSO: ATÉ A PADARIA", { font: "archivo", w: 800, x: x0 + 34, y: yb + 12, size: 11.5, track: 40, fill: ink });
    s += tx("LARGADA 9:00 · CHEGADA 9:40 (COM PÃO)", { font: "archivo", w: 500, x: x0 + 34, y: yb + 28, size: 8, track: 60, fill: ink });
    s += barcode(x0 + 34, yb + 38, bw - 68, 24, ink, 11, 58);
    s += tx("Chip de cronometragem: o relógio do forno.", { font: "instrument-serif", st: "italic", x: 180, y: y0 + bh + 36, size: 15, fill: ink, anchor: "middle" });
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#17130F", red = "#D8321B";
    let s = knock(rrect(0, 0, 84, 58, 5, ink), rrect(2.4, 2.4, 79.2, 53.2, 3.2, "#000"), 140, 100);
    // Anton tem altura de maiúscula de 0,86 do corpo: 001 de corpo 32 ocupa 27,5 mm; o rótulo fica acima, com ar
    s += tx("001", { font: "anton", x: 42, y: 47, size: 32, fill: red, anchor: "middle" });
    s += tx("DOMINGO", { font: "archivo", w: 800, x: 42, y: 12.5, size: 5, track: 120, fill: ink, anchor: "middle" });
    return K.doc(140, 100, s);
  },
};

// 03 — RESULTADO OFICIAL: tabela de tempos parciais com as paradas.
const c03 = {
  id: "S27-03", nome: "Resultado oficial", bg: "#E7E1CB",
  back() {
    const ink = "#14452F", acc = "#E2531B";
    let s = "";
    s += tx("Resultado oficial", { font: "instrument-serif", x: 10, y: 52, size: 52, fill: ink });
    s += tx("5 KM · LENTO ATHLETIC CLUB · DOMINGO", { font: "space-grotesk", w: 600, x: 10, y: 70, size: 6.6, track: 130, fill: ink });
    s += rect(10, 80, 340, 2.4, ink);
    const rows = [
      ["KM", "PARCIAL", "OCORRÊNCIA"],
      ["1", "08:52", "Cumprimentou um cachorro"],
      ["2", "09:40", "Parou para ver a obra"],
      ["3", "21:15", "Café coado (sentado)"],
      ["4", "11:03", "Pão de queijo, volta lenta"],
      ["5", "--:--", "Desistiu. Feliz."],
    ];
    let y = 104;
    rows.forEach((r, i) => {
      const head = i === 0;
      const col = i === 5 ? acc : ink;
      s += tx(r[0], { font: "ibm-plex-mono", w: head ? 600 : 500, x: 10, y, size: head ? 7 : 12.5, fill: col, track: head ? 100 : 0 });
      s += tx(r[1], { font: "ibm-plex-mono", w: head ? 600 : 500, x: 56, y, size: head ? 7 : 12.5, fill: col, track: head ? 100 : 0 });
      s += tx(r[2], { font: head ? "space-grotesk" : "instrument-serif", w: head ? 600 : 400, st: "normal", x: 138, y: head ? y : y + 0.6, size: head ? 7 : 17, fill: col, track: head ? 100 : 0 });
      s += rect(10, y + (head ? 7 : 10), 340, head ? 1.2 : 0.7, ink);
      y += head ? 24 : 32;
    });
    y += 6;
    s += tx("TEMPO TOTAL", { font: "space-grotesk", w: 600, x: 10, y, size: 7, track: 120, fill: ink });
    s += tx("1:12:40", { font: "anton", x: 350, y: y + 52, size: 78, fill: ink, anchor: "end" });
    s += tx("COLOCAÇÃO", { font: "space-grotesk", w: 600, x: 10, y: y + 32, size: 7, track: 120, fill: ink });
    s += tx("412º de 412", { font: "instrument-serif", st: "italic", x: 10, y: y + 56, size: 28, fill: acc });
    s += tx("Último, com louvor.", { font: "instrument-serif", x: 10, y: y + 80, size: 22, fill: ink });
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#14452F", acc = "#E2531B";
    let s = knock(rrect(0, 0, 54, 30, 2.4, ink), tx("DNF", { font: "anton", x: 27, y: 26.3, size: 26, fill: "#000", anchor: "middle" }), 140, 100);
    s += tx("E ADOROU", { font: "space-grotesk", w: 700, x: 27, y: 38.5, size: 5.4, track: 160, fill: acc, anchor: "middle" });
    return K.doc(140, 100, s);
  },
};

// 04 — ESTATUTO: artigos de um clube que proíbe a pressa.
const c04 = {
  id: "S27-04", nome: "Estatuto", bg: "#15110E",
  back() {
    const cream = "#EFE4CC", red = "#E0402A";
    let s = "";
    s += tx("ESTATUTO", { font: "bodoni-moda", w: 700, x: 180, y: 50, size: 52, track: 90, fill: cream, anchor: "middle" });
    s += tx("do Lento Athletic Club · Fundado em 2027", { font: "cormorant-garamond", w: 500, st: "italic", x: 180, y: 70, size: 16, fill: cream, anchor: "middle" });
    s += rect(120, 82, 120, 1.2, red);
    const art = [
      ["Art. 1º", ["Fica proibido correr com pressa."]],
      ["Art. 2º", ["Quem chega primeiro paga o café."]],
      ["Art. 3º", ["O ritmo é sigiloso. A padaria, pública."]],
      ["Art. 4º", ["Atraso é pontualidade criativa."]],
      ["Art. 5º", ["Ninguém é deixado para trás:", "se preciso, todos param."]],
      ["Art. 6º", ["Os casos omissos serão resolvidos", "num café."]],
    ];
    let y = 108;
    for (const [a, lines] of art) {
      s += tx(a, { font: "bodoni-moda", w: 700, x: 20, y, size: 10, track: 60, fill: red });
      lines.forEach((ln, i) => { s += tx(ln, { font: "cormorant-garamond", w: 500, x: 20, y: y + 15 + i * 15, size: 16.5, fill: cream }); });
      y += 15 + lines.length * 15 + 11;
    }
    s += rect(20, y - 4, 320, 0.8, cream, 'opacity="0.6"');
    s += tx("Parágrafo único.", { font: "cormorant-garamond", w: 700, st: "italic", x: 20, y: y + 16, size: 14, fill: red });
    s += tx("O café é por conta de quem perguntar o ritmo.", { font: "cormorant-garamond", w: 500, st: "italic", x: 20, y: y + 32, size: 16.5, fill: cream });
    s += tx("São Paulo, domingo.", { font: "cormorant-garamond", w: 500, st: "italic", x: 340, y: y + 58, size: 13, fill: cream, anchor: "end" });
    return K.doc(W, H, s);
  },
  chest() {
    const cream = "#EFE4CC", red = "#E0402A";
    let s = tx("Art. 1º", { font: "bodoni-moda", w: 700, x: 0, y: 11, size: 11, track: 60, fill: red });
    s += tx("Sem pressa.", { font: "cormorant-garamond", w: 500, st: "italic", x: 0, y: 28, size: 19, fill: cream });
    return K.doc(140, 100, s);
  },
};

// 05 — CARTEIRINHA: cartão de sócio, validade "sem pressa".
const c05 = {
  id: "S27-05", nome: "Carteirinha", bg: "#EFB521",
  back() {
    const ink = "#16120D", red = "#D12E1A";
    const cw = 330, ch = 208;
    let card = rrect(0, 0, cw, ch, 14, ink);
    let holes = "";
    holes += tx("LENTO ATHLETIC CLUB", { font: "archivo", w: 800, x: 20, y: 28, size: 10, track: 100, fill: "#000" });
    holes += tx("SÓCIO Nº 0027", { font: "archivo", w: 800, x: cw - 20, y: 28, size: 10, track: 100, fill: "#000", anchor: "end" });
    holes += rect(20, 38, cw - 40, 1.5, "#000");
    holes += tx("NOME", { font: "space-grotesk", w: 600, x: 20, y: 64, size: 6.4, track: 140, fill: "#000" });
    holes += rect(20, 90, 200, 1.1, "#000");
    holes += tx("CATEGORIA", { font: "space-grotesk", w: 600, x: 20, y: 112, size: 6.4, track: 140, fill: "#000" });
    holes += tx("Vitalício (e devagar)", { font: "instrument-serif", st: "italic", x: 20, y: 134, size: 22, fill: "#000" });
    holes += tx("VALIDADE", { font: "space-grotesk", w: 600, x: 20, y: 156, size: 6.4, track: 140, fill: "#000" });
    holes += tx("Sem pressa", { font: "instrument-serif", st: "italic", x: 20, y: 178, size: 22, fill: "#000" });
    holes += rrect(cw - 76, 56, 54, 40, 6, "#000");
    holes += barcode(cw - 126, ch - 52, 106, 30, "#000", 3, 40);
    let s = `<g transform="translate(14 56) rotate(-4 165 104)">` + knock(card, holes, cw, ch);
    s += path(star4(cw - 49, 76, 12), ink);
    s += "</g>";
    s += tx("Dá direito a", { font: "instrument-serif", st: "italic", x: 20, y: 322, size: 26, fill: ink });
    s += tx("1 café · 1 sombra · calçada ilimitada", { font: "archivo", w: 800, x: 20, y: 346, size: 12.4, track: 20, fill: ink });
    s += tx("Perdeu a carteirinha? Ninguém tem pressa.", { font: "instrument-serif", x: 20, y: 372, size: 19, fill: red });
    return K.doc(W, H, s);
  },
  chest() {
    const ink = "#16120D";
    let card = rrect(0, 0, 80, 50, 4.5, ink);
    let holes = tx("SÓCIO", { font: "archivo", w: 800, x: 6, y: 13, size: 6.4, track: 100, fill: "#000" });
    holes += tx("Nº 0027", { font: "anton", x: 6, y: 38, size: 18, fill: "#000" });
    holes += rrect(56, 7, 17, 12, 2, "#000");
    return K.doc(140, 100, knock(card, holes, 140, 100));
  },
};
module.exports = [c01, c02, c03, c04, c05];
