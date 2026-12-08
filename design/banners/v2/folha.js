// Folha com 4 banners prontos (1920x720 cada), um abaixo do outro, separados por 24px, para recortar.
// Uso: node design/banners/v2/folha.js  → design/banners/v2/folha-banners.png + banner-1..4.png
const { chromium } = require('playwright');
const path = require('path');
const R = '/home/user/pod/';
const OUT = path.join(R, 'design/banners/v2');
const f = (p) => 'file://' + path.join(R, p);
const FONT = `@font-face{font-family:Archivo;src:url(${f('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Inter;src:url(${f('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}body{-webkit-font-smoothing:antialiased}`;
const RED = '#C4252F', BLUE = '#1F3D9C', CREAM = '#F1E9D8', BLACK = '#0d0d0d';
const LOGO = f('public/brand/lento-logo.svg'), LOGO_CREAM = f('public/brand/lento-logo-cream.svg');
const BASE = f('design/banners/v2/base-run-club.png');
const E02 = f('public/products/c02/v1/camiseta-e02-run-club-off-white-off-white-1-costas.webp');
const SAB = (c) => f(`public/products/sab/sab-classic-${c}-1-costas.webp`);
const wide = (s, w = 800, t = '.18em') => `font-family:Archivo;font-stretch:125%;font-weight:${w};letter-spacing:${t};text-transform:uppercase;font-size:${s}px`;
const cond = (s, w = 800) => `font-family:Archivo;font-stretch:62%;font-weight:${w};text-transform:uppercase;font-size:${s}px;line-height:.9;letter-spacing:-.005em`;
const inter = (s, w = 400) => `font-family:Inter;font-weight:${w};font-size:${s}px`;
const cta = (txt, c) => `<div style="display:inline-block;${wide(17, 800)};color:${c};border-bottom:2px solid ${c};padding-bottom:6px">${txt} →</div>`;
const photo = () => `<div style="flex:0 0 1180px;background:url('${BASE}') -1105px -14px/2285px auto no-repeat"></div>`;

const banners = [
  // 1. Black prorrogada — urgência
  `<div style="display:flex;width:1920px;height:720px;background:${BLACK};color:${CREAM}">
    <div style="flex:1;padding:70px 80px 70px 100px;display:flex;flex-direction:column">
      <div style="display:flex;justify-content:space-between;align-items:center"><img src="${LOGO_CREAM}" style="width:150px"><span style="${wide(14, 700)};color:${RED}">● Última chamada</span></div>
      <div style="margin-top:auto">
        <div style="${wide(18, 700)};opacity:.8">Black Lento · prorrogada</div>
        <div style="${cond(170)};margin-top:18px">20% OFF</div>
        <div style="${cond(170)};color:${RED}">no Pix</div>
        <div style="${inter(26, 500)};margin-top:26px;opacity:.9">Termina quinta, 10/12. Frete grátis pra todo o Brasil.</div>
      </div>
      <div style="margin-top:34px">${cta('Garantir a minha', CREAM)}</div>
    </div>${photo('right 30%')}</div>`,
  // 2. Leve 2 — ticket médio
  `<div style="display:flex;width:1920px;height:720px;background:${CREAM};color:${BLACK}">
    <div style="flex:1;padding:70px 80px 70px 100px;display:flex;flex-direction:column">
      <div style="display:flex;justify-content:space-between;align-items:center"><img src="${LOGO}" style="width:150px"><span style="${wide(14, 700)};color:${BLUE}">Members only</span></div>
      <div style="margin-top:auto">
        <div style="${cond(200)}">Leve 2.</div>
        <div style="${cond(78)};color:${RED};margin-top:10px;white-space:nowrap">A 2ª sai com 30% OFF</div>
        <div style="${inter(26, 500)};margin-top:26px">Uma pra você, outra pro seu parceiro de corrida.<br>Frete grátis pra todo o Brasil.</div>
      </div>
      <div style="margin-top:34px">${cta('Montar meu kit', BLACK)}</div>
    </div>${photo('right 30%')}</div>`,
  // 3. Lançamento Plano de Sábado — produto novo + humor
  `<div style="display:flex;width:1920px;height:720px;background:#1a1a1a;color:${CREAM}">
    <div style="flex:1;padding:70px 80px 70px 100px;display:flex;flex-direction:column">
      <div style="display:flex;justify-content:space-between;align-items:center"><img src="${LOGO_CREAM}" style="width:150px"><span style="${wide(14, 700)};color:#E07A3F">Novo · Lento Run Club</span></div>
      <div style="margin-top:auto">
        <div style="${cond(100)};white-space:nowrap">O plano era 6:30.</div>
        <div style="${cond(100)};color:#E07A3F;margin-top:8px;white-space:nowrap">Saímos 8:50.</div>
        <div style="${inter(26, 500)};margin-top:28px;opacity:.9">Plano de Sábado · corrida leve, café sem pressa.<br>4 cores. Oversized Classic.</div>
      </div>
      <div style="margin-top:34px">${cta('Ver a estampa', CREAM)}</div>
    </div>
    <div style="flex:0 0 1180px;display:flex;gap:0;background:#ece6da">
      ${['off-laranja', 'preta', 'off-verde'].map((c) => `<div style="flex:1;background:url('${SAB(c)}') center 42%/118% no-repeat"></div>`).join('')}
    </div></div>`,
  // 4. Run Club / confiança — marca + garantias
  `<div style="display:flex;width:1920px;height:720px;background:${CREAM};color:${BLACK}">
    <div style="flex:0 0 700px;background:#efe9dc url('${E02}') center 40%/115% no-repeat"></div>
    <div style="flex:1;padding:70px 100px 70px 90px;display:flex;flex-direction:column">
      <div style="display:flex;justify-content:space-between;align-items:center"><span style="${wide(14, 700)};color:${RED}">Depto. de atletismo</span><img src="${LOGO}" style="width:150px"></div>
      <div style="margin-top:auto">
        <div style="${cond(150)};color:${BLUE}">Run Club.</div>
        <div style="${cond(150)}">Pace: dá pra conversar.</div>
        <div style="display:flex;gap:44px;margin-top:34px;${wide(15, 700)}">
          <span>Frete grátis</span><span style="color:${RED}">✦</span><span>Troca grátis</span><span style="color:${RED}">✦</span><span>3x sem juros</span></div>
      </div>
      <div style="margin-top:34px">${cta('Entrar pro clube', BLACK)}</div>
    </div></div>`,
];

(async () => {
  const fs = require('fs'); const tmp = path.join(OUT, '_tmp.html');
  const load = async (pg, html) => { fs.writeFileSync(tmp, `<!doctype html><meta charset=utf-8><style>${FONT}</style>${html}`); await pg.goto('file://' + tmp); };
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 720 } });
  for (let i = 0; i < banners.length; i++) {
    await load(p, banners[i]);
    await p.waitForLoadState('networkidle');
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(OUT, `banner-${i + 1}.png`) });
  }
  const gap = 24, H = banners.length * 720 + (banners.length - 1) * gap;
  await p.setViewportSize({ width: 1920, height: H });
  await load(p, `<div style="background:#fff;display:flex;flex-direction:column;gap:${gap}px">${banners.join('')}</div>`);
  await p.waitForLoadState('networkidle');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(600);
  await p.screenshot({ path: path.join(OUT, 'folha-banners.png'), fullPage: true });
  await b.close(); fs.unlinkSync(tmp);
})();
