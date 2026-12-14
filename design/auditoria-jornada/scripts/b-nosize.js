const { chromium, newGuardedContext, readState, fbqLabel, BASE } = require("./lib");
const OUT = require("path").join(__dirname, "..");
(async () => {
  const browser = await chromium.launch();
  const { ctx } = await newGuardedContext(browser, "iPhone SE (3rd gen)");
  await ctx.addInitScript(() => { try { localStorage.setItem("lento-club-popup", String(Date.now())); } catch {} });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/produto/camiseta-e02-run-club-off-white-oversized-classic?utm_source=auditoria`, { waitUntil: "load" });
  await page.waitForTimeout(3000);
  const base = await readState(page);
  const bar = page.locator('div[role="region"][aria-label="Comprar"] button');
  console.log("barra Comprar visível no topo:", await bar.isVisible(), "| scrollY:", await page.evaluate(() => scrollY));
  await bar.tap(); // 1º toque, sem tamanho
  await page.waitForTimeout(1500);
  const st = await readState(page);
  console.log("depois do 1º toque (sem tamanho): scrollY", await page.evaluate(() => Math.round(scrollY)), "| gaveta aberta:", await page.getByRole("dialog", { name: "Carrinho" }).isVisible().catch(() => false), "| erro visível:", await page.getByText("Selecione um tamanho.").first().isVisible().catch(() => false));
  console.log("fbq novo:", JSON.stringify(st.fbq.slice(base.fbq.length).map(fbqLabel)), "| beacons novos:", st.beacons.length - base.beacons.length);
  await page.screenshot({ path: `${OUT}/iphone-se-12-comprar-sem-tamanho-erro.png`, scale: "css" });
  await browser.close();
})().catch((e) => { console.error("FALHA", String(e).slice(0, 500)); process.exit(1); });
