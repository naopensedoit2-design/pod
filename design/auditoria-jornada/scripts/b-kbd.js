// Emula o teclado aberto encolhendo a altura da janela (como o WebView do Instagram no Android, que redimensiona).
const { chromium, devices, newGuardedContext, BASE } = require("./lib");
const OUT = require("path").join(__dirname, "..");
(async () => {
  const browser = await chromium.launch();
  for (const [dev, slug, kb] of [["iPhone SE (3rd gen)", "iphone-se", 300], ["Pixel 7", "pixel-7", 330]]) {
    const { ctx } = await newGuardedContext(browser, dev);
    await ctx.addInitScript(() => { try { localStorage.setItem("lento-club-popup", String(Date.now())); } catch {} document.addEventListener("submit", (e) => { e.preventDefault(); e.stopImmediatePropagation(); }, true); });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/produto/camiseta-e02-run-club-off-white-oversized-classic`, { waitUntil: "load" });
    await page.waitForTimeout(2000);
    const sz = page.locator("button[aria-pressed]").filter({ hasText: /^(P|M|G|GG)$/ });
    for (let i = 0; i < (await sz.count()); i++) if (await sz.nth(i).isEnabled()) { await sz.nth(i).tap(); break; }
    await page.getByRole("button", { name: "Comprar", exact: true }).first().tap();
    await page.waitForTimeout(800);
    await page.getByRole("link", { name: "Finalizar compra" }).tap();
    await page.waitForURL("**/checkout");
    await page.waitForTimeout(2500);
    const full = page.viewportSize();
    await page.setViewportSize({ width: full.width, height: full.height - kb });
    await page.waitForTimeout(400);
    const rows = [];
    for (const id of ["email", "name", "document", "phone", "cep", "number", "neighborhood", "city"]) {
      await page.evaluate((i) => document.getElementById(i).focus(), id);
      await page.waitForTimeout(350);
      const r = await page.evaluate((i) => {
        const el = document.getElementById(i);
        const rc = el.getBoundingClientRect();
        const header = document.querySelector("header");
        const hb = header ? header.getBoundingClientRect().bottom : 0;
        const form = document.querySelector("form");
        const bar = [...form.querySelectorAll("button[type=submit]")].pop().closest("div.fixed");
        const bt = bar ? bar.getBoundingClientRect().top : innerHeight;
        const barVisible = bar && !bar.className.includes("translate-y-full");
        const label = document.querySelector(`label[for=${i}]`);
        const lt = label ? label.getBoundingClientRect().top : rc.top;
        return { id: i, top: Math.round(rc.top), bottom: Math.round(rc.bottom), headerBottom: Math.round(hb), barTop: Math.round(bt), barVisible, vh: innerHeight, hidden: rc.top < hb || rc.bottom > (barVisible ? bt : innerHeight), labelHidden: lt < hb };
      }, id);
      rows.push(r);
    }
    console.log(`\n${dev}: janela ${full.width}x${full.height} → ${full.height - kb} com teclado de ${kb}px`);
    for (const r of rows) console.log("  ", JSON.stringify(r));
    await page.evaluate(() => document.getElementById("number").focus());
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${slug}-11-checkout-teclado-emulado-campo-numero.png`, scale: "css" });
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error("FALHA", String(e).slice(0, 500)); process.exit(1); });
