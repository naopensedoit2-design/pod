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

const CUT = (n) => f(`design/ads/v2/cut/${n}.png`);
const RED = '#c4252f';
// [recorte, slug do produto, kicker, frase, fundo]
const CARDS = [
  ['e02-preta', 'e02-run-club-preta', 'E02 · Run Club', 'Pace: dá pra conversar.', CREAM],
  ['e07-off', 'e07-chess-dept-off-white', 'E07 · Chess Dept.', 'White to move. No rush.', RED],
  ['caramelo-off', 'caramelo-off-white', 'Caramelo', 'Patrimônio nacional.', RED],
  ['torra-preta', 'torra-lenta-preta', 'Torra Lenta', 'Torrado devagar.', CREAM],
  ['e03-off', 'e03-nothing-to-prove-off-white', 'E03 · Nothing to prove', 'Nowhere to be.', RED],
  ['e01-preto', 'e01-social-club-preto', 'E01 · Social Club', 'Arrive late. Leave later.', CREAM],
  ['mrbot-off', 'manga-rosa-botanica-off-white', 'Manga Rosa · Botânica', 'Madura no pé.', RED],
  ['mrb-off', 'manga-rosa-brasiliano-off-white', 'Manga Rosa · Brasiliano', 'Da feira pro corpo.', RED],
];
const scrim = (h) => `<div style="position:absolute;left:0;right:0;bottom:0;height:${h}px;background:linear-gradient(transparent,rgba(20,14,8,.78))"></div>`;
const faixa = (oferta) => oferta ? `<div style="position:absolute;top:40px;right:40px;background:#c4252f;color:${CREAM};${wide};letter-spacing:.16em;font-size:20px;padding:12px 18px">20% off no Pix</div>` : '';

function card(cut, bg, kicker, frase, oferta) {
  const ink = bg === RED ? CREAM : '#1b1612';
  const chip = oferta ? `<div style="position:absolute;top:44px;right:44px;background:${bg === RED ? CREAM : RED};color:${bg === RED ? RED : CREAM};${wide};letter-spacing:.16em;font-size:20px;padding:12px 18px">20% off no Pix</div>` : '';
  const logo = bg === RED ? LOGO : f('public/brand/lento-logo.svg');
  return `<div style="position:relative;width:1080px;height:1350px;overflow:hidden;background:${bg};color:${ink}">
    ${chip}<img src="${logo}" style="position:absolute;left:52px;top:44px;width:180px">
    <img src="${CUT(cut)}" style="position:absolute;left:90px;top:215px;width:900px;filter:drop-shadow(0 26px 30px rgba(0,0,0,.28))">
  </div>`;
}
const MODELOS = [
  ['e02-run-club-preta-modelo-costas', 'e02-run-club-preta'],
  ['e07-chess-dept-preta-modelo-costas', 'e07-chess-dept-preta'],
  ['caramelo-off-white-modelo-costas', 'caramelo-off-white'],
  ['torra-lenta-preta-modelo-costas', 'torra-lenta-preta'],
  ['e03-nothing-to-prove-preta-modelo-costas', 'e03-nothing-to-prove-preta'],
  ['manga-rosa-botanica-off-white-modelo-costas', 'manga-rosa-botanica-off-white'],
  ['e01-classic-off-white-modelo-costas', 'e01-classic-off-white'],
  ['e07-chess-dept-off-white-modelo-costas', 'e07-chess-dept-off-white'],
];
function cardModelo(img, oferta) {
  return `<div style="position:relative;width:1080px;height:1350px;overflow:hidden;background:url(${V4(img)}) center 30%/cover">
    ${faixa(oferta)}<img src="${LOGO}" style="position:absolute;left:48px;top:40px;width:170px"></div>`;
}
function cartaz(W, H, oferta) {
  const s = W / 1080, story = H > 1400;
  const cuts = ['e07-off', 'e02-preta', 'caramelo-off', 'torra-preta'];
  const cell = 470 * s;
  const grid = cuts.map((c) => `<img src="${CUT(c)}" style="width:${cell}px;filter:drop-shadow(0 18px 22px rgba(0,0,0,.3))">`).join('');
  return `<div style="position:relative;width:${W}px;height:${H}px;background:${RED};color:${CREAM};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${(story ? 40 : 18) * s}px">
    <img src="${LOGO}" style="width:${(story ? 380 : 300) * s}px">
    <div style="display:grid;grid-template-columns:repeat(2,${cell}px);gap:${18 * s}px ${30 * s}px">${grid}</div>
    ${oferta ? `<div style="${wide};letter-spacing:.16em;font-size:${(story ? 44 : 38) * s}px">20% off no Pix</div>` : ''}
    <div style="${wide};letter-spacing:.22em;font-size:${22 * s}px;opacity:.9">${oferta ? 'Black Lento · até 07/12' : 'Drop 001 · Brasil'}</div></div>`;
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
  CARDS.forEach(([cut, slug, k, fr, bg], i) => { pages[`${v}/carrossel-${String(i + 1).padStart(2, '0')}-${slug}`] = [1080, 1350, card(cut, bg, k, fr, o)]; });
  MODELOS.forEach(([img, slug], i) => { pages[`${v}/modelo-${String(i + 1).padStart(2, '0')}-${slug}`] = [1080, 1350, cardModelo(img, o)]; });
  pages[`${v}/cartaz-feed-4x5`] = [1080, 1350, cartaz(1080, 1350, o)];
  pages[`${v}/cartaz-story-9x16`] = [1080, 1920, cartaz(1080, 1920, o)];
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
