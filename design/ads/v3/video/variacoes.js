// Camadas de texto e folha de contato das variações do vídeo v3 (V4 fundos, V5 texture, V6 corte curto).
// Mesmas fontes (Archivo expandida e Inter), cores e fechamento do overlays.js do v3.
// Uso:
//   node design/ads/v3/video/variacoes.js design/ads/v3/video/roteiro-v4-fundos.json          → .tmp/<id>/<formato>/*.png + layout.json
//   node design/ads/v3/video/variacoes.js design/ads/v3/video/roteiro-v4-fundos.json --folha  → design/ads/v3/<saida.folha> (do MP4 9:16)
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const R = path.resolve(__dirname, '../../../..');
const V3 = path.resolve(__dirname, '..');
const f = (p) => 'file://' + path.join(R, p);
const ROT = JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8'));
const FONT = `@font-face{font-family:Archivo;src:url(${f('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Inter;src:url(${f('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}html,body{background:transparent;-webkit-font-smoothing:antialiased}`;
const RED = '#C4252F', BLUE = '#1F3D9C', INK = '#111111', GRAY = '#77716A', CREAM = '#F1E9D8';
const wide = (size, weight, track) => `font-family:Archivo;font-stretch:125%;font-weight:${weight};letter-spacing:${track}em;padding-left:${track}em;text-transform:uppercase;font-size:${size}px`;

// Área segura do 9:16: textos entre y=300 e y=1500 (como no v3).
const FORMATOS = {
  '9x16': { W: 1080, H: 1920, capTop: 1404, capEscuro: 1376, topo: [200, 330], logoW: 680, logoCy: 910, area: [300, 1500], emblema: 600, t: [28, 40, 33], gap: [64, 18, 48, 40], tagTop: 1386, tituloCy: 900 },
  '4x5': { W: 1080, H: 1350, capTop: 1182, capEscuro: 1086, topo: [170, 56], logoW: 620, logoCy: 675, area: [0, 1350], emblema: 500, t: [26, 36, 30], gap: [48, 14, 36, 30], tagTop: 1180, tituloCy: 660 },
};

// legenda da peça: escura (v3, sobre foto de fundo branco) ou creme (V4, sobre fundo desfocado)
const legenda = (F, c, escuro) => `<div id="el" style="position:absolute;left:0;right:0;top:${escuro ? F.capEscuro : F.capTop}px;text-align:center;padding:6px 0">
  <div style="${wide(33, 800, 0.2)};color:${escuro ? CREAM : INK};line-height:1.25">${c.nome}</div>
  <div style="${wide(20, 600, 0.34)};color:${escuro ? CREAM : GRAY};${escuro ? 'opacity:.72;' : ''}line-height:1.3;margin-top:10px">${c.cor}</div></div>`;
const proporcao = 39.954 / 87.198; // viewBox do lento-logo.svg / lento-logo-cream.svg
const logo = (F, src, w, cy) => `<img id="el" src="${f(src)}" style="position:absolute;width:${w}px;left:${(F.W - w) / 2}px;top:${cy - (w * proporcao) / 2}px">`;
const logoTopo = (F) => `<img id="el" src="${f('public/brand/lento-logo-cream.svg')}" style="position:absolute;width:${F.topo[0]}px;left:${(F.W - F.topo[0]) / 2}px;top:${F.topo[1]}px">`;
const titulo = (F) => `<div id="el" style="position:absolute;left:0;right:0;top:${F.tituloCy - 120}px;height:240px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
  <div style="${wide(28, 700, 0.34)};color:${BLUE};line-height:1.3">${ROT.titulo.kicker}</div>
  <div style="${wide(88, 800, 0.01)};color:${INK};line-height:1.1;margin-top:18px">${ROT.titulo.titulo}</div>
  <div style="width:60px;height:2px;background:${RED};margin-top:34px"></div></div>`;
const tag = (F) => `<div style="position:absolute;left:0;right:0;top:${F.tagTop}px;display:flex;justify-content:center">
  <div id="el" style="background:${CREAM};padding:14px 28px 15px;font-family:Inter;font-weight:500;font-size:32px;color:${INK};line-height:1.25">${ROT.tag}</div></div>`;
const fecho = (F) => {
  const [a0, a1] = F.area, [t1, t2, t3] = F.t, [g1, g2, g3, g4] = F.gap, x = ROT.fecho;
  return `<div style="position:absolute;left:0;right:0;top:${a0}px;height:${a1 - a0}px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
    <img id="f-emblema" src="${f('public/brand/lento-emblem.png')}" style="width:${F.emblema}px">
    ${x.linha1 ? `<div id="f-l1" style="${wide(t1, 800, 0.12)};color:${INK};margin-top:${g1}px;line-height:1.3;padding-top:4px;padding-bottom:4px">${x.linha1}</div>` : ''}
    ${x.linha2 ? `<div id="f-l2" style="font-family:Inter;font-weight:450;font-size:${t2}px;color:#2B2B2B;margin-top:${x.linha1 ? g2 : g1}px;line-height:1.3;padding:4px 6px">${x.linha2}</div>` : ''}
    <div id="f-regua" style="width:60px;height:2px;background:${RED};margin-top:${g3}px"></div>
    <div id="f-url" style="font-family:Archivo;font-stretch:125%;font-weight:800;letter-spacing:.12em;padding:4px 0 4px .12em;font-size:${t3}px;color:${RED};margin-top:${g4}px;line-height:1.3">${x.url}</div>
  </div>`;
};

async function captura(b, F, body, ids, dir, prefixo, layout) {
  const p = await b.newPage({ viewport: { width: F.W, height: F.H }, deviceScaleFactor: 1 });
  const t = path.join(dir, '.tmp.html');
  fs.writeFileSync(t, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body>${body}</body></html>`);
  await p.goto('file://' + t, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(120);
  for (const id of ids) {
    const el = p.locator('#' + id);
    const bb = await el.boundingBox();
    const nome = ids.length > 1 ? `${prefixo}-${id}` : prefixo;
    await el.screenshot({ path: path.join(dir, nome + '.png'), omitBackground: true });
    layout[nome] = { x: Math.round(bb.x), y: Math.round(bb.y), w: Math.round(bb.width), h: Math.round(bb.height) };
  }
  await p.close();
  fs.unlinkSync(t);
}

async function camadas() {
  const b = await chromium.launch();
  for (const [fmt, F] of Object.entries(FORMATOS)) {
    const dir = path.join(__dirname, '.tmp', ROT.id, fmt);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const layout = {};
    const tipos = new Set(ROT.cenas.map((c) => c.tipo));
    if (tipos.has('abertura-fundo')) await captura(b, F, logo(F, 'public/brand/lento-logo-cream.svg', F.logoW, F.logoCy), ['el'], dir, 'abertura', layout);
    if (tipos.has('fundo')) await captura(b, F, logoTopo(F), ['el'], dir, 'logo-topo', layout);
    if (tipos.has('titulo')) await captura(b, F, titulo(F), ['el'], dir, 'titulo', layout);
    if (ROT.cenas.some((c) => c.tag)) await captura(b, F, tag(F), ['el'], dir, 'tag', layout);
    for (const c of ROT.cenas.filter((c) => c.nome)) await captura(b, F, legenda(F, c, c.tipo === 'fundo'), ['el'], dir, 'legenda-' + c.id, layout);
    await captura(b, F, fecho(F), ['f-emblema', ...(ROT.fecho.linha1 ? ['f-l1'] : []), ...(ROT.fecho.linha2 ? ['f-l2'] : []), 'f-regua', 'f-url'], dir, 'fecho', layout);
    fs.writeFileSync(path.join(dir, 'layout.json'), JSON.stringify(layout, null, 1));
    console.log(ROT.id, fmt, Object.keys(layout).length, 'camadas');
  }
  await b.close();
}

// Folha de contato: um quadro por cena, tirado do MP4 9:16 final, com o tempo, a batida e o nome.
async function folha() {
  const fps = ROT.fps;
  const quadro = (t) => Math.floor(t * fps + 0.15);
  const seg = (t) => t.toFixed(2).replace('.', ',') + ' s';
  const mp4 = path.join(V3, ROT.saida['9x16']);
  const tmp = path.join(__dirname, '.tmp', ROT.id, 'folha');
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  const cenas = ROT.cenas.map((c, i) => ({ ...c, f0: quadro(c.de), f1: quadro(i + 1 < ROT.cenas.length ? ROT.cenas[i + 1].de : ROT.fim) }));
  let ultima = null;
  const itens = cenas.map((c) => {
    let nome, sub;
    if (c.nome) { ultima = c; nome = c.nome; sub = c.cor; }
    else if (c.tipo === 'detalhe') { nome = c.peca || (ultima ? ultima.nome : ''); sub = 'Close da estampa' + (c.cor_nome ? ' · ' + c.cor_nome : '') + (c.tag ? ' · ' + ROT.tag : ''); }
    else if (c.tipo === 'abertura-fundo') { nome = 'Abertura'; sub = 'Logo Lento sobre o fundo'; }
    else if (c.tipo === 'titulo') { nome = 'Abertura'; sub = `${ROT.titulo.kicker} · ${ROT.titulo.titulo}`; }
    else { nome = 'Fechamento'; sub = 'Logo, frete grátis, site'; }
    const q = c.tipo === 'fecho' ? Math.min(c.f0 + 36, c.f1 - 3) : c.f0 === 0 ? Math.min(20, c.f1 - 2) : Math.floor((c.f0 + c.f1) / 2);
    return { ...c, nome, sub, q };
  });
  for (const it of itens) {
    it.png = path.join(tmp, `${it.q}.png`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', mp4, '-vf', `select=eq(n\\,${it.q}),scale=300:-1:flags=lanczos`, '-vsync', '0', '-frames:v', '1', it.png]);
  }
  const dur = cenas[cenas.length - 1].f1 / fps;
  const cols = Math.min(itens.length, 6), W = cols * 300 + (cols - 1) * 28 + 120;
  const w2 = (size, weight = 800, track = '.18em') => `font-family:Archivo;font-stretch:125%;font-weight:${weight};letter-spacing:${track};text-transform:uppercase;font-size:${size}px`;
  const celula = (it) => `<div style="width:300px">
  <img src="file://${it.png}" style="width:300px;height:533px;display:block;border:1px solid #333">
  <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:12px">
    <span style="font-family:Archivo;font-stretch:125%;font-weight:800;letter-spacing:.06em;font-size:15px;color:#F1E9D8">${seg(it.q / fps)}</span>
    <span style="font-family:Inter;font-size:12px;color:#8d877d">entra ${seg(it.f0 / fps)}${it.batida ? ' · ' + it.batida : ''}</span></div>
  <div style="${w2(12, 700, '.14em')};color:#F1E9D8;margin-top:8px;line-height:1.35">${it.nome}</div>
  <div style="font-family:Inter;font-size:13px;color:#b5ada0;margin-top:3px">${it.sub}</div></div>`;
  const m = ROT.musica;
  const html = `<div style="background:#151515;padding:56px 60px 64px;width:${W}px">
  <div style="margin-bottom:40px"><div style="${w2(26)};color:#F1E9D8">Lento · Anúncio em vídeo ${ROT.nome}</div>
    <div style="font-family:Inter;font-size:17px;color:#b5ada0;margin-top:10px">Reels/Stories 9:16 (e Feed 4:5) · ${seg(dur)} · 30 fps · cortes no bumbo e na caixa (160 BPM, groove de 80) · só fotos reais das peças</div>
    <div style="font-family:Inter;font-size:15px;color:#8d877d;margin-top:6px">Música: ${m.titulo} · trecho a partir de 0:${String(m.inicio).padStart(2, '0')}${m.fade_in ? ' · fade-in ' + String(m.fade_in).replace('.', ',') + ' s' : ' · sem fade-in'} · fade-out ${String(m.fade_out).replace('.', ',')} s</div></div>
  <div style="display:grid;grid-template-columns:repeat(${cols},300px);gap:44px 28px">${itens.map(celula).join('')}</div></div>`;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: 800 }, deviceScaleFactor: 1 });
  const t = path.join(tmp, 'folha.html');
  fs.writeFileSync(t, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body style="background:#151515">${html}</body></html>`);
  await p.goto('file://' + t, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(V3, ROT.saida.folha), type: 'jpeg', quality: 88, fullPage: true });
  await b.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('design/ads/v3/' + ROT.saida.folha, itens.length, 'quadros');
}

(process.argv.includes('--folha') ? folha() : camadas()).catch((e) => { console.error(e); process.exit(1); });
