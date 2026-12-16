// Versões finais dos banners com fotos de modelo. Rode: NODE_PATH=$(npm root -g) node final.js  (saída em final/)
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const R = path.resolve(__dirname, '../../..'); const f = p => 'file://' + path.join(R, p);
const P = n => f(`design/modelos/fotos-gemini/${n}.jpg`);
const ART = n => f(`design/banners/modelos-v1/arte/${n}.jpg`);
const LOGO = f('public/brand/lento-logo.svg'), LOGO_C = f('public/brand/lento-logo-cream.svg');
const RED='#C4252F', BLUE='#1F3D9C', CREAM='#F1E9D8';
const css = `@font-face{font-family:Archivo;src:url(${f('design/banners/modelos-v1/fonts/archivo-latin-standard-normal.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
*{margin:0;padding:0;box-sizing:border-box}body{font-family:Archivo;background:${CREAM};color:#0d0d0d;overflow:hidden;-webkit-font-smoothing:antialiased}
.w{font-stretch:125%;font-weight:800;letter-spacing:.16em;text-transform:uppercase}
.c{font-stretch:62%;font-weight:800;text-transform:uppercase;line-height:.9;letter-spacing:-.005em;color:${RED}}
.nw{white-space:nowrap}.cta{font-stretch:125%;font-weight:800;letter-spacing:.14em;text-transform:uppercase;border-bottom:4px solid currentColor;display:inline-block;padding-bottom:8px}`;
const ph=(n,pos,x='')=>`style="${x};background:url('${P(n)}') ${pos}/cover no-repeat"`;
const tiers=(fs,lw,gap)=>[['2 peças','15'],['3 peças','20'],['4 ou mais','25']].map(r=>`<div style="display:flex;align-items:center;gap:${gap}px;margin-top:${fs*.12}px"><div class=w style="width:${lw}px;font-size:${fs*.2}px">${r[0]}</div><div class=c style="font-size:${fs}px">${r[1]}% OFF</div></div>`).join('');
const trio=(x)=>['dopamine-azul-royal__meio-fio-noite|50% 40%','espresso-yourself-off-white__cafe-balcao|60% 55%','long-coffee-zero-hurry-off-white__praia-meio-dia|50% 50%'].map(s=>{const[a,b]=s.split('|');return `<div ${ph(a,b,x)}></div>`}).join('');
const ECO=f('public/products/eco/ecobag-sabadin-1.webp');
const bag=(x)=>`<div style="${x};background:#E4D9C2;display:flex;align-items:center;justify-content:center;overflow:hidden"><img src="${ECO}" style="height:112%;margin-top:6%;mix-blend-mode:multiply"></div>`;
const txt=(fs)=>`<div class=w style="font-size:${fs*.2}px;color:${BLUE}">Ecobag Sabadin</div><div class=c style="font-size:${fs}px;margin-top:${fs*.1}px">3 peças</div><div class=c style="font-size:${fs}px;color:#0d0d0d">+ ecobag<br>de brinde</div>`;
const pages={
'F-ecobag-brinde-mobile':[1080,1350,`<div style="display:flex;gap:6px;height:640px">${bag('flex:1')}<div ${ph('run-club-pista-cafe-off-white__padaria-manha','50% 35%','flex:1')}></div></div><div style="padding:44px 70px"><div style="display:flex;justify-content:space-between;align-items:center"><img src="${LOGO}" style="height:80px"><div class=w style="color:${BLUE};font-size:28px">Brinde</div></div><div style="margin-top:20px">${txt(150)}</div><div class=cta style="margin-top:30px;font-size:30px">Montar meu kit →</div></div>`],
'F-ecobag-brinde-desktop':[1920,720,`<div style="display:flex;height:720px"><div style="width:880px;padding:64px 90px"><img src="${LOGO}" style="height:84px"><div style="margin-top:34px">${txt(130)}</div><div class=cta style="margin-top:34px;font-size:26px">Montar meu kit →</div></div>${bag('width:520px')}<div ${ph('run-club-pista-cafe-off-white__padaria-manha','50% 35%','flex:1;margin-left:6px')}></div></div>`],
};
(async()=>{const b=await chromium.launch();for(const [k,[w,h,body]] of Object.entries(pages)){const pg=await b.newPage({viewport:{width:w,height:h}});const fp=`/tmp/w/f-${k}.html`;fs.writeFileSync(fp,`<style>${css}</style>${body}`);await pg.goto('file://'+fp);await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(400);await pg.screenshot({path:`${__dirname}/final/${k}.jpg`,type:'jpeg',quality:92});await pg.close();}await b.close();})();
