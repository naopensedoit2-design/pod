// C07 · Correio Lento — artes do motor código (vetor, sem crédito).
// Uso, a partir da raiz do repositório:
//   PXMM=4 node design/c07-correio-lento/src/arte.js        -> esboços (~100 DPI) em esboco/
//   node design/c07-correio-lento/src/arte.js [CL01 CL02…]  -> artes finais (300 DPI + SVG) em arte/
const path = require("path");
const A = require("../../tools/arte.js")(path.join(__dirname, ".."));
const { mm, texto, tamanhoPara, arco, svgDoc, pontos, salvar } = A;

// Tintas da coleção (não há paleta fixa: cada peça usa as suas, pensando na malha)
const TINTA = "#1E1A17";
const CREME = "#EFE6D2";
const VERMELHO = "#C2272D";
const MARINHO = "#1F2E5A";
const AZUL_CARIMBO = "#24358A";

const path_ = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const rect = (x, y, w, h, fill, extra = "") =>
  `<rect x="${mm(x).toFixed(1)}" y="${mm(y).toFixed(1)}" width="${mm(w).toFixed(1)}" height="${mm(h).toFixed(1)}" fill="${fill}" ${extra}/>`;
const circ = (cx, cy, r, fill, extra = "") =>
  `<circle cx="${mm(cx).toFixed(1)}" cy="${mm(cy).toFixed(1)}" r="${mm(r).toFixed(1)}" fill="${fill}" ${extra}/>`;
const anel = (cx, cy, r, esp, cor) =>
  `<circle cx="${mm(cx).toFixed(1)}" cy="${mm(cy).toFixed(1)}" r="${mm(r).toFixed(1)}" fill="none" stroke="${cor}" stroke-width="${mm(esp).toFixed(1)}"/>`;
const linha = (x1, y1, x2, y2, esp, cor, cap = "butt") =>
  `<line x1="${mm(x1).toFixed(1)}" y1="${mm(y1).toFixed(1)}" x2="${mm(x2).toFixed(1)}" y2="${mm(y2).toFixed(1)}" stroke="${cor}" stroke-width="${mm(esp).toFixed(1)}" stroke-linecap="${cap}"/>`;
const giro = (graus, cx, cy, corpo) => `<g transform="rotate(${graus} ${mm(cx).toFixed(1)} ${mm(cy).toFixed(1)})">${corpo}</g>`;

/** Onda de cancelamento de carimbo: senoide de x1 a x2 na altura y. */
function onda(x1, x2, y, amp, comp, esp, cor) {
  const pts = [];
  for (let x = x1; x <= x2 + 0.01; x += 1) pts.push([x, y + amp * Math.sin(((x - x1) / comp) * 2 * Math.PI)]);
  return `<polyline points="${pontos(pts)}" fill="none" stroke="${cor}" stroke-width="${mm(esp).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ---------------------------------------------------------------------------------------------
// CL01 · Via Lenta — moldura de envelope aéreo; "VIA AÉREA" riscado, "VIA LENTA" gigante.
async function CL01(v) {
  const W = 340, H = 460, M = 2, B = 22;
  const listraA = VERMELHO, listraB = v === "off" ? MARINHO : CREME;
  const letra = v === "off" ? MARINHO : CREME;
  // listras diagonais de 45°, recortadas pela faixa da moldura
  let listras = "";
  const P = 36;
  for (let o = -H; o < W + H; o += P) {
    listras += `<polygon points="${pontos([[o, 0], [o + 12, 0], [o + 12 - H - 10, H + 10], [o - H - 10, H + 10]])}" fill="${listraA}"/>`;
    listras += `<polygon points="${pontos([[o + 18, 0], [o + 30, 0], [o + 30 - H - 10, H + 10], [o + 18 - H - 10, H + 10]])}" fill="${listraB}"/>`;
  }
  const faixa = `M${mm(M)},${mm(M)}h${mm(W)}v${mm(H)}h${mm(-W)}Z M${mm(M + B)},${mm(M + B)}h${mm(W - 2 * B)}v${mm(H - 2 * B)}h${mm(-(W - 2 * B))}Z`;
  let s = `<defs><clipPath id="faixa"><path d="${faixa}" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#faixa)">${listras}</g>`;

  const cx = M + W / 2;
  // "VIA AÉREA" riscado
  const fa = "archivo", tamA = tamanhoPara(fa, 800, "VIA AÉREA", 150, 40);
  const a1 = texto(fa, 800, "VIA AÉREA", { x: cx, y: 128, size: tamA, tracking: 40, anchor: "middle" });
  s += path_(a1.d, letra);
  const ym = (a1.bbox.y1 + a1.bbox.y2) / 2;
  s += giro(-4, cx, ym, rect(cx - 88, ym - 2.6, 176, 5.2, VERMELHO));
  // VIA / LENTA
  const fb = "anton", tamB = tamanhoPara(fb, 400, "LENTA", 244, 10);
  const lenta = texto(fb, 400, "LENTA", { x: cx, y: 0, size: tamB, tracking: 10, anchor: "middle" });
  const alt = lenta.bbox.y2 - lenta.bbox.y1;
  const yVia = 168 + alt, yLenta = yVia + alt + 12;
  s += path_(texto(fb, 400, "VIA", { x: cx, y: yVia, size: tamB, tracking: 10, anchor: "middle" }).d, letra);
  s += path_(texto(fb, 400, "LENTA", { x: cx, y: yLenta, size: tamB, tracking: 10, anchor: "middle" }).d, letra);
  // a piada
  const fs = "yesteryear", tamS = tamanhoPara(fs, 400, "chega quando chegar.", 170);
  s += path_(texto(fs, 400, "chega quando chegar.", { x: cx, y: yLenta + 44, size: tamS, anchor: "middle" }).d, VERMELHO);
  // remetente, como no envelope
  s += path_(texto("special-elite", 400, "REMETENTE: LENTO SOCIAL CLUB", { x: cx, y: H + M - B - 12, size: 7, tracking: 30, anchor: "middle" }).d, letra);
  return salvar(svgDoc(W + 2 * M, H + 2 * M, s), `CL01-costas-${v}`);
}

// ---------------------------------------------------------------------------------------------
// CL02 · Quando Der — carimbo postal enorme, inclinado, com ondas de cancelamento.
async function CL02(v) {
  const cor = v === "off" ? AZUL_CARIMBO : CREME;
  const W = 390, H = 260, cx = 112, cy = 130, R = 96, r = 62;
  let g = anel(cx, cy, R, 3.4, cor) + anel(cx, cy, r, 2.2, cor);
  const meio = (R + r) / 2;
  g += `<g fill="${cor}">${arco("archivo", 800, "CORREIO LENTO", { cx, cy: cy, r: meio - 5, size: 15, tracking: 160, center: 0 })}</g>`;
  g += `<g fill="${cor}">${arco("archivo", 700, "ENTREGA: QUANDO DER", { cx, cy, r: meio + 5.5, size: 11.5, tracking: 120, center: 180, flip: true })}</g>`;
  for (const ang of [0, 180]) {
    const a = (ang * Math.PI) / 180;
    g += `<path d="${A.estrela(mm(cx + meio * Math.cos(a)), mm(cy + meio * Math.sin(a)), mm(5), 0.32)}" fill="${cor}"/>`;
  }
  const t1 = texto("special-elite", 400, "UM DIA", { x: cx, y: cy - 4, size: 26, anchor: "middle" });
  const t2 = texto("special-elite", 400, "DESSES", { x: cx, y: cy + 26, size: 26, anchor: "middle" });
  g += path_(t1.d, cor) + path_(t2.d, cor);
  for (let i = 0; i < 6; i++) g += onda(cx + R + 10, W - 8, cy - 62 + i * 24.8, 6, 46, 3.4, cor);
  const s = giro(-7, W / 2, H / 2, g);
  return salvar(svgDoc(W, H + 30, `<g transform="translate(0 ${mm(15)})">${s}</g>`), `CL02-costas-${v}`);
}

// ---------------------------------------------------------------------------------------------
// CL03 · Telegrama — formulário datilografado, "PT" no lugar do ponto, carimbo "NÃO URGENTE".
async function CL03(v) {
  const ink = v === "off" ? TINTA : CREME;
  const W = 300, H = 390, M = 3;
  let s = `<rect x="${mm(M)}" y="${mm(M)}" width="${mm(W - 2 * M)}" height="${mm(H - 2 * M)}" fill="none" stroke="${ink}" stroke-width="${mm(1.4)}"/>`;
  const cab = texto("old-standard-tt", 700, "TELEGRAMA", { x: W / 2, y: 52, size: tamanhoPara("old-standard-tt", 700, "TELEGRAMA", 236, 90), tracking: 90, anchor: "middle" });
  s += path_(cab.d, ink);
  s += rect(M + 12, 64, W - 2 * M - 24, 2.4, ink) + rect(M + 12, 68.6, W - 2 * M - 24, 0.8, ink);
  // campos
  const campo = (rot, val, y) => {
    const r = texto("archivo", 700, rot, { x: 20, y, size: 6.2, tracking: 120 });
    const t = texto("special-elite", 400, val, { x: 20 + r.width + 5, y, size: 9.5 });
    return path_(r.d, ink) + path_(t.d, ink) + rect(20 + r.width + 3, y + 2.6, W - 40 - r.width - 3, 0.7, ink);
  };
  s += campo("Nº", "0007", 92) + campo("DE:", "LENTO SOCIAL CLUB", 112) + campo("PARA:", "QUEM PUDER LER", 132);
  // a mensagem
  const msg = ["CHEGO SEXTA PT", "OU SÁBADO PT", "GUARDA UM CAFÉ PT"];
  const tam = tamanhoPara("special-elite", 400, "GUARDA UM CAFÉ PT", 246);
  let y = 192;
  for (const l of msg) {
    s += path_(texto("special-elite", 400, l, { x: 22, y, size: tam }).d, ink);
    s += rect(20, y + 5, W - 40, 0.7, ink);
    y += tam * 1.28;
  }
  s += path_(texto("archivo", 600, "PALAVRAS: 10   ·   TAXA: R$ 0,00", { x: 20, y: H - 18, size: 5.4, tracking: 80 }).d, ink);
  // carimbo vermelho
  const cw = 120, ch = 40, ccx = W - 88, ccy = H - 66;
  const c1 = texto("archivo", 800, "NÃO URGENTE", { x: ccx, y: ccy + 7.2, size: tamanhoPara("archivo", 800, "NÃO URGENTE", cw - 18, 60), tracking: 60, anchor: "middle" });
  const carimbo = `<rect x="${mm(ccx - cw / 2)}" y="${mm(ccy - ch / 2)}" width="${mm(cw)}" height="${mm(ch)}" rx="${mm(3)}" fill="none" stroke="${VERMELHO}" stroke-width="${mm(2.6)}"/>` +
    `<rect x="${mm(ccx - cw / 2 + 4.5)}" y="${mm(ccy - ch / 2 + 4.5)}" width="${mm(cw - 9)}" height="${mm(ch - 9)}" rx="${mm(1.5)}" fill="none" stroke="${VERMELHO}" stroke-width="${mm(1)}"/>` +
    path_(c1.d, VERMELHO);
  s += giro(-11, ccx, ccy, carimbo);
  return salvar(svgDoc(W, H, s), `CL03-costas-${v}`);
}

// ---------------------------------------------------------------------------------------------
// CL04 · Rastreio — linha do tempo do pedido, como no aplicativo.
async function CL04(v) {
  const ink = v === "off" ? TINTA : CREME;
  const W = 300, H = 372;
  let s = "";
  s += path_(texto("archivo", 700, "OBJETO", { x: 4, y: 12, size: 6, tracking: 200 }).d, ink);
  s += path_(texto("ibm-plex-mono", 600, "LT 000 000 007 BR", { x: 4, y: 34, size: 15.5, tracking: 20 }).d, ink);
  s += rect(4, 44, 292, 1.2, ink);
  const eventos = [
    ["Objeto postado", "segunda, 9h02"],
    ["Em trânsito", "segunda, 9h05"],
    ["Parou para um café", "segunda, 9h07"],
    ["Esticou o almoço", "terça, o dia todo"],
    ["Saiu para entrega", "previsão: quando der"],
  ];
  const x0 = 16, y0 = 92, passo = 62;
  s += rect(x0 - 1, y0, 2, passo * (eventos.length - 1), ink);
  eventos.forEach(([titulo, quando], i) => {
    const y = y0 + i * passo, ultimo = i === eventos.length - 1;
    const cor = ultimo ? VERMELHO : ink;
    // ponto atual: anel vermelho com miolo (a malha aparece entre os dois)
    s += ultimo ? anel(x0, y, 8.2, 3.2, VERMELHO) + circ(x0, y, 3.4, VERMELHO) : circ(x0, y, 6, ink);
    const t = texto("archivo", 700, titulo, { x: 38, y: y + 5.5, size: ultimo ? 19 : 15.5 });
    s += path_(t.d, cor);
    s += path_(texto("ibm-plex-mono", 400, quando, { x: 38.6, y: y + (ultimo ? 21 : 18), size: ultimo ? 8.4 : 7.4 }).d, ultimo && v === "preta" ? CREME : cor);
  });
  return salvar(svgDoc(W, H, s), `CL04-costas-${v}`);
}

// ---------------------------------------------------------------------------------------------
// CL05 · Selo 1ª Classe — selo picotado no peito, com o carimbo passando por cima.
async function CL05(v) {
  const W = 70, H = 85, ox = 3, oy = 8;
  const furo = 2.2, passo = 6;
  let furos = "";
  const nx = Math.round(W / passo), ny = Math.round(H / passo);
  for (let i = 0; i <= nx; i++) for (const yy of [oy, oy + H]) furos += circ(ox + (i * W) / nx, yy, furo, "black");
  for (let j = 0; j <= ny; j++) for (const xx of [ox, ox + W]) furos += circ(xx, oy + (j * H) / ny, furo, "black");
  let s = `<defs><mask id="picote"><rect x="0" y="0" width="${mm(W + 40)}" height="${mm(H + 30)}" fill="white"/>${furos}</mask></defs>`;
  const papel = CREME;
  s += `<g mask="url(#picote)">${rect(ox, oy, W, H, VERMELHO)}</g>`;
  s += `<rect x="${mm(ox + 6)}" y="${mm(oy + 6)}" width="${mm(W - 12)}" height="${mm(H - 12)}" fill="none" stroke="${papel}" stroke-width="${mm(0.8)}"/>`;
  const cx = ox + W / 2;
  s += path_(texto("archivo", 700, "CORREIO LENTO", { x: cx, y: oy + 15, size: 4.2, tracking: 150, anchor: "middle" }).d, papel);
  const l = texto("dm-serif-display", 400, "Lento", { x: cx, y: oy + 50, size: tamanhoPara("dm-serif-display", 400, "Lento", 48), anchor: "middle" });
  s += path_(l.d, papel);
  s += path_(texto("archivo", 800, "1ª CLASSE", { x: cx, y: oy + 62, size: 4.8, tracking: 150, anchor: "middle" }).d, papel);
  s += path_(texto("archivo", 800, "R$ 0,00", { x: ox + W - 9, y: oy + H - 10, size: 6.6, anchor: "end" }).d, papel);
  // carimbo: anel + ondas atravessando o canto de cima
  const tinta = v === "off" ? AZUL_CARIMBO : CREME;
  let c = anel(ox + W - 2, oy + 8, 12.5, 1.2, tinta);
  for (let i = 0; i < 3; i++) c += onda(ox + W + 13, ox + W + 27, oy + 1 + i * 7, 1.6, 12, 1.2, tinta);
  s += c;
  return salvar(svgDoc(W + 34, H + 16, s), `CL05-peito-${v}`);
}

// ---------------------------------------------------------------------------------------------
// CL06 · Carta-Resposta — barras de triagem, "não é necessário selar", "responda quando puder".
async function CL06(v) {
  const ink = v === "off" ? TINTA : CREME;
  const W = 360, H = 236;
  let s = "";
  const t = texto("archivo", 800, "CARTA-RESPOSTA", { x: 4, y: 34, size: tamanhoPara("archivo", 800, "CARTA-RESPOSTA", 236, 10), tracking: 10 });
  s += path_(t.d, ink);
  // caixa do porte
  const bx = W - 96, by = 4, bw = 92, bh = 46;
  s += `<rect x="${mm(bx)}" y="${mm(by)}" width="${mm(bw)}" height="${mm(bh)}" fill="none" stroke="${ink}" stroke-width="${mm(1.6)}"/>`;
  ["NÃO É", "NECESSÁRIO", "SELAR"].forEach((l, i) =>
    (s += path_(texto("archivo", 800, l, { x: bx + bw / 2, y: by + 15 + i * 11.5, size: 8.6, tracking: 120, anchor: "middle" }).d, ink)));
  // barras de triagem
  for (let i = 0; i < 6; i++) s += rect(4, 74 + i * 15, W - 8, 8, ink);
  s += path_(texto("instrument-serif", 400, "Responda quando puder.", { x: 4, y: 206, size: 25, style: "italic" }).d, ink);
  s += path_(texto("archivo", 600, "O porte será pago pelo Lento Social Club", { x: W - 4, y: 230, size: 7.6, tracking: 30, anchor: "end" }).d, ink);
  return salvar(svgDoc(W, H + 6, s), `CL06-costas-${v}`);
}

// ---------------------------------------------------------------------------------------------
// CL07 · Morse — "LENTO" em pontos e traços gigantes, com a legenda em letra pequena.
async function CL07(v) {
  const ink = v === "off" ? TINTA : CREME;
  const codigo = [["L", ".-.."], ["E", "."], ["N", "-."], ["T", "-"], ["O", "---"]];
  const D = 24, T = 72, G = 14, X0 = 34, P = 66;
  let s = "";
  codigo.forEach(([letra, sinais], i) => {
    const cy = 16 + i * P;
    s += path_(texto("ibm-plex-mono", 600, letra, { x: 0, y: cy + 5.5, size: 15 }).d, ink);
    let x = X0;
    for (const c of sinais) {
      if (c === ".") { s += circ(x + D / 2, cy, D / 2, ink); x += D + G; }
      else { s += `<rect x="${mm(x)}" y="${mm(cy - D / 2)}" width="${mm(T)}" height="${mm(D)}" rx="${mm(D / 2)}" fill="${ink}"/>`; x += T + G; }
    }
  });
  s += path_(texto("ibm-plex-mono", 400, "transmitido devagar.", { x: X0, y: 16 + 4 * P + 46, size: 10 }).d, v === "off" ? VERMELHO : CREME);
  return salvar(svgDoc(300, 16 + 4 * P + 56, `<g transform="translate(0 ${mm(0)})">${s}</g>`), `CL07-costas-${v}`);
}

const ARTES = { CL01, CL02, CL03, CL04, CL05, CL06, CL07 };
(async () => {
  const pedidas = process.argv.slice(2);
  for (const [nome, fn] of Object.entries(ARTES)) {
    if (pedidas.length && !pedidas.includes(nome)) continue;
    for (const v of ["off", "preta"]) await fn(v);
  }
})().catch((e) => { console.error(e); process.exit(1); });
