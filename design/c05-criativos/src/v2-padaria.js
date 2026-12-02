// V2 — faixa de padaria pintada à mão: "Temos IDEIA quentinha", com o horário das fornadas.
const { cm, INK, T, txt, fit, pen, render } = require("./common.js");
const RED = INK.vermelhoPadaria, BROWN = INK.marromForno;
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const j = (a) => (rnd() - 0.5) * 2 * a;

// palavra "pintada": cada letra com pequena variação de base, giro e escala (o abridor de letras não é máquina)
function painted(family, str, { x, y, size, tracking = 0, fill, jy = 0.012, jr = 1.6, js = 0.02, shadow }) {
  const f = T.font(family, 400);
  const t = T.text(f, str, { x, y, size, tracking });
  let s = "";
  for (const g of t.glyphs) {
    if (!g.d) continue;
    const cx = g.x + g.advance / 2, k = 1 + j(js);
    const tr = `translate(0 ${(j(jy) * size).toFixed(1)}) rotate(${j(jr).toFixed(2)} ${cx.toFixed(1)} ${y}) translate(${cx} ${y}) scale(${k.toFixed(3)}) translate(${-cx} ${-y})`;
    if (shadow) s += `<path d="${g.d}" fill="${shadow.fill}" transform="translate(${shadow.dx} ${shadow.dy}) ${tr}"/>`;
    s += `<path d="${g.d}" fill="${fill}" transform="${tr}"/>`;
  }
  return { svg: s, width: t.width, bbox: t.bbox };
}

module.exports = async function build() {
  const W = cm(36), H = cm(36);
  let b = "";
  const cx = W / 2;
  // "Temos" em pincel, inclinado subindo
  const sT = fit("yesteryear", 400, "Temos", cm(13));
  const temos = txt("yesteryear", 400, "Temos", { x: cx - cm(13.2), y: cm(6.6), size: sT }, RED);
  b += `<g transform="rotate(-6 ${cx - cm(7)} ${cm(6)})">${temos.svg}</g>`;
  // IDEIA gigante, marrom com sombra vermelha
  const sI = fit("alfa-slab-one", 400, "IDEIA", cm(31), 20);
  const f = T.font("alfa-slab-one", 400);
  const wI = T.text(f, "IDEIA", { size: sI, tracking: 20 }).width;
  const ide = painted("alfa-slab-one", "IDEIA", { x: cx - wI / 2, y: cm(19.5), size: sI, tracking: 20, fill: BROWN, shadow: { fill: RED, dx: cm(0.55), dy: cm(0.45) } });
  b += ide.svg;
  // vapor saindo da palavra
  const vy = cm(8.8);
  for (const [dx, h] of [[-7.5, 4.2], [-0.5, 5.2], [6.8, 4.0]]) {
    const x = cx + cm(dx);
    b += pen([[x, vy + cm(h) * 0.15], [x + cm(0.9), vy - cm(h) * 0.2], [x - cm(0.6), vy - cm(h) * 0.55], [x + cm(0.7), vy - cm(h) * 0.85], [x + cm(0.1), vy - cm(h)]], cm(0.42), 0.35, RED);
  }
  // QUENTINHA
  const sQ = fit("shrikhand", 400, "quentinha", cm(32));
  const wQ = T.text(T.font("shrikhand", 400), "quentinha", { size: sQ }).width;
  const q = painted("shrikhand", "quentinha", { x: cx - wQ / 2, y: cm(27.6), size: sQ, fill: RED, jr: 1.2, jy: 0.01 });
  b += q.svg;
  // horários das fornadas
  const sF = cm(2.0);
  const fo = txt("yesteryear", 400, "fornadas: 7h, 11h, 16h e 3h da manhã", { x: cx, y: cm(33.4), size: sF, anchor: "middle" }, BROWN);
  b += fo.svg;
  return render("V2-costas.png", W, H, b);
};
if (require.main === module) module.exports();
