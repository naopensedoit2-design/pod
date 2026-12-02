// Camadas de texto (PNG transparente) do vídeo "Brasil devagar": uma por cena, formato e versão (oferta/marca).
// Uso: node design/ads/v2/tools/overlays.js  → design/ads/v2/overlays/<formato>/<versao>/<cena>.png
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const R = '/home/user/pod/';
const f = (p) => 'file://' + path.join(R, p);
const FONT = `@font-face{font-family:Archivo;src:url(${f('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Instrument;font-style:italic;src:url(${f('design/tools/node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2')}) format('woff2')}
@font-face{font-family:Instrument;font-style:normal;src:url(${f('design/tools/node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2')}) format('woff2')}
*{margin:0;padding:0;box-sizing:border-box}html,body{background:transparent}`;
const LOGO = f('public/brand/lento-logo-cream.svg');
const CREAM = '#f1e9d8';
const wide = 'font-family:Archivo;font-stretch:125%;font-weight:800;text-transform:uppercase';

const { cenas } = require('./roteiro.json');
// Formatos: área segura (story: Meta cobre ~14% em cima e ~20% embaixo)
const FORMATOS = {
  story: { W: 1080, H: 1920, top: 250, bottom: 400, logo: 230 },
  feed: { W: 1080, H: 1350, top: 64, bottom: 90, logo: 210 },
  pin: { W: 1000, H: 1500, top: 70, bottom: 110, logo: 210 },
};

function cena(F, c, oferta) {
  const s = F.W / 1080;
  const tag = oferta ? `<div style="margin-top:${18 * s}px;${wide};letter-spacing:.22em;font-size:${19 * s}px;color:${CREAM};opacity:.9">Black · 20% off no Pix</div>` : '';
  return `<div style="position:relative;width:${F.W}px;height:${F.H}px;color:${CREAM}">
    <div style="position:absolute;top:${F.top}px;left:0;right:0;display:flex;flex-direction:column;align-items:center">
      <img src="${LOGO}" style="width:${F.logo * s}px">${tag}</div>
    <div style="position:absolute;bottom:${F.bottom}px;left:${70 * s}px;right:${70 * s}px;text-align:center">
      <div style="${wide};letter-spacing:.24em;font-size:${20 * s}px;opacity:.85">${c.kicker}</div>
      <div style="font-family:Instrument;font-style:italic;font-size:${66 * s}px;line-height:1.02;margin-top:${12 * s}px">${c.frase}</div></div></div>`;
}

function final(F, oferta) {
  const s = F.W / 1080;
  const linhas = oferta
    ? `<div style="${wide};letter-spacing:.2em;font-size:${30 * s}px;margin-top:${54 * s}px">Black · 20% off no Pix</div>
       <div style="font-family:Instrument;font-style:italic;font-size:${58 * s}px;margin-top:${14 * s}px">até 07/12. Sem pressa.</div>`
    : `<div style="font-family:Instrument;font-style:italic;font-size:${64 * s}px;margin-top:${54 * s}px">Sem pressa.</div>
       <div style="${wide};letter-spacing:.2em;font-size:${24 * s}px;margin-top:${18 * s}px">Edição limitada</div>`;
  return `<div style="position:relative;width:${F.W}px;height:${F.H}px;color:${CREAM};display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
    <img src="${LOGO}" style="width:${520 * s}px">
    <div style="${wide};letter-spacing:.3em;font-size:${20 * s}px;margin-top:${26 * s}px;opacity:.85">Brasil</div>
    ${linhas}
    <div style="font-family:Archivo;font-weight:500;font-size:${24 * s}px;margin-top:${48 * s}px;opacity:.8">Oversized · estampa nas costas · lento-social-club.vercel.app</div></div>`;
}

(async () => {
  const b = await chromium.launch();
  for (const [fmt, F] of Object.entries(FORMATOS)) {
    for (const versao of ['oferta', 'marca']) {
      const dir = path.join(__dirname, '..', 'overlays', fmt, versao);
      fs.mkdirSync(dir, { recursive: true });
      const itens = cenas.map((c) => [c.id, cena(F, c, versao === 'oferta')]).concat([['final', final(F, versao === 'oferta')]]);
      for (const [id, body] of itens) {
        const p = await b.newPage({ viewport: { width: F.W, height: F.H } });
        const tmp = path.join(dir, '.tmp.html');
        fs.writeFileSync(tmp, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body>${body}</body></html>`);
        await p.goto('file://' + tmp, { waitUntil: 'load' });
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(80);
        await p.screenshot({ path: path.join(dir, id + '.png'), omitBackground: true });
        await p.close();
        fs.unlinkSync(tmp);
      }
    }
  }
  await b.close();
})();
