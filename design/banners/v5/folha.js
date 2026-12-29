// Banner de lançamento da New Luxury (corte boxy), v2 de 29/12/2026: 1920x720 e 1080x1350. Mesma letra dos banners da Lucky e da
// F*CK THE PACE (Playfair condensada e EB Garamond, OFL, em fontes/), vinho com dourado e as marcas do corte apontadas na peça.
// Uso: python3 design/banners/v5/peca.py; NODE_PATH=$(npm root -g) node design/banners/v5/folha.js → public/banners/hero-5-new-luxury-v2-{desktop,mobile}.jpg
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '../../..') + '/';
const b64 = (p, t) => `data:${t};base64,${fs.readFileSync(R + p).toString('base64')}`;
const V = 'design/banners/v5/';
const PECA = b64(V + 'pecas/costas-off.png', 'image/png'), RECADO = b64(V + 'pecas/recado.png', 'image/png');
const WINE = '#5A0E1B', CREAM = '#F1E9D8', GOLD = '#D9B36C';
const CSS = `@font-face{font-family:Archivo;src:url(${b64('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', 'font/woff2')});font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Playfair;src:url(${b64(V + 'fontes/playfair-latin-standard-normal.woff2', 'font/woff2')});font-weight:300 900;font-stretch:87.5% 112.5%}
@font-face{font-family:Garamond;src:url(${b64(V + 'fontes/eb-garamond-latin-500-normal.woff2', 'font/woff2')})}
*{margin:0;padding:0;box-sizing:border-box}body{-webkit-font-smoothing:antialiased;color:${CREAM}}
.cena{position:relative;overflow:hidden;background:radial-gradient(circle at 74% 46%,#7A1626 0,${WINE} 46%,#430912 100%)}
.wide{font-family:Archivo;font-stretch:125%;font-weight:700;letter-spacing:.14em;text-transform:uppercase}
.t{font-family:Playfair;font-weight:560;font-stretch:87.5%;font-variation-settings:'opsz' 48;letter-spacing:-.022em;line-height:.93;white-space:nowrap}
.g{font-family:Garamond;line-height:1.22}.abs{position:absolute}.ouro{color:${GOLD}}
.cta{display:inline-block;border-bottom:3px solid ${CREAM};padding-bottom:7px;font-weight:800}
.grao{position:absolute;inset:0;opacity:.10;mix-blend-mode:overlay;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='400' height='400' filter='url(%23n)'/%3E%3C/svg%3E")}
.recado{position:absolute;opacity:.13;filter:brightness(0) sepia(1) saturate(20) hue-rotate(-50deg) brightness(2.2)}
.canto{position:absolute;border:0 solid ${GOLD}}`;
const cantos = (x, y, l, t, e) => [[0, 0, `${e}px 0 0 ${e}px`], [l - t, 0, `${e}px ${e}px 0 0`], [0, l - t, `0 0 ${e}px ${e}px`], [l - t, l - t, `0 ${e}px ${e}px 0`]]
  .map(([a, b, w]) => `<div class="canto" style="left:${x + a}px;top:${y + b}px;width:${t}px;height:${t}px;border-width:${w}"></div>`).join('');
// marca do corte: ponto na peça, linha fina e nome
const marca = (px, py, lx, ly, nome, s, lado) => `<svg class="abs" style="left:0;top:0;width:100%;height:100%;overflow:visible"><line x1="${px}" y1="${py}" x2="${lx}" y2="${ly}" stroke="${GOLD}" stroke-width="${s / 11}"/><circle cx="${px}" cy="${py}" r="${s / 3.4}" fill="${GOLD}"/></svg>
  <div class="abs wide ouro" style="${lado === 'e' ? `right:calc(100% - ${lx - 8}px);text-align:right` : lado === 'c' ? `left:${lx}px;transform:translateX(-50%);text-align:center` : `left:${lx + 8}px`};top:${lado === 'c' ? ly + s * 0.4 : ly - s * 0.62}px;font-size:${s}px;letter-spacing:.08em;line-height:1.2;white-space:nowrap">${nome}</div>`;
const desktop = `<div class="cena" style="width:1920px;height:720px"><div class="grao"></div>
  <img class="recado" src="${RECADO}" style="left:380px;top:-60px;width:640px;transform:rotate(-6deg)">
  ${cantos(1092, 34, 652, 46, 2)}
  <img src="${PECA}" class="abs" style="left:1023px;top:36px;width:790px;filter:drop-shadow(0 22px 30px rgba(20,0,4,.55))">
  <div class="abs wide" style="left:92px;top:73px;font-size:19px">Lançamento <span class="ouro">✦</span> Corte boxy</div>
  <div class="abs t" style="left:86px;top:176px;font-size:156px">O novo luxo<br>tem <span class="ouro">corte boxy.</span></div>
  <div class="abs" style="left:92px;top:634px"><span class="wide cta" style="font-size:22px">Ver a camiseta →</span></div>
  <div class="abs g" style="left:92px;top:508px;font-size:29px"><span class="ouro">✦</span> Camiseta New Luxury, 2027.<br><span style="margin-left:29px">Algodão penteado, 220 g/m².</span></div>
  ${marca(1172, 128, 1012, 92, 'Ombro caído', 16, 'e')}
  ${marca(1664, 480, 1772, 480, 'Caimento<br>reto', 16, 'd')}
</div>`;
const mobile = `<div class="cena" style="width:1080px;height:1350px"><div class="grao"></div>
  <img class="recado" src="${RECADO}" style="left:330px;top:-40px;width:760px;transform:rotate(-6deg)">
  ${cantos(196, 566, 688, 54, 3)}
  <img src="${PECA}" class="abs" style="left:122px;top:570px;width:836px;filter:drop-shadow(0 22px 30px rgba(20,0,4,.55))">
  <div class="abs wide" style="left:70px;top:58px;font-size:28px">Lançamento <span class="ouro">✦</span> Corte boxy</div>
  <div class="abs t" style="left:62px;top:112px;font-size:166px">O novo luxo<br>tem <span class="ouro">corte boxy.</span></div>
  <div class="abs" style="left:70px;top:474px"><span class="wide cta" style="font-size:28px">Ver a camiseta →</span></div>
  <div class="abs g" style="left:560px;top:452px;font-size:33px"><span class="ouro">✦</span> Camiseta New Luxury.<br><span style="margin-left:33px">Algodão 220 g/m².</span></div>
  ${marca(268, 668, 176, 654, 'Ombro<br>caído', 23, 'e')}
  ${marca(800, 1120, 860, 1120, 'Caimento<br>reto', 24, 'd')}
</div>`;
(async () => {
  const b = await chromium.launch();
  for (const [n, h, w, he] of [['desktop', desktop, 1920, 720], ['mobile', mobile, 1080, 1350]]) {
    const p = await b.newPage({ viewport: { width: w, height: he } });
    await p.setContent(`<style>${CSS}</style>${h}`);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${R}public/banners/hero-5-new-luxury-v2-${n}.jpg`, type: 'jpeg', quality: 92 });
  }
  await b.close();
})();
