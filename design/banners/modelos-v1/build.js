// Prévias de banners com fotos de modelo (Gemini). Fontes: Inter (a final usa Archivo, igual ao site). Rode: node build.js
const { chromium } = require('playwright');
const path = require('path');
const root = path.resolve(__dirname, '../../..');
const P = n => 'file://' + root + '/design/modelos/fotos-gemini/' + n + '.jpg';
const A = n => 'file:///mnt/project-files/pecas-costas/' + n + '.jpg';
const LOGO = 'file://' + root + '/public/brand/lento-logo.svg';
const css = `*{margin:0;box-sizing:border-box}body{font-family:Inter,sans-serif;background:#F1E9D8;color:#111;overflow:hidden}
.ph{background-size:cover;background-repeat:no-repeat}.logo{height:70px;width:auto}
.big{font-family:'Inter Display',Inter;font-weight:900;letter-spacing:-.04em;color:#C8202B;line-height:.9}
.eb{font-weight:800;letter-spacing:.14em;text-transform:uppercase}`;
const ph = (n,pos='50% 40%',x='') => `style="${x};background-size:cover;background-repeat:no-repeat;background-image:url('${P(n)}');background-position:${pos}"`;
const pages = {
'A-hero-progressivo-mobile':[1080,1350,`<div style="display:flex;gap:6px;height:620px"><div ${ph('dopamine-azul-royal__meio-fio-noite','50% 45%','flex:1')}></div><div ${ph('espresso-yourself-off-white__cafe-balcao','55% 55%','flex:1')}></div><div ${ph('long-coffee-zero-hurry-off-white__praia-meio-dia','50% 55%','flex:1')}></div></div>
<div style="padding:44px 70px"><div style="display:flex;justify-content:space-between;align-items:center"><img class=logo src="${LOGO}"><div class=eb style="color:#1F3FA8;font-size:30px">Fim de ano · até 31/12</div></div>
<div class=eb style="font-size:30px;color:#555;margin:26px 0 8px">Desconto progressivo</div>
${[['2 peças','15'],['3 peças','20'],['4 ou mais','25']].map(r=>`<div style="display:flex;align-items:center;gap:40px"><div class=eb style="width:250px;font-size:30px">${r[0]}</div><div class=big style="font-size:112px">${r[1]}% OFF</div></div>`).join('')}
<div class=eb style="margin-top:28px;font-size:32px;border-bottom:4px solid #111;display:inline-block;padding-bottom:6px">Montar meu kit →</div></div>`],
'A-hero-progressivo-desktop':[1920,720,`<div style="display:flex;height:720px"><div style="width:880px;padding:70px 90px"><img class=logo src="${LOGO}"><div class=eb style="color:#1F3FA8;font-size:26px;margin:30px 0 4px">Fim de ano · até 31/12</div><div class=eb style="font-size:26px;color:#555;margin-bottom:10px">Desconto progressivo</div>
${[['2 peças','15'],['3 peças','20'],['4 ou mais','25']].map(r=>`<div style="display:flex;align-items:center;gap:30px"><div class=eb style="width:210px;font-size:24px">${r[0]}</div><div class=big style="font-size:86px">${r[1]}% OFF</div></div>`).join('')}
<div class=eb style="margin-top:26px;font-size:26px;border-bottom:4px solid #111;display:inline-block">Montar meu kit →</div></div>
<div style="flex:1;display:flex;gap:6px"><div ${ph('dopamine-azul-royal__meio-fio-noite','50% 45%','flex:1')}></div><div ${ph('espresso-yourself-off-white__cafe-balcao','55% 55%','flex:1')}></div><div ${ph('long-coffee-zero-hurry-off-white__praia-meio-dia','50% 55%','flex:1')}></div></div></div>`],
'B-hero-permanente-mobile':[1080,1350,`<div ${ph('go-slow-off-white__carro-sol-duro','50% 50%','position:relative;height:1350px')}><div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,.35),transparent 28%,transparent 70%,rgba(0,0,0,.55))"></div>
<img class=logo src="${LOGO}" style="position:absolute;left:60px;top:60px;height:90px;filter:brightness(0) invert(.93)"><div class=eb style="position:absolute;left:60px;bottom:70px;color:#F1E9D8;font-size:40px;border-bottom:5px solid #F1E9D8;padding-bottom:8px">Ver a coleção →</div></div>`],
'C-ads-2-pecas-4x5':[1080,1350,`<div ${ph('e02-run-club-off-white__concreto-2-camisetas','50% 45%','position:relative;height:1350px')}><div style="position:absolute;left:0;right:0;bottom:0;background:#F1E9D8;padding:34px 60px 40px;display:flex;align-items:center;justify-content:space-between"><div><div class=eb style="font-size:28px;color:#1F3FA8">Fim de ano · até 31/12</div><div class=eb style="font-size:34px;margin-top:6px">2 peças</div></div><div class=big style="font-size:130px">15% OFF</div></div><img class=logo src="${LOGO}" style="position:absolute;left:50px;top:46px;height:84px;filter:brightness(0) invert(.95)"></div>`],
'D-topo-colecao-desktop':[1920,420,`<div style="display:flex;height:420px;gap:6px;position:relative">${[['dopamine-azul-royal__meio-fio-noite','50% 40%'],['dopamine-vermelho-carmine__meio-fio-noite','50% 40%'],['e02-run-club-off-white__meio-fio-noite','50% 40%'],['running-late-club-off-white__faixa-noite','50% 35%'],['moto-125-off-white__posto-noite','50% 45%']].map(x=>`<div ${ph(x[0],x[1],'flex:1')}></div>`).join('')}<div style="position:absolute;inset:0;background:rgba(0,0,0,.28)"></div><img src="${LOGO}" style="position:absolute;left:40px;top:34px;height:120px;filter:brightness(0) invert(.95)"></div>`],
'E-ads-carrossel-1':[1080,1350,`<div ${ph('go-slow-off-white__carro-sol-duro','50% 50%','height:1350px')}></div>`],
'E-ads-carrossel-2':[1080,1350,`<div style="height:1350px;background:#F1E9D8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px"><img src="${A('G2-Go-Slow')}" style="height:1100px;border-radius:4px;box-shadow:0 20px 60px rgba(0,0,0,.18)"><div class=eb style="font-size:34px">Go Slow · costas</div></div>`],
};
(async()=>{const b=await chromium.launch();for(const [k,[w,h,body]] of Object.entries(pages)){const pg=await b.newPage({viewport:{width:w,height:h}});const fp=`/tmp/w/${k}.html`;require('fs').writeFileSync(fp,`<style>${css}</style>${body}`);await pg.goto('file://'+fp);await pg.waitForTimeout(400);await pg.screenshot({path:`${__dirname}/previas/${k}.jpg`,type:'jpeg',quality:88});await pg.close();}await b.close();})();
