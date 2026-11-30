// C03: Caramelo e Manga Rosa Brasiliano recompostos (texto em vetor, reto, letras vazadas). Uso: node compor.js
const path = require("path");
const C = require("../drop-001-v2/src/common.js");
const W = (f) => path.join(__dirname, "work", f);

async function caramelo() {
  const AZUL = "#436AE2";
  const Wd = 396;                                   // mm (limite 40 cm, com folga)
  const ts = C.sizeFor("great-vibes", 400, "Caramelo", Wd * 0.86);
  const t = C.textMM("great-vibes", 400, "Caramelo", { x: Wd / 2, y: 0, size: ts, anchor: "middle" });
  const topo = -t.bbox.y1 + 2;                      // título encosta no topo
  const tt = C.textMM("great-vibes", 400, "Caramelo", { x: Wd / 2, y: topo, size: ts, anchor: "middle" });
  const info = await C.L.imgInfo(W("car-cachorro.png"));
  const dw = Wd * 0.80, dh = dw * info.h / info.w;
  const dy = tt.bbox.y2 - ts * 0.10;                // o cachorro encosta de leve no título, como na arte original
  const dog = await C.imageEl(W("car-cachorro.png"), (Wd - dw) / 2, dy, dw);
  const l1y = dy + dh + 22;
  const s1 = C.sizeFor("cormorant-garamond", 600, "PATRIMÔNIO NACIONAL BRASILEIRO", Wd * 0.62, 0.18);
  const l1 = C.textMM("cormorant-garamond", 600, "PATRIMÔNIO NACIONAL BRASILEIRO", { x: Wd / 2, y: l1y, size: s1, tracking: 0.18, anchor: "middle" });
  const s2 = s1 * 0.62;
  const l2 = C.textMM("cormorant-garamond", 600, "COLEÇÃO “BRASILIANO” · DROP 001", { x: Wd / 2, y: l1y + s1 * 1.05 + 4, size: s2, tracking: 0.22, anchor: "middle" });
  const Hh = l2.bbox.y2 + 2;
  const body = `${dog.svg}<g fill="${AZUL}"><path d="${tt.d}"/><path d="${l1.d}"/><path d="${l2.d}"/></g>`;
  const r = await C.L.render(C.svgDoc(Wd, Hh, body), W("../CAR2-costas.png"), { dpi: 300 });
  console.log("Caramelo", Wd, "x", Hh.toFixed(0), "mm", r.file);
}

async function mangaRosa() {
  const AZUL = "#002F93";
  const Wd = 396;
  const info = await C.L.imgInfo(W("mrb-sem-rodape.png"));
  const ih = Wd * info.h / info.w;
  const img = await C.imageEl(W("mrb-sem-rodape.png"), 0, 0, Wd);
  const s = C.sizeFor("archivo", 800, "COLEÇÃO “BRASILIANO”", Wd * 0.36, 0.32);
  const t = C.textMM("archivo", 800, "COLEÇÃO “BRASILIANO”", { x: Wd / 2, y: ih + 16 + s * 0.72, size: s, tracking: 0.32, anchor: "middle" });
  const Hh = t.bbox.y2 + 2;
  const r = await C.L.render(C.svgDoc(Wd, Hh, `${img.svg}<path d="${t.d}" fill="${AZUL}"/>`), W("../MRB2-costas.png"), { dpi: 300 });
  console.log("Manga Rosa", Wd, "x", Hh.toFixed(0), "mm", r.file);
}

(async () => { await caramelo(); await mangaRosa(); })().catch((e) => { console.error(e); process.exit(1); });
