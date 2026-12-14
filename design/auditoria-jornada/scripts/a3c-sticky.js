const { chromium, newGuardedContext, readState, fbqLabel, BASE } = require("./lib");
const SLUG = "camiseta-e02-run-club-off-white-oversized-classic";
(async () => {
  const browser = await chromium.launch();
  const { ctx } = await newGuardedContext(browser, "iPhone 13");
  // visitante que já viu o pop-up do clube (7 dias): isola o teste da barra fixa
  await ctx.addInitScript(() => { try { localStorage.setItem("lento-club-popup", String(Date.now())); } catch {} });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/produto/${SLUG}?utm_source=auditoria`, { waitUntil: "load" });
  await page.waitForTimeout(3500);
  const btns = page.locator("button[aria-pressed]").filter({ hasText: /^(PP|P|M|G|GG|XG)$/ });
  for (let i = 0; i < await btns.count(); i++) { if (await btns.nth(i).isEnabled()) { await btns.nth(i).tap(); break; } }
  await page.mouse.wheel(0, 1000);
  await page.waitForTimeout(1200);
  const base = await readState(page);
  const bar = page.locator('div[role="region"][aria-label="Comprar"] button');
  console.log("barra fixa visível:", await bar.isVisible());
  await bar.tap();
  await page.waitForTimeout(1500);
  const st = await readState(page);
  console.log("fbq novo:", JSON.stringify(st.fbq.slice(base.fbq.length).map(fbqLabel)));
  for (const b of st.beacons.slice(base.beacons.length)) console.log("beacon:", b.data);
  await browser.close();
})().catch((e) => { console.error("FALHA", String(e).slice(0, 400)); process.exit(1); });
