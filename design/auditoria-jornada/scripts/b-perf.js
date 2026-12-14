// Parte B.2: tempo de carregamento (LCP) do produto e do checkout em 4G lento (≈1,6 Mbps, 150 ms), com cache vazio.
const fs = require("fs");
const { chromium, newGuardedContext, BASE } = require("./lib");

const SLUG = "camiseta-e02-run-club-off-white-oversized-classic";
const DEVICES = [["iPhone SE (3rd gen)", "iphone-se"], ["iPhone 13", "iphone-13"], ["Pixel 7", "pixel-7"]];
const RUNS = Number(process.env.RUNS || 2);
const CPU = Number(process.env.CPU || 1);

async function seedCart(browser, dev) {
  // monta um carrinho de verdade (rastreio abortado) e devolve o JSON do localStorage
  const { ctx } = await newGuardedContext(browser, dev);
  await ctx.addInitScript(() => { try { localStorage.setItem("lento-club-popup", String(Date.now())); } catch {} });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/produto/${SLUG}`, { waitUntil: "load" });
  await page.waitForTimeout(2500);
  const btns = page.locator("button[aria-pressed]").filter({ hasText: /^(PP|P|M|G|GG|G1|G2|XG)$/ });
  for (let i = 0; i < (await btns.count()); i++) if (await btns.nth(i).isEnabled()) { await btns.nth(i).tap(); break; }
  await page.getByRole("button", { name: "Comprar", exact: true }).first().tap();
  await page.waitForTimeout(1200);
  const cart = await page.evaluate(() => localStorage.getItem("loja-carrinho"));
  await ctx.close();
  return cart;
}

async function measure(browser, dev, path, cart) {
  const { ctx } = await newGuardedContext(browser, dev);
  await ctx.addInitScript((c) => {
    try {
      localStorage.setItem("lento-club-popup", String(Date.now()));
      if (c) localStorage.setItem("loja-carrinho", c);
    } catch {}
  }, cart);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: Math.round((1.6 * 1024 * 1024) / 8), uploadThroughput: Math.round((750 * 1024) / 8) });
  if (CPU > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  let bytes = 0, reqs = 0;
  const byType = {};
  const reqType = {};
  cdp.on("Network.requestWillBeSent", (e) => { reqType[e.requestId] = e.type; });
  cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength || 0; reqs++; const t = reqType[e.requestId] || "?"; byType[t] = (byType[t] || 0) + (e.encodedDataLength || 0); });
  const t0 = Date.now();
  await page.goto(BASE + path, { waitUntil: "load", timeout: 120000 });
  const loadMs = Date.now() - t0;
  await page.waitForTimeout(7000);
  const m = await page.evaluate(() => {
    const lcp = window.__lcp[window.__lcp.length - 1] || null;
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    const nav = performance.getEntriesByType("navigation")[0];
    return { lcp, fcp: fcp ? Math.round(fcp.startTime) : null, ttfb: Math.round(nav.responseStart), dcl: Math.round(nav.domContentLoadedEventEnd), loadEv: Math.round(nav.loadEventEnd), cls: Math.round(window.__cls * 1000) / 1000 };
  });
  // quando o botão principal passou a responder (hidratação): o React pendura o fiber no elemento
  const hydrated = await page.evaluate(() => {
    const b = [...document.querySelectorAll("button, form")].find((e) => /comprar|ir para o pagamento/i.test(e.innerText || "") || e.tagName === "FORM");
    return b ? Object.keys(b).some((k) => k.startsWith("__reactProps")) : null;
  });
  await ctx.close();
  return { loadMs, ...m, hydrated, kb: Math.round(bytes / 1024), reqs, byTypeKb: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, Math.round(v / 1024)])) };
}

(async () => {
  const browser = await chromium.launch();
  const results = {};
  for (const [dev, slug] of DEVICES) {
    const cart = await seedCart(browser, dev);
    for (const [name, path] of [["produto", `/produto/${SLUG}`], ["checkout", "/checkout"]]) {
      for (let i = 0; i < RUNS; i++) {
        const r = await measure(browser, dev, path, name === "checkout" ? cart : null);
        (results[`${slug}/${name}`] ??= []).push(r);
        console.log(`${slug.padEnd(10)} ${name.padEnd(9)} run${i + 1}: LCP ${r.lcp ? r.lcp.t : "?"}ms (${r.lcp ? r.lcp.tag + " " + String(r.lcp.url || r.lcp.id || "").replace(BASE, "").slice(0, 70) : ""}) | FCP ${r.fcp} | TTFB ${r.ttfb} | load ${r.loadEv} | CLS ${r.cls} | ${r.kb} KB em ${r.reqs} req | por tipo(KB) ${JSON.stringify(r.byTypeKb)} | hidratou=${r.hydrated}`);
      }
    }
  }
  fs.writeFileSync(`${__dirname}/perf-cpu${CPU}.json`, JSON.stringify(results, null, 1));
  await browser.close();
})().catch((e) => { console.error("FALHA", String(e).slice(0, 600)); process.exit(1); });
