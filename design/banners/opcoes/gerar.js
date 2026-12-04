// Opções de banner do hero da home (3 conceitos x desktop/mobile). HTML + Playwright, só fotos reais da loja.
// Hero: imagem cheia, sem texto por cima (o componente só desenha os pontinhos do carrossel embaixo, no centro).
// Desktop 1920x720 (aspect 16/6), mobile 1080x1350 (aspect 4/5). Uso: node design/banners/opcoes/gerar.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const R = '/home/user/pod/';
const OUT = path.join(R, 'design/banners/opcoes');
const f = (p) => 'file://' + path.join(R, p);
const FONT = `@font-face{font-family:Archivo;src:url(${f('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Inter;src:url(${f('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}body{-webkit-font-smoothing:antialiased}`;

const RED = '#C4252F', BLUE = '#1F3D9C', CREAM = '#F1E9D8', INK = '#111111', BLACK = '#0d0d0d';
const LOGO = f('public/brand/lento-logo.svg');
const LOGO_CREAM = f('public/brand/lento-logo-cream.svg');
const E01_OFF = f('public/products/modelos/v4/e01-classic-off-white-modelo-costas.webp');
const E01_PRETO = f('public/products/modelos/v4/e01-suedine-preto-modelo-costas.webp');
const MANGA = f('public/products/modelos/v3/manga-rosa-brasiliano-b-costas.webp');
const TX = (c) => f(`public/products/piloto/v3/e01-texture-${c}-1-costas.webp`);
const CORES = [['azul', 'Azul Mediterrâneo'], ['chumbo', 'Chumbo Cassino'], ['preto', 'Preto'], ['bege', 'Bege Costeiro']];

const wide = (size, weight = 800, track = '.22em') =>
  `font-family:Archivo;font-stretch:125%;font-weight:${weight};letter-spacing:${track};text-transform:uppercase;font-size:${size}px`;
const inter = (size, weight = 400) => `font-family:Inter;font-weight:${weight};font-size:${size}px`;
const rule = (c, o = 1) => `height:1px;background:${c};opacity:${o}`;

// ---------- 1. Última chamada (Black Lento) ----------
const black = {
  desktop: `<div style="display:flex;width:1920px;height:720px;background:${BLACK};color:${CREAM}">
    <div style="flex:1;padding:72px 96px 76px 110px;display:flex;flex-direction:column">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <img src="${LOGO_CREAM}" style="width:150px">
        <div style="${wide(15, 700)};opacity:.75">Black Lento · Edição final</div>
      </div>
      <div style="${rule(CREAM, .35)};margin-top:30px"></div>
      <div style="display:flex;justify-content:space-between;margin-top:14px;${wide(14, 700)}">
        <span style="color:${RED}">Última chamada</span><span style="opacity:.75">Termina 07/12</span>
      </div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center">
        <div style="${wide(122, 800, '.01em')};line-height:.9;white-space:nowrap">20% off</div>
        <div style="${wide(42, 800, '.14em')};color:${RED};margin-top:22px">no Pix</div>
      </div>
      <div style="${rule(CREAM, .35)}"></div>
      <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-top:22px">
        <div style="${inter(22)};opacity:.85">Frete grátis a partir de 2 camisetas.</div>
        <div style="${wide(16, 800)};border-bottom:2px solid ${CREAM};padding-bottom:6px">Ver a coleção →</div>
      </div>
    </div>
    <div style="width:900px;display:flex;gap:4px">
      <div style="flex:1;background:url(${E01_OFF}) center 40%/cover"></div>
      <div style="flex:1;background:url(${E01_PRETO}) center 40%/cover"></div>
    </div></div>`,
  mobile: `<div style="width:1080px;height:1350px;background:${BLACK};color:${CREAM};display:flex;flex-direction:column">
    <div style="height:700px;display:flex;gap:4px">
      <div style="flex:1;background:url(${E01_OFF}) center 38%/cover"></div>
      <div style="flex:1;background:url(${E01_PRETO}) center 38%/cover"></div>
    </div>
    <div style="flex:1;padding:48px 72px 96px;display:flex;flex-direction:column">
      <div style="display:flex;justify-content:space-between;${wide(22, 700)}">
        <span style="color:${RED}">Última chamada</span><span style="opacity:.75">Termina 07/12</span>
      </div>
      <div style="${rule(CREAM, .35)};margin-top:18px"></div>
      <div style="flex:1;display:flex;align-items:center;justify-content:space-between">
        <div>
          <div style="${wide(150, 800, '.01em')};line-height:.9">20% off</div>
          <div style="${wide(46, 800, '.14em')};color:${RED};margin-top:16px">no Pix</div>
        </div>
      </div>
      <div style="${rule(CREAM, .35)}"></div>
      <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-top:24px">
        <div style="${inter(28)};opacity:.85;line-height:1.3">Frete grátis a partir<br>de 2 camisetas.</div>
        <img src="${LOGO_CREAM}" style="width:170px">
      </div>
    </div></div>`,
};

// ---------- 2. Lançamento E01 Texture, 4 cores ----------
const PAPER = '#F4EFE6';
const tee = (c, nome, i, size) => `<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end">
    <div style="height:470px;margin-bottom:22px;background:url(${TX(c)}) center calc(100% + 64px)/${size} no-repeat;mix-blend-mode:multiply"></div>
    <div style="${rule(INK, .25)}"></div>
    <div style="display:flex;gap:12px;padding-top:12px;${wide(13, 700, '.16em')};color:${INK}"><span style="color:${RED}">0${i + 1}</span><span>${nome}</span></div></div>`;
const tee2 = (c, nome, i) => `<div style="display:flex;flex-direction:column">
    <div style="flex:1;background:url(${TX(c)}) center calc(100% + 80px)/100% no-repeat;mix-blend-mode:multiply"></div>
    <div style="${rule(INK, .25)}"></div>
    <div style="display:flex;gap:14px;padding-top:14px;${wide(19, 700, '.14em')};color:${INK}"><span style="color:${RED}">0${i + 1}</span><span>${nome}</span></div></div>`;
const texture = {
  desktop: `<div style="display:flex;width:1920px;height:720px;background:${PAPER};color:${INK}">
    <div style="width:600px;padding:72px 0 76px 110px;display:flex;flex-direction:column">
      <img src="${LOGO}" style="width:150px">
      <div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;padding-bottom:52px">
        <div style="${wide(15, 700)};color:${BLUE}">Lançamento</div>
        <div style="${wide(68, 800, '.02em')};line-height:.95;margin-top:18px">E01<br>Texture</div>
        <div style="${inter(21)};color:#444;margin-top:22px;line-height:1.45">Quatro cores. Malha Texture<br>300 g/m², 100% algodão.</div>
      </div>
      <div style="align-self:flex-start;${wide(16, 800)};border-bottom:2px solid ${INK};padding-bottom:6px">Conhecer as cores →</div>
    </div>
    <div style="flex:1;display:flex;gap:18px;padding:72px 110px 76px 30px">
      ${CORES.map(([c, n], i) => tee(c, n, i, '104%')).join('')}
    </div></div>`,
  mobile: `<div style="width:1080px;height:1350px;background:${PAPER};color:${INK};display:flex;flex-direction:column;padding:64px 64px 110px">
    <div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div>
        <div style="${wide(20, 700)};color:${BLUE}">Lançamento</div>
        <div style="${wide(74, 800, '.02em')};line-height:.95;margin-top:14px">E01 Texture</div>
        <div style="${inter(27)};color:#444;margin-top:16px">Quatro cores. Malha 300 g/m².</div>
      </div>
      <img src="${LOGO}" style="width:150px;margin-top:4px">
    </div>
    <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:30px 36px;margin-top:40px">
      ${CORES.map(([c, n], i) => tee2(c, n, i)).join('')}
    </div></div>`,
};

// ---------- 3. Clube: Members only ----------
const clube = {
  desktop: `<div style="position:relative;width:1920px;height:720px;background:${CREAM};color:${INK}">
    <div style="position:absolute;left:110px;top:72px;bottom:76px;width:1100px;display:flex;flex-direction:column">
      <div style="${wide(14, 700)};color:${BLUE}">Lento Social Club · Est. 2026 · Brasil</div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center">
        <img src="${LOGO}" style="width:250px;margin-left:-6px">
        <div style="${wide(60, 800, '.06em')};line-height:1.1;margin-top:34px;white-space:nowrap">Members only.<br><span style="color:${RED}">Dress code: none.</span></div>
      </div>
      <div style="display:flex;gap:48px;align-items:flex-end">
        <div style="${inter(20)};color:#444;font-style:italic">Arrive late, leave later.</div>
        <div style="${wide(16, 800)};border-bottom:2px solid ${INK};padding-bottom:6px">Entrar no clube →</div>
      </div>
    </div>
    <div style="position:absolute;right:110px;top:56px;width:470px;height:560px;background:url(${MANGA}) center 34%/cover"></div>
    <div style="position:absolute;right:110px;top:630px;width:470px;display:flex;justify-content:space-between;${wide(12, 700, '.16em')};color:#555">
      <span>Manga Rosa</span><span>Coleção Brasiliano</span></div>
  </div>`,
  mobile: `<div style="width:1080px;height:1350px;background:${CREAM};color:${INK};display:flex;flex-direction:column;padding:64px 80px 120px">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <img src="${LOGO}" style="width:190px">
      <div style="${wide(17, 700)};color:${BLUE};text-align:right;line-height:1.6">Est. 2026<br>Brasil</div>
    </div>
    <div style="margin-top:44px;height:720px;background:url(${MANGA}) center 30%/cover"></div>
    <div style="display:flex;justify-content:space-between;margin-top:14px;${wide(15, 700, '.16em')};color:#555">
      <span>Manga Rosa</span><span>Coleção Brasiliano</span></div>
    <div style="flex:1;display:flex;flex-direction:column;justify-content:center">
      <div style="${wide(60, 800, '.05em')};line-height:1.1">Members only.<br><span style="color:${RED}">Dress code: none.</span></div>
      <div style="${inter(28)};color:#444;font-style:italic;margin-top:22px">Arrive late, leave later.</div>
    </div>
  </div>`,
};

const sets = { '1-black': black, '2-texture': texture, '3-clube': clube };
const only = process.argv[2];

(async () => {
  const b = await chromium.launch();
  for (const [name, s] of Object.entries(sets)) {
    if (only && !name.startsWith(only)) continue;
    for (const [v, body] of Object.entries(s)) {
      const [w, h] = v === 'desktop' ? [1920, 720] : [1080, 1350];
      const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      const t = path.join(OUT, `.tmp-${name}-${v}.html`);
      fs.writeFileSync(t, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body>${body}</body></html>`);
      await p.goto('file://' + t, { waitUntil: 'load' });
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(250);
      await p.screenshot({ path: path.join(OUT, `${name}-${v}.jpg`), type: 'jpeg', quality: 90 });
      fs.unlinkSync(t);
      await p.close();
    }
  }
  // Folha de contato: desktop em cima, mobile embaixo de cada conceito
  if (!only) {
    const names = Object.keys(sets);
    const cell = (n) => `<div style="display:flex;flex-direction:column;gap:14px;width:600px">
      <div style="${wide(20, 800)};color:${CREAM}">${n.replace('-', ' · ')}</div>
      <img src="${n}-desktop.jpg" style="width:600px">
      <img src="${n}-mobile.jpg" style="width:360px">
      <div style="${inter(14)};color:#aaa">desktop 1920×720 · mobile 1080×1350</div></div>`;
    const p = await b.newPage({ viewport: { width: 2000, height: 900 }, deviceScaleFactor: 1 });
    const t = path.join(OUT, '.tmp-folha.html');
    fs.writeFileSync(t, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body style="background:#1a1a1a;padding:50px;display:flex;gap:50px;width:2000px">${names.map(cell).join('')}</body></html>`);
    await p.goto('file://' + t, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(OUT, 'folha.jpg'), type: 'jpeg', quality: 88, fullPage: true });
    fs.unlinkSync(t);
  }
  await b.close();
})();
