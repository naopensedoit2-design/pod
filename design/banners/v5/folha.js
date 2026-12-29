// Banner de lançamento da New Luxury (Heavy Boxy), 29/12/2026: 1920x720 e 1080x1350. O quadrado vermelho mostra o corte boxy.
// Uso: python3 design/banners/v5/peca.py; NODE_PATH=$(npm root -g) node design/banners/v5/folha.js → public/banners/hero-5-new-luxury-{desktop,mobile}.jpg
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '../../..') + '/';
const b64 = (p, t) => `data:${t};base64,${fs.readFileSync(R + p).toString('base64')}`;
const PECA = b64('design/banners/v5/pecas/costas-off.png', 'image/png');
const RED = '#C4252F', CREAM = '#F1E9D8', BLACK = '#141414';
const CSS = `@font-face{font-family:Archivo;src:url(${b64('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', 'font/woff2')});font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Display;src:url(${b64('design/tools/node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2', 'font/woff2')})}
*{margin:0;padding:0;box-sizing:border-box}body{-webkit-font-smoothing:antialiased;background:${BLACK};color:${CREAM}}
.wide{font-family:Archivo;font-stretch:125%;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
.note{font-family:Archivo;font-stretch:110%;font-weight:500;line-height:1.35}
.t{font-family:Display;letter-spacing:-.018em;line-height:.93;white-space:nowrap}
.abs{position:absolute}.cta{display:inline-block;border-bottom:3px solid ${CREAM};padding-bottom:7px}
.box{display:inline-block;border:.05em solid ${RED};padding:.02em .1em .14em .1em;margin:.06em 0 0 -.02em}`;
// quadrado atrás e a camiseta por cima; as mangas passam dele e a peça aparece inteira
const cena = (x, y, lado, w, dx, dy) => `<div class="abs" style="left:${x}px;top:${y}px;width:${lado}px;height:${lado}px;background:${RED}"></div>
  <img src="${PECA}" class="abs" style="left:${x + dx}px;top:${y + dy}px;width:${w}px;filter:drop-shadow(0 16px 26px rgba(0,0,0,.45))">`;
const desktop = `<div style="position:relative;width:1920px;height:720px;overflow:hidden">
  ${cena(1110, 50, 620, 780, -80, -10)}
  <div class="abs wide" style="left:92px;top:73px;font-size:19px">Lançamento <span style="color:${RED}">✦</span> New Luxury</div>
  <div class="abs t" style="left:86px;top:146px;font-size:150px">O novo luxo<br>é <span class="box">quadrado.</span></div>
  <div class="abs note" style="left:92px;top:500px;font-size:27px">Corte boxy: ombro caído, caimento reto.<br>Algodão penteado, 220 g/m².</div>
  <div class="abs" style="left:92px;top:634px"><span class="wide cta" style="font-size:22px">Ver a camiseta →</span></div>
</div>`;
const mobile = `<div style="position:relative;width:1080px;height:1350px;overflow:hidden">
  ${cena(205, 628, 670, 850, -90, -14)}
  <div class="abs wide" style="left:70px;top:62px;font-size:28px">Lançamento <span style="color:${RED}">✦</span> New Luxury</div>
  <div class="abs t" style="left:62px;top:122px;font-size:158px">O novo luxo<br>é <span class="box">quadrado.</span></div>
  <div class="abs note" style="left:70px;top:478px;font-size:33px">Corte boxy: ombro caído, caimento reto.</div>
  <div class="abs" style="left:70px;top:546px"><span class="wide cta" style="font-size:28px">Ver a camiseta →</span></div>
</div>`;
(async () => {
  const b = await chromium.launch();
  for (const [n, h, w, he] of [['desktop', desktop, 1920, 720], ['mobile', mobile, 1080, 1350]]) {
    const p = await b.newPage({ viewport: { width: w, height: he } });
    await p.setContent(`<style>${CSS}</style>${h}`);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${R}public/banners/hero-5-new-luxury-${n}.jpg`, type: 'jpeg', quality: 90 });
  }
  await b.close();
})();
