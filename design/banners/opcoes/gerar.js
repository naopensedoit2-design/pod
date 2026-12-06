// Banners do hero da home (conceitos x desktop/mobile). HTML + Playwright, só fotos reais da loja.
// Publicados em public/banners/: 1-black → hero-1-black-prorrogada-*, 4-leve2 → hero-1-leve2-* (o slide de cada fase
// vem de src/lib/promo.ts), 2-texture → hero-2-texture-*, 3-clube → hero-3-clube-*.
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

// ---------- 1. Última chamada (Black Lento, prorrogada até 10/12) ----------
const black = {
  desktop: `<div style="display:flex;width:1920px;height:720px;background:${BLACK};color:${CREAM}">
    <div style="flex:1;padding:72px 96px 76px 110px;display:flex;flex-direction:column">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <img src="${LOGO_CREAM}" style="width:150px">
        <div style="${wide(15, 700)};opacity:.75">Black Lento · Edição final</div>
      </div>
      <div style="${rule(CREAM, .35)};margin-top:30px"></div>
      <div style="display:flex;justify-content:space-between;margin-top:14px;${wide(14, 700)}">
        <span style="color:${RED}">Última chamada</span><span style="opacity:.75">Prorrogada · termina 10/12</span>
      </div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center">
        <div style="${wide(122, 800, '.01em')};line-height:.9;white-space:nowrap">20% off</div>
        <div style="${wide(42, 800, '.14em')};color:${RED};margin-top:22px">no Pix</div>
      </div>
      <div style="${rule(CREAM, .35)}"></div>
      <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-top:22px">
        <div style="${inter(22)};opacity:.85">Frete grátis pra todo o Brasil.</div>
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
        <span style="color:${RED}">Última chamada</span><span style="opacity:.75">Prorrogada · termina 10/12</span>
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
        <div style="${inter(28)};opacity:.85;line-height:1.3">Frete grátis pra<br>todo o Brasil.</div>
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

// ---------- 3. Clube: Members only (foto editorial E01 Texture Azul, estúdio branco) ----------
// A foto sangra no fundo (mesma cor do estúdio, bordas em degradê): sem moldura, muito respiro.
// Foto pré-escalada no sharp (lanczos3): desktop 0,62x (reduz), mobile 1,23x (amplia + leve sharpen), nunca > 1,6x.
const EDIT_SRC = path.join(R, 'design/modelos/texture/editorial-azul-costas.png');
const EDIT_D = path.join(OUT, '.tmp-editorial-desktop.png');
const EDIT_M = path.join(OUT, '.tmp-editorial-mobile.png');
const STUDIO = '#F0EEF0'; // cor do fundo do estúdio na foto
const fadeX = 'mask-image:linear-gradient(90deg,transparent 0,#000 14%,#000 86%,transparent 100%)';
const caption = (size, align = 'right') => `${wide(size, 700, '.18em')};color:#555;text-align:${align};line-height:1.9`;
const clube = {
  desktop: `<div style="position:relative;width:1920px;height:720px;background:${STUDIO};color:${INK};overflow:hidden">
    <div style="position:absolute;left:110px;top:72px;bottom:76px;width:1000px;display:flex;flex-direction:column">
      <div style="${wide(14, 700)};color:${BLUE}">Lento Social Club · Est. 2026 · Brasil</div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center">
        <img src="${LOGO}" style="width:230px;margin-left:-6px">
        <div style="${wide(56, 800, '.06em')};line-height:1.12;margin-top:34px;white-space:nowrap">Members only.<br><span style="color:${RED}">Dress code: none.</span></div>
      </div>
      <div style="display:flex;gap:48px;align-items:flex-end">
        <div style="${inter(20)};color:#444;font-style:italic">Arrive late, leave later.</div>
        <div style="${wide(16, 800)};border-bottom:2px solid ${INK};padding-bottom:6px">Entrar no clube →</div>
      </div>
    </div>
    <img src="file://${EDIT_D}" style="position:absolute;top:0;left:1250px;height:720px;${fadeX}">
    <div style="position:absolute;left:1110px;width:220px;bottom:76px">
      <div style="${rule(INK, .25)};margin-bottom:10px"></div>
      <div style="${caption(12, 'left')}">E01 Texture<br>Azul Mediterrâneo</div></div>
  </div>`,
  mobile: `<div style="position:relative;width:1080px;height:1350px;background:${STUDIO};color:${INK};overflow:hidden">
    <img src="file://${EDIT_M}" style="position:absolute;top:0;left:0;width:1080px;mask-image:linear-gradient(180deg,#000 0,#000 760px,transparent 900px)">
    <div style="position:absolute;left:72px;right:72px;top:64px;display:flex;justify-content:space-between;align-items:flex-start">
      <img src="${LOGO}" style="width:180px">
      <div style="${wide(16, 700)};color:${BLUE};text-align:right;line-height:1.7">Est. 2026<br>Brasil</div>
    </div>
    <div style="position:absolute;right:72px;top:770px;width:330px">
      <div style="${rule(INK, .25)};margin-bottom:10px"></div>
      <div style="${caption(15)}">E01 Texture<br>Azul Mediterrâneo</div></div>
    <div style="position:absolute;left:72px;right:72px;top:930px;bottom:130px;display:flex;flex-direction:column;justify-content:center">
      <div style="${wide(58, 800, '.05em')};line-height:1.12">Members only.<br><span style="color:${RED}">Dress code: none.</span></div>
      <div style="${inter(28)};color:#444;font-style:italic;margin-top:24px">Arrive late, leave later.</div>
    </div>
  </div>`,
};

// ---------- 4. Leve 2 (a 2ª peça sai com 30% off) ----------
// Fotos planas reais da loja (capa de costas, fundo branco), sem IA: E01 Classic Off-White e E01 Suedine Preto.
// O fundo branco some no papel creme (multiply). Desktop: texto à esquerda no preto, como o banner da Black.
const FLAT_OFF = f('public/products/e01/v2/e01-classic-offwhite-1-costas.webp');
const FLAT_PRETO = f('public/products/e01/v2/e01-suedine-preto-1-costas.webp');
const L2_PAPER = '#ECE5D6';
// Camiseta inteira (com as mangas) na largura da caixa; a etiqueta fica fora do multiply (cor pura).
const flat = (src, w, h, scale = 'cover', pos = 'center 46%') => `<div style="width:${w}px;height:${h}px;background:url(${src}) ${pos}/${scale} no-repeat;mix-blend-mode:multiply"></div>`;
const tag = (size, top = size * 1.2, right = size * 0.6) => `<div style="position:absolute;top:${top}px;right:${right}px;background:${RED};color:${CREAM};padding:${size * 0.45}px ${size * 0.7}px;${wide(size, 800, '.12em')}">30% off</div>`;
const capt = (n, txt, size, red = false) => `<div style="${rule(INK, .25)}"></div>
    <div style="display:flex;gap:12px;padding-top:12px;${wide(size, 700, '.16em')};color:${INK}"><span style="color:${RED}">0${n}</span><span style="${red ? `color:${RED}` : ''}">${txt}</span></div>`;
const leve2 = {
  desktop: `<div style="display:flex;width:1920px;height:720px;background:${BLACK};color:${CREAM}">
    <div style="flex:1;padding:72px 96px 76px 110px;display:flex;flex-direction:column">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <img src="${LOGO_CREAM}" style="width:150px">
        <div style="${wide(15, 700)};opacity:.75">Lento Social Club · Leve 2</div>
      </div>
      <div style="${rule(CREAM, .35)};margin-top:30px"></div>
      <div style="display:flex;justify-content:space-between;margin-top:14px;${wide(14, 700)}">
        <span style="color:${RED}">A cada 2 peças</span><span style="opacity:.75">Na de menor valor</span>
      </div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center">
        <div style="${wide(150, 800, '.01em')};line-height:.86;white-space:nowrap">Leve 2</div>
        <div style="${wide(40, 800, '.12em')};color:${RED};margin-top:26px;white-space:nowrap">A 2ª sai com 30% off</div>
      </div>
      <div style="${rule(CREAM, .35)}"></div>
      <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-top:22px">
        <div style="${inter(22)};opacity:.85">Frete grátis pra todo o Brasil.</div>
        <div style="${wide(16, 800)};border-bottom:2px solid ${CREAM};padding-bottom:6px">Ver a coleção →</div>
      </div>
    </div>
    <div style="width:940px;background:${L2_PAPER};display:flex;gap:24px;padding:40px 48px 52px">
      <div style="flex:1;display:flex;flex-direction:column">
        <div style="flex:1;display:flex;align-items:center">${flat(FLAT_OFF, 410, 520, '100% auto', 'center 49%')}</div>
        <div style="margin-top:10px">${capt(1, 'Preço cheio', 13)}</div>
      </div>
      <div style="flex:1;display:flex;flex-direction:column">
        <div style="position:relative;flex:1;display:flex;align-items:center">${flat(FLAT_PRETO, 410, 520, '100% auto', 'center 49%')}${tag(17, 96, 0)}</div>
        <div style="margin-top:10px">${capt(2, '30% off', 13, true)}</div>
      </div>
    </div></div>`,
  mobile: `<div style="width:1080px;height:1350px;background:${BLACK};color:${CREAM};display:flex;flex-direction:column">
    <div style="height:700px;background:${L2_PAPER};display:flex;gap:30px;padding:48px 56px 34px">
      <div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end">
        ${flat(FLAT_OFF, 469, 560)}
        <div style="margin-top:14px">${capt(1, 'Preço cheio', 19)}</div>
      </div>
      <div style="position:relative;flex:1;display:flex;flex-direction:column;justify-content:flex-end">
        ${flat(FLAT_PRETO, 469, 560)}
        ${tag(24)}
        <div style="margin-top:14px">${capt(2, '30% off', 19, true)}</div>
      </div>
    </div>
    <div style="flex:1;padding:48px 72px 96px;display:flex;flex-direction:column">
      <div style="display:flex;justify-content:space-between;${wide(22, 700)}">
        <span style="color:${RED}">A cada 2 peças</span><span style="opacity:.75">Na de menor valor</span>
      </div>
      <div style="${rule(CREAM, .35)};margin-top:18px"></div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center">
        <div style="${wide(150, 800, '.01em')};line-height:.86">Leve 2</div>
        <div style="${wide(46, 800, '.12em')};color:${RED};margin-top:22px;white-space:nowrap">A 2ª sai com 30% off</div>
      </div>
      <div style="${rule(CREAM, .35)}"></div>
      <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-top:24px">
        <div style="${inter(28)};opacity:.85;line-height:1.3">Frete grátis pra<br>todo o Brasil.</div>
        <img src="${LOGO_CREAM}" style="width:170px">
      </div>
    </div></div>`,
};

async function prepEditorial() {
  const sharp = require('sharp');
  await sharp(EDIT_SRC).resize({ height: 720, kernel: 'lanczos3' }).png().toFile(EDIT_D);
  await sharp(EDIT_SRC).resize({ width: 1080, kernel: 'lanczos3' }).sharpen({ sigma: 0.6, m1: 0.6, m2: 1.5 }).png().toFile(EDIT_M);
}

const sets = { '1-black': black, '2-texture': texture, '3-clube': clube, '4-leve2': leve2 };
const only = process.argv[2];

(async () => {
  await prepEditorial();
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
    const W = names.length * 650 + 50;
    const p = await b.newPage({ viewport: { width: W, height: 900 }, deviceScaleFactor: 1 });
    const t = path.join(OUT, '.tmp-folha.html');
    fs.writeFileSync(t, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body style="background:#1a1a1a;padding:50px;display:flex;gap:50px;width:${W}px">${names.map(cell).join('')}</body></html>`);
    await p.goto('file://' + t, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(OUT, 'folha.jpg'), type: 'jpeg', quality: 88, fullPage: true });
    fs.unlinkSync(t);
  }
  await b.close();
  for (const t of [EDIT_D, EDIT_M]) fs.rmSync(t, { force: true });
})();
