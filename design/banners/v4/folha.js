// Banner "A única pressa do ano" (últimos dias do desconto progressivo, 29 a 31/12/2026): 1920x720 e 1080x1350.
// Uso: NODE_PATH=$(npm root -g) node design/banners/v4/folha.js  → public/banners/hero-1-unica-pressa-{desktop,mobile}.jpg
// O contador NÃO faz parte da arte: a loja escreve por cima, no vão marcado (CONTADOR em src/components/store/hero.tsx).
// `--guia` desenha o contador no lugar, para conferir a composição (sai em design/banners/v4/previa-*.png).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '../../..') + '/';
const guia = process.argv.includes('--guia');
const b64 = (p, t) => `data:${t};base64,${fs.readFileSync(R + p).toString('base64')}`;
const peca = (n) => b64(`design/banners/v4/pecas/${n}.png`, 'image/png');
const RED = '#C4252F', CREAM = '#F1E9D8', YELLOW = '#F4C93B';
const CSS = `@font-face{font-family:Archivo;src:url(${b64('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', 'font/woff2')});font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Display;src:url(${b64('design/tools/node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2', 'font/woff2')})}
*{margin:0;padding:0;box-sizing:border-box}body{-webkit-font-smoothing:antialiased;background:${RED};color:${CREAM}}
.wide{font-family:Archivo;font-stretch:125%;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
.pct{font-family:Archivo;font-stretch:62%;font-weight:800;line-height:.86;letter-spacing:-.01em;color:${CREAM};white-space:nowrap}
.t{font-family:Display;letter-spacing:-.018em;line-height:.93}
.abs{position:absolute}.cta{display:inline-block;border-bottom:3px solid ${CREAM};padding-bottom:8px}
img{position:absolute;filter:drop-shadow(0 14px 22px rgba(60,0,6,.42))}`;
// um degrau por faixa: 2 peças, 3 + ecobag, 4 ou mais
const PECAS = ['manga-rosa', 'torra-lenta', 'running-late'];
const relogio = (x, y, u, col, vao, leg) => !guia ? '' : `<div class="abs" style="left:${x}px;top:${y}px;display:flex;gap:${vao}px">${[['2', 'dias'], ['09', 'horas'], ['41', 'min'], ['12', 'seg']].map(([n, l]) => `<div style="width:${col}px"><div style="font-family:Archivo;font-stretch:62%;font-weight:800;font-size:${u}px;line-height:.9;color:${YELLOW}">${n}</div><div class="wide" style="font-size:${leg}px;letter-spacing:.08em;line-height:1.25;margin-top:${u * 0.08}px">${l}</div></div>`).join('')}</div>`;
const degrau = (i, [x, y, w], p) => `<img src="${peca(PECAS[i])}" style="left:${x}px;top:${y}px;width:${w}px">${p || ''}`;
const rotulo = (x, y, pct, nome, s, leg, cor = CREAM) => `<div class="abs" style="left:${x}px;top:${y}px;width:600px;margin-left:-300px;text-align:center"><div class="wide" style="font-size:${leg}px;letter-spacing:.06em;margin-bottom:${s * 0.09}px;white-space:nowrap">${nome}</div><div class="pct" style="font-size:${s}px;color:${cor}">${pct}<span style="font-size:.36em;margin-left:.16em">OFF</span></div></div>`;

// brinde: vale de 3 peças em diante (GIFT em src/lib/promo.ts), então fica entre os degraus de 20% e 25%
const selo = (x, y, s) => `<div class="abs wide" style="left:${x}px;top:${y}px;background:${YELLOW};color:#0D0D0D;padding:${s * 0.5}px ${s * 0.75}px;transform:rotate(-4deg);font-size:${s}px;letter-spacing:.04em;line-height:1.15;white-space:nowrap;box-shadow:0 8px 18px rgba(60,0,6,.4)">+ Ecobag de brinde<div style="font-size:.86em;margin-top:.15em">a partir de 3 peças</div></div>`;
const ecobag = (x, y, w) => `<img src="${peca('ecobag')}" style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(5deg)">`;

const desktop = `<div style="position:relative;width:1920px;height:720px;overflow:hidden">
  <div class="abs wide" style="left:92px;top:73px;font-size:19px">Desconto progressivo <span style="color:${YELLOW}">✦</span> até 31/12, 23h59</div>
  <div class="abs t" style="left:87px;top:112px;font-size:128px">A única<br>pressa<br>do ano.</div>
  ${relogio(92, 488, 96, 100, 24, 17)}
  <div class="abs" style="left:92px;top:634px"><span class="wide cta" style="font-size:22px;padding-bottom:6px">Montar meu kit →</span></div>
  ${degrau(0, [645, 368, 450])}${degrau(1, [972, 282, 505])}${degrau(2, [1335, 214, 530])}
  ${ecobag(1316, 428, 176)}${selo(1092, 624, 25)}
  ${rotulo(870, 208, '15%', '2 peças', 124, 25)}
  ${rotulo(1225, 106, '20%', '3 peças', 140, 25)}
  ${rotulo(1600, 24, '25%', '4 ou mais', 158, 30, YELLOW)}
</div>`;
const mobile = `<div style="position:relative;width:1080px;height:1350px;overflow:hidden">
  <div class="abs wide" style="left:70px;top:52px;font-size:30px;letter-spacing:.1em;line-height:1.2">Desconto progressivo<br>até 31/12, 23h59</div>
  <div class="abs t" style="left:62px;top:130px;font-size:148px">A única<br>pressa do ano.</div>
  ${relogio(70, 436, 112, 128, 20, 23)}
  <div class="abs" style="left:70px;top:634px"><span class="wide cta" style="font-size:28px">Montar meu kit →</span></div>
  ${degrau(0, [-70, 1010, 480])}${degrau(1, [240, 938, 510])}${degrau(2, [590, 836, 560])}
  ${ecobag(884, 402, 140)}${selo(632, 542, 26)}
  ${rotulo(170, 868, '15%', '2 peças', 112, 28)}
  ${rotulo(495, 782, '20%', '3 peças', 118, 28)}
  ${rotulo(870, 650, '25%', '4 ou mais', 154, 28, YELLOW)}
</div>`;
module.exports = { CSS, desktop, mobile };
if (require.main === module) (async () => {
  const b = await chromium.launch();
  for (const [n, h, w, he] of [['desktop', desktop, 1920, 720], ['mobile', mobile, 1080, 1350]]) {
    const p = await b.newPage({ viewport: { width: w, height: he } });
    await p.setContent(`<style>${CSS}</style>${h}`);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot(guia ? { path: `${__dirname}/previa-${n}.png` } : { path: `${R}public/banners/hero-1-unica-pressa-${n}.jpg`, type: 'jpeg', quality: 90 });
  }
  await b.close();
})();
