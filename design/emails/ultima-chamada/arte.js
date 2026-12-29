// Topo e fotos do e-mail "A única pressa do ano acaba quinta" (29/12/2026), na linguagem do banner do desconto (design/banners/v4).
// JPG de propósito: parte dos programas de e-mail não abre WebP. Uso: NODE_PATH=$(npm root -g) node design/emails/ultima-chamada/arte.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '../../..') + '/', V4 = 'design/banners/v4/pecas/', OUT = R + 'public/email/';
const b64 = (p, t = 'image/png') => `data:${t};base64,${fs.readFileSync(R + p).toString('base64')}`;
const CREAM = '#F1E9D8', YEL = '#F4C93B';
const CSS = `@font-face{font-family:Archivo;src:url(${b64('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', 'font/woff2')});font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:DM;src:url(${b64('design/tools/node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2', 'font/woff2')})}
*{margin:0;padding:0;box-sizing:border-box}body{-webkit-font-smoothing:antialiased}.s{position:relative;width:1120px;height:1120px;overflow:hidden;background:#C4252F;color:${CREAM}}.abs{position:absolute}
.wide{font-family:Archivo;font-stretch:125%;font-weight:800;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}.dm{font-family:DM;letter-spacing:-.018em;line-height:.93;white-space:nowrap}
.pct{font-family:Archivo;font-stretch:62%;font-weight:800;line-height:.86;white-space:nowrap}.camisa{position:absolute;filter:drop-shadow(0 22px 28px rgba(60,0,6,.42))}`;
const rot = (cx, y, pct, nome, s, c = CREAM) => `<div class="abs" style="left:${cx - 300}px;top:${y}px;width:600px;text-align:center;color:${c}"><div class="wide" style="font-size:34px;letter-spacing:.04em;color:${CREAM};margin-bottom:12px">${nome}</div><div class="pct" style="font-size:${s}px">${pct}<span style="font-size:.36em;margin-left:.14em">OFF</span></div></div>`;
const topo = `<div class="s">
  <div class="abs wide" style="left:56px;top:56px;font-size:34px;letter-spacing:.05em;color:${YEL}">Só até quinta, 31/12, às 23h59</div>
  <div class="abs dm" style="left:48px;top:128px;font-size:164px">A única<br>pressa do ano.</div>
  <img class="camisa" src="${b64(V4 + 'manga-rosa.png')}" style="left:-62px;top:836px;width:470px"><img class="camisa" src="${b64(V4 + 'torra-lenta.png')}" style="left:262px;top:762px;width:510px"><img class="camisa" src="${b64(V4 + 'running-late.png')}" style="left:612px;top:684px;width:560px">
  ${rot(172, 676, '15%', '2 peças', 126)}${rot(520, 594, '20%', '3 peças', 138)}${rot(896, 494, '25%', '4 ou mais', 160, YEL)}
  <img class="abs" src="${b64(V4 + 'ecobag.png')}" style="left:888px;top:16px;width:140px;transform:rotate(5deg);filter:drop-shadow(0 12px 18px rgba(60,0,6,.4))">
  <div class="abs wide" style="left:652px;top:192px;background:${YEL};color:#0D0D0D;padding:12px 18px;transform:rotate(-4deg);font-size:28px;letter-spacing:.02em;line-height:1.18;box-shadow:0 8px 18px rgba(60,0,6,.4)">+ Ecobag de brinde<div style="font-size:.86em">a partir de 3 peças</div></div>
</div>`;
const FOTOS = { 'new-luxury': 'new-luxury-off-white-1-costas', pace: 'ninguem-perguntou-o-pace-v2-off-white-1-costas', lucky: 'lucky-azul-mediterraneo-1-costas', e08: 'e08-marrom-1-costas' };
(async () => {
  const b = await chromium.launch(); fs.mkdirSync(OUT, { recursive: true });
  const p = await b.newPage({ viewport: { width: 1120, height: 1120 } });
  await p.setContent(`<style>${CSS}</style>${topo}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + 'pressa-do-ano-topo.jpg', type: 'jpeg', quality: 84 });
  await p.setViewportSize({ width: 480, height: 480 });
  for (const [n, f] of Object.entries(FOTOS)) { // a camiseta ocupa o meio da foto 3:4: corte quadrado
    await p.setContent(`<style>*{margin:0}body{background:#fff}</style><img src="${b64(`public/products/c17/v1/${f}.webp`, 'image/webp')}" style="position:absolute;left:0;top:-80px;width:480px">`); await p.waitForTimeout(150);
    await p.screenshot({ path: `${OUT}novo-${n}.jpg`, type: 'jpeg', quality: 84 });
  }
  await b.close();
})();
