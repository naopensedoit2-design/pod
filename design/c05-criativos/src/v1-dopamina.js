// V1 — "minha nova dopamina": lista à caneta, riscando os vícios de sempre; a última linha é "criar."
const { cm, INK, txt, fit, pen, render } = require("./common.js");
const FONT = "reenie-beanie";
const C = INK.bic;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const j = (a) => (rnd() - 0.5) * 2 * a;

// risco à mão por cima de uma palavra: linha com leve curva e sobra nas pontas
function strike(x1, x2, y, w = 15) {
  const L = x2 - x1, pts = [];
  const n = 5;
  for (let i = 0; i <= n; i++) pts.push([x1 - 25 + (L + 50) * i / n + j(6), y + j(7) + Math.sin(i * 1.3) * 4]);
  return pen(pts, w, 0.15, C);
}
// rabisco em zigue-zague (riscado com raiva)
function scribble(x1, x2, y, h, w = 12) {
  const pts = []; const L = x2 - x1; const n = Math.round(L / 120);
  for (let i = 0; i <= n; i++) pts.push([x1 - 15 + (L + 30) * i / n + j(8), y + (i % 2 ? -h / 2 : h / 2) + j(10)]);
  return pen(pts, w, 0.1, C);
}

module.exports = async function build() {
  const W = cm(31), H = cm(40);
  let body = "";
  const x0 = cm(1.2);
  // cabeçalho
  const head = txt(FONT, 400, "minha nova dopamina:", { x: x0, y: cm(3.2), size: cm(3.0) }, C);
  body += head.svg;
  // sublinhado do cabeçalho, à mão
  body += pen([[x0 - 10, cm(3.75)], [x0 + head.width * 0.5, cm(3.68)], [x0 + head.width + 20, cm(3.8)] ], 11, 0.15, C);
  const items = [
    { s: "café", y: 8.6, kind: "line" },
    { s: "açúcar", y: 13.4, kind: "double" },
    { s: "rolar o feed", y: 18.2, kind: "scribble" },
    { s: "comprar coisas", y: 23.0, kind: "line" },
  ];
  const size = cm(4.6);
  for (const it of items) {
    const ix = x0 + cm(0.4) + j(cm(0.5));
    const t = txt(FONT, 400, it.s, { x: ix, y: cm(it.y), size }, C);
    body += `<g transform="rotate(${j(1.2).toFixed(2)} ${ix} ${cm(it.y)})">` + t.svg;
    const mid = cm(it.y) - size * 0.2;
    const x2 = ix + t.width;
    if (it.kind === "line") body += strike(ix, x2, mid);
    if (it.kind === "double") body += strike(ix, x2, mid - 22) + strike(ix, x2, mid + 18);
    if (it.kind === "scribble") body += scribble(ix, x2, mid, size * 0.32);
    body += "</g>";
  }
  // a resposta
  const big = fit(FONT, 400, "criar.", cm(27));
  const t = txt(FONT, 400, "criar.", { x: x0 + cm(0.6), y: cm(36.0), size: big }, C);
  body += t.svg;
  // dois sublinhados firmes
  const ux1 = x0 + cm(0.4), ux2 = x0 + cm(0.6) + t.width * 0.93;
  body += pen([[ux1, cm(37.4)], [ux1 + cm(8), cm(37.15)], [ux1 + cm(18), cm(37.25)], [ux2, cm(36.95)]], 17, 0.2, C);
  body += pen([[ux1 + cm(2), cm(38.3)], [ux1 + cm(12), cm(38.1)], [ux2 - cm(1.5), cm(38.05)]], 14, 0.2, C);
  return render("V1-costas.png", W, H, body);
};
if (require.main === module) module.exports();
