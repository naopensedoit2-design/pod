const { chromium, newGuardedContext, BASE } = require("./lib");
(async () => {
  const browser = await chromium.launch();
  for (const [dev, vp] of [["Pixel 7", { width: 360, height: 740 }], ["iPhone SE (3rd gen)", null]]) {
    const { ctx } = await newGuardedContext(browser, dev, vp ? { viewport: vp } : {});
    await ctx.addInitScript(() => { try { localStorage.setItem("lento-club-popup", String(Date.now())); } catch {} });
    const page = await ctx.newPage();
    for (const url of ["/", "/produtos", "/produto/camiseta-e02-run-club-off-white-oversized-classic", "/checkout"]) {
      await page.goto(BASE + url, { waitUntil: "load" });
      await page.waitForTimeout(2000);
      const r = await page.evaluate(() => {
        const de = document.documentElement;
        const base = de.scrollWidth;
        const out = { clientW: de.clientWidth, innerW: innerWidth, scrollW: base, culprit: null };
        let best = null;
        const walk = (el, depth) => {
          for (const ch of el.children) {
            const prev = ch.style.display;
            ch.style.display = "none";
            const after = de.scrollWidth;
            ch.style.display = prev;
            if (after < base) {
              const rc = ch.getBoundingClientRect();
              best = { tag: ch.tagName.toLowerCase(), cls: (ch.className && ch.className.toString()).slice(0, 60), w: Math.round(rc.width), after, text: (ch.innerText || "").replace(/\s+/g, " ").slice(0, 40) };
              walk(ch, depth + 1);
              return;
            }
          }
        };
        walk(document.body, 0);
        out.culprit = best;
        return out;
      });
      console.log((dev + (vp ? " 360" : "")).padEnd(24), url.slice(0, 30).padEnd(31), JSON.stringify(r));
    }
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error("FALHA", String(e).slice(0, 500)); process.exit(1); });
