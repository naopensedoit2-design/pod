// Parte A.3 (cont.): como a origem (utm / fbclid) viaja até os eventos, e o que acontece em recarga, toque duplo e barra fixa.
// Nada sai: tudo para Meta/Google/TikTok e /api/interesse é abortado ou só registrado.
const { chromium, newGuardedContext, readState, fbqLabel, BASE } = require("./lib");

const SLUG = "camiseta-e02-run-club-off-white-oversized-classic";

async function pickSize(page) {
  const btns = page.locator("button[aria-pressed]").filter({ hasText: /^(PP|P|M|G|GG|XG)$/ });
  const n = await btns.count();
  for (let i = 0; i < n; i++) {
    const b = btns.nth(i);
    if (await b.isEnabled()) {
      await b.tap();
      return (await b.innerText()).trim();
    }
  }
  return null;
}

function show(label, st, since = { f: 0, b: 0 }) {
  console.log(`\n--- ${label}  [${st.url}]`);
  console.log("  fbq:", JSON.stringify(st.fbq.slice(since.f).map(fbqLabel)));
  for (const b of st.beacons.slice(since.b)) console.log("  beacon:", b.data);
  console.log("  loja-utm:", st.ls.utm);
}

(async () => {
  const browser = await chromium.launch();

  // S1: entrada de anúncio de verdade: /produtos?utm... → cartão do produto (navegação interna) → tamanho → Comprar
  {
    const { ctx, log } = await newGuardedContext(browser, "iPhone 13");
    const page = await ctx.newPage();
    await page.goto(`${BASE}/produtos?utm_source=auditoria&utm_medium=teste&utm_campaign=auditoria-camp&utm_content=auditoria-conteudo&fbclid=AUDIT123`, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    let st = await readState(page);
    show("S1.1 listagem /produtos com utm+fbclid (entrada do anúncio)", st);
    const mark = { f: st.fbq.length, b: st.beacons.length };
    await page.locator('a[href^="/produto/"]').first().tap();
    await page.waitForURL("**/produto/**", { timeout: 15000 });
    await page.waitForTimeout(3500);
    st = await readState(page);
    show("S1.2 abriu o produto pelo cartão (navegação interna: PageView não repete, ViewContent sim)", st, mark);
    const mark2 = { f: st.fbq.length, b: st.beacons.length };
    const size = await pickSize(page);
    await page.getByRole("button", { name: "Comprar", exact: true }).first().tap();
    await page.waitForTimeout(1500);
    st = await readState(page);
    show(`S1.3 tamanho ${size} + Comprar (1 toque)`, st, mark2);
    console.log("  server actions abortadas:", log.serverActions, "| abortadas:", log.blocked.length);
    await ctx.close();
  }

  // S2: entrada só com fbclid (anúncio sem utm, ou link do Instagram): o que o rastreio próprio grava?
  {
    const { ctx } = await newGuardedContext(browser, "iPhone 13");
    const page = await ctx.newPage();
    await page.goto(`${BASE}/produto/${SLUG}?fbclid=AUDIT123`, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    await pickSize(page);
    const mark = { f: 0, b: 0 };
    await page.getByRole("button", { name: "Comprar", exact: true }).first().tap();
    await page.waitForTimeout(1500);
    show("S2 entrada SÓ com fbclid (sem utm): beacons", await readState(page), mark);
    await ctx.close();
  }

  // S3: entrada direta (sem nada) e, em seguida, outro "navegador" (contexto novo) sem nada: origem some
  {
    const { ctx } = await newGuardedContext(browser, "iPhone 13");
    const page = await ctx.newPage();
    await page.goto(`${BASE}/produto/${SLUG}`, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    await pickSize(page);
    await page.getByRole("button", { name: "Comprar", exact: true }).first().tap();
    await page.waitForTimeout(1500);
    show("S3 entrada direta (sem utm, sem fbclid)", await readState(page));
    await ctx.close();
  }

  // S4: recarga do produto e do checkout (F5): quantos eventos repetem?
  {
    const { ctx } = await newGuardedContext(browser, "iPhone 13");
    const page = await ctx.newPage();
    await page.goto(`${BASE}/produto/${SLUG}?utm_source=auditoria`, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    await pickSize(page);
    await page.getByRole("button", { name: "Comprar", exact: true }).first().tap();
    await page.waitForTimeout(1200);
    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(3500);
    show("S4.1 F5 no produto (documento novo: contadores zeram)", await readState(page));
    await page.goto(`${BASE}/checkout`, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    show("S4.2 abrir /checkout direto (link do e-mail, volta do pagamento)", await readState(page));
    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(3500);
    show("S4.3 F5 no checkout", await readState(page));
    await ctx.close();
  }

  // S5: toque duplo em Comprar (dedo rápido): quantos eventos saem?
  {
    const { ctx } = await newGuardedContext(browser, "iPhone SE (3rd gen)");
    const page = await ctx.newPage();
    await page.goto(`${BASE}/produto/${SLUG}?utm_source=auditoria`, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    await pickSize(page);
    const btn = page.getByRole("button", { name: "Comprar", exact: true }).first();
    await btn.scrollIntoViewIfNeeded();
    const box = await btn.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const base = await readState(page);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(90);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(1500);
    const st = await readState(page);
    show("S5 dois toques em 90 ms no mesmo ponto de Comprar", st, { f: base.fbq.length, b: base.beacons.length });
    const open = await page.getByRole("dialog", { name: "Carrinho" }).isVisible().catch(() => false);
    const qty = await page.evaluate(() => JSON.parse(localStorage.getItem("loja-carrinho") || "{}")?.state?.lines?.map((l) => l.quantity));
    console.log("  gaveta aberta depois dos 2 toques:", open, "| quantidades no carrinho:", JSON.stringify(qty));
    await ctx.close();
  }

  // S6: barra fixa "Comprar" (aparece quando o botão principal sai da tela): 1 toque = 1 evento?
  {
    const { ctx } = await newGuardedContext(browser, "iPhone 13");
    const page = await ctx.newPage();
    await page.goto(`${BASE}/produto/${SLUG}?utm_source=auditoria`, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    await pickSize(page);
    await page.mouse.wheel(0, 1400);
    await page.waitForTimeout(1200);
    const base = await readState(page);
    const bar = page.locator('div[role="region"][aria-label="Comprar"] button');
    console.log("\n  barra fixa visível:", await bar.isVisible());
    await bar.tap();
    await page.waitForTimeout(1500);
    show("S6 toque em Comprar da BARRA FIXA", await readState(page), { f: base.fbq.length, b: base.beacons.length });
    await ctx.close();
  }

  await browser.close();
})().catch((e) => {
  console.error("FALHA", e);
  process.exit(1);
});
