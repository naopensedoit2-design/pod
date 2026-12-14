// Ajudantes comuns dos testes: contexto de celular com TODO rastreio abortado (Meta, Google, TikTok, /api/interesse e /api/carrinho/*)
const { chromium, devices } = require("playwright");

const BASE = "https://lentoclub.com.br";
const BLOCK_HOSTS = /(^|\.)(facebook\.com|facebook\.net|fbcdn\.net|googletagmanager\.com|google-analytics\.com|analytics\.tiktok\.com|doubleclick\.net)$/i;
const BLOCK_PATHS = /\/api\/(interesse|carrinho\/lead|carrinho\/parar)(\?|$)/;

async function newGuardedContext(browser, deviceName, extra = {}) {
  const ctx = await browser.newContext({ ...devices[deviceName], locale: "pt-BR", timezoneId: "America/Sao_Paulo", ...extra });
  const log = { blocked: [], sent: [], serverActions: 0, failed: [] };
  await ctx.route("**/*", (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (req.headers()["next-action"]) {
      // nenhuma server action pode sair (criar pedido, cupom, newsletter): aborta e conta
      log.serverActions++;
      log.blocked.push({ why: "server-action", method: req.method(), url: req.url() });
      return route.abort();
    }
    if (BLOCK_HOSTS.test(u.hostname) || BLOCK_PATHS.test(u.pathname + u.search)) {
      log.blocked.push({ why: BLOCK_HOSTS.test(u.hostname) ? "terceiro" : "loja", method: req.method(), url: req.url().slice(0, 300), body: (req.postData() || "").slice(0, 400), type: req.resourceType() });
      return route.abort();
    }
    log.sent.push({ method: req.method(), url: req.url(), type: req.resourceType() });
    return route.continue();
  });
  await ctx.addInitScript(() => {
    // sendBeacon só registra (nunca envia)
    window.__beacons = [];
    const t0 = performance.now();
    navigator.sendBeacon = function (url, data) {
      window.__beacons.push({ at: Math.round(performance.now() - t0), url: String(url), data: typeof data === "string" ? data : "[nao-texto]" });
      return true;
    };
    // Medidas de desempenho: LCP, CLS e tempos
    window.__lcp = [];
    window.__cls = 0;
    try {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) window.__lcp.push({ t: Math.round(e.startTime), size: e.size, tag: e.element ? e.element.tagName : null, url: e.url || null, id: e.id || null });
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    } catch {}
  });
  return { ctx, log };
}

async function readState(page) {
  return page.evaluate(() => ({
    url: location.pathname + location.search,
    fbq: window.fbq && window.fbq.queue ? Array.from(window.fbq.queue).map((a) => Array.from(a)) : null,
    beacons: window.__beacons ? window.__beacons.slice() : [],
    ls: { utm: localStorage.getItem("loja-utm"), sid: localStorage.getItem("loja-sid"), lead: localStorage.getItem("loja-lead") },
  }));
}

const fbqLabel = (a) => (a[0] === "track" ? `track ${a[1]}` : a.slice(0, 2).join(" "));

module.exports = { chromium, devices, BASE, newGuardedContext, readState, fbqLabel };
