// Folha de contato do vídeo 9:16: um quadro por cena, tirado do MP4 final, com o tempo e o nome da peça.
// Uso: node design/ads/v3/video/folha.js  → design/ads/v3/video-folha.jpg
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const R = path.resolve(__dirname, '../../../..');
const f = (p) => 'file://' + path.join(R, p);
const ROT = require('./roteiro.json');
const V3 = path.resolve(__dirname, '..');
const MP4 = path.join(V3, 'video-reels-9x16.mp4');
const TMP = path.join(__dirname, '.tmp', 'folha');
const FONT = `@font-face{font-family:Archivo;src:url(${f('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Inter;src:url(${f('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}) format('woff2');font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}body{-webkit-font-smoothing:antialiased}`;
const wide = (size, weight = 800, track = '.18em') => `font-family:Archivo;font-stretch:125%;font-weight:${weight};letter-spacing:${track};text-transform:uppercase;font-size:${size}px`;
const quadro = (t) => Math.floor(t * ROT.fps + 0.15);
const seg = (t) => t.toFixed(2).replace('.', ',') + ' s';

const cenas = ROT.cenas.map((c, i) => {
  const f0 = quadro(c.de), f1 = quadro(i + 1 < ROT.cenas.length ? ROT.cenas[i + 1].de : ROT.fim);
  return { ...c, f0, f1 };
});
let ultima = null;
const itens = cenas.map((c) => {
  let nome, sub;
  if (c.tipo === 'peca') { ultima = c; nome = c.nome; sub = c.cor; }
  else if (c.tipo === 'detalhe') { nome = ultima.nome; sub = 'Detalhe da estampa'; }
  else if (c.tipo === 'abertura') { nome = 'Abertura'; sub = 'Logo Lento'; }
  else { nome = 'Fechamento'; sub = 'Logo, frete grátis, site'; }
  // quadro mostrado: meio da cena (abertura e fechamento: com tudo já visível)
  const q = c.tipo === 'abertura' ? 20 : c.tipo === 'fecho' ? c.f0 + 36 : Math.floor((c.f0 + c.f1) / 2);
  return { ...c, nome, sub, q };
});

fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
for (const it of itens) {
  it.png = path.join(TMP, `${it.q}.png`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', MP4, '-vf', `select=eq(n\\,${it.q}),scale=300:-1:flags=lanczos`, '-vsync', '0', '-frames:v', '1', it.png]);
}
const dur = cenas[cenas.length - 1].f1 / ROT.fps;
const celula = (it) => `<div style="width:300px">
  <img src="file://${it.png}" style="width:300px;height:533px;display:block;border:1px solid #333">
  <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:12px">
    <span style="font-family:Archivo;font-stretch:125%;font-weight:800;letter-spacing:.06em;font-size:15px;color:#F1E9D8">${seg(it.q / ROT.fps)}</span>
    <span style="font-family:Inter;font-size:12px;color:#8d877d">entra ${seg(it.f0 / ROT.fps)}${it.batida ? ' · ' + it.batida : ''}</span></div>
  <div style="${wide(12, 700, '.14em')};color:#F1E9D8;margin-top:8px;line-height:1.35">${it.nome}</div>
  <div style="font-family:Inter;font-size:13px;color:#b5ada0;margin-top:3px">${it.sub}</div></div>`;
const html = `<div style="background:#151515;padding:56px 60px 64px;width:${8 * 300 + 7 * 28 + 120}px">
  <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:40px">
    <div><div style="${wide(26)};color:#F1E9D8">Lento · Anúncio em vídeo v3</div>
      <div style="font-family:Inter;font-size:17px;color:#b5ada0;margin-top:10px">Reels/Stories 9:16 · ${seg(dur)} · 30 fps · cortes no bumbo e na caixa (160 BPM, groove de 80) · só fotos reais das peças</div></div>
    <div style="font-family:Inter;font-size:15px;color:#8d877d;text-align:right;line-height:1.5">Música: ${ROT.musica.titulo}<br>trecho a partir de 0:20 · fade-in 0,2 s · fade-out ${String(ROT.musica.fade_out).replace('.', ',')} s</div></div>
  <div style="display:grid;grid-template-columns:repeat(8,300px);gap:44px 28px">${itens.map(celula).join('')}</div></div>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 8 * 300 + 7 * 28 + 120, height: 800 }, deviceScaleFactor: 1 });
  const t = path.join(TMP, 'folha.html');
  fs.writeFileSync(t, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body style="background:#151515">${html}</body></html>`);
  await p.goto('file://' + t, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(V3, 'video-folha.jpg'), type: 'jpeg', quality: 88, fullPage: true });
  await b.close();
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log('design/ads/v3/video-folha.jpg', itens.length, 'quadros');
})();
