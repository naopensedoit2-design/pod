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
// selo redondo com o desconto; d = diâmetro
const selo = (x, y, d, rot = -8) => `<div class="selo" style="left:${x}px;top:${y}px;width:${d}px;height:${d}px;transform:rotate(${rot}deg)"><span class="x" style="font-size:${d * .235}px;letter-spacing:-.045em">R$ 20</span><span class="x" style="font-size:${d * .235}px;letter-spacing:-.02em;margin-top:${d * -.012}px">OFF</span><span class="i" style="font-size:${d * .085}px;margin-top:${d * .022}px;line-height:1.16;font-weight:700">em cada camiseta</span></div>`;
const cena = (w, h, bg, miolo, cor = TINTA) => `<div class="cena" style="width:${w}px;height:${h}px;background:${bg};color:${cor}">${miolo}</div>`;
// o título em 3 linhas: a 1ª fala baixo, a 2ª grita, e "tem." deixa espaço para a gola
const titulo = (x, y, w) => `${cabe('A gente não tem pressa.', x, y, w, TINTA)}${cabe('Esse desconto', x, y + w * .070, w, VM)}<div class="x" data-igual style="left:${x}px;top:${y + w * .174}px;color:${VM};font-size:60px">tem.</div>`;
const P = {};
P['anuncio-4x5'] = [1080, 1350, 1, () => cena(1080, 1350, AM, `${pic('go-slow', 208, 226, 792)}${titulo(62, 54, 956)}${selo(34, 786, 346)}
  <div class="x" style="left:62px;top:1224px;font-size:42px;letter-spacing:-.02em">Derrete R$ 1 por minuto.</div><div class="i" style="left:64px;top:1274px;font-size:33px;line-height:1.3">No carrinho, até 18/01.</div><img src="${logo('lento-logo')}" style="right:58px;top:1216px;width:172px">`)];
P['home-mobile'] = [1080, 1350, 1, () => cena(1080, 1350, AM, `${pic('go-slow-palito', 292, 604, 780)}<div class="w" style="left:64px;top:56px;font-size:28px">De 2 a 18 de janeiro</div>${titulo(62, 108, 956)}
  <div class="i" style="left:64px;top:388px;font-size:41px;line-height:1.27">Pôs a camiseta no carrinho, ganhou R$ 20 OFF.<br>Só que derrete: R$ 1 por minuto.</div>
  <div class="cta" style="left:64px;top:512px;font-size:34px;padding:27px 30px 26px">Escolher a minha →</div>`)];
P['home-desktop'] = [1920, 720, 1, () => cena(1920, 720, AM, `<div class="w" style="left:92px;top:66px;font-size:19px">De 2 a 18 de janeiro</div>
  ${cabe('A gente não tem pressa.', 88, 116, 830, TINTA)}${cabe('Esse desconto tem.', 88, 184, 830, VM)}
  <div class="i" style="left:92px;top:304px;font-size:34px;line-height:1.36">Pôs a camiseta no carrinho, ganhou R$ 20 OFF.<br>Só que derrete: R$ 1 por minuto.</div>
  <div class="cta" style="left:92px;top:436px;font-size:22px;padding:24px 32px 23px">Escolher a minha →</div>
  <div class="i" style="left:92px;top:634px;font-size:19px;font-weight:500">Uma compra por CPF. Não vale para moletom, ecobag e SALE.</div>
  ${pic('manga-rosa-palito', 898, 92, 492)}${pic('torra-lenta-palito', 1446, 96, 492)}${pic('go-slow-palito', 1126, 26, 596, 'filter:drop-shadow(0 8px 22px rgba(90,60,0,.26))')}`)];
const sabor = (n, bg, cor, nome, frase, peca) => [1080, 1350, 1, () => cena(1080, 1350, bg, `${cabe(nome, 62, 58, 956, cor, 138)}<div class="i" style="left:66px;top:206px;font-size:42px;color:${cor}">${frase}</div>
  ${pic(peca, 162, 276, 758)}<div class="i" style="left:64px;top:1268px;font-size:34px;color:${cor}">R$ 20 OFF no carrinho, derretendo R$ 1 por minuto.</div><div class="w" style="right:62px;top:1280px;font-size:22px;color:${cor}">${n}/7</div>`, cor)];
P['carrossel-1'] = [1080, 1350, 1, () => cena(1080, 1350, AM, `${cabe('Sabores da casa.', 62, 62, 956, TINTA)}${cabe('Todos derretem.', 62, 170, 956, VM)}
  ${pic('manga-rosa', -92, 424, 560)}${pic('caipirinha', 612, 424, 560)}${pic('go-slow', 200, 352, 680, 'filter:drop-shadow(0 10px 26px rgba(90,60,0,.28))')}
  <div class="w" style="left:64px;top:1274px;font-size:27px">Qual é o seu?</div><div class="w" style="right:62px;top:1274px;font-size:27px">Arrasta →</div>`)];
P['carrossel-2'] = sabor(2, '#E8476A', CR, 'Manga Rosa', 'Sabor de quintal.', 'manga-rosa');
P['carrossel-3'] = sabor(3, '#5F9632', CR, 'Caipirinha', 'Sabor de sexta à noite.', 'caipirinha');
P['carrossel-4'] = sabor(4, '#A95C22', CR, 'Caramelo', 'Sabor de calçada com sol.', 'caramelo');
P['carrossel-5'] = sabor(5, '#F08A1E', TINTA, 'Creative Juice', 'Sabor de ideia fresca.', 'creative-juice');
P['carrossel-6'] = sabor(6, '#EFE4CC', '#101C3F', 'Torra Lenta', 'Sabor de manhã sem alarme.', 'torra-lenta');
P['carrossel-7'] = [1080, 1350, 1, () => cena(1080, 1350, AZ, `${cabe('Finalizou, congelou.', 62, 62, 956, CR)}${pic('go-slow-gelo', 268, 158, 544)}
  <div class="i" style="left:64px;top:892px;font-size:40px;width:960px;line-height:1.38"><b>1.</b> Pôs a camiseta no carrinho: R$ 20 OFF.<br><b>2.</b> O desconto derrete R$ 1 por minuto.<br><b>3.</b> Finalizou a compra, congelou por 30 minutos.</div>
  <div class="cta" style="left:64px;top:1094px;font-size:30px;padding:25px 34px 24px;background:${AM};color:${TINTA}">Link na bio</div>
  <div class="i" style="left:64px;top:1230px;font-size:28px;font-weight:500;width:830px">Até 18/01. Uma compra por CPF. Não vale para moletom, ecobag e SALE, nem soma com cupom.</div><div class="w" style="right:62px;top:1280px;font-size:22px">7/7</div>`, CR)];
P['story-1-convite'] = [1080, 1920, 2, () => cena(1080, 1920, AM, `${pic('go-slow', 196, 448, 830)}${titulo(70, 262, 940)}${selo(34, 1000, 346)}
  <div class="i c" style="top:1500px;font-size:42px"><b>Escolha a sua no link.</b></div>`)];
const faixa = (y, h, bg, cor, n, px, py, pw, valor, t1, t2) => `<div class="cena" style="left:0;top:${y}px;width:1080px;height:${h}px;background:${bg};color:${cor}">${pic(n, px, py, pw)}<div class="x" style="left:470px;top:104px;font-size:88px">${valor}</div><div class="x" style="left:474px;top:212px;font-size:45px;letter-spacing:-.02em">${t1}</div><div class="i" style="left:474px;top:272px;font-size:39px;width:540px">${t2}</div></div>`;
P['story-2-como'] = [1080, 1920, 2, () => cena(1080, 1920, AM, `<div class="x" data-cabe="940" style="left:70px;top:252px;font-size:60px">Como funciona</div>
  ${faixa(392, 424, AM, TINTA, 'go-slow-cheio', 92, 8, 326, 'R$ 20 OFF', 'Pôs no carrinho', 'em cada camiseta')}${faixa(816, 424, VM, CR, 'go-slow-meio', 92, 8, 326, 'R$ 14 OFF', 'Foi derretendo', 'R$ 1 por minuto')}${faixa(1240, 680, AZ, CR, 'go-slow-gelo', 78, 28, 352, 'R$ 14 OFF', 'Finalizou, congelou', 'garantido por 30 minutos')}`)];
P['story-3-ultimo-dia'] = [1080, 1920, 2, () => cena(1080, 1920, VM, `${cabe('Hoje derrete', 70, 262, 940, CR)}<div class="x" data-igual style="left:70px;top:384px;color:${AM};font-size:60px">de vez.</div>
  ${pic('sobrou', -117, -80, 1314)}<div class="x" style="left:540px;top:1066px;font-size:70px;color:#4a2c0a;transform:translate(-50%,-50%) rotate(-90deg);letter-spacing:0">SEM PRESSA</div>
  <div class="i c" style="top:1560px;font-size:45px;color:${CR}">R$ 20 OFF por camiseta, só até <b>23h59</b>.</div>`, CR)];
module.exports = { CSS, P, R, cena, pic, cabe, selo, arte, logo, AM, TINTA, VM, CR, GELO, AZ };
const AJUSTA = () => { const larg = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; }; for (const e of document.querySelectorAll('[data-cabe]')) { for (let i = 0; i < 4; i++) { const f = parseFloat(e.style.fontSize); e.style.fontSize = Math.min(+e.dataset.max || 999, f * (+e.dataset.cabe / larg(e))) + 'px'; } } for (const e of document.querySelectorAll('[data-igual]')) e.style.fontSize = e.previousElementSibling.style.fontSize; };
module.exports.AJUSTA = AJUSTA;
if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true }); const quero = (process.argv[2] || '').split(',').filter(Boolean); const fila = Object.keys(P).filter((k) => !quero.length || quero.some((q) => k.startsWith(q))); const b = await chromium.launch();
  await Promise.all(Array.from({ length: 4 }, async () => { while (fila.length) { const k = fila.shift(); const [w, h, s, f] = P[k]; const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s }); await p.setContent(`<style>${CSS}</style>${f()}`); await p.evaluate(() => document.fonts.ready); await p.evaluate(AJUSTA); await p.waitForTimeout(120);
    const png = /story/.test(k); await p.screenshot({ path: OUT + k + (png ? '.png' : '.jpg'), ...(png ? {} : { type: 'jpeg', quality: 93 }) }); await p.close(); } })); await b.close(); console.log(fs.readdirSync(OUT).join(' ')); })();
