// Vídeo da campanha (9:16 e 4:5, 10,4 s, 30 qps). Os quadros da camiseta vêm de video_quadros.py; o som, de video_som.py.
// Uso: node design/campanhas/pressa/video.js <pasta dos quadros> <som.wav> <pasta de saída>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const { spawn } = require('child_process');
const { CSS, AM, TINTA, VM, CR, AZ, arte, logo, AJUSTA } = require('./kit.js');
const [Q, SOM, OUT] = process.argv.slice(2); const FPS = 30, DUR = 10.4, N = Math.round(FPS * DUR), ult = fs.readdirSync(Q).filter((f) => /^p\d+\.png$/.test(f)).length - 1;
const F = { '9x16': { w: 1080, h: 1920, titulo: 268, num: 250, peca: [100, 590, 880], fim: 560 }, '4x5': { w: 1080, h: 1350, titulo: 62, num: 46, peca: [184, 356, 700], fim: 300 } };
const html = (f) => `<style>${CSS}
#palco{position:relative;width:${f.w}px;height:${f.h}px;overflow:hidden;background:${AM}}#palco>*{position:absolute}#frio{inset:0;background:${AZ}}
#num{white-space:nowrap}.cam{left:0;right:0;text-align:center}</style>
<div id="palco"><div id="frio"></div>
<img id="peca" style="left:${f.peca[0]}px;top:${f.peca[1]}px;width:${f.peca[2]}px">
<div id="t1" style="left:0;top:0"><div class="x" data-cabe="940" style="position:absolute;left:70px;top:${f.titulo}px;font-size:60px">A gente não tem pressa.</div></div>
<div id="t2" style="left:0;top:0;color:${VM}"><div class="x" data-cabe="940" style="position:absolute;left:70px;top:${f.titulo + 72}px;font-size:60px">Esse desconto tem.</div></div>
<div id="n1" class="cam" style="top:${f.num}px"><div class="x" id="num" style="font-size:138px;letter-spacing:-.045em">R$ 20 OFF</div><div class="x" style="font-size:47px;letter-spacing:-.015em;margin-top:12px">em cada camiseta, no carrinho</div><div class="i" id="s1" style="font-size:45px;font-weight:700;margin-top:14px">Derrete R$ 1 por minuto.</div></div>
<div id="c1" class="cam" style="top:${f.num + 6}px;color:${CR}"><div class="x" style="font-size:84px">Finalizou, congelou.</div><div class="x" style="font-size:112px;color:${AM};margin-top:14px;letter-spacing:-.04em">R$ 15 OFF</div><div class="i" id="c3" style="font-size:45px;font-weight:700;margin-top:14px">Garantido por 30 minutos.</div></div>
<div id="fim" style="inset:0;background:${AM}"><img src="${logo('lento-logo')}" style="position:absolute;left:${(f.w - 470) / 2}px;top:${f.fim - 250}px;width:470px">
<div class="cam" style="position:absolute;top:${f.fim + 78}px"><div class="x" style="font-size:78px">Escolha a sua</div><div class="x" style="font-size:78px;color:${VM};margin-top:6px">antes que derreta.</div><div class="i" style="font-size:42px;margin-top:34px;font-weight:700">Até 18/01 em lentoclub.com.br</div><div class="i" style="font-size:28px;margin-top:12px;font-weight:500">Uma compra por CPF. Não vale para moletom, ecobag e SALE.</div></div>
<img src="${arte('manga-rosa-palito')}" style="position:absolute;left:-60px;top:${f.h - (f.h > 1500 ? 770 : 610)}px;width:${f.h > 1500 ? 560 : 500}px"><img src="${arte('torra-lenta-palito')}" style="position:absolute;right:-60px;top:${f.h - (f.h > 1500 ? 760 : 604)}px;width:${f.h > 1500 ? 560 : 500}px"><img src="${arte('go-slow-palito')}" style="position:absolute;left:${(f.w - (f.h > 1500 ? 700 : 620)) / 2}px;top:${f.h - (f.h > 1500 ? 860 : 690)}px;width:${f.h > 1500 ? 700 : 620}px;filter:drop-shadow(0 10px 24px rgba(90,60,0,.28))"></div></div>`;
// linha do tempo: t em segundos
const MOVE = async (t, url, f) => {
  const $ = (i) => document.getElementById(i), lim = (x) => Math.min(1, Math.max(0, x)), sai = (x) => 1 - (1 - lim(x)) ** 3, mola = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2);
  const img = $('peca'); if (img.dataset.u !== url) { img.dataset.u = url; img.src = url; await img.decode(); }
  const A = 2.6, C = 6.2, D = 8.4; const mostra = (e, v) => (e.style.opacity = v);
  const somem = 1 - sai((t - A) / 0.22);
  mostra($('t1'), t < A + .3 ? somem : 0); $('t1').style.transform = `translateY(${-40 * (1 - somem)}px)`;
  const e2 = mola((t - 1.0) / 0.34); mostra($('t2'), t < 1 ? 0 : somem); $('t2').style.transform = `translateY(${(1 - e2) * 46 - 40 * (1 - somem)}px) scale(${.92 + .08 * e2})`; $('t2').style.transformOrigin = `70px ${f.titulo + 110}px`;
  // número: cai R$ 1 a cada 0,55 s, com o mesmo empurrão da loja
  const en = mola((t - A - .1) / 0.34); mostra($('n1'), t > A + .1 && t < C ? 1 : 0); $('n1').style.transform = `scale(${.9 + .1 * en})`;
  const passo = 0.55, i = Math.min(5, Math.max(0, Math.floor((t - A - .45) / passo))), ti = t - (A + .45 + i * passo); $('num').textContent = 'R$ ' + (20 - i) + ' OFF'; const cai = i > 0 ? 1 - sai(ti / .3) : 0; $('num').style.transform = `translateY(${-26 * cai}px) scale(${1 + .07 * cai})`; $('num').style.color = cai > .05 ? '${VM}' : '';
  mostra($('s1'), t > A + .35 && t < C ? sai((t - A - .35) / .25) : 0);
  // congela: o azul entra de baixo para cima com um tranco
  const fr = sai((t - C) / 0.26); $('frio').style.clipPath = `inset(${(1 - fr) * 100}% 0 0 0)`; const ec = mola((t - C - .06) / .34); mostra($('c1'), t > C + .06 && t < D ? 1 : 0); $('c1').style.transform = `scale(${.9 + .1 * ec})`; mostra($('c3'), t > C + .3 && t < D ? sai((t - C - .3) / .25) : 0);
  const tr = t > C && t < C + .4 ? Math.sin((t - C) * 70) * 9 * (1 - (t - C) / .4) : 0; img.style.transform = `translate(${tr}px,${Math.sin(t * 1.7) * (t < C ? 4 : 0)}px) scale(${1 + .035 * lim((t - C) / 2.2)})`;
  const ef = sai((t - D) / .34); $('fim').style.transform = `translateY(${(1 - ef) * f.h}px)`; mostra($('fim'), t >= D ? 1 : 0);
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  for (const [nome, f] of Object.entries(F)) {
    const pasta = `${OUT}/_${nome}`; fs.rmSync(pasta, { recursive: true, force: true }); fs.mkdirSync(pasta, { recursive: true }); const pg = `${pasta}/p.html`; fs.writeFileSync(pg, html(f)); let n = 0;
    await Promise.all(Array.from({ length: 4 }, async () => { const p = await b.newPage({ viewport: { width: f.w, height: f.h } }); await p.goto('file://' + pg); await p.evaluate(() => document.fonts.ready); await p.evaluate(AJUSTA);
      while (n < N) { const i = n++; await p.evaluate(eval(`(${MOVE.toString().replaceAll("'${VM}'", `'${VM}'`).replace('async (t, url, f)', 'async ([t, url, f])')})`), [i / FPS, `file://${path.resolve(Q)}/p${String(Math.min(i, ult)).padStart(3, '0')}.png`, f]); await p.screenshot({ path: `${pasta}/f${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 95 }); } await p.close(); }));
    await new Promise((ok, no) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', `${pasta}/f%03d.jpg`, ...(SOM && SOM !== '-' ? ['-i', SOM, '-c:a', 'aac', '-b:a', '192k', '-shortest'] : []), '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${OUT}/video-${nome}.mp4`], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok())));
    console.log(nome, (fs.statSync(`${OUT}/video-${nome}.mp4`).size / 1e6).toFixed(1) + ' MB');
  }
  await b.close(); })();
