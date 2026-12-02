// Anúncios estáticos v2: carrossel (fotos editoriais com modelo, 4:5) e foto do sofá (feed 4:5 e story 9:16), versão oferta e marca.
// Uso: node design/ads/v2/tools/estaticos.js → design/ads/v2/estaticos/
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const R = '/home/user/pod/';
const f = (p) => 'file://' + path.join(R, p);
const FONT = `@font-face{font-family:Archivo;src:url(${f('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Instrument;font-style:italic;src:url(${f('design/tools/node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2')}) format('woff2')}
*{margin:0;padding:0;box-sizing:border-box}body{background:#111}`;
const LOGO = f('design/ads/logo-creme.svg');
const CREAM = '#f1e9d8';
const wide = 'font-family:Archivo;font-stretch:125%;font-weight:800;text-transform:uppercase';
const V4 = (n) => f(`public/products/modelos/v4/${n}.webp`);
const SOFA = f('design/modelos/casa/teste/editorial-B-lounge-frente.jpg');

const CARDS = [
  ['e02-run-club-preta-modelo-costas', 'E02 · Run Club', 'Pace: dá pra conversar.'],
  ['e07-chess-dept-preta-modelo-costas', 'E07 · Chess Dept.', 'White to move. No rush.'],
  ['caramelo-off-white-modelo-costas', 'Caramelo', 'Patrimônio nacional.'],
  ['torra-lenta-preta-modelo-costas', 'Torra Lenta', 'Torrado devagar.'],
  ['e03-nothing-to-prove-preta-modelo-costas', 'E03 · Nothing to prove', 'Nowhere to be.'],
  ['manga-rosa-botanica-off-white-modelo-costas', 'Manga Rosa · Botânica', 'Madura no pé.'],
  ['e01-classic-off-white-modelo-costas', 'E01 · Social Club', 'Arrive late. Leave later.'],
  ['e07-chess-dept-off-white-modelo-costas', 'E07 · Chess Dept.', 'Xadrez na praça.'],
];

const scrim = (h) => `<div style="position:absolute;left:0;right:0;bottom:0;height:${h}px;background:linear-gradient(transparent,rgba(20,14,8,.78))"></div>`;
const faixa = (oferta) => oferta ? `<div style="position:absolute;top:40px;right:40px;background:#c4252f;color:${CREAM};${wide};letter-spacing:.16em;font-size:20px;padding:12px 18px">20% off no Pix</div>` : '';

function card(img, kicker, frase, oferta) {
  return `<div style="position:relative;width:1080px;height:1350px;overflow:hidden;background:url(${V4(img)}) center 30%/cover">
    ${scrim(460)}${faixa(oferta)}
    <img src="${LOGO}" style="position:absolute;left:48px;top:40px;width:170px">
    <div style="position:absolute;left:60px;right:60px;bottom:70px;color:${CREAM}">
      <div style="${wide};letter-spacing:.24em;font-size:22px;opacity:.9">${kicker}</div>
      <div style="font-family:Instrument;font-style:italic;font-size:76px;line-height:1;margin-top:12px">${frase}</div></div></div>`;
}
function capa(oferta) {
  return `<div style="position:relative;width:1080px;height:1350px;background:#c4252f;color:${CREAM};display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
    <img src="${LOGO}" style="width:560px">
    <div style="${wide};letter-spacing:.3em;font-size:24px;margin-top:34px">Drop 001 · Brasil</div>
    <div style="font-family:Instrument;font-style:italic;font-size:92px;margin-top:60px;line-height:1">${oferta ? '20% off no Pix.<br>Sem pressa.' : 'Estampa nas costas.<br>Sem pressa.'}</div>
    <div style="position:absolute;bottom:60px;font-family:Archivo;font-weight:500;font-size:26px;opacity:.9">Arraste para ver as estampas →</div></div>`;
}
function sofa(W, H, oferta) {
  const top = H > 1400 ? 250 : 60;
  const bottom = H > 1400 ? 400 : 90;
  return `<div style="position:relative;width:${W}px;height:${H}px;overflow:hidden;background:url(${SOFA}) center 38%/cover">
    ${scrim(H * 0.42)}
    <img src="${LOGO}" style="position:absolute;left:64px;top:${top}px;width:250px">
    <div style="position:absolute;left:64px;right:64px;bottom:${bottom}px;color:${CREAM}">
      <div style="font-family:Archivo;font-weight:700;font-size:68px;line-height:1.02;letter-spacing:-.01em">Arrive late.<br>Leave later.</div>
      <div style="${wide};letter-spacing:.2em;font-size:22px;margin-top:22px;opacity:.92">${oferta ? 'Black · 20% off no Pix até 07/12' : 'Lento Social Club · Drop 001'}</div></div></div>`;
}

const pages = {};
for (const v of ['oferta', 'marca']) {
  const o = v === 'oferta';
  pages[`${v}/carrossel-00-capa`] = [1080, 1350, capa(o)];
  CARDS.forEach(([img, k, fr], i) => { pages[`${v}/carrossel-${String(i + 1).padStart(2, '0')}-${img.replace('-modelo-costas', '')}`] = [1080, 1350, card(img, k, fr, o)]; });
  pages[`${v}/sofa-feed-4x5`] = [1080, 1350, sofa(1080, 1350, o)];
  pages[`${v}/sofa-story-9x16`] = [1080, 1920, sofa(1080, 1920, o)];
}

(async () => {
  const b = await chromium.launch();
  const out = path.join(__dirname, '..', 'estaticos');
  for (const [name, [w, h, body]] of Object.entries(pages)) {
    fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true });
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const tmp = path.join(out, '.tmp.html');
    fs.writeFileSync(tmp, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body>${body}</body></html>`);
    await p.goto('file://' + tmp, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(120);
    await p.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 92 });
    await p.close();
    fs.unlinkSync(tmp);
  }
  await b.close();
})();
