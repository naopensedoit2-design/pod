// Parte A.3: conta o que o pixel e o rastreio próprio mandam por ação, SEM deixar nada sair.
// Tudo que vai para Meta/Google/TikTok e para /api/interesse, /api/carrinho/* é registrado e ABORTADO.
const { chromium, devices } = require("playwright");

const BASE = "https://lentoclub.com.br";
const SLUG = process.argv[2] || "camiseta-e02-run-club-off-white-oversized-classic";
const DEVICE = process.argv[3] || "iPhone 13";
const URL0 = `${BASE}/produto/${SLUG}?utm_source=auditoria&utm_medium=teste`;

const BLOCK_HOSTS = /(^|\.)(facebook\.com|facebook\.net|fbcdn\.net|googletagmanager\.com|google-analytics\.com|analytics\.tiktok\.com|doubleclick\.net)$/i;
const BLOCK_PATHS = /\/api\/(interesse|carrinho\/lead|carrinho\/parar)(\?|$)/;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices[DEVICE], locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const blocked = []; // tudo que foi abortado
  const sent = []; // pedidos que passaram (para ver o que mais a loja chama)
  let serverActions = 0;

  await ctx.route("**/*", (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const isAction = Boolean(req.headers()["next-action"]);
    if (isAction) {
      serverActions++;
      blocked.push({ why: "server-action", method: req.method(), url: req.url(), body: (req.postData() || "").slice(0, 200) });
      return route.abort();
    }
    if (BLOCK_HOSTS.test(u.hostname) || BLOCK_PATHS.test(u.pathname + u.search)) {
      blocked.push({ why: BLOCK_HOSTS.test(u.hostname) ? "terceiro" : "loja", method: req.method(), url: req.url().slice(0, 400), body: (req.postData() || "").slice(0, 600), type: req.resourceType() });
      return route.abort();
    }
    sent.push({ method: req.method(), url: req.url(), type: req.resourceType() });
    return route.continue();
  });

  await ctx.addInitScript(() => {
    // sendBeacon só registra (nunca envia): o que o código quis mandar para /api/interesse fica aqui
    window.__beacons = [];
    const t0 = performance.now();
    navigator.sendBeacon = function (url, data) {
      window.__beacons.push({ at: Math.round(performance.now() - t0), url: String(url), data: typeof data === "string" ? data : "[nao-texto]" });
      return true;
    };
  });

  const page = await ctx.newPage();
  const consoleMsgs = [];
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) consoleMsgs.push(`${m.type()}: ${m.text().slice(0, 200)}`);
  });
  page.on("pageerror", (e) => consoleMsgs.push("pageerror: " + String(e).slice(0, 200)));

  let lastFbq = 0;
  let lastBeacon = 0;
  let lastBlocked = 0;
  const snap = async (label) => {
    const st = await page.evaluate(() => ({
      url: location.pathname + location.search,
      fbq: (window.fbq && window.fbq.queue ? Array.from(window.fbq.queue).map((a) => Array.from(a)) : null),
      beacons: window.__beacons.slice(),
      ls: {
        "loja-utm": localStorage.getItem("loja-utm"),
        "loja-sid": localStorage.getItem("loja-sid"),
        "loja-lead": localStorage.getItem("loja-lead"),
        "loja-checkout": localStorage.getItem("loja-checkout") ? "(preenchido)" : null,
        "loja-carrinho": localStorage.getItem("loja-carrinho") ? "(tem itens)" : null,
      },
    }));
    const fbqNew = (st.fbq || []).slice(lastFbq);
    const beaconsNew = st.beacons.slice(lastBeacon);
    const blockedNew = blocked.slice(lastBlocked);
    lastFbq = (st.fbq || []).length;
    lastBeacon = st.beacons.length;
    lastBlocked = blocked.length;
    console.log(`\n=== ${label}  [${st.url}]`);
    console.log("  fbq novo:", JSON.stringify(fbqNew.map((a) => (a[0] === "track" ? `track ${a[1]}${a[2] && a[2].value != null ? " value=" + a[2].value : ""}${a[2] && a[2].content_ids ? " ids=" + a[2].content_ids : ""}` : a.join(" ")))));
    console.log("  beacon novo (/api/interesse):");
    for (const b of beaconsNew) console.log("    ", b.at + "ms", b.url, b.data);
    console.log("  requisições abortadas (terceiros/loja):", blockedNew.length);
    for (const b of blockedNew) console.log("    ", b.why, b.method, b.type || "", b.url.slice(0, 160), b.body ? "| corpo: " + b.body.slice(0, 200) : "");
    console.log("  localStorage:", JSON.stringify(st.ls));
    return st;
  };

  // 1) aterrissagem no produto com utm de teste
  await page.goto(URL0, { waitUntil: "load" });
  await page.waitForTimeout(4000);
  await snap("1. produto aberto com ?utm_source=auditoria&utm_medium=teste");

  // 2) escolher tamanho (cor já vem escolhida)
  const sizeBtns = page.locator('button[aria-pressed]').filter({ hasText: /^(PP|P|M|G|GG|XG)$/ });
  const nSizes = await sizeBtns.count();
  let chosen = null;
  for (let i = 0; i < nSizes; i++) {
    const b = sizeBtns.nth(i);
    if (await b.isEnabled()) {
      chosen = (await b.innerText()).trim();
      await b.click();
      break;
    }
  }
  console.log("\ntamanho escolhido:", chosen);
  await page.waitForTimeout(800);
  await snap("2. depois de escolher o tamanho");

  // 3) UM clique em Comprar
  await page.getByRole("button", { name: "Comprar", exact: true }).first().click();
  await page.waitForTimeout(2000);
  const drawerOpen = await page.getByRole("dialog", { name: "Carrinho" }).isVisible().catch(() => false);
  console.log("\ngaveta do carrinho aberta:", drawerOpen);
  await snap("3. UM clique em Comprar (gaveta abre)");

  // 4) fechar e abrir de novo a gaveta pelo ícone? (testa se abrir a gaveta dispara algo)
  await page.getByRole("button", { name: "Fechar carrinho" }).click();
  await page.waitForTimeout(800);
  await snap("4. fechar a gaveta (nada deve disparar)");

  // 5) ir ao checkout pelo carrinho
  const cartBtn = page.getByRole("button", { name: /carrinho/i }).first();
  if (await cartBtn.count()) await cartBtn.click();
  await page.waitForTimeout(800);
  await page.getByRole("link", { name: "Finalizar compra" }).click();
  await page.waitForURL("**/checkout", { timeout: 15000 });
  await page.waitForTimeout(4000);
  await snap("5. checkout aberto (navegação interna)");

  // 6) recarregar o checkout (volta de pagamento, F5, app trocou de aba)
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(4000);
  const st6 = await snap("6. checkout recarregado (hard reload)");

  // 7) voltar ao produto por link interno (navegação client-side) e ver se PageView repete
  await page.goBack({ waitUntil: "load" }).catch(() => {});
  await page.waitForTimeout(3000);
  await snap("7. voltar (history back)");

  console.log("\n--- resumo ---");
  console.log("server actions abortadas:", serverActions);
  console.log("total de requisições abortadas:", blocked.length, "| passaram:", sent.length);
  const own = sent.filter((r) => new URL(r.url).origin === BASE && /\/api\//.test(r.url));
  console.log("chamadas /api/* da loja que passaram:", own.map((r) => r.method + " " + r.url.replace(BASE, "")));
  const others = [...new Set(sent.map((r) => new URL(r.url).hostname))].filter((h) => h !== "lentoclub.com.br");
  console.log("outros hosts contatados:", others);
  console.log("console (erros/avisos):", consoleMsgs.length ? consoleMsgs : "nenhum");

  await browser.close();
})().catch((e) => {
  console.error("FALHA", e);
  process.exit(1);
});
