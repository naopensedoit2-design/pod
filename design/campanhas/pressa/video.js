// Vídeo da campanha (9:16 e 4:5, 30 qps). Os quadros da camiseta vêm de video_quadros.py; o som, de video_som.py.
// Uso: [TRILHA=i-like-it|clean-exit] node design/campanhas/pressa/video.js <pasta dos quadros> <som.wav> <pasta de saída>
// Os cortes caem nas batidas da trilha: os tempos de cada uma estão em tempos.json, o mesmo arquivo do video_som.py.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const { spawn } = require('child_process');
const { CSS, AM, TINTA, VM, CR, AZ, arte, logo, gota, trio, AJUSTA } = require('./kit.js');
const [Q, SOM, OUT] = process.argv.slice(2); const TRILHA = process.env.TRILHA || '', R = JSON.parse(fs.readFileSync(path.join(__dirname, 'tempos.json'), 'utf8'))[TRILHA || 'sem-musica'], L = Object.fromEntries(['t2', 'oferta', 'gotas', 'passo', 'congela', 'fim', 'dur'].map((k) => [k, R[k] * 60 / R.bpm]));
const FPS = 30, N = Math.round(FPS * L.dur), ult = fs.readdirSync(Q).filter((f) => /^p\d+\.png$/.test(f)).length - 1;
const F = { '9x16': { w: 1080, h: 1920, titulo: 268, num: 250, peca: [155, 552, 770], gota: 156, trio: 800, fim: 560 }, '4x5': { w: 1080, h: 1350, titulo: 62, num: 46, peca: [192, 372, 690], gota: 132, trio: 650, fim: 300 } };
const html = (f) => `<!doctype html><meta charset="utf-8"><style>${CSS}
#palco{position:relative;width:${f.w}px;height:${f.h}px;overflow:hidden;background:${AM}}#palco>*{position:absolute}#frio{inset:0;background:${AZ}}
#num{white-space:nowrap}.ab{position:absolute}.cam{left:0;right:0;text-align:center}</style>
<div id="palco"><div id="frio"></div>
${[0, 1, 2, 3, 4].map((i) => gota(0, 0, f.gota, `id="g${i}"`)).join('')}${[0, 1, 2].map((i) => `<img id="m${i}" src="${arte('gota')}" style="left:0;top:0;width:${f.gota * .24}px">`).join('')}
<img id="peca" style="left:${f.peca[0]}px;top:${f.peca[1]}px;width:${f.peca[2]}px;transform-origin:50% 45%">
<div id="t1" style="left:0;top:0"><div class="x" data-cabe="940" style="position:absolute;left:70px;top:${f.titulo}px;font-size:60px">A gente não tem pressa.</div></div>
<div id="t2" style="left:0;top:0;color:${VM}"><div class="x" data-cabe="940" style="position:absolute;left:70px;top:${f.titulo + 72}px;font-size:60px">Esse desconto tem.</div></div>
<div id="n1" class="cam" style="top:${f.num}px"><div class="x" id="num" style="font-size:138px;letter-spacing:-.045em">R$ 20 OFF</div><div class="x" style="font-size:47px;letter-spacing:-.015em;margin-top:12px">em cada camiseta, no carrinho</div><div class="i" id="s1" style="font-size:45px;font-weight:700;margin-top:14px">Derrete R$ 1 por minuto.</div></div>
<div id="c1" class="cam" style="top:${f.num + 6}px;color:${CR}"><div class="x" style="font-size:84px">Finalizou, congelou.</div><div class="x" style="font-size:112px;color:${AM};margin-top:14px;letter-spacing:-.04em">R$ 15 OFF</div><div class="i" id="c3" style="font-size:45px;font-weight:700;margin-top:14px">Garantido por 30 minutos.</div></div>
<div id="fim" style="inset:0;background:${AM}"><img src="${logo('lento-logo')}" style="position:absolute;left:${(f.w - 470) / 2}px;top:${f.fim - 250}px;width:470px">
<div class="cam" style="position:absolute;top:${f.fim + 78}px"><div class="x" style="font-size:78px">Escolha a sua</div><div class="x" style="font-size:78px;color:${VM};margin-top:6px">antes que derreta.</div><div class="i" style="font-size:42px;margin-top:34px;font-weight:700">Até 18/01 em lentoclub.com.br</div><div class="i" style="font-size:28px;margin-top:12px;font-weight:500">Uma compra por CPF. Não vale para moletom, ecobag e SALE.</div></div>
<div style="position:absolute;left:0;top:${f.h - f.trio}px;width:${f.w}px;height:${f.trio}px">${trio(...(f.h > 1500 ? [[-92, 92, 540], [632, 92, 540], [190, 0, 700]] : [[-60, 84, 470], [670, 84, 470], [230, 0, 620]])).replaceAll('<img src', '<img class="ab" src').replaceAll('<div style="left', '<div class="ab" style="left')}</div></div></div>`;
// No Reels, o cartão do anúncio cobre de y 1418 para baixo: no 9:16 a peça fica no alto, para as gotas aparecerem.
// linha do tempo: t em segundos
const MOVE = async (t, url, f, L) => {
  const $ = (i) => document.getElementById(i), lim = (x) => Math.min(1, Math.max(0, x)), sai = (x) => 1 - (1 - lim(x)) ** 3, mola = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2);
  const img = $('peca'); if (img.dataset.u !== url) { img.dataset.u = url; img.src = url; await img.decode(); }
  const A = L.oferta - .1, C = L.congela, D = L.fim; const mostra = (e, v) => (e.style.opacity = v);
  const somem = 1 - sai((t - A) / 0.22);
  mostra($('t1'), t < A + .3 ? somem : 0); $('t1').style.transform = `translateY(${-40 * (1 - somem)}px)`;
  const e2 = mola((t - L.t2) / 0.34); mostra($('t2'), t < L.t2 ? 0 : somem); $('t2').style.transform = `translateY(${(1 - e2) * 46 - 40 * (1 - somem)}px) scale(${.92 + .08 * e2})`; $('t2').style.transformOrigin = `70px ${f.titulo + 110}px`;
  // número: cai R$ 1 a cada passo, com o mesmo empurrão da loja
  const en = mola((t - A - .1) / 0.34); mostra($('n1'), t > A + .1 && t < C ? 1 : 0); $('n1').style.transform = `scale(${.9 + .1 * en})`;
  const passo = L.passo, i = Math.min(5, Math.max(0, Math.floor((t - L.gotas) / passo) + 1)), ti = t - (L.gotas + (i - 1) * passo); $('num').textContent = 'R$ ' + (20 - i) + ' OFF'; const cai = i > 0 ? 1 - sai(ti / .3) : 0; $('num').style.transform = `translateY(${-26 * cai}px) scale(${1 + .07 * cai})`; $('num').style.color = cai > .05 ? '${VM}' : '';
  mostra($('s1'), t > A + .35 && t < C ? sai((t - A - .35) / .25) : 0);
  // congela: o azul entra de baixo para cima com um tranco
  const fr = sai((t - C) / 0.26); $('frio').style.clipPath = `inset(${(1 - fr) * 100}% 0 0 0)`; const ec = mola((t - C - .06) / .34); mostra($('c1'), t > C + .06 && t < D ? 1 : 0); $('c1').style.transform = `scale(${.9 + .1 * ec})`; mostra($('c3'), t > C + .3 && t < D ? sai((t - C - .3) / .25) : 0);
  const tr = t > C && t < C + .4 ? Math.sin((t - C) * 70) * 9 * (1 - (t - C) / .4) : 0; const ba = 4.5 + 1.8 * Math.sin(Math.min(t, C) / C * 11.78); /* congela sempre na mesma inclinação, longe do texto */ img.style.transform = `translate(${tr}px,${f.h > 1500 ? 22 * fr : 0}px) rotate(${ba}deg) scale(${1 + .035 * lim((t - C) / 2.2)})`;
  // as gotas: cada real que cai solta uma, com "−R$ 1" escrito; congelou, param de cair
  const [px, py, pw] = f.peca, MANGA = [[.085, .50], [.925, .55]], BARRA = [[.34, .90], [.62, .90], [.47, .90]];
  const cai2 = (e, nasce, [u, v], w) => { const d = t - nasce; if (d < 0 || d > 1.2 || t > C + .12) return mostra(e, 0); const y = py + pw * v + 1050 * d * d + 40 * d, k = Math.min(1, .25 + d / .16); mostra(e, 1); e.style.transform = `translate(${px + pw * u - w / 2}px,${y}px) scale(${k})`; e.style.transformOrigin = '50% 0'; };
  [0, 1, 2, 3, 4].forEach((n) => cai2($('g' + n), L.gotas + n * passo - .04, MANGA[n % 2], f.gota)); [.35, 1.05, 1.75].forEach((n, q) => cai2($('m' + q), n * A / 2.6, BARRA[q], f.gota * .24));
  const ef = sai((t - D) / .34); $('fim').style.transform = `translateY(${(1 - ef) * f.h}px)`; mostra($('fim'), t >= D ? 1 : 0);
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  for (const [base, f] of Object.entries(F).filter(([n]) => !process.env.SO || n === process.env.SO)) { const nome = base + (TRILHA && '-' + TRILHA);
    const pasta = `${OUT}/_${nome}`; fs.rmSync(pasta, { recursive: true, force: true }); fs.mkdirSync(pasta, { recursive: true }); const pg = `${pasta}/p.html`; fs.writeFileSync(pg, html(f)); let n = 0;
    await Promise.all(Array.from({ length: 4 }, async () => { const p = await b.newPage({ viewport: { width: f.w, height: f.h } }); await p.goto('file://' + pg); await p.evaluate(() => document.fonts.ready); await p.evaluate(AJUSTA);
      while (n < N) { const i = n++; await p.evaluate(eval(`(${MOVE.toString().replaceAll("'${VM}'", `'${VM}'`).replace('async (t, url, f, L)', 'async ([t, url, f, L])')})`), [(i + .5) / FPS, `file://${path.resolve(Q)}/p${String(Math.min(Math.round(i * 6.2 / L.congela), ult)).padStart(3, '0')}.png`, f, L]); await p.screenshot({ path: `${pasta}/f${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 95 }); } await p.close(); }));
    await new Promise((ok, no) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', `${pasta}/f%03d.jpg`, ...(SOM && SOM !== '-' ? ['-i', SOM, '-c:a', 'aac', '-b:a', '192k', '-shortest'] : []), '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${OUT}/video-${nome}.mp4`], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok())));
    console.log(nome, (fs.statSync(`${OUT}/video-${nome}.mp4`).size / 1e6).toFixed(1) + ' MB');
  }
  await b.close(); })();
