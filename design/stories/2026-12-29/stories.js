// Stories 9:16 em PNG, 2160x3840 (o dobro do Instagram), dos lançamentos e do desconto (29/12/2026), no estilo dos banners da home.
// Uso: python3 design/stories/2026-12-29/pecas.py; NODE_PATH=$(npm root -g) node design/stories/2026-12-29/stories.js [um só: 2-new-luxury]
// Área segura: nada importante acima de y=250 nem abaixo de y=1680. Entre y=1530 e y=1670 fica livre para a figurinha de link.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '../../..') + '/', P = 'design/stories/2026-12-29/pecas/', V4 = 'design/banners/v4/pecas/', F = 'design/banners/v5/fontes/';
const b64 = (p, t = 'image/png') => `data:${t};base64,${fs.readFileSync(R + p).toString('base64')}`;
const CREAM = '#F1E9D8', GOLD = '#D9B36C', YEL = '#F4C93B';
const CSS = `@font-face{font-family:Archivo;src:url(${b64('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', 'font/woff2')});font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Playfair;src:url(${b64(F + 'playfair-latin-standard-normal.woff2', 'font/woff2')});font-weight:300 900;font-stretch:87.5% 112.5%}
@font-face{font-family:Garamond;src:url(${b64(F + 'eb-garamond-latin-500-normal.woff2', 'font/woff2')})}
@font-face{font-family:DM;src:url(${b64('design/tools/node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2', 'font/woff2')})}
*{margin:0;padding:0;box-sizing:border-box}body{-webkit-font-smoothing:antialiased}
.s{position:relative;width:1080px;height:1920px;overflow:hidden}.abs{position:absolute}
.wide{font-family:Archivo;font-stretch:125%;font-weight:800;letter-spacing:.13em;text-transform:uppercase;white-space:nowrap}
.pf{font-family:Playfair;font-weight:560;font-stretch:87.5%;font-variation-settings:'opsz' 48;letter-spacing:-.022em;line-height:.93;white-space:nowrap}
.gm{font-family:Garamond;letter-spacing:-.022em;line-height:.95;white-space:nowrap}.dm{font-family:DM;letter-spacing:-.018em;line-height:.93;white-space:nowrap}
.pct{font-family:Archivo;font-stretch:62%;font-weight:800;line-height:.86;white-space:nowrap}
.camisa{position:absolute;filter:drop-shadow(0 26px 34px rgba(0,0,0,.38))}.fundo{position:absolute}`;
// '' = logo da marca; uma cor = logo numa tinta só (o vermelho some nos fundos escuros)
const LOGO = (c) => { const u = b64('public/brand/lento-logo.svg', 'image/svg+xml'); return c ? `<div class="abs" style="left:440px;top:1722px;width:200px;height:96px;background:${c};-webkit-mask:url(${u}) center/contain no-repeat"></div>` : `<img class="abs" src="${u}" style="left:440px;top:1722px;width:200px;height:96px;object-fit:contain">`; };
const estrela = (c) => `<svg viewBox="-10 -10 20 20" style="width:.42em;height:.42em;vertical-align:.34em;margin-left:.02em">${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M0 0C3.4 -3 3 -7 0 -10C-3 -7 -3.4 -3 0 0Z" transform="rotate(${a})" fill="${c}"/>`).join('')}</svg>`;
const lanca = ({ bg, cor, dest, topo, titulo, fonte, tam, peca, x, y, w, nota, preco, fundo = '', extra = '', logo }) => `<div class="s" style="background:${bg};color:${cor}">${fundo}
  <div class="abs wide" style="left:72px;top:262px;font-size:29px">Lançamento <span style="color:${dest}">✦</span> ${topo}</div>
  <div class="abs ${fonte}" style="left:64px;top:318px;font-size:${tam}px">${titulo}</div>
  <img class="camisa" src="${b64(P + peca + '.png')}" style="left:${x}px;top:${y}px;width:${w}px">${extra}
  <div class="abs" style="left:72px;top:1428px;width:936px;display:flex;justify-content:space-between;align-items:flex-end"><span class="gm" style="font-size:40px;line-height:1.15;letter-spacing:0">${nota}</span><span style="text-align:right"><span class="pct" style="font-size:78px;color:${dest}">${preco}</span></span></div>
  ${LOGO(logo)}</div>`;
const marca = (px, py, lx, ly, nome, st) => `<svg class="abs" style="left:0;top:0;width:1080px;height:1920px"><line x1="${px}" y1="${py}" x2="${lx}" y2="${ly}" stroke="${GOLD}" stroke-width="2.4"/><circle cx="${px}" cy="${py}" r="8" fill="${GOLD}"/></svg><div class="abs wide" style="${st};color:${GOLD};font-size:23px;letter-spacing:.08em;line-height:1.2">${nome}</div>`;
const rot = (cx, y, pct, nome, s, c = CREAM) => `<div class="abs" style="left:${cx - 300}px;top:${y}px;width:600px;text-align:center;color:${c}"><div class="wide" style="font-size:30px;letter-spacing:.06em;color:${CREAM};margin-bottom:12px">${nome}</div><div class="pct" style="font-size:${s}px">${pct}<span style="font-size:.36em;margin-left:.16em">OFF</span></div></div>`;
const S = {
  '1-desconto': `<div class="s" style="background:#C4252F;color:${CREAM}">
    <div class="abs wide" style="left:72px;top:262px;font-size:31px;line-height:1.25">Desconto progressivo<br><span style="color:${YEL}">Só até 31/12, 23h59</span></div>
    <div class="abs dm" style="left:62px;top:350px;font-size:170px">A única<br>pressa<br>do ano.</div>
    <img class="camisa" src="${b64(V4 + 'manga-rosa.png')}" style="left:-66px;top:1136px;width:470px"><img class="camisa" src="${b64(V4 + 'torra-lenta.png')}" style="left:236px;top:1050px;width:510px"><img class="camisa" src="${b64(V4 + 'running-late.png')}" style="left:584px;top:930px;width:566px">
    ${rot(172, 980, '15%', '2 peças', 122)}${rot(494, 878, '20%', '3 peças', 136)}${rot(866, 712, '25%', '4 ou mais', 176, YEL)}
    <img class="abs" src="${b64(V4 + 'ecobag.png')}" style="left:800px;top:352px;width:178px;transform:rotate(5deg);filter:drop-shadow(0 12px 18px rgba(60,0,6,.4))">
    <div class="abs wide" style="left:600px;top:556px;background:${YEL};color:#0D0D0D;padding:14px 20px;transform:rotate(-4deg);font-size:27px;letter-spacing:.03em;line-height:1.18;box-shadow:0 8px 18px rgba(60,0,6,.4)">+ Ecobag de brinde<div style="font-size:.86em">a partir de 3 peças</div></div>
    ${LOGO(CREAM)}</div>`,
  '2-new-luxury': lanca({ bg: 'radial-gradient(circle at 56% 52%,#7A1626 0,#5A0E1B 48%,#430912 100%)', cor: CREAM, dest: GOLD, topo: 'Corte boxy', fonte: 'pf', tam: 168, titulo: `O novo luxo<br>tem <span style="color:${GOLD}">corte boxy.</span>`, peca: 'new-luxury', x: 118, y: 694, w: 844, logo: CREAM,
    fundo: `<img class="fundo" src="${b64(P + 'recado.png')}" style="left:60px;top:120px;width:1080px;transform:rotate(-6deg);opacity:.13;filter:brightness(0) sepia(1) saturate(20) hue-rotate(-50deg) brightness(2.2)">`,
    extra: marca(266, 794, 176, 778, 'Ombro<br>caído', 'right:912px;top:764px;text-align:right') + marca(802, 1262, 862, 1262, 'Caimento<br>reto', 'left:874px;top:1248px'),
    nota: 'Camiseta New Luxury.<br>Algodão penteado, 220 g/m².', preco: 'R$ 219,90' }),
  '3-fck-the-pace': lanca({ bg: '#1D4796', cor: CREAM, dest: '#F2643C', topo: 'Linha 300G', fonte: 'pf', tam: 160, titulo: `Ninguém<br>perguntou<br>o pace.${estrela('#F2643C')}`, peca: 'pace', x: 176, y: 772, w: 728, logo: CREAM,
    fundo: `<img class="fundo" src="${b64(P + 'pace-arte.png')}" style="left:-260px;top:150px;width:1640px;opacity:.07">`,
    nota: 'Camiseta F*CK THE PACE.<br>Malhão 100% algodão, 300 g/m².', preco: 'R$ 219,90' }),
  '4-lucky': lanca({ bg: YEL, cor: '#1D4796', dest: '#C4252F', topo: 'Linha 300G', fonte: 'gm', tam: 190, titulo: 'I’m not rich,<br>just lucky.', peca: 'lucky', x: 132, y: 704, w: 816, logo: '',
    nota: 'Camiseta Lucky.<br>Malhão 100% algodão, 300 g/m².', preco: 'R$ 219,90' }),
  '5-e08': lanca({ bg: '#A9CBEC', cor: '#3B241D', dest: '#C4252F', topo: 'E08', fonte: 'pf', tam: 236, titulo: 'Deixa<br>tocar.', peca: 'e08', x: 180, y: 744, w: 720, logo: '',
    fundo: `<svg class="fundo" viewBox="0 0 1080 1920" style="left:0;top:0;width:1080px;height:1920px"><g fill="none" stroke="#3B241D" stroke-width="16" opacity=".09">${Array.from({ length: 9 }, (_, i) => `<circle cx="830" cy="560" r="${90 + i * 105}"/>`).join('')}</g></svg>`,
    nota: 'Camiseta E08.<br>Suedine 220 g/m², toque macio.', preco: 'R$ 139,90' }),
};
(async () => {
  const b = await chromium.launch(), out = __dirname + '/prontos'; fs.mkdirSync(out, { recursive: true });
  await Promise.all(Object.entries(S).filter(([n]) => !process.argv[2] || n === process.argv[2]).map(async ([n, h]) => {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 2 });
    await p.setContent(`<style>${CSS}</style>${h}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
    await p.screenshot({ path: `${out}/story-${n}.png` });
  }));
  await b.close();
})();
