// Parte B: jornada produto → tamanho → carrinho → checkout → CEP → botão de pagar, em 3 telas de celular.
// NÃO digita e-mail/nome/telefone/CPF e NÃO toca no botão final. Só o CEP público 01310-100.
const fs = require("fs");
const path = require("path");
const { chromium, newGuardedContext, BASE } = require("./lib");
const auditDom = require("./audit-dom");

const OUT = require("path").join(__dirname, "..");
const DATA = __dirname;
const SLUG = process.env.SLUG || "camiseta-e02-run-club-off-white-oversized-classic";
const DEVICES = [
  ["iPhone SE (3rd gen)", "iphone-se"],
  ["iPhone 13", "iphone-13"],
  ["Pixel 7", "pixel-7"],
];
const ONLY = process.argv[2];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, slug] of DEVICES) {
    if (ONLY && ONLY !== slug) continue;
    const { ctx, log } = await newGuardedContext(browser, name);
    // rede de segurança: nenhum envio de formulário passa (o botão de pagar nunca dispara nada)
    await ctx.addInitScript(() => {
      document.addEventListener("submit", (e) => { e.preventDefault(); e.stopImmediatePropagation(); window.__submitBlocked = (window.__submitBlocked || 0) + 1; }, true);
      try { localStorage.setItem("lento-club-popup", String(Date.now())); } catch {} // o pop-up do clube é medido à parte
    });
    const page = await ctx.newPage();
    const consoleMsgs = [];
    page.on("console", (m) => { if (["error", "warning"].includes(m.type())) consoleMsgs.push(`${m.type()}: ${m.text().slice(0, 160)}`); });
    page.on("pageerror", (e) => consoleMsgs.push("pageerror: " + String(e).slice(0, 160)));
    const failed = [];
    page.on("requestfailed", (r) => failed.push(r.url().slice(0, 120)));

    const res = { device: name, viewport: null, taps: [], stages: {} };
    let taps = 0;
    const shot = async (n, label, full = false) => {
      const file = path.join(OUT, `${slug}-${n}-${label}.png`);
      await page.screenshot({ path: file, scale: "css", fullPage: full });
      return file;
    };
    const tap = async (loc, what) => {
      await loc.tap();
      taps++;
      res.taps.push(what);
    };

    // ---------------- 1. produto
    await page.goto(`${BASE}/produto/${SLUG}`, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    res.viewport = page.viewportSize();
    await shot("01", "produto-topo");
    const prod = await page.evaluate(() => {
      const top = (el) => (el ? Math.round(el.getBoundingClientRect().top + scrollY) : null);
      const q = (s) => document.querySelector(s);
      const comprar = [...document.querySelectorAll("button")].find((b) => /^comprar$/i.test(b.innerText.trim()));
      const sizes = [...document.querySelectorAll("button[aria-pressed]")].filter((b) => /^(PP|P|M|G|GG|XG)$/.test(b.innerText.trim()));
      const colors = [...document.querySelectorAll("button[aria-pressed][aria-label]")].filter((b) => !/^(PP|P|M|G|GG|XG)$/.test(b.innerText.trim()));
      const img = document.querySelector('main [class*="aspect-[3/4]"]');
      const header = q("header");
      const ajuda = [...document.querySelectorAll("a")].find((a) => /^ajuda$/i.test(a.textContent.trim()));
      const ar = ajuda ? ajuda.getBoundingClientRect() : null;
      return {
        vh: innerHeight,
        headerBottom: header ? Math.round(header.getBoundingClientRect().bottom + scrollY) : null,
        imageTop: top(img),
        imageH: img ? Math.round(img.getBoundingClientRect().height) : null,
        titleTop: top(q("h1")),
        priceTop: top(q("p.text-\\[24px\\]")),
        priceText: (q("p.text-\\[24px\\]") || {}).innerText,
        colorTop: colors[0] ? top(colors[0]) : null,
        colorCount: colors.length,
        sizeTop: sizes[0] ? top(sizes[0]) : null,
        sizeLabels: sizes.map((s) => s.innerText.trim() + (s.disabled ? "(x)" : "")),
        comprarTop: top(comprar),
        comprarBottom: comprar ? Math.round(comprar.getBoundingClientRect().bottom + scrollY) : null,
        ajuda: ar ? { top: Math.round(ar.top), left: Math.round(ar.left), w: Math.round(ar.width), h: Math.round(ar.height) } : null,
        deliveryText: (document.body.innerText.match(/chega em cerca de[^\n]*/) || [null])[0],
        pageH: document.documentElement.scrollHeight,
      };
    });
    res.stages.produto = { ...prod, audit: await page.evaluate(auditDom) };
    console.log(`\n##### ${name} ${JSON.stringify(res.viewport)}`);
    console.log("produto:", JSON.stringify(prod));

    // ---------------- 2. cor (já vem escolhida) e tamanho
    const sizeBtns = page.locator("button[aria-pressed]").filter({ hasText: /^(PP|P|M|G|GG|XG)$/ });
    let chosen = null;
    for (let i = 0; i < (await sizeBtns.count()); i++) {
      if (await sizeBtns.nth(i).isEnabled()) {
        await sizeBtns.nth(i).scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        chosen = (await sizeBtns.nth(i).innerText()).trim();
        await shot("02", "produto-cor-e-tamanho-antes");
        await tap(sizeBtns.nth(i), `tamanho ${chosen}`);
        break;
      }
    }
    await page.waitForTimeout(500);
    await shot("03", "produto-tamanho-escolhido");
    res.stages.tamanho = { chosen, scrollY: await page.evaluate(() => Math.round(scrollY)), audit: await page.evaluate(auditDom) };

    // ---------------- 3. Comprar → gaveta
    const comprar = page.getByRole("button", { name: "Comprar", exact: true }).first();
    await comprar.scrollIntoViewIfNeeded();
    await tap(comprar, "Comprar");
    await page.waitForTimeout(1500);
    await shot("04", "gaveta-carrinho");
    const drawerText = await page.getByRole("dialog", { name: "Carrinho" }).innerText();
    res.stages.gaveta = { text: drawerText.replace(/\n+/g, " | "), audit: await page.evaluate(auditDom) };
    console.log("gaveta:", res.stages.gaveta.text.slice(0, 600));

    // ---------------- 4. Finalizar compra → checkout
    await tap(page.getByRole("link", { name: "Finalizar compra" }), "Finalizar compra");
    await page.waitForURL("**/checkout", { timeout: 20000 });
    await page.waitForTimeout(3500);
    await page.evaluate(() => scrollTo(0, 0));
    await shot("05", "checkout-topo");
    const chk0 = await page.evaluate(() => {
      const form = document.querySelector("form");
      const txt = (s) => (document.querySelector(s) || {}).innerText;
      const summary = document.querySelector("details summary");
      const pay = [...form.querySelectorAll("button[type=submit]")];
      const aside = form.querySelector("aside");
      const mainPay = aside ? [...aside.querySelectorAll("button[type=submit]")][0] : null;
      const sticky = pay.find((b) => b !== mainPay);
      const frete = [...document.querySelectorAll("fieldset")].find((f) => /3\. frete/i.test(f.innerText));
      const pagamento = [...document.querySelectorAll("fieldset")].find((f) => /4\. pagamento/i.test(f.innerText));
      const fixedBar = sticky ? sticky.closest("div.fixed") : null;
      return {
        topResumo: summary ? summary.innerText.replace(/\n+/g, " | ") : null,
        freteBloco: frete ? frete.innerText.replace(/\n+/g, " | ") : null,
        pagamentoBloco: pagamento ? pagamento.innerText.replace(/\n+/g, " | ") : null,
        barraFixa: fixedBar ? fixedBar.innerText.replace(/\n+/g, " | ") : null,
        asideText: aside ? aside.innerText.replace(/\n+/g, " | ").slice(0, 700) : null,
        h1: txt("h1"),
        pageH: document.documentElement.scrollHeight,
        mainPayTop: mainPay ? Math.round(mainPay.getBoundingClientRect().top + scrollY) : null,
        vh: innerHeight,
        requiredAttr: [...form.querySelectorAll("[required]")].map((e) => e.id || e.name),
        allFields: [...form.querySelectorAll("input:not([type=hidden]), select")].map((e) => e.id || e.name || e.placeholder),
      };
    });
    res.stages.checkoutAntesCep = { ...chk0, audit: await page.evaluate(auditDom) };
    console.log("checkout antes do CEP:", JSON.stringify({ topo: chk0.topResumo, frete: chk0.freteBloco, barra: chk0.barraFixa, pagH: chk0.pageH, payTop: chk0.mainPayTop, vh: chk0.vh }));
    await shot("06", "checkout-pagina-inteira", true);

    // ---------------- 5. CEP público 01310-100: endereço automático e frete
    const cep = page.locator("#cep");
    await cep.scrollIntoViewIfNeeded();
    await tap(cep, "campo CEP");
    await page.keyboard.type("01310100", { delay: 60 });
    const t0 = Date.now();
    let attempts = 1;
    // o ViaCEP às vezes falha pelo proxy do ambiente de teste (CORS/ws_closed): tenta de novo até 3 vezes e registra
    for (; attempts <= 3; attempts++) {
      const ok = await page.waitForFunction(() => document.querySelector("#street") && document.querySelector("#street").value.length > 0, null, { timeout: 7000 }).then(() => true).catch(() => false);
      if (ok) break;
      await cep.fill("");
      await page.keyboard.type("01310100", { delay: 60 });
    }
    const tAddr = Date.now() - t0;
    await page.waitForTimeout(3000);
    await shot("07", "checkout-cep-endereco-e-frete");
    const chk1 = await page.evaluate(() => {
      const v = (id) => (document.getElementById(id) || {}).value;
      const frete = [...document.querySelectorAll("fieldset")].find((f) => /3\. frete/i.test(f.innerText));
      const form = document.querySelector("form");
      const aside = form.querySelector("aside");
      return {
        street: v("street"), neighborhood: v("neighborhood"), city: v("city"), state: v("state"), number: v("number"),
        freteBloco: frete ? frete.innerText.replace(/\n+/g, " | ") : null,
        resumo: aside ? aside.innerText.replace(/\n+/g, " | ").slice(0, 900) : null,
        barraFixa: (() => { const b = [...form.querySelectorAll("button[type=submit]")].pop(); const f = b && b.closest("div.fixed"); return f ? f.innerText.replace(/\n+/g, " | ") : null; })(),
      };
    });
    res.stages.checkoutDepoisCep = { ...chk1, msAteEndereco: tAddr };
    console.log("depois do CEP:", JSON.stringify(chk1).slice(0, 900), "| ms até endereço:", tAddr);

    // ---------------- 6. rolar até o botão de pagar (sem tocar)
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(800);
    await shot("08", "checkout-botao-pagar");
    const end = await page.evaluate(() => {
      const form = document.querySelector("form");
      const aside = form.querySelector("aside");
      const mainPay = aside ? aside.querySelector("button[type=submit]") : null;
      const sticky = [...form.querySelectorAll("button[type=submit]")].pop();
      const bar = sticky ? sticky.closest("div.fixed") : null;
      const r = (el) => (el ? (({ top, bottom, height }) => ({ top: Math.round(top), bottom: Math.round(bottom), h: Math.round(height) }))(el.getBoundingClientRect()) : null);
      return { vh: innerHeight, mainPay: r(mainPay), mainPayText: mainPay ? mainPay.innerText : null, bar: r(bar), barClasses: bar ? bar.className.includes("translate-y-full") : null };
    });
    res.stages.fimDaPagina = { ...end, audit: await page.evaluate(auditDom), submitBlocked: await page.evaluate(() => window.__submitBlocked || 0) };
    console.log("fim da página:", JSON.stringify(end));

    // rolar até o botão sem barra e conferir onde ele fica
    await page.evaluate(() => { const b = document.querySelector("form aside button[type=submit]"); b && b.scrollIntoView({ block: "center" }); });
    await page.waitForTimeout(600);
    await shot("09", "checkout-botao-pagar-centralizado");

    res.taps_total = taps;
    res.tapList = res.taps;
    res.console = consoleMsgs;
    res.failedRequests = failed;
    res.serverActionsAborted = log.serverActions;
    res.blocked = log.blocked.map((b) => `${b.why} ${b.method} ${b.url.slice(0, 80)}`);
    fs.writeFileSync(path.join(DATA, `journey-${slug}.json`), JSON.stringify(res, null, 1));
    console.log("toques feitos neste teste:", taps, JSON.stringify(res.taps), "| console:", consoleMsgs.length, "| server actions abortadas:", log.serverActions);
    await ctx.close();
  }
  await browser.close();
})().catch((e) => {
  console.error("FALHA", String(e).slice(0, 800));
  process.exit(1);
});
