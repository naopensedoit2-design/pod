// Monta PNG (alfa binário, recortado) e SVG de cada estampa e uma prévia sobre a cor da malha.
// Uso: node build.js [ids...]   (PXMM=4 para esboço; padrão 11.811 = 300 DPI)
const path = require("path");
const fs = require("fs");
const { sharp, render } = require("../../tools/lib.js");
const K = require("./kit.js");
K.LOG.on = !!process.env.TEXTCHK;
const PXMM = +process.env.PXMM || 300 / 25.4;
const OUT = process.env.OUT || path.join(__dirname, "..", process.env.PXMM ? "esboco" : "arte");
fs.mkdirSync(OUT, { recursive: true });
const mods = fs.readdirSync(__dirname).filter((f) => /^conceitos-\d+\.js$/.test(f)).sort();
const all = mods.flatMap((m) => require("./" + m));
const only = process.argv.slice(2);
const PAD = +process.env.PAD || 6;
const svgOf = (d) => `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round((d.w + 2 * PAD) * PXMM)}" height="${Math.round((d.h + 2 * PAD) * PXMM)}" viewBox="0 0 ${d.w + 2 * PAD} ${d.h + 2 * PAD}"><g transform="translate(${PAD} ${PAD})">${d.inner}</g></svg>`;
(async () => {
  for (const c of all) {
    if (only.length && !only.includes(c.id)) continue;
    K.LOG.items = [];
    const back = c.back(); const logBack = K.LOG.items; K.LOG.items = [];
    const chestRaw = c.chest(); const logChest = K.LOG.items;
    const names = {};
    {
      const base = path.join(OUT, `${c.id}-costas`);
      if (!process.env.PXMM) fs.writeFileSync(base + ".svg", svgOf(back).replace(/width="\d+" height="\d+"/, `width="${back.w + 2 * PAD}mm" height="${back.h + 2 * PAD}mm"`));
      names.costas = await render(svgOf(back), base + ".png", { dpi: Math.round(PXMM * 25.4) });
    }
    {
      // peito: mede, ajusta para a largura-alvo (cm) e renderiza de novo
      const base = path.join(OUT, `${c.id}-peito`);
      let r = await render(svgOf(chestRaw), base + ".png", { dpi: Math.round(PXMM * 25.4) });
      const target = c.peitoCm || 9;
      let d = chestRaw;
      var kChest = 1;
      if (Math.abs(r.wcm - target) / target > 0.03) {
        const k = target / r.wcm;
        kChest = k;
        d = { w: chestRaw.w * k, h: chestRaw.h * k, inner: `<g transform="scale(${k})">${chestRaw.inner}</g>` };
        r = await render(svgOf(d), base + ".png", { dpi: Math.round(PXMM * 25.4) });
      }
      if (!process.env.PXMM) fs.writeFileSync(base + ".svg", svgOf(d).replace(/width="\d+" height="\d+"/, `width="${d.w + 2 * PAD}mm" height="${d.h + 2 * PAD}mm"`));
      names.peito = r;
    }
    if (process.env.TEXTCHK) {
      const mn = (a) => a.reduce((m, x) => (x.cap < m.cap ? x : m), { cap: 1e9, s: "" });
      const mb = mn(logBack), mc = mn(logChest);
      console.log(`  TEXTO mínimo: costas ${mb.cap.toFixed(2)} mm "${mb.s}" | peito ${(mc.cap * kChest).toFixed(2)} mm "${mc.s}" (k=${kChest.toFixed(2)})`);
    }
    console.log(c.id, c.nome, `costas ${names.costas.wcm}x${names.costas.hcm}cm`, `peito ${names.peito.wcm}x${names.peito.hcm}cm`);
    // prévia: costas + peito sobre a cor da malha
    const W = 1000, H = 640;
    const bw = 440, bh = Math.round(bw * (names.costas.h / names.costas.w));
    const scaleH = Math.min(1, 560 / bh);
    const bh2 = Math.round(bh * scaleH), bw2 = Math.round(bw * scaleH);
    const b = await sharp(path.join(OUT, `${c.id}-costas.png`)).resize(bw2, bh2).toBuffer();
    const cw = Math.round(bw2 * (names.peito.wcm / names.costas.wcm));
    const p = await sharp(path.join(OUT, `${c.id}-peito.png`)).resize({ width: Math.max(20, cw) }).toBuffer();
    const pm = await sharp(p).metadata();
    await sharp({ create: { width: W, height: H, channels: 3, background: c.bg } })
      .composite([{ input: b, left: 60, top: Math.round((H - bh2) / 2) }, { input: p, left: 60 + bw2 + 90, top: 120 }])
      .jpeg({ quality: 90 }).toFile(path.join(OUT, `${c.id}-previa.jpg`));
  }
})();
