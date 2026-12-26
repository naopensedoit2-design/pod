// Teste de fumaça do checkout, SÓ LEITURA: produto → tamanho → Comprar → gaveta → checkout em 2 etapas (dados de mentira →
// CEP público e pagamento) → confere que o botão de pagar existe. Roda depois de cada publicação para pegar erro antes do cliente.
//
// Uso:  npm run smoke:checkout                          (loja no ar: https://lentoclub.com.br)
//       npm run smoke:checkout -- http://localhost:3000 (outro endereço)
//       opções: --slug=<produto>  --device="iPhone 13"  --cep=01310100
//
// Garantias (o script nunca faz nada que mude a loja):
//  - na etapa 1 digita só dados de mentira (teste@example.com, um CPF de exemplo) e eles nunca saem do navegador: o lead do
//    carrinho abandonado, o rastreio e qualquer server action são barrados (abaixo); o CEP é público (01310-100, Av. Paulista);
//  - não toca no botão de pagar ("Pagar com Pix" ou "Ir para o pagamento"): qualquer envio de formulário é barrado e conta como falha;
//  - aborta tudo que seria rastreio (Meta, Google, TikTok, /api/interesse, /api/carrinho/*) e qualquer server action.
// Precisa do Playwright (não é dependência do projeto): `npx playwright install chromium` se não houver.
// Saída: 0 = tudo certo, 1 = alguma conferência falhou, 2 = sem Playwright.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const args = process.argv.slice(2);
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const BASE = (args.find((a) => /^https?:\/\//.test(a)) ?? "https://lentoclub.com.br").replace(/\/$/, "");
const SLUG = opt("slug") ?? process.env.SMOKE_SLUG ?? "";
const CEP = (opt("cep") ?? "01310100").replace(/\D/g, "");
const DEVICES = opt("device") ? [opt("device")] : ["iPhone SE (3rd gen)", "Pixel 7"];
/** Produto da loja no ar; se sumir, o script procura o primeiro da lista de produtos. */
const DEFAULT_SLUG = "camiseta-e02-run-club-off-white-oversized-classic";

let playwright;
try {
  playwright = require("playwright");
} catch {
  console.error("Playwright não encontrado. Instale com: npx playwright install chromium (ou rode onde ele já existe).");
  process.exit(2);
}
const { chromium, devices } = playwright;

const BLOCK_HOSTS = /(^|\.)(facebook\.com|facebook\.net|fbcdn\.net|googletagmanager\.com|google-analytics\.com|analytics\.tiktok\.com|doubleclick\.net)$/i;
const BLOCK_PATHS = /\/api\/(interesse|carrinho\/lead|carrinho\/parar)(\?|$)/;
const SIZE = /^(PP|P|M|G|GG|XG|XGG|G1|G2|G3|G4|U|ÚNICO|UNICO)$/i;
/** Palavras que não podem aparecer nos textos para o cliente (aviso, não falha: parte do texto vem do painel). */
const FORBIDDEN = /produ[çc][ãa]o|produzid|sob demanda|sob encomenda|®/i;

const failures = [];
const warnings = [];

async function step(device, name, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    console.log(`  ok      ${name}${detail ? ` — ${detail}` : ""} (${Date.now() - t0} ms)`);
  } catch (err) {
    const msg = String(err?.message ?? err).split("\n")[0].slice(0, 300);
    console.log(`  FALHOU  ${name} — ${msg}`);
    failures.push(`${device}: ${name} — ${msg}`);
    throw err;
  }
}

function warn(device, text) {
  console.log(`  aviso   ${text}`);
  warnings.push(`${device}: ${text}`);
}

async function discoverSlug(browser) {
  const page = await browser.newPage();
  try {
    await page.goto(`${BASE}/produtos`, { waitUntil: "load", timeout: 30000 });
    const href = await page.locator('a[href^="/produto/"]').first().getAttribute("href", { timeout: 15000 });
    return href ? href.replace(/^\/produto\//, "").split(/[?#]/)[0] : null;
  } finally {
    await page.close();
  }
}

async function runDevice(browser, deviceName, slug) {
  console.log(`\n== ${deviceName} · ${BASE}/produto/${slug}`);
  const ctx = await browser.newContext({ ...devices[deviceName], locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const guard = { serverActions: 0, blocked: 0, submits: 0 };
  await ctx.route("**/*", (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (req.headers()["next-action"]) {
      guard.serverActions++; // criar pedido, cupom, newsletter: nunca sai
      return route.abort();
    }
    if (BLOCK_HOSTS.test(u.hostname) || BLOCK_PATHS.test(u.pathname + u.search)) {
      guard.blocked++;
      return route.abort();
    }
    return route.continue();
  });
  await ctx.addInitScript(() => {
    // rede de segurança: nenhum formulário é enviado (o botão de pagar nunca dispara nada)
    document.addEventListener(
      "submit",
      (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.__smokeSubmits = (window.__smokeSubmits || 0) + 1;
      },
      true,
    );
    try {
      localStorage.setItem("lento-club-popup", String(Date.now())); // o pop-up do clube não cobre a tela
    } catch {}
    navigator.sendBeacon = () => true;
  });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(String(e).slice(0, 200)));
  page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text().slice(0, 200)));

  let broke = false;
  try {
    await step(deviceName, "produto abre", async () => {
      const res = await page.goto(`${BASE}/produto/${slug}`, { waitUntil: "load", timeout: 45000 });
      if (!res || res.status() >= 400) throw new Error(`HTTP ${res?.status()}`);
      const title = (await page.locator("h1").first().innerText({ timeout: 15000 })).trim();
      if (!title) throw new Error("sem título (h1)");
      return title.slice(0, 60);
    });

    await step(deviceName, "escolhe o tamanho", async () => {
      const sizes = page.locator("button[aria-pressed]").filter({ hasText: SIZE });
      const total = await sizes.count();
      if (total === 0) return "peça sem tamanho";
      for (let i = 0; i < total; i++) {
        if (await sizes.nth(i).isEnabled()) {
          const label = (await sizes.nth(i).innerText()).trim();
          await sizes.nth(i).scrollIntoViewIfNeeded();
          await sizes.nth(i).tap();
          return `tamanho ${label}`;
        }
      }
      throw new Error("nenhum tamanho disponível (use --slug=<outro produto>)");
    });

    await step(deviceName, "Comprar abre a gaveta do carrinho", async () => {
      const buy = page.getByRole("button", { name: "Comprar", exact: true }).first();
      await buy.scrollIntoViewIfNeeded();
      await buy.tap();
      const drawer = page.getByRole("dialog", { name: "Carrinho" });
      await drawer.getByRole("link", { name: "Finalizar compra" }).waitFor({ state: "visible", timeout: 15000 });
      return "gaveta com 'Finalizar compra'";
    });

    await step(deviceName, "Finalizar compra leva ao checkout", async () => {
      await page.getByRole("link", { name: "Finalizar compra" }).tap();
      await page.waitForURL("**/checkout", { timeout: 30000 });
      // desde 18/12 o CPF vem primeiro; e-mail, nome e celular aparecem com o CPF válido
      await page.locator("#document").waitFor({ state: "visible", timeout: 20000 });
      return "etapa 1 (CPF primeiro) na tela";
    });

    await step(deviceName, "etapa 1 não deixa pular o CPF", async () => {
      const go = page.locator("#etapa-1").getByRole("button", { name: "Continuar" });
      await go.tap();
      await page.locator("#document-error").waitFor({ state: "visible", timeout: 5000 });
      if (await page.locator("#cep").count()) throw new Error("a etapa 2 abriu sem o CPF");
      // CPF de exemplo (dígitos válidos, de documentação): só existe neste navegador de teste
      await page.locator("#document").fill("52998224725");
      await page.locator("#email").waitFor({ state: "visible", timeout: 5000 });
      await page.locator("#email").fill("teste@example.com");
      await page.locator("#name").fill("Teste Fumaca");
      await page.locator("#phone").fill("11999999999");
      await go.tap();
      await page.locator("#cep").waitFor({ state: "visible", timeout: 5000 });
      return "sem CPF: aviso no campo; com CPF: abre os outros campos e a entrega";
    });

    await step(deviceName, "CEP público calcula frete e prazo", async () => {
      const cep = page.locator("#cep");
      await cep.scrollIntoViewIfNeeded();
      await cep.tap();
      await page.keyboard.type(CEP, { delay: 60 });
      // o frete vem do nosso servidor (/api/shipping); o endereço vem de ViaCEP/BrasilAPI (terceiros, pode falhar)
      await page.waitForFunction(
        () => {
          const t = document.querySelector("#etapa-2")?.textContent || "";
          // #number só aparece depois do CEP: antes dele a tela já diz "Frete grátis para todo o Brasil"
          return document.querySelector("#number") && /dias úteis/i.test(t) && /(Frete grátis|Frete R\$)/i.test(t);
        },
        null,
        { timeout: 30000 },
      );
      const text = (await page.locator("#etapa-2").innerText()).match(/Frete[^\n]*/i)?.[0] ?? "";
      // endereço achado pelo CEP: fica no cartão (sem o campo #street) ou preenchido no campo
      const street = (await page.locator("#street").count()) ? await page.locator("#street").inputValue() : "cartão";
      if (!street) warn(deviceName, "o endereço não foi preenchido pelo CEP (ViaCEP/BrasilAPI fora do ar ou lento?); o frete veio normal.");
      return text.replace(/\s+/g, " ").trim().slice(0, 110);
    });

    await step(deviceName, "etapa 2 completa, com o botão de pagar logo abaixo", async () => {
      await page.locator("#number").fill("1");
      if ((await page.locator("#street").count()) && !(await page.locator("#street").inputValue())) await page.locator("#street").fill("Rua de Teste");
      if ((await page.locator("#neighborhood").count()) && !(await page.locator("#neighborhood").inputValue())) await page.locator("#neighborhood").fill("Centro");
      await page.locator("#number").blur();
      if (await page.locator("#etapa-3").count()) throw new Error("voltou a existir uma etapa 3 separada");
      return "endereço preenchido; não há etapa 3";
    });

    await step(deviceName, "o botão de pagar existe e está liberado", async () => {
      // só o formulário do checkout (o das etapas): o cabeçalho e o rodapé também têm formulários
      const form = page.locator("form:has(#etapa-1)");
      const main = form.locator("#etapa-2 button[type=submit]").first();
      await main.waitFor({ state: "visible", timeout: 10000 });
      await page.waitForFunction(() => {
        const b = document.querySelector("form:has(#etapa-1) #etapa-2 button[type=submit]");
        return b && !b.disabled;
      }, null, { timeout: 15000 });
      const label = (await main.innerText()).trim();
      if (!/ir para o pagamento|pagar com pix/i.test(label)) throw new Error(`texto inesperado no botão: "${label}"`);
      const submits = await form.locator("button[type=submit]").count();
      const text = await form.locator("#etapa-2").innerText();
      const pixLine = text.match(/(Total no Pix|Pix\s+\d+% OFF)[\s\S]*?R\$\s*[\d.,]+/i)?.[0] ?? "sem linha do Pix";
      // Pix na loja: a escolha entre Pix e cartão, com o Pix marcado
      if (/pagar com pix/i.test(label)) {
        const radios = page.locator('#etapa-2 input[name="pagamento"]');
        if ((await radios.count()) !== 2 || !(await radios.first().isChecked())) throw new Error("a escolha entre Pix e cartão não apareceu com o Pix marcado");
      }
      return `"${label}", ${submits} botão(ões) de pagar (etapa + barra fixa) · ${pixLine.replace(/\s+/g, " ").slice(0, 60)}`;
    });
  } catch {
    broke = true; // o motivo já saiu na linha FALHOU
  }

  if (!broke) {
    // conferências finais, sem tocar em nada
    const body = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    const bad = body.match(FORBIDDEN);
    if (bad) warn(deviceName, `texto que não deveria aparecer para o cliente: "${bad[0]}"`);
    const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
    if (widths.scroll > widths.inner) warn(deviceName, `rolagem lateral no checkout (${widths.scroll} > ${widths.inner} px)`);
    const prazo = body.match(/(Entrega: até [^.]*?úteis?|Chega em até [^.]*?úteis?)/i)?.[0];
    console.log(`  prazo   ${prazo ?? "(nenhum texto de prazo achado)"}`);
  }
  guard.submits = await page.evaluate(() => window.__smokeSubmits || 0).catch(() => 0);
  if (guard.serverActions || guard.submits) {
    const msg = `o teste tentou ação que muda a loja (server actions abortadas: ${guard.serverActions}, envios barrados: ${guard.submits})`;
    console.log(`  FALHOU  ${msg}`);
    failures.push(`${deviceName}: ${msg}`);
  }
  if (consoleErrors.length) warn(deviceName, `${consoleErrors.length} erro(s) no console: ${consoleErrors[0]}`);
  console.log(`  rastreio abortado: ${guard.blocked} pedido(s) (esperado)`);
  await ctx.close();
}

const browser = await chromium.launch();
try {
  let slug = SLUG || DEFAULT_SLUG;
  if (!SLUG) {
    const probe = await browser.newPage();
    const res = await probe.goto(`${BASE}/produto/${DEFAULT_SLUG}`, { waitUntil: "domcontentloaded", timeout: 45000 }).catch(() => null);
    await probe.close();
    if (!res || res.status() >= 400) {
      const found = await discoverSlug(browser).catch(() => null);
      if (!found) {
        console.error(`Não achei produto em ${BASE} (nem ${DEFAULT_SLUG}, nem na lista). Passe --slug=<produto>.`);
        process.exit(1);
      }
      console.log(`(produto padrão fora do ar neste endereço: usando "${found}")`);
      slug = found;
    }
  }
  for (const d of DEVICES) {
    if (!devices[d]) {
      console.error(`Aparelho desconhecido no Playwright: ${d}`);
      process.exit(2);
    }
    await runDevice(browser, d, slug);
  }
} finally {
  await browser.close();
}

console.log("");
if (warnings.length) console.log(`${warnings.length} aviso(s):\n- ${warnings.join("\n- ")}\n`);
if (failures.length) {
  console.log(`FUMAÇA FALHOU (${failures.length}):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`FUMAÇA OK em ${BASE}: produto → tamanho → Comprar → gaveta → checkout → CEP → botão de pagar (só dados de mentira, nada foi enviado).`);
