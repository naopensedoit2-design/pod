// Kit da campanha "Desconto com pressa" (02 a 18/01/2027): banner da home, anúncio 4:5, carrossel e stories.
// Uso: python3 design/campanhas/pressa/arte.py; NODE_PATH=$(npm root -g) node design/campanhas/pressa/kit.js [peça,peça] → design/campanhas/pressa/pronto/
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '../../..') + '/', A = __dirname + '/arte/', OUT = (process.env.SAIDA || __dirname + '/pronto') + '/';
const b64 = (p, t) => `data:${t};base64,${fs.readFileSync(p).toString('base64')}`; const cache = {};
const arte = (n) => (cache[n] ||= b64(A + n + '.png', 'image/png'));
const logo = (n) => (cache[n] ||= b64(R + 'public/brand/' + n + '.svg', 'image/svg+xml'));
const AM = '#F4C93B', TINTA = '#111', VM = '#C4252F', CR = '#FFF6E4', GELO = '#CFEAFB', AZ = '#1F3D9C';
const CSS = `@font-face{font-family:Archivo;src:url(${b64(R + 'node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', 'font/woff2')});font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Inter;src:url(${b64(R + 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', 'font/woff2')});font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}body{-webkit-font-smoothing:antialiased;color:${TINTA};font-family:Inter}
.cena{position:relative;overflow:hidden}.cena>*{position:absolute}
.x{font-family:Archivo;font-weight:900;font-stretch:125%;letter-spacing:-.03em;line-height:.95;white-space:nowrap}
.w{font-family:Archivo;font-weight:800;font-stretch:125%;letter-spacing:.09em;text-transform:uppercase;white-space:nowrap}
.i{font-family:Inter;font-weight:600;line-height:1.32}.c{left:0;right:0;text-align:center}
.cta{display:inline-block;background:${TINTA};color:#fff;font-family:Archivo;font-weight:800;font-stretch:125%;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}
.selo{display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:50%;background:${VM};color:${CR};text-align:center}`;
const pic = (n, x, y, w, extra = '') => `<img src="${arte(n)}" style="left:${x}px;top:${y}px;width:${w}px;${extra}">`;
const cabe = (t, x, y, w, cor, max = 999) => `<div class="x" data-cabe="${w}" data-max="${max}" style="left:${x}px;top:${y}px;color:${cor};font-size:60px">${t}</div>`;
// selo redondo com o desconto; d = diâmetro. Sempre com "OFF": "R$ 20 por camiseta" sozinho parece o preço da peça.
const selo = (x, y, d, rot = -8) => `<div class="selo" style="left:${x}px;top:${y}px;width:${d}px;height:${d}px;transform:rotate(${rot}deg)"><span class="x" style="font-size:${d * .235}px;letter-spacing:-.045em">R$ 20</span><span class="x" style="font-size:${d * .235}px;letter-spacing:-.03em;margin-top:${-d * .005}px">OFF</span><span class="x" style="font-size:${d * .088}px;letter-spacing:0;margin-top:${d * .03}px">por camiseta</span></div>`;
// cada gota que cai leva R$ 1: a regra se entende sem ler (ideia do diretor de arte)
const gota = (x, y, w, id = '') => `<div ${id} style="left:${x}px;top:${y}px;width:${w}px;height:${w * 720 / 520}px;background:url(${arte('gota')}) 0 0/100% 100%"><span class="x" style="position:absolute;left:0;right:0;bottom:${w * .37}px;text-align:center;font-size:${w * .215}px;letter-spacing:-.02em;color:${VM}">−R$ 1</span></div>`;
const gira = (g) => `transform:rotate(${g}deg);transform-origin:50% 45%`;
// sombra da peça da frente só em cima das de trás: no fundo amarelo ela vira sujeira
const ALT = { 'manga-rosa': 1625 / 1298, 'torra-lenta': 1539 / 1298, caipirinha: 1626 / 1298 };
const sombra = (n, x, y, w, [fx, fy, fw]) => `<div style="left:${x}px;top:${y}px;width:${w}px;height:${w * ALT[n]}px;-webkit-mask:url(${arte(n)}) 0 0/100% 100% no-repeat;overflow:hidden"><img src="${arte('go-slow')}" style="position:absolute;left:${fx - x}px;top:${fy - y + 10}px;width:${fw}px;max-width:none;filter:brightness(0) blur(13px);opacity:.38"></div>`;
const trio = (a, b, c) => `${pic('manga-rosa', ...a)}${sombra('manga-rosa', ...a, c)}${pic('torra-lenta', ...b)}${sombra('torra-lenta', ...b, c)}${pic('go-slow', ...c)}`;
const cena = (w, h, bg, miolo, cor = TINTA) => `<div class="cena" style="width:${w}px;height:${h}px;background:${bg};color:${cor}">${miolo}</div>`;
// o título em 3 linhas: a 1ª fala baixo, a 2ª grita, e "tem." deixa espaço para a gola
const titulo = (x, y, w) => `${cabe('A gente não tem pressa.', x, y, w, TINTA)}${cabe('Esse desconto', x, y + w * .070, w, VM)}<div class="x" data-igual style="left:${x}px;top:${y + w * .174}px;color:${VM};font-size:60px">tem.</div>`;
const P = {};
P['anuncio-4x5'] = [1080, 1350, 1, () => cena(1080, 1350, AM, `${pic('go-slow', 240, 206, 760, gira(6))}${titulo(62, 56, 956)}${selo(36, 600, 330)}${gota(366, 996, 150)}${gota(690, 1014, 150)}${gota(866, 890, 126)}
  <div class="i" style="left:64px;top:1250px;font-size:38px;white-space:nowrap">Derrete R$ 1 por minuto. <b>Até 18/01.</b></div><img src="${logo('lento-logo')}" style="right:60px;top:1228px;width:160px">`)];
// celular: a navegação da loja cobre de x 310 a 770 e de y 1240 em diante
P['home-mobile'] = [1080, 1350, 1, () => cena(1080, 1350, AM, `${pic('go-slow', 318, 296, 742)}<div class="w" style="left:64px;top:56px;font-size:28px">Até 18 de janeiro</div>${titulo(62, 108, 956)}${selo(40, 592, 318)}
  <div class="i" style="left:64px;top:950px;font-size:41px;line-height:1.24">Derrete<br><b>R$ 1 por minuto.</b></div><div class="cta" style="left:64px;top:1086px;font-size:33px;padding:28px 34px 27px">Escolher</div>${gota(842, 1106, 128)}`)];
P['home-desktop'] = [1920, 720, 1, () => cena(1920, 720, AM, `<div class="w" style="left:92px;top:66px;font-size:19px">Até 18 de janeiro</div>${cabe('A gente não tem pressa.', 88, 118, 800, TINTA)}${cabe('Esse desconto tem.', 88, 184, 800, VM)}
  <div class="x" style="left:90px;top:312px;font-size:50px;letter-spacing:-.02em">R$ 20 OFF por camiseta</div><div class="i" style="left:92px;top:374px;font-size:34px">No carrinho, derrete R$ 1 por minuto.</div>
  <div class="cta" style="left:92px;top:452px;font-size:22px;padding:24px 34px 23px">Escolher a minha</div><div class="i" style="left:92px;top:634px;font-size:19px;font-weight:500">Uma compra por CPF. Não vale para moletom, ecobag e SALE.</div>
  ${trio([870, 120, 440], [1490, 112, 440], [1126, 26, 596])}`)];
const sabor = (bg, cor, nome, frase, peca, g) => [1080, 1350, 1, () => cena(1080, 1350, bg, `${pic(peca, 150, 268, 780, gira(g))}${cabe(nome, 62, 58, 956, cor, 138)}<div class="i" style="left:66px;top:206px;font-size:42px;color:${cor}">${frase}</div>
  <div class="i" data-cabe="952" data-max="38" style="left:64px;top:1262px;font-size:38px;color:${cor};white-space:nowrap">R$ 20 OFF no carrinho, derretendo R$ 1 por minuto.</div>`, cor)];
P['carrossel-1'] = [1080, 1350, 1, () => cena(1080, 1350, AM, `${cabe('Sabores da casa.', 62, 62, 956, TINTA)}${cabe('Todos derretem.', 62, 170, 956, VM)}<div class="i" style="left:64px;top:286px;font-size:37px;white-space:nowrap">R$ 20 OFF por camiseta, derretendo R$ 1 por minuto.</div>
  ${trio([-112, 440, 540], [652, 440, 540], [210, 384, 660])}<div class="w" style="left:64px;top:1268px;font-size:30px">Qual é o seu?</div><div class="w" style="right:62px;top:1268px;font-size:30px">Arrasta</div>`)];
P['carrossel-2'] = sabor('#CC2F55', CR, 'Manga Rosa', 'Sabor de quintal.', 'manga-rosa', -5);
P['carrossel-3'] = sabor('#487A22', CR, 'Caipirinha', 'Sabor de sexta à noite.', 'caipirinha', 5);
P['carrossel-4'] = sabor('#9C531D', CR, 'Caramelo', 'Sabor de calçada com sol.', 'caramelo', -5);
P['carrossel-5'] = sabor('#F08A1E', TINTA, 'Creative Juice', 'Sabor de ideia fresca.', 'creative-juice', 5);
P['carrossel-6'] = sabor('#EFE4CC', '#101C3F', 'Torra Lenta', 'Sabor de manhã sem alarme.', 'torra-lenta', -5);
const passo = (n, tx) => `<div style="display:flex"><b style="width:56px;flex:none">${n}.</b><span>${tx}</span></div>`;
P['carrossel-7'] = [1080, 1350, 1, () => cena(1080, 1350, AZ, `${cabe('Finalizou, congelou.', 62, 62, 956, CR)}${pic('go-slow-gelo', 250, 152, 580)}
  <div class="i" style="left:64px;top:900px;font-size:40px;width:960px;line-height:1.36">${passo(1, 'Pôs a camiseta no carrinho: R$ 20 OFF.')}${passo(2, 'O desconto derrete R$ 1 por minuto.')}${passo(3, 'Finalizou a compra, congelou por 30 min.')}</div>
  <div class="cta" style="left:64px;top:1096px;font-size:30px;padding:25px 34px 24px;background:${AM};color:${TINTA}">Link na bio</div>
  <div class="i" style="left:64px;top:1232px;font-size:28px;font-weight:500;width:940px">Até 18/01. Uma compra por CPF. Não vale para moletom, ecobag e SALE, nem soma com cupom.</div>`, CR)];
// stories: y 1530 a 1670 fica livre para o adesivo de link
P['story-1-convite'] = [1080, 1920, 2, () => cena(1080, 1920, AM, `${pic('go-slow', 206, 440, 800, gira(6))}${titulo(70, 262, 940)}${selo(40, 880, 340)}${gota(318, 1232, 146)}${gota(722, 1236, 146)}${gota(884, 1100, 122)}
  <div class="i" style="left:0;right:0;text-align:center;top:1462px;font-size:44px"><b>Escolha a sua no link.</b></div>`)];
const faixa = (y, h, bg, cor, n, px, py, pw, valor, t1, t2) => `<div class="cena" style="left:0;top:${y}px;width:1080px;height:${h}px;background:${bg};color:${cor}">${pic(n, px, py, pw)}<div class="x" style="left:482px;top:58px;font-size:112px;letter-spacing:-.01em">${valor}<span style="font-size:58px;margin-left:16px;letter-spacing:-.02em">OFF</span></div><div class="x" style="left:486px;top:186px;font-size:44px;letter-spacing:-.02em">${t1}</div><div class="i" style="left:486px;top:242px;font-size:39px;width:560px">${t2}</div></div>`;
P['story-2-como'] = [1080, 1920, 2, () => cena(1080, 1920, AM, `<div class="x" data-cabe="940" style="left:70px;top:252px;font-size:60px">Como funciona</div>
  ${faixa(376, 372, AM, TINTA, 'go-slow-cheio', 108, 12, 290, 'R$ 20', 'Pôs no carrinho', 'em cada camiseta')}${faixa(748, 372, VM, CR, 'go-slow-meio', 108, 12, 290, 'R$ 14', 'Foi derretendo', 'R$ 1 por minuto')}${faixa(1120, 800, AZ, CR, 'go-slow-gelo', 92, 22, 312, 'R$ 14', 'Finalizou, congelou', 'garantido por 30 minutos')}`)];
P['story-3-ultimo-dia'] = [1080, 1920, 2, () => cena(1080, 1920, VM, `${cabe('Hoje derrete', 70, 262, 940, CR)}<div class="x" data-igual style="left:70px;top:384px;color:${AM};font-size:60px">de vez.</div><div class="i" style="left:74px;top:516px;font-size:46px;line-height:1.25;color:${CR}">R$ 20 OFF por camiseta, derretendo<br>R$ 1 por minuto. <b>Só até 23h59.</b></div>
  ${pic('sobrou', -65, 49, 1195)}<div class="x" style="left:540px;top:1066px;font-size:64px;color:#4a2c0a;transform:translate(-50%,-50%) rotate(-90deg);letter-spacing:0">AMANHÃ JÁ ERA</div>`, CR)];
module.exports = { CSS, P, R, cena, pic, cabe, selo, gota, trio, arte, logo, AM, TINTA, VM, CR, GELO, AZ };
const AJUSTA = () => { const larg = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; }; for (const e of document.querySelectorAll('[data-cabe]')) { for (let i = 0; i < 4; i++) { const f = parseFloat(e.style.fontSize); e.style.fontSize = Math.min(+e.dataset.max || 999, f * (+e.dataset.cabe / larg(e))) + 'px'; } } for (const e of document.querySelectorAll('[data-igual]')) e.style.fontSize = e.previousElementSibling.style.fontSize; };
module.exports.AJUSTA = AJUSTA;
if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true }); const quero = (process.argv[2] || '').split(',').filter(Boolean); const fila = Object.keys(P).filter((k) => !quero.length || quero.some((q) => k.startsWith(q))); const b = await chromium.launch();
  await Promise.all(Array.from({ length: 4 }, async () => { while (fila.length) { const k = fila.shift(); const [w, h, s, f] = P[k]; const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s }); await p.setContent(`<style>${CSS}</style>${f()}`); await p.evaluate(() => document.fonts.ready); await p.evaluate(AJUSTA); await p.waitForTimeout(120);
    const png = /story/.test(k); await p.screenshot({ path: OUT + k + (png ? '.png' : '.jpg'), ...(png ? {} : { type: 'jpeg', quality: 93 }) }); await p.close(); } })); await b.close(); console.log(fs.readdirSync(OUT).join(' ')); })();
