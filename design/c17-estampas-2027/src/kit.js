// Kit de desenho em milímetros para as estampas da C17. Tudo vetor; texto vira caminho (T.text).
const T = require("../../tools/type.js");
const f2 = (n) => (+n).toFixed(2);
const LOG = { on: false, items: [] }; // conferência de altura de texto (cap em mm), usada pelo build com TEXTCHK=1

const fonts = {};
function F(name, w = 400, st = "normal") {
  const k = `${name}-${w}-${st}`;
  return fonts[k] || (fonts[k] = T.font(name, w, st));
}

/** Texto em caminho. size = corpo em mm. Devolve string SVG; use tw() para medir. */
function tx(str, { font, w = 400, st = "normal", x = 0, y = 0, size = 10, track = 0, anchor = "start", fill = "#000", rot = 0, ox, oy, stroke, sw = 0, opacity, maxw } = {}) {
  const f = F(font, w, st);
  if (maxw) {
    const w0 = T.text(f, str, { size, tracking: track }).width;
    if (w0 > maxw) { size = (size * maxw) / w0; }
  }
  if (LOG.on && str.replace(/[\s·.,]/g, "").length > 1) LOG.items.push({ s: str, cap: cap(font, size, w, st) });
  const miss = T.missingGlyphs(f, str);
  if (miss.length) console.warn(`  ! fonte ${font} sem glifo: ${miss.join(" ")} em "${str}"`);
  const t = T.text(f, str, { x, y, size, tracking: track, anchor });
  const s = stroke ? ` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"` : "";
  const op = opacity != null ? ` opacity="${opacity}"` : "";
  const p = `<path d="${t.d}" fill="${fill}"${s}${op}/>`;
  if (!rot) return p;
  return `<g transform="rotate(${rot} ${ox ?? x} ${oy ?? y})">${p}</g>`;
}
/** Largura (mm) do texto. */
function tw(str, { font, w = 400, st = "normal", size = 10, track = 0 }) {
  return T.text(F(font, w, st), str, { size, tracking: track }).width;
}
/** Corpo (mm) para o texto ocupar `width` mm. */
function fit(str, width, o) {
  const w1 = tw(str, { ...o, size: 100 });
  return (width / w1) * 100;
}
/** Altura das maiúsculas (mm) dado o corpo. */
function cap(font, size, w = 400, st = "normal") {
  const f = F(font, w, st);
  const c = f.tables.os2 && f.tables.os2.sCapHeight ? f.tables.os2.sCapHeight : f.unitsPerEm * 0.7;
  return (c / f.unitsPerEm) * size;
}
/** Texto em arco: devolve <g fill>. */
function arc(str, { font, w = 400, st = "normal", cx, cy, r, size, track = 0, center = 0, flip = false, fill = "#000" }) {
  const f = F(font, w, st);
  if (LOG.on) LOG.items.push({ s: str, cap: cap(font, size, w, st) });
  return `<g fill="${fill}">${T.arcText(f, str, { cx, cy, r, size, tracking: track, center, flip })}</g>`;
}
function arcLen(str, { font, w = 400, st = "normal", size, track = 0 }) {
  return T.arcLength(F(font, w, st), str, size, track);
}
const rect = (x, y, w, h, fill, o = "") => `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" fill="${fill}" ${o}/>`;
const rrect = (x, y, w, h, r, fill, o = "") => `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" rx="${r}" fill="${fill}" ${o}/>`;
const circ = (cx, cy, r, fill, o = "") => `<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(r)}" fill="${fill}" ${o}/>`;
const ring = (cx, cy, r, sw, stroke, o = "") => `<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(r)}" fill="none" stroke="${stroke}" stroke-width="${sw}" ${o}/>`;
const line = (x1, y1, x2, y2, sw, stroke, o = "") => `<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}" stroke="${stroke}" stroke-width="${sw}" ${o}/>`;
const path = (d, fill, o = "") => `<path d="${d}" fill="${fill}" ${o}/>`;
const stroke = (d, sw, col, o = "") => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" ${o}/>`;
function star4(cx, cy, r, k = 0.28) {
  const p = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * k;
    p.push(`${f2(cx + rr * Math.cos(a))},${f2(cy + rr * Math.sin(a))}`);
  }
  return `M${p.join("L")}Z`;
}
function starN(cx, cy, r, n = 5, k = 0.4, rot = -90) {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * k;
    p.push(`${f2(cx + rr * Math.cos(a))},${f2(cy + rr * Math.sin(a))}`);
  }
  return `M${p.join("L")}Z`;
}
/** Estádio (pista): retângulo com pontas semicirculares. Contorno em traço. */
function stadium(cx, cy, w, h) {
  const r = h / 2, x1 = cx - w / 2 + r, x2 = cx + w / 2 - r, y1 = cy - r, y2 = cy + r;
  return `M${f2(x1)},${f2(y1)}H${f2(x2)}A${f2(r)},${f2(r)} 0 0 1 ${f2(x2)},${f2(y2)}H${f2(x1)}A${f2(r)},${f2(r)} 0 0 1 ${f2(x1)},${f2(y1)}Z`;
}
/** Código de barras determinístico. */
function barcode(x, y, w, h, fill, seed = 7, n = 48) {
  let s = seed, out = "", cx = x;
  const unit = w / (n * 1.6);
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const bw = unit * (1 + Math.floor(r() * 3));
    if (cx + bw > x + w) break;
    out += rect(cx, y, bw, h, fill);
    cx += bw + unit * (1 + Math.floor(r() * 2));
  }
  return out;
}
/** Pontilhado entre dois x (líder de cardápio). */
function dots(x1, x2, y, r, fill, gap) {
  let o = "";
  for (let x = x1; x <= x2; x += gap) o += circ(x, y, r, fill);
  return o;
}
function doc(W, H, inner) {
  return { w: W, h: H, inner };
}
module.exports = { LOG, T, F, tx, tw, fit, cap, arc, arcLen, rect, rrect, circ, ring, line, path, stroke, star4, starN, stadium, barcode, dots, doc, f2 };

let mid = 0;
/** Recorta `holes` (SVG preto) de `base` com máscara: o furo mostra a malha. */
function knock(base, holes, W, H, box) {
  const id = `m${++mid}`;
  const [bx, by, bw, bh] = box || [0, 0, W, H];
  return `<mask id="${id}" maskUnits="userSpaceOnUse" x="${bx}" y="${by}" width="${bw}" height="${bh}"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#fff"/><g fill="#000" stroke="none">${holes}</g></mask><g mask="url(#${id})">${base}</g>`;
}
module.exports.knock = knock;
