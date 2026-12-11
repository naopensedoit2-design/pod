// Folha com os banners prontos (1920x720 cada), um abaixo do outro, separados por 24px, para recortar, e as versões
// mobile (1080x1350, aspect 4/5 do hero no celular): foto em cima recortada nas pessoas/camisetas, texto embaixo com
// os mesmos textos do desktop e a faixa de baixo (110px) livre para os pontinhos do carrossel.
// Uso: node design/banners/v2/folha.js [desktop|mobile] [números]
//   → design/banners/v2/banner-N.png + folha-banners.png (desktop) e banner-N-mobile.png + folha-banners-mobile.png
//   Com números (ex.: `node design/banners/v2/folha.js 5`): só esses banners, sem refazer as folhas nem os outros JPGs.
//   Os banners 1–4 foram feitos com o logo antigo (com ®): refazê-los muda a arte que está no ar.
// No site (public/banners/, JPG q90): 1 → hero-1-black-v2-*, 2 → hero-1-leve2-v2-*, 5 → hero-1-progressivo-* (1º slide por
// fase, src/lib/promo.ts), 3 → hero-2-plano-de-sabado-*, 4 → hero-3-run-club-* (scripts/migrate.mjs, applyHeroV2).
const { chromium } = require('playwright');
const path = require('path');
const R = path.resolve(__dirname, '../../..') + '/'; // raiz do checkout onde o script está (funciona em worktree)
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

// Banner 5 (progressivo): faixas em linhas ("2 peças | 15% OFF", "3 peças | 20% OFF | + ecobag de brinde", …) e uma
// fila de 4 pessoas de costas (fotos de modelo que já estão no site), cada uma recortada na camiseta.
const TIERS = [['2 peças', '15% OFF', ''], ['3 peças', '20% OFF', '+ ecobag<br>de brinde'], ['4 ou mais', '25% OFF', '']];
const TIERS_D = { name: 22, nameW: 190, pct: 96, gift: 14, gap: 6 };
const TIERS_M = { name: 32, nameW: 300, pct: 112, gift: 22, gap: 4 };
const tiers = (t) => TIERS.map(([n, p, g]) => `<div style="display:flex;align-items:center;margin-top:${t.gap}px">
      <span style="flex:0 0 ${t.nameW}px;${wide(t.name, 800, '.12em')}">${n}</span>
      <span style="${cond(t.pct)};color:${RED};white-space:nowrap">${p}</span>
      ${g ? `<span style="margin-left:${Math.round(t.gift * 1.4)}px;${wide(t.gift, 800, '.12em')};line-height:1.25;color:${BLUE}">${g}</span>` : ''}
    </div>`).join('');
const LINEUP = ['caramelo-off-white', 'e02-run-club-preta', 'e07-chess-dept-off-white', 'torra-lenta-preta']
  .map((m) => f(`public/products/modelos/v4/${m}-modelo-costas.webp`));
// fotos 880x1168, cada coluna mostra o meio da foto (a pessoa está centralizada): `zoom` = altura da foto / altura da
// faixa (> 1 corta as pernas e a camiseta aparece maior); `y` = % vertical do recorte
const lineup = (w, h, zoom, y) => `<div style="flex:0 0 ${w}px;height:${h}px;display:flex;gap:6px;background:${CREAM}">
      ${LINEUP.map((src) => `<div style="flex:1;background:url('${src}') center ${y}%/auto ${Math.round(h * zoom)}px no-repeat"></div>`).join('')}
    </div>`;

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
    <div style="flex:0 0 1180px;display:flex;gap:0;background:#fff">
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
  // 5. Desconto progressivo (fim de ano, 15/12 a 31/12) — as faixas como tabela de preço; 4 pessoas de costas
  `<div style="display:flex;width:1920px;height:720px;background:${CREAM};color:${BLACK}">
    <div style="flex:1;padding:64px 70px 64px 100px;display:flex;flex-direction:column">
      <div style="display:flex;justify-content:space-between;align-items:center"><img src="${LOGO}" style="width:150px"><span style="${wide(14, 700)};color:${BLUE}">Fim de ano · até 31/12</span></div>
      <div style="margin-top:auto">
        <div style="${wide(18, 700)};opacity:.8">Desconto progressivo</div>
        <div style="margin-top:20px">${tiers(TIERS_D)}</div>
        <div style="${inter(26, 500)};margin-top:24px">Quanto mais camisetas, maior o desconto.<br>Frete grátis pra todo o Brasil.</div>
      </div>
      <div style="margin-top:30px">${cta('Montar meu kit', BLACK)}</div>
    </div>${lineup(1100, 720, 1.2, 8)}</div>`,
];

// ---------- Mobile 1080x1350: foto em cima, texto embaixo (mesmos textos), faixa de baixo livre para os pontinhos.
// Tamanhos pensados para o iPhone (1080 → 390px de tela, ×0,36): títulos ≥ 40px, texto ~13px, sobrelinhas ~10px.
const M_DOTS = 110; // ≈ 40px de tela: os pontinhos do carrossel ficam a 20px do fundo
const ctaM = (txt, c) => `<div style="display:inline-block;${wide(28, 800)};color:${c};border-bottom:3px solid ${c};padding-bottom:10px">${txt} →</div>`;
const eyebrowM = (txt, c) => `<span style="${wide(28, 700)};color:${c}">${txt}</span>`;
const textM = (top, middle, link) => `<div style="flex:1;padding:40px 70px ${M_DOTS}px;display:flex;flex-direction:column">
      <div style="display:flex;justify-content:space-between;align-items:center">${top}</div>
      <div style="margin-top:auto">${middle}</div>
      <div style="margin-top:30px">${link}</div>
    </div>`;
// As duas pessoas da foto base (2688x1520; ombros de x≈1380 a 2425), da cabeça até um pouco abaixo da barra das
// camisetas (y≈800): o comprimento da camiseta aparece inteiro.
const photoM = (h) => {
  const s = h / 825, cx = 1902 * s;
  return `<div style="flex:0 0 ${h}px;background:url('${BASE}') ${-Math.round(cx - 540)}px 0/${Math.round(2688 * s)}px auto no-repeat"></div>`;
};
const mobiles = [
  // 1. Black prorrogada
  `<div style="display:flex;flex-direction:column;width:1080px;height:1350px;background:${BLACK};color:${CREAM}">
    ${photoM(750)}
    ${textM(
      `<img src="${LOGO_CREAM}" style="width:136px">${eyebrowM('● Última chamada', RED)}`,
      `<div style="${wide(28, 700)};opacity:.8">Black Lento · prorrogada</div>
        <div style="${cond(165)};margin-top:16px;white-space:nowrap">20% OFF <span style="color:${RED}">no Pix</span></div>
        <div style="${inter(36, 500)};margin-top:22px;opacity:.9;line-height:1.3">Termina quinta, 10/12. Frete grátis pra todo o Brasil.</div>`,
      ctaM('Garantir a minha', CREAM),
    )}</div>`,
  // 2. Leve 2
  `<div style="display:flex;flex-direction:column;width:1080px;height:1350px;background:${CREAM};color:${BLACK}">
    ${photoM(700)}
    ${textM(
      `<img src="${LOGO}" style="width:136px">${eyebrowM('Members only', BLUE)}`,
      `<div style="${cond(156)}">Leve 2.</div>
        <div style="${cond(84)};color:${RED};margin-top:8px;white-space:nowrap">A 2ª sai com 30% OFF</div>
        <div style="${inter(36, 500)};margin-top:22px;line-height:1.3">Uma pra você, outra pro seu parceiro de corrida.<br>Frete grátis pra todo o Brasil.</div>`,
      ctaM('Montar meu kit', BLACK),
    )}</div>`,
  // 3. Plano de Sábado (as 3 cores do desktop, cada uma recortada no corpo da camiseta)
  `<div style="display:flex;flex-direction:column;width:1080px;height:1350px;background:#1a1a1a;color:${CREAM}">
    <div style="flex:0 0 680px;display:flex;background:#fff">
      ${['off-laranja', 'preta', 'off-verde'].map((c) => `<div style="flex:1;background:url('${SAB(c)}') center 46%/160% no-repeat"></div>`).join('')}
    </div>
    ${textM(
      `<img src="${LOGO_CREAM}" style="width:136px">${eyebrowM('Novo · Lento Run Club', '#E07A3F')}`,
      `<div style="${cond(136)};white-space:nowrap">O plano era 6:30.</div>
        <div style="${cond(136)};color:#E07A3F;margin-top:8px;white-space:nowrap">Saímos 8:50.</div>
        <div style="${inter(36, 500)};margin-top:24px;opacity:.9;line-height:1.3">Plano de Sábado · corrida leve, café sem pressa.<br>4 cores. Oversized Classic.</div>`,
      ctaM('Ver a estampa', CREAM),
    )}</div>`,
  // 4. Run Club (E02 Off-White recortada na estampa das costas)
  `<div style="display:flex;flex-direction:column;width:1080px;height:1350px;background:${CREAM};color:${BLACK}">
    <div style="flex:0 0 640px;background:#fff url('${E02}') center -299px/100% no-repeat"></div>
    ${textM(
      `${eyebrowM('Depto. de atletismo', RED)}<img src="${LOGO}" style="width:136px">`,
      `<div style="${cond(118)};color:${BLUE}">Run Club.</div>
        <div style="${cond(118)}">Pace: dá pra conversar.</div>
        <div style="display:flex;justify-content:space-between;margin-top:30px;${wide(25, 700, '.1em')}">
          <span>Frete grátis</span><span style="color:${RED}">✦</span><span>Troca grátis</span><span style="color:${RED}">✦</span><span>3x sem juros</span></div>`,
      ctaM('Entrar pro clube', BLACK),
    )}</div>`,
  // 5. Desconto progressivo
  `<div style="display:flex;flex-direction:column;width:1080px;height:1350px;background:${CREAM};color:${BLACK}">
    ${lineup(560, 560, 1.4, 6)}
    ${textM(
      `<img src="${LOGO}" style="width:136px">${eyebrowM('Fim de ano · até 31/12', BLUE)}`,
      `<div style="${wide(28, 700)};opacity:.8">Desconto progressivo</div>
        <div style="margin-top:14px">${tiers(TIERS_M)}</div>
        <div style="${inter(34, 500)};margin-top:20px;line-height:1.3">Quanto mais camisetas, maior o desconto.<br>Frete grátis pra todo o Brasil.</div>`,
      ctaM('Montar meu kit', BLACK),
    )}</div>`,
];

(async () => {
  const fs = require('fs'); const tmp = path.join(OUT, '_tmp.html');
  const args = process.argv.slice(2);
  const only = args.find((a) => a === 'desktop' || a === 'mobile');
  const picked = args.filter((a) => /^\d+$/.test(a)).map(Number).filter((i) => i >= 1 && i <= banners.length);
  const ids = picked.length ? picked : banners.map((_, i) => i + 1);
  const sheets = !picked.length; // as folhas só saem com todos os banners
  const load = async (pg, html) => {
    fs.writeFileSync(tmp, `<!doctype html><meta charset=utf-8><style>${FONT}</style>${html}`);
    await pg.goto('file://' + tmp);
    await pg.waitForLoadState('networkidle');
    await pg.evaluate(() => document.fonts.ready);
  };
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 720 } });
  const texts = { desktop: [], mobile: [] };
  if (only !== 'mobile') {
    for (const id of ids) {
      await load(p, banners[id - 1]);
      await p.waitForTimeout(400);
      await p.screenshot({ path: path.join(OUT, `banner-${id}.png`) });
    }
  }
  if (only !== 'mobile' && sheets) {
    const gap = 24, H = banners.length * 720 + (banners.length - 1) * gap;
    await p.setViewportSize({ width: 1920, height: H });
    await load(p, `<div style="background:#fff;display:flex;flex-direction:column;gap:${gap}px">${banners.join('')}</div>`);
    await p.waitForTimeout(600);
    await p.screenshot({ path: path.join(OUT, 'folha-banners.png'), fullPage: true });
  }
  if (only !== 'desktop') {
    await p.setViewportSize({ width: 1080, height: 1350 });
    for (const id of ids) {
      const i = id - 1;
      await load(p, mobiles[i]);
      await p.waitForTimeout(400);
      // nada pode vazar da arte (texto largo demais empurra a foto ou sai da tela)
      const over = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width && (r.right > 1080.5 || r.bottom > 1350.5 || el.scrollWidth > el.clientWidth + 1);
      }).map((el) => el.textContent.trim().slice(0, 40) || el.tagName));
      if (over.length) console.warn(`mobile ${i + 1}: passou da borda →`, over);
      await p.screenshot({ path: path.join(OUT, `banner-${i + 1}-mobile.png`) });
    }
  }
  if (only !== 'desktop' && sheets) {
    const gap = 24;
    await p.setViewportSize({ width: mobiles.length * 1080 + (mobiles.length - 1) * gap, height: 1350 });
    await load(p, `<div style="background:#fff;display:flex;gap:${gap}px">${mobiles.join('')}</div>`);
    await p.waitForTimeout(600);
    await p.screenshot({ path: path.join(OUT, 'folha-banners-mobile.png') });
  }
  // conferência dos textos: o mobile tem de dizer exatamente o mesmo que o desktop (letra por letra)
  if (!only) {
    await p.setViewportSize({ width: 1920, height: 1350 });
    for (const [k, list] of [['desktop', banners], ['mobile', mobiles]]) {
      for (const id of ids) {
        await load(p, list[id - 1]);
        texts[k].push(await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').trim()));
      }
    }
    texts.desktop.forEach((d, i) => {
      const ok = d === texts.mobile[i];
      console.log(`${ok ? 'ok   ' : 'DIFERE'} banner ${ids[i]}: ${d}${ok ? '' : `\n       mobile:   ${texts.mobile[i]}`}`);
      if (!ok) process.exitCode = 1;
    });
  }
  await b.close(); fs.unlinkSync(tmp);
  // site: JPG q90 (croma 4:4:4 para as letras finas coloridas não borrarem) em public/banners/
  if (!only && !process.exitCode) {
    const sharp = require(path.join(R, 'node_modules/sharp'));
    const SITE = { 1: 'hero-1-black-v2', 2: 'hero-1-leve2-v2', 3: 'hero-2-plano-de-sabado', 4: 'hero-3-run-club', 5: 'hero-1-progressivo' };
    for (const [i, name] of Object.entries(SITE).filter(([i]) => ids.includes(Number(i)))) {
      for (const [v, suf] of [['desktop', ''], ['mobile', '-mobile']]) {
        await sharp(path.join(OUT, `banner-${i}${suf}.png`))
          .jpeg({ quality: 90, chromaSubsampling: '4:4:4', mozjpeg: true })
          .toFile(path.join(R, 'public/banners', `${name}-${v}.jpg`));
      }
    }
    console.log('public/banners: ' + ids.map((i) => `${SITE[i]}-{desktop,mobile}.jpg`).join(', '));
  }
})();
