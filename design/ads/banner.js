const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const R = '/home/user/pod/'; const f = (p) => 'file://' + path.join(R, p);
const FONT = `@font-face{font-family:Archivo;src:url(${f('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2')}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
@font-face{font-family:Inter;src:url(${f('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}) format('woff2');font-weight:100 900}*{margin:0;padding:0;box-sizing:border-box}`;
const FOTO = f('public/products/modelos/v4/e01-classic-off-white-modelo-sofa-frente.webp');
const LOGO = f('design/ads/logo-creme.svg');
const wide = 'font-family:Archivo;font-stretch:125%;font-weight:800;letter-spacing:.2em;text-transform:uppercase';
const pages = {
  'banner-black-mobile': [1080, 1350, `<div style="position:relative;width:1080px;height:1350px;background:url(${FOTO}) center 30%/cover">
   <div style="position:absolute;inset:auto 0 0 0;height:820px;background:linear-gradient(rgba(25,14,8,0) 0%,rgba(25,14,8,.6) 35%,rgba(25,14,8,.9) 70%,rgba(25,14,8,.94) 100%)"></div>
   <img src="${LOGO}" style="position:absolute;left:70px;top:70px;width:240px">
   <div style="position:absolute;left:70px;right:70px;bottom:90px;color:#f1e9d8">
     <div style="${wide};font-size:24px;opacity:.9">Black Lento · até 07/12</div>
     <div style="font-family:Archivo;font-weight:700;font-size:96px;line-height:.98;margin-top:22px">20% off<br>no Pix</div>
     <div style="font-family:Inter;font-size:30px;margin-top:22px;opacity:.92">Frete grátis a partir de 2 camisetas.</div>
     <div style="display:inline-block;margin-top:40px;background:#f1e9d8;color:#111;${wide};font-size:24px;padding:24px 40px">Ver a coleção</div></div></div>`],
  'banner-black-desktop': [1920, 720, `<div style="display:flex;width:1920px;height:720px;background:#c4252f">
   <div style="flex:1;display:flex;flex-direction:column;justify-content:center;padding:0 120px;color:#f1e9d8">
     <img src="${LOGO}" style="width:220px;margin-bottom:46px">
     <div style="${wide};font-size:20px;opacity:.9">Black Lento · até 07/12</div>
     <div style="font-family:Archivo;font-weight:700;font-size:96px;line-height:.98;margin-top:18px">20% off no Pix</div>
     <div style="font-family:Inter;font-size:26px;margin-top:20px;opacity:.92">Frete grátis a partir de 2 camisetas. Arrive late, leave later.</div>
     <div style="align-self:flex-start;margin-top:36px;background:#f1e9d8;color:#111;${wide};font-size:20px;padding:20px 36px">Ver a coleção</div></div>
   <div style="width:960px;height:720px;background:url(${FOTO}) center 32%/cover"></div></div>`],
};
(async () => { const b = await chromium.launch();
  for (const [n, [w, h, body]] of Object.entries(pages)) { const p = await b.newPage({ viewport: { width: w, height: h } });
    const t = path.join(__dirname, '.tmp-' + n + '.html'); fs.writeFileSync(t, `<html><head><meta charset="utf-8"><style>${FONT}</style></head><body>${body}</body></html>`);
    await p.goto('file://' + t, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(R, 'public/banners', n + '.jpg'), type: 'jpeg', quality: 88 }); fs.unlinkSync(t); await p.close(); }
  await b.close(); })();
