/**
 * Lançamentos com data (src/lib/lancamentos.ts): datas, preços, banners, textos e arquivos. Não usa banco nem rede.
 * Uso: npm run test:lancamentos
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { blueArrives, dueLaunches, E01_300G, E03_300G, FORA_DO_GANCHO, launchDay, LAUNCHES, launchSlide, LINHA_300G_SLUGS, LINHA_300G_START, LUCKY_300G, nextLaunchAt, OUT_OF_CATALOG, PACE_300G } from "../src/lib/lancamentos";
import { pixPrice } from "../src/lib/format";
import { PROGRESSIVO_END, promoAt, PROMO_PHASES, textFitsPromo } from "../src/lib/promo";
import { priceLines, type PricingConfig } from "../src/components/store/pricing";

let ok = 0;
const check = (name: string, fn: () => void) => {
  try {
    fn();
    ok++;
  } catch (err) {
    console.error(`FALHOU  ${name}\n        ${(err as Error).message.split("\n").slice(0, 6).join("\n        ")}`);
    process.exitCode = 1;
  }
};
const json = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as T;
const inPublic = (url: string) => existsSync(new URL(`../public${url}`, import.meta.url));
const br = (s: string) => Date.parse(`${s}-03:00`);
const ids = (t: number) => dueLaunches(t).map((l) => l.id);
const imageOf = (onSale: string[]) => launchSlide(onSale)?.imageDesktop;

type Product = { yd: string; title: string; slug: string; price: number; desc: string; rows: [string, string, string, string, number][] };
type Photos = Record<string, { version: string; images: { url: string; color: string; alt: string }[] }>;
const products = json<Product[]>("../src/data/c17-produtos.json");
const photos = json<Photos>("../src/data/product-photos.json");
const fixes = json<Record<string, { version: string; description?: string }>>("../src/data/product-fixes.json");
const avif = json<Record<string, string>>("../src/data/banner-avif.json");
/** Regras de pagamento do painel, conferidas no ar em 26/12/2026. */
const painel = { pixDiscountPercent: 10, pixEnabled: true, installmentsNoInterest: 3, installmentsNoInterestHigh: 6, installmentsHighFromCents: 20000, maxInstallments: 12, freeShippingThresholdCents: 9000 } as PricingConfig;
const bySlug = (slug: string) => products.find((p) => p.slug === slug)!;

// ------------------------------------------------------------------ datas
check("nada entra antes de 01/01", () => assert.deepEqual(ids(br("2026-12-31T23:59:59")), []));
check("01/01: só o banner da linha", () => assert.deepEqual(ids(br("2027-01-01T00:00:00")), ["linha-300g"]));
check("04/01 23:59:59: a azul ainda não", () => assert.deepEqual(ids(br("2027-01-04T23:59:59")), ["linha-300g"]));
check("05/01 00:00: entra a camiseta do dia 5", () => assert.deepEqual(ids(br("2027-01-05T00:00:00")), ["linha-300g", "pace-300g"]));
check("13/01: Fora do Gancho espera a conferência da marca", () => {
  assert.ok(LAUNCHES.find((l) => l.slug === FORA_DO_GANCHO)?.hold);
  assert.deepEqual(ids(br("2027-01-13T12:00:00")), ["linha-300g", "pace-300g"]);
});
check("20/01: entra a Lucky", () => assert.deepEqual(ids(br("2027-01-20T00:00:00")), ["linha-300g", "pace-300g", "lucky-300g"]));
check("datas em ordem e à meia-noite de Brasília", () => {
  const at = LAUNCHES.map((l) => l.at);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  for (const t of at) assert.equal((t - 3 * 3600_000) % 86_400_000, 0);
});
check("dias da semana do plano", () => assert.deepEqual(LAUNCHES.map((l) => launchDay(l.at)), ["sexta, 1 de janeiro", "terça, 5 de janeiro", "quarta, 13 de janeiro", "quarta, 20 de janeiro"]));
check("próxima data", () => {
  assert.equal(nextLaunchAt(br("2027-01-01T10:00:00")), br("2027-01-05T00:00:00"));
  assert.equal(nextLaunchAt(br("2027-01-05T00:00:00")), br("2027-01-20T00:00:00")); // a do dia 13 está em espera
  assert.equal(nextLaunchAt(br("2027-01-20T00:00:00")), null);
});

// ------------------------------------------------------------------ banner da home
check("o banner da linha entra no instante em que o desconto acaba", () => {
  assert.equal(PROGRESSIVO_END, LINHA_300G_START);
  assert.equal(promoAt(LINHA_300G_START), null);
  assert.ok(promoAt(LINHA_300G_START - 1));
});
check("banner certo em cada fase", () => {
  assert.equal(imageOf([]), "/banners/hero-1-linha-300g-desktop.jpg");
  assert.equal(imageOf([PACE_300G]), "/banners/hero-2-ninguem-perguntou-o-pace-desktop.jpg");
  assert.equal(imageOf([LUCKY_300G, PACE_300G]), "/banners/hero-3-lucky-desktop.jpg");
});
check("banner nunca leva a produto que não está à venda", () => assert.equal(launchSlide([])?.href, "/colecao/300g"));
check("arquivos, AVIF, textos e ids dos banners", () => {
  const slides = LAUNCHES.flatMap((l) => (l.slide ? [l.slide] : []));
  const all = [...slides, ...PROMO_PHASES.map((p) => p.slide)].map((s) => s.id);
  assert.equal(new Set(all).size, all.length);
  for (const s of slides) {
    assert.ok(s.title.length > 40, "texto para quem não vê a imagem");
    for (const f of [s.imageDesktop!, s.imageMobile!]) {
      assert.ok(inPublic(f), f);
      assert.ok(avif[f] && inPublic(f.replace(".jpg", ".avif")), `sem AVIF: ${f}`);
    }
  }
});
check("aviso da azul some quando ela entra", () => {
  assert.equal(blueArrives([E01_300G, E03_300G]), "terça, 5 de janeiro");
  assert.equal(blueArrives([PACE_300G]), null);
});

// ------------------------------------------------------------------ preços
check("preços aprovados: 219,90 na linha, 139,90 na Fora do Gancho", () => {
  assert.deepEqual([PACE_300G, LUCKY_300G, FORA_DO_GANCHO].map((s) => bySlug(s).price), [21990, 21990, 13990]);
  assert.deepEqual(LAUNCHES.flatMap((l) => l.prices ?? []), [
    { slug: E01_300G, fromCents: 14990, toCents: 21990 },
    { slug: E03_300G, fromCents: 19990, toCents: 21990 },
  ]);
  assert.equal(LAUNCHES.find((l) => l.prices)?.at, br("2027-01-05T00:00:00"));
});
check("R$ 219,90 com as regras do painel: 197,91 no Pix e 6x de R$ 36,65 sem juros", () => {
  const l = priceLines(21990, painel);
  assert.equal(l.installmentLabel, "ou 6x de R$ 36,65 sem juros");
  assert.equal(pixPrice(21990, painel.pixDiscountPercent), 19791);
});

// ------------------------------------------------------------------ o que a loja promete depois de 31/12
const FAIXA_NO_AR = ["10% OFF no Pix", "Parcele em até 6x sem juros", "Frete grátis pra todo o Brasil", "Até 25% OFF levando mais", "Entre pro clube: 10% na 1ª compra"];
const faixaEm = (t: number) => FAIXA_NO_AR.filter((b) => textFitsPromo(b, promoAt(t)));
check("31/12 às 23h59: a faixa ainda mostra o desconto levando mais", () => assert.deepEqual(faixaEm(br("2026-12-31T23:59:59")), FAIXA_NO_AR));
check("01/01 à 0h: some só o desconto que acabou", () => assert.deepEqual(faixaEm(br("2027-01-01T00:00:00")), FAIXA_NO_AR.filter((b) => !/25%/.test(b))));
check("sem desconto por quantidade: saem as faixas e o progressivo, ficam Pix, clube, frete e brinde", () => {
  for (const s of ["2 peças 15% · 3 peças 20%", "Desconto progressivo", "20% OFF levando 3"]) assert.equal(textFitsPromo(s, null), false, s);
  for (const s of ["Ecobag de brinde levando 3 camisetas", "10% OFF no Pix", "10% na 1ª compra", "100% algodão", "Troca grátis"]) assert.equal(textFitsPromo(s, null), true, s);
});

// ------------------------------------------------------------------ produtos novos
const PROIBIDO = /sob demanda|sob encomenda|produ[çc][ãa]o|produzid|®|marca registrada|offline|heavy|texture/i;
check("3 produtos, com os endereços combinados", () => assert.deepEqual(products.map((p) => p.slug).sort(), [PACE_300G, LUCKY_300G, FORA_DO_GANCHO].sort()));
check("textos sem palavra proibida nem Offline", () => {
  for (const p of products) for (const t of [p.title, p.slug, p.desc]) assert.doesNotMatch(t, PROIBIDO, p.slug);
  for (const p of products) for (const i of photos[p.yd].images) assert.doesNotMatch(`${i.url} ${i.alt}`, PROIBIDO, i.url);
});
check("a frase da estampa não vai no endereço nem no nome dos arquivos", () => {
  const p = bySlug(PACE_300G);
  assert.doesNotMatch([p.slug, ...photos[p.yd].images.map((i) => i.url), ...LAUNCHES.map((l) => `${l.slide?.href} ${l.slide?.imageDesktop}`)].join(" "), /f.?ck/i);
});
check("fora dos catálogos só a que a Meta reprovaria", () => assert.deepEqual([...OUT_OF_CATALOG], [PACE_300G]));
check("SKUs únicos, G3 sem estoque fora, 4 fotos por cor", () => {
  const skus = products.flatMap((p) => p.rows.map((r) => r[3]));
  assert.equal(new Set(skus).size, skus.length);
  assert.ok(skus.every((s) => /^[A-Za-z0-9]{8}$/.test(s)));
  for (const p of products) {
    if (p.slug !== FORA_DO_GANCHO) assert.deepEqual([...new Set(p.rows.map((r) => r[2]))], ["P", "M", "G", "GG", "G2"]);
    for (const color of new Set(p.rows.map((r) => r[0]))) assert.equal(photos[p.yd].images.filter((i) => i.color === color).length, 4, `${p.slug} ${color}`);
  }
});
check("página 300G: só a linha, sem Suedine", () => assert.deepEqual([...LINHA_300G_SLUGS].sort(), [E01_300G, E03_300G, PACE_300G, LUCKY_300G].sort()));
check("E01 e E03: o texto diz 300 g/m² e não diz mais Heavy", () => {
  for (const yd of ["fa8cb536-2206-4c10-88d3-5b0cfb6b842d", "91a86b3a-75b7-4d99-b25c-0b43ca3f7696"]) {
    assert.match(fixes[yd].description!, /malhão 100% algodão, 300 g\/m²/);
    assert.doesNotMatch(`${fixes[yd].description} ${photos[yd].images.map((i) => i.alt).join(" ")}`, /heavy|texture/i);
  }
});

// ------------------------------------------------------------------ fotos da loja toda
check("toda foto do manifesto existe (em 26/12/2026 havia 18 quebradas no ar)", () => {
  const missing = Object.entries(photos).filter(([k]) => !k.startsWith("_")).flatMap(([, v]) => v.images.map((i) => i.url)).filter((u) => u.startsWith("/") && !inPublic(u));
  assert.deepEqual(missing, []);
});

console.log(process.exitCode ? "\nHá falhas." : `${ok} conferências ok`);
