// Criativos do 1º anúncio (Meta): HTML + Playwright, usando as fotos já compostas (sem gerar imagem nova).
const { chromium } = require('playwright');
const path = require('path');
const R = '/home/user/pod/';
const f = (p) => 'file://' + path.join(R, p);
const FONT = `@font-face{font-family:Archivo;src:url(${f('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Inter;src:url(${f('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}body{background:#111}`;
const LOGO_CREAM = f('design/ads/logo-creme.svg');
const FLAT = require('./fotos-planas.json');
const M = (n) => f(`public/products/modelos/v2/${n}`);
const P = (n) => n.startsWith('torra-lenta') ? M(n + '-modelo-2-detalhe.webp') : f('public/' + FLAT[n]);
const LOUNGE = f('design/modelos/out/ed-lounge-e01-frente.png');
const wide = 'font-family:Archivo;font-stretch:125%;font-weight:800;letter-spacing:.18em;text-transform:uppercase';

const pages = {
  // 1) Feed 4:5: lounge (campanha) + assinatura
  'feed-4x5-lounge': [1080, 1350, `<div style="position:relative;width:1080px;height:1350px;overflow:hidden;background:url(${LOUNGE}) center 38%/cover">
    <div style="position:absolute;inset:auto 0 0 0;height:420px;background:linear-gradient(transparent,rgba(30,18,10,.72))"></div>
    <img src="${LOGO_CREAM}" style="position:absolute;left:64px;top:60px;width:260px;filter:drop-shadow(0 2px 8px rgba(0,0,0,.25))">
    <div style="position:absolute;left:64px;bottom:96px;color:#f1e9d8;font-family:Archivo;font-weight:700;font-size:64px;line-height:1.02;letter-spacing:-.01em">Arrive late.<br>Leave later.</div>
    <div style="position:absolute;left:66px;bottom:52px;color:#f1e9d8;opacity:.85;${wide};font-size:20px">Lento Social Club · Drop 001</div></div>`],
  // 2) Feed 4:5: grade 2x2 com 4 estampas no corpo
  'feed-4x5-grade': [1080, 1350, `<div style="width:1080px;height:1350px;background:#f1e9d8;padding:28px;display:grid;grid-template-rows:1fr 120px 1fr;gap:16px">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      <div style="background:url(${P('e02-run-club-off-white')}) center/contain no-repeat #fff"></div>
      <div style="background:url(${P('caramelo-off-white')}) center/contain no-repeat #fff"></div></div>
    <div style="display:flex;align-items:center;justify-content:space-between;padding:0 12px">
      <img src="${f('public/brand/lento-logo.svg')}" style="width:250px">
      <div style="text-align:right;color:#111"><div style="${wide};font-size:22px">Drop 001</div><div style="font-family:Inter;font-size:22px;margin-top:6px;color:#444">Oversized · estampa nas costas</div></div></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      <div style="background:url(${P('torra-lenta-azul-marinho')}) center/cover"></div>
      <div style="background:url(${P('manga-rosa-botanica-off-white')}) center/contain no-repeat #fff"></div></div></div>`],
  // 3) Stories/Reels 9:16: capa de corpo inteiro
  'story-9x16-torra-lenta': [1080, 1920, `<div style="position:relative;width:1080px;height:1920px;background:url(${M('torra-lenta-azul-marinho-modelo-1.webp')}) center 30%/cover">
    <img src="${f('public/brand/lento-logo.svg')}" style="position:absolute;left:72px;top:262px;width:230px"></div>`],
};
// 4) Carrossel 1:1: detalhe de cada estampa (sem texto) + cartão de abertura
const cards = ['e01-classic-off-white','e02-run-club-preta','torra-lenta-azul-marinho','caramelo-off-white','manga-rosa-brasiliano-branca','e07-chess-dept-preta','e03-nothing-to-prove-off-white','manga-rosa-botanica-off-white','e01-suedine-verde-militar','e02-run-club-off-white'];
pages['carrossel-00-abertura'] = [1080, 1080, `<div style="position:relative;width:1080px;height:1080px;background:#c4252f;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px">
  <img src="${LOGO_CREAM}" style="width:560px"><div style="color:#f1e9d8;${wide};font-size:26px">Members only · Drop 001</div>
  <div style="position:absolute;bottom:56px;color:#f1e9d8;font-family:Inter;font-size:24px;opacity:.9">Arraste para ver as estampas →</div></div>`];
cards.forEach((n, i) => { pages[`carrossel-${String(i + 1).padStart(2, '0')}-${n}`] = [1080, 1080, `<div style="width:1080px;height:1080px;background:url(${P(n)}) center/${n.startsWith('torra') ? 'cover' : 'contain'} no-repeat #fff"></div>`]; });

(async () => {
  const b = await chromium.launch();
  for (const [name, [w, h, body]] of Object.entries(pages)) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const tmp = path.join(__dirname, '.tmp-' + name + '.html');
    require('fs').writeFileSync(tmp, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body>${body}</body></html>`);
    await p.goto('file://' + tmp, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(__dirname, 'v1', name + '.jpg'), type: 'jpeg', quality: 92 });
    await p.close();
    require('fs').unlinkSync(tmp);
  }
  await b.close();
})();
