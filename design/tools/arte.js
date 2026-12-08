// Motor código do Designer da LENTO: utilidades para desenhar estampa em milímetros e gerar o PNG de impressão
// (300 DPI, alfa binário, recortado) e o SVG (o vetor da arte), lado a lado.
//
//   const A = require("../../tools/arte.js")(path.join(__dirname, ".."));   // pasta da coleção
//   const s = A.svgDoc(340, 460, corpo);                                      // canvas em mm
//   await A.salvar(s, "CL01-costas-off");                                     // -> arte/CL01-costas-off.png e .svg
//
//   PXMM=4 node src/arte.js   -> esboço rápido (~100 DPI) em <coleção>/esboco/
//   node src/arte.js          -> arte final a 300 DPI em <coleção>/arte/
const path = require("path");
const fs = require("fs");
const L = require("./lib.js");

module.exports = function (pastaColecao) {
  const PXMM = +(process.env.PXMM || 300 / 25.4);
  const ESBOCO = PXMM < 10;
  const mm = (v) => v * PXMM;
  const dir = path.join(pastaColecao, ESBOCO ? "esboco" : "arte");
  fs.mkdirSync(dir, { recursive: true });

  /** Texto em mm: path posicionado e medidas em mm. Avisa se a fonte não tem algum glifo (acento!). */
  function texto(fonte, peso, str, { x = 0, y = 0, size = 10, tracking = 0, anchor = "start", style = "normal" } = {}) {
    const f = L.T.font(fonte, peso, style);
    const miss = L.T.missingGlyphs(f, str);
    if (miss.length) console.warn(`ATENÇÃO: ${fonte} ${peso} não tem ${miss.join(" ")} (em "${str}")`);
    const t = L.T.text(f, str, { x: mm(x), y: mm(y), size: mm(size), tracking, anchor });
    const b = t.bbox;
    return { d: t.d, width: t.width / PXMM, bbox: { x1: b.x1 / PXMM, y1: b.y1 / PXMM, x2: b.x2 / PXMM, y2: b.y2 / PXMM }, glyphs: t.glyphs };
  }

  /** Corpo (mm) para o texto ocupar a largura desejada (mm). */
  const tamanhoPara = (fonte, peso, str, larguraMM, tracking = 0, style = "normal") =>
    L.fitSize(fonte, peso, str, mm(larguraMM), tracking, style) / PXMM;

  /** Texto em arco (selos e carimbos), em mm. center em graus (0 = topo); flip = lido por baixo. */
  function arco(fonte, peso, str, { cx, cy, r, size, tracking = 0, center = 0, flip = false }) {
    const f = L.T.font(fonte, peso);
    const miss = L.T.missingGlyphs(f, str);
    if (miss.length) console.warn(`ATENÇÃO: ${fonte} ${peso} não tem ${miss.join(" ")} (em "${str}")`);
    return L.T.arcText(f, str, { cx: mm(cx), cy: mm(cy), r: mm(r), size: mm(size), tracking, center, flip });
  }

  /** Quebra de linha pela largura real (mm). */
  function quebrar(fonte, peso, str, size, largura, style = "normal") {
    const linhas = [];
    let atual = "";
    for (const p of str.split(" ")) {
      const teste = atual ? atual + " " + p : p;
      if (atual && texto(fonte, peso, teste, { size, style }).width > largura) { linhas.push(atual); atual = p; }
      else atual = teste;
    }
    if (atual) linhas.push(atual);
    return linhas;
  }

  const svgDoc = (wmm, hmm, corpo) =>
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${Math.round(mm(wmm))}" height="${Math.round(mm(hmm))}" viewBox="0 0 ${Math.round(mm(wmm))} ${Math.round(mm(hmm))}">${corpo}</svg>`;

  /** Lista de pontos [x,y] em mm -> atributo points. */
  const pontos = (pts) => pts.map(([x, y]) => `${mm(x).toFixed(1)},${mm(y).toFixed(1)}`).join(" ");

  /** Grava o PNG (300 DPI, alfa binário, recortado) e o SVG com o mesmo nome. Devolve o tamanho em cm. */
  async function salvar(svg, nome) {
    const png = path.join(dir, nome + ".png");
    if (!ESBOCO) fs.writeFileSync(path.join(dir, nome + ".svg"), svg);
    const r = await L.render(svg, png, { dpi: PXMM * 25.4 });
    console.log(`${path.relative(process.cwd(), png)}  ${r.wcm} × ${r.hcm} cm`);
    return r;
  }

  return { L, PXMM, ESBOCO, mm, texto, tamanhoPara, arco, quebrar, svgDoc, pontos, salvar, dir, estrela: L.starPath };
};
