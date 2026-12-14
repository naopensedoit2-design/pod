const { chromium, newGuardedContext, BASE } = require("./lib");
const OUT = require("path").join(__dirname, "..");
(async () => {
  const browser = await chromium.launch();
  for (const [dev, slug] of [["iPhone SE (3rd gen)", "iphone-se"], ["iPhone 13", "iphone-13"], ["Pixel 7", "pixel-7"]]) {
    const { ctx } = await newGuardedContext(browser, dev); // visitante novo: sem a marca de "já vi o pop-up"
    const page = await ctx.newPage();
    await page.goto(`${BASE}/produto/camiseta-e02-run-club-off-white-oversized-classic?utm_source=auditoria`, { waitUntil: "load" });
    await page.waitForTimeout(2500);
    const t0 = Date.now();
    let shown = false, info = null;
    for (let i = 0; i < 60 && !shown; i++) {
      await page.mouse.wheel(0, 180);
      await page.waitForTimeout(350);
      info = await page.evaluate(() => {
        const dlg = document.querySelector('[role=dialog][aria-labelledby="club-title"]');
        const max = document.documentElement.scrollHeight - innerHeight;
        const buy = [...document.querySelectorAll("button")].find((b) => /^comprar$/i.test(b.innerText.trim()));
        return { open: !!dlg, scrollY: Math.round(scrollY), pct: Math.round((scrollY / max) * 100), vh: innerHeight, buyTop: buy ? Math.round(buy.getBoundingClientRect().top) : null };
      });
      shown = info.open;
    }
    console.log(dev.padEnd(22), "pop-up apareceu:", shown, JSON.stringify(info), "após", Math.round((Date.now() - t0) / 1000) + "s de rolagem");
    if (shown) {
      await page.screenshot({ path: `${OUT}/${slug}-10-popup-clube-no-produto.png`, scale: "css" });
      const box = await page.evaluate(() => {
        const d = document.querySelector('[role=dialog][aria-labelledby="club-title"]').getBoundingClientRect();
        const x = [...document.querySelectorAll('[role=dialog][aria-labelledby="club-title"] button')].map((b) => ({ t: (b.getAttribute("aria-label") || b.innerText).trim(), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) }));
        const f = document.querySelector('[role=dialog][aria-labelledby="club-title"] input');
        return { dialogTop: Math.round(d.top), dialogH: Math.round(d.height), vh: innerHeight, buttons: x, inputFont: f ? getComputedStyle(f).fontSize : null };
      });
      console.log("   pop-up:", JSON.stringify(box));
    }
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error("FALHA", String(e).slice(0, 500)); process.exit(1); });
