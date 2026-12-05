// Camadas de texto/logo do vídeo v3 (PNG transparente + posição), nas fontes do site (Archivo expandida e Inter).
// Uso: node design/ads/v3/video/overlays.js  → design/ads/v3/video/.tmp/<formato>/*.png + layout.json
// O render.py compõe essas camadas sobre as fotos, quadro a quadro.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const R = path.resolve(__dirname, '../../../..');
const f = (p) => 'file://' + path.join(R, p);
const ROT = require('./roteiro.json');
const FONT = `@font-face{font-family:Archivo;src:url(${f('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Inter;src:url(${f('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}html,body{background:transparent;-webkit-font-smoothing:antialiased}`;
const RED = '#C4252F', INK = '#111111', GRAY = '#77716A';
// Archivo expandida em caixa alta; o recuo à esquerda compensa o espaço que o letter-spacing deixa depois da última letra.
const wide = (size, weight, track) => `font-family:Archivo;font-stretch:125%;font-weight:${weight};letter-spacing:${track}em;padding-left:${track}em;text-transform:uppercase;font-size:${size}px`;

// Área segura do 9:16: textos entre y=300 e y=1500 (cabe no recorte 4:5 e fica fora da interface dos Reels).
const FORMATOS = {
  '9x16': { W: 1080, H: 1920, capTop: 1404, logoW: 680, logoCy: 910, area: [300, 1500], emblema: 600, t: [28, 40, 33], gap: [64, 18, 48, 40] },
  '4x5': { W: 1080, H: 1350, capTop: 1182, logoW: 620, logoCy: 675, area: [0, 1350], emblema: 500, t: [26, 36, 30], gap: [48, 14, 36, 30] },
};

const legenda = (F, c) => `<div id="el" style="position:absolute;left:0;right:0;top:${F.capTop}px;text-align:center;padding:6px 0">
  <div style="${wide(33, 800, 0.2)};color:${INK};line-height:1.25">${c.nome}</div>
  <div style="${wide(20, 600, 0.34)};color:${GRAY};line-height:1.3;margin-top:10px">${c.cor}</div></div>`;

const abertura = (F) => {
  const h = F.logoW * 39.954 / 87.198; // proporção do viewBox do lento-logo.svg
  return `<img id="el" src="${f('public/brand/lento-logo.svg')}" style="position:absolute;width:${F.logoW}px;left:${(F.W - F.logoW) / 2}px;top:${F.logoCy - h / 2}px">`;
};

const fecho = (F) => {
  const [a0, a1] = F.area, [t1, t2, t3] = F.t, [g1, g2, g3, g4] = F.gap, x = ROT.fecho;
  return `<div style="position:absolute;left:0;right:0;top:${a0}px;height:${a1 - a0}px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
    <img id="f-emblema" src="${f('public/brand/lento-emblem.png')}" style="width:${F.emblema}px">
    <div id="f-l1" style="${wide(t1, 800, 0.12)};color:${INK};margin-top:${g1}px;line-height:1.3;padding-top:4px;padding-bottom:4px">${x.linha1}</div>
    <div id="f-l2" style="font-family:Inter;font-weight:450;font-size:${t2}px;color:#2B2B2B;margin-top:${g2}px;line-height:1.3;padding:4px 6px">${x.linha2}</div>
    <div id="f-regua" style="width:60px;height:2px;background:${RED};margin-top:${g3}px"></div>
    <div id="f-url" style="font-family:Archivo;font-stretch:125%;font-weight:800;letter-spacing:.12em;padding:4px 0 4px .12em;font-size:${t3}px;color:${RED};margin-top:${g4}px;line-height:1.3">${x.url}</div>
  </div>`;
};

async function captura(b, F, body, ids, dir, prefixo, layout) {
  const p = await b.newPage({ viewport: { width: F.W, height: F.H }, deviceScaleFactor: 1 });
  const t = path.join(dir, '.tmp.html');
  fs.writeFileSync(t, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body>${body}</body></html>`);
  await p.goto('file://' + t, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(120);
  for (const id of ids) {
    const el = p.locator('#' + id);
    const bb = await el.boundingBox();
    const nome = ids.length > 1 ? `${prefixo}-${id}` : prefixo;
    await el.screenshot({ path: path.join(dir, nome + '.png'), omitBackground: true });
    layout[nome] = { x: Math.round(bb.x), y: Math.round(bb.y), w: Math.round(bb.width), h: Math.round(bb.height) };
  }
  await p.close();
  fs.unlinkSync(t);
}

(async () => {
  const b = await chromium.launch();
  for (const [fmt, F] of Object.entries(FORMATOS)) {
    const dir = path.join(__dirname, '.tmp', fmt);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const layout = {};
    await captura(b, F, abertura(F), ['el'], dir, 'abertura', layout);
    for (const c of ROT.cenas.filter((c) => c.tipo === 'peca')) {
      await captura(b, F, legenda(F, c), ['el'], dir, 'legenda-' + c.id, layout);
    }
    await captura(b, F, fecho(F), ['f-emblema', 'f-l1', 'f-l2', 'f-regua', 'f-url'], dir, 'fecho', layout);
    fs.writeFileSync(path.join(dir, 'layout.json'), JSON.stringify(layout, null, 1));
    console.log(fmt, Object.keys(layout).length, 'camadas');
  }
  await b.close();
})();
