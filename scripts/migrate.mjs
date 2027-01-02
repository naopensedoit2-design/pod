// Aplica as migrações do banco e, num banco novo, cria os dados iniciais.
// Roda automaticamente antes do `next build` (inclusive na Vercel).
import { readFileSync } from "node:fs";
import { config } from "dotenv";
import bcrypt from "bcryptjs";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { seedFreshDatabase } from "./seed-data.mjs";
import { buildImport, importBlocker, productPhotosFor, slugify } from "./catalog-sync.mjs";
import { despesasPorCategoria, marcarInicioDosPassos, paradaNoCheckout, pedidosPagosResultado } from "../src/lib/growth-queries.mjs";
import { conferirToken, META_ACCOUNTS_FIXED, metaAccountIds, relatorioAnuncios, relatorioParaLog } from "../src/lib/meta-ads-live.mjs";

/**
 * Aplica as fotos (e cores das bolinhas) de src/data/product-photos.json aos produtos importados
 * da YouDraw. Cada versão é aplicada uma única vez por produto (tabela data_patches): depois disso,
 * o que for editado no painel nunca é sobrescrito.
 */
async function applyProductPhotos(sql) {
  const manifest = JSON.parse(readFileSync(new URL("../src/data/product-photos.json", import.meta.url), "utf8"));
  for (const [ydId, entry] of Object.entries(manifest)) {
    if (ydId.startsWith("_") || !entry?.images?.length) continue;
    const patchId = `product-photos:${ydId}:${entry.version}`;
    const [done] = await sql`select 1 from data_patches where id = ${patchId}`;
    if (done) continue;
    const prods = await sql`select id from products where yd_product_id = ${ydId}`;
    if (!prods.length) continue; // ainda não importado: a importação já usa estas fotos
    await sql.begin(async (tx) => {
      for (const { id } of prods) {
        await tx`delete from product_images where product_id = ${id}`;
        for (const [i, img] of entry.images.entries()) {
          await tx`insert into product_images (product_id, url, alt, color, sort_order)
                   values (${id}, ${img.url}, ${img.alt ?? ""}, ${img.color ?? ""}, ${i})`;
        }
        for (const [color, hex] of Object.entries(entry.colors ?? {})) {
          await tx`update variants set option1_hex = ${hex} where product_id = ${id} and option1 = ${color}`;
        }
        await tx`update products set updated_at = now() where id = ${id}`;
      }
      await tx`insert into data_patches (id) values (${patchId}) on conflict do nothing`;
    });
    console.log(`[migrate] fotos em alta aplicadas ao produto da YouDraw ${ydId} (${prods.length} na loja).`);
  }
}

/**
 * Correções de dados de produtos da YouDraw (src/data/product-fixes.json): descrição e nome/bolinha de cor.
 * Cada versão vale uma única vez por produto (tabela data_patches), então edições futuras no painel não são sobrescritas.
 */
async function applyProductFixes(sql) {
  const manifest = JSON.parse(readFileSync(new URL("../src/data/product-fixes.json", import.meta.url), "utf8"));
  for (const [ydId, entry] of Object.entries(manifest)) {
    if (ydId.startsWith("_")) continue;
    const patchId = `product-fix:${ydId}:${entry.version}`;
    const [done] = await sql`select 1 from data_patches where id = ${patchId}`;
    if (done) continue;
    const prods = await sql`select id from products where yd_product_id = ${ydId}`;
    if (!prods.length) continue; // ainda não importado
    await sql.begin(async (tx) => {
      for (const { id } of prods) {
        if (entry.description) await tx`update products set description = ${entry.description}, updated_at = now() where id = ${id}`;
        if (entry.renameColor) {
          const { from, to, hex } = entry.renameColor;
          await tx`update variants set option1 = ${to}, option1_hex = ${hex} where product_id = ${id} and option1 = ${from}`;
          await tx`update product_images set color = ${to} where product_id = ${id} and color = ${from}`;
        }
      }
      await tx`insert into data_patches (id) values (${patchId}) on conflict do nothing`;
    });
    console.log(`[migrate] correções aplicadas ao produto da YouDraw ${ydId} (${prods.length} na loja).`);
  }
}

/**
 * Ajustes de loja aplicados uma única vez (tabela data_patches):
 * - faixa de benefícios: "Produzido sob demanda" vira "Edição limitada" (percepção de valor);
 * - preço: cada produto fica "de R$ 179,90 por R$ 109,90" (39% off, dentro do "até 40%" da Black Lento).
 *   Vale por produto, então produtos importados depois recebem o preço no deploy seguinte.
 */
async function applyStorePatches(sql) {
  const ben = "store:benefits:edicao-limitada:v1";
  const [b] = await sql`select 1 from data_patches where id = ${ben}`;
  if (!b) {
    const [row] = await sql`select data from settings where id = 'store'`;
    const bars = row?.data?.bars;
    if (bars?.benefits) {
      bars.benefits = bars.benefits.map((x) => (/sob demanda/i.test(x.strong ?? "") ? { ...x, strong: "Edição limitada" } : x));
      await sql`update settings set data = jsonb_set(data, '{bars}', ${JSON.stringify(bars)}::jsonb) where id = 'store'`;
    }
    await sql`insert into data_patches (id) values (${ben}) on conflict do nothing`;
  }
  // 22/12 (pedido do dono): a E03 Nothing to Prove leva o nome "Heavy" na loja, como a E01. Só o nome: o endereço da
  // página (slug), o SKU e o cadastro na YouDraw (base Oversized Texture) ficam iguais.
  const e03 = "product:e03-nothing-to-prove:heavy:v1";
  const [e] = await sql`select 1 from data_patches where id = ${e03}`;
  if (!e) {
    const n = await sql`update products set title = 'Camiseta E03 Nothing to Prove — Heavy', updated_at = now()
                        where slug = 'camiseta-e03-nothing-to-prove-oversized-texture' returning id`;
    await sql`insert into data_patches (id) values (${e03}) on conflict do nothing`;
    if (n.length) console.log("[migrate] E03 Nothing to Prove renomeada para Heavy (só o nome).");
  }
  // 22/12 (pedido do dono): a E03 Nothing to Prove Heavy ganha Azul Mediterrâneo, Chumbo Cassino e Off White, cores que
  // o dono acrescentou na YouDraw. Mesmo preço; SKUs da YouDraw como estão (src/data/c16-produtos.json). Fotos novas
  // (mockups da YouDraw, peito na altura da E01) entram por product-photos.json, versão c16-v2.
  const e03c = "product:e03-heavy:cores:v1";
  const [ec] = await sql`select 1 from data_patches where id = ${e03c}`;
  if (!ec) {
    const [p] = await sql`select id from products where yd_product_id = '91a86b3a-75b7-4d99-b25c-0b43ca3f7696' order by id limit 1`;
    if (p) {
      const prods = JSON.parse(readFileSync(new URL("../src/data/c16-produtos.json", import.meta.url), "utf8"));
      const rows = prods.find((x) => x.key === "e03-texture")?.rows ?? [];
      let n = 0;
      for (const [i, [color, hex, size, sku, cost]] of rows.entries()) {
        const [v] = await sql`select id from variants where product_id = ${p.id} and yd_sku = ${sku} limit 1`;
        if (v) continue;
        await sql`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                  values (${p.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
        n++;
      }
      await sql`update products set updated_at = now() where id = ${p.id}`;
      console.log(`[migrate] E03 Heavy: ${n} variações novas (Azul Mediterrâneo, Chumbo Cassino, Off White).`);
    }
    await sql`insert into data_patches (id) values (${e03c}) on conflict do nothing`;
  }
  // 20/12 (pedido do dono): o banner Run Club deixa de prometer "troca grátis" (a arte nova diz "Frete grátis ✦ 3x sem juros").
  const rc = "banner:run-club:sem-troca:v1";
  const [r] = await sql`select 1 from data_patches where id = ${rc}`;
  if (!r) {
    await sql`update banners set
                title = replace(title, 'Frete grátis, troca grátis e 3x sem juros', 'Frete grátis e 3x sem juros'),
                subtitle = 'Frete grátis · 3x sem juros'
              where image_desktop = '/banners/hero-3-run-club-desktop.jpg'`;
    await sql`insert into data_patches (id) values (${rc}) on conflict do nothing`;
  }
  const prods = await sql`select id from products where id not in (select split_part(id, ':', 3)::int from data_patches where id like 'price:10990:%')`;
  for (const { id } of prods) {
    await sql.begin(async (tx) => {
      await tx`update products set price_cents = 10990, compare_at_cents = 17990, updated_at = now() where id = ${id}`;
      await tx`update variants set price_cents = 10990 where product_id = ${id} and price_cents is not null`;
      await tx`insert into data_patches (id) values (${"price:10990:" + id}) on conflict do nothing`;
    });
  }
  if (prods.length) console.log(`[migrate] preço de R$ 179,90 por R$ 109,90 aplicado a ${prods.length} produto(s).`);
}

// ----------------------------------------------------------------------------- sincronização do catálogo

const YD_API_URL = (process.env.YOUDRAW_API_URL ?? "https://api.youdraw.com.br/api/v1").replace(/\/$/, "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** GET de um produto na YouDraw (mesma API de src/lib/youdraw.ts). Nunca imprime a chave. */
async function fetchYdProduct(id) {
  const key = process.env.YOUDRAW_API_KEY;
  if (!key) throw new Error("YOUDRAW_API_KEY não está disponível neste build");
  let lastError = "falha desconhecida";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${YD_API_URL}/products/${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok) return (await res.json()).data;
      lastError = `HTTP ${res.status}`;
      if (!(res.status === 408 || res.status === 429 || res.status >= 500)) break; // 401/403/404 etc.: repetir não adianta
    } catch (err) {
      lastError = `falha de conexão (${err?.name ?? "erro"})`;
    }
    await sleep(800 * 2 ** attempt);
  }
  throw new Error(lastError);
}

/** Mesma regra de uniqueSlug (produtos/actions.ts), dentro da transação. */
async function uniqueSlug(tx, base) {
  const root = slugify(base) || "produto";
  let slug = root;
  for (let i = 2; i < 50; i++) {
    const [clash] = await tx`select 1 from products where slug = ${slug}`;
    if (!clash) return slug;
    slug = `${root}-${i}`;
  }
  return `${root}-${Date.now()}`;
}

/** Categoria "Camisetas" (a mesma do menu da loja); sem ela, a categoria mais usada pelos produtos da YouDraw; senão nenhuma. */
async function findTshirtCategoryId(sql) {
  const [bySlug] = await sql`select id from categories where slug = 'camisetas' and is_active order by id limit 1`;
  if (bySlug) return bySlug.id;
  const [byName] = await sql`select id from categories where lower(name) = 'camisetas' and is_active order by id limit 1`;
  if (byName) return byName.id;
  const [common] = await sql`
    select category_id from products where yd_product_id is not null and category_id is not null
    group by category_id order by count(*) desc limit 1`;
  return common?.category_id ?? null;
}

/**
 * Importa os produtos da YouDraw de src/data/catalog-sync.json que ainda não estão na loja (já ativos, com preço "de/por",
 * fotos de product-photos.json e descrição de product-fixes.json) e, só depois que TODOS estiverem na loja, arquiva
 * (nunca apaga) os produtos antigos da lista "retire". Erro em um produto não afeta os outros nem o build:
 * o que ficou pendente é tentado de novo no próximo deploy.
 */
async function applyCatalogSync(sql) {
  const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
  const sync = read("../src/data/catalog-sync.json");
  const photosManifest = read("../src/data/product-photos.json");
  const fixes = read("../src/data/product-fixes.json");
  const toImport = (sync.import ?? []).filter((id) => typeof id === "string" && id);
  const toRetire = (sync.retire ?? []).filter((id) => typeof id === "string" && id);
  if (!toImport.length) return;
  const priceCents = Number(sync.priceCents);
  const compareAtCents = sync.compareAtCents ? Number(sync.compareAtCents) : null;
  if (!Number.isInteger(priceCents) || priceCents < 100) throw new Error("catalog-sync.json: priceCents inválido");

  // O que ainda falta importar: nem na loja, nem importado antes e removido de propósito pelo painel.
  const missing = [];
  for (const ydId of toImport) {
    const [done] = await sql`select 1 from data_patches where id = ${`catalog-sync:import:${ydId}:v1`}`;
    const [exists] = await sql`select 1 from products where yd_product_id = ${ydId} limit 1`;
    if (!done && !exists) missing.push(ydId);
  }
  if (missing.length && !process.env.YOUDRAW_API_KEY) {
    console.warn(`[catalog-sync] ${missing.length} produto(s) por importar, mas YOUDRAW_API_KEY não está disponível neste build: nada importado.`);
    missing.length = 0;
  }

  const categoryId = missing.length ? await findTshirtCategoryId(sql) : null;
  let created = 0;
  let fetchFailures = 0; // falhas seguidas na YouDraw: com 3, para de insistir (não atrasa o build)
  const pending = [];

  for (const ydId of missing) {
    if (fetchFailures >= 3) {
      pending.push(ydId);
      continue;
    }
    try {
      const patchId = `catalog-sync:import:${ydId}:v1`;
      let yd;
      try {
        yd = await fetchYdProduct(ydId);
        fetchFailures = 0;
      } catch (err) {
        fetchFailures++;
        throw err;
      }
      const blocker = importBlocker(yd, { hasOwnPhotos: !!productPhotosFor(photosManifest, yd?.id ?? "") });
      if (blocker) {
        pending.push(ydId);
        console.warn(`[catalog-sync] ${ydId} pulado: ${blocker}. Tenta de novo no próximo deploy.`);
        continue;
      }
      const fix = fixes[ydId] && !ydId.startsWith("_") ? fixes[ydId] : null;
      const ov = sync.overrides?.[ydId] ?? null; // piloto: preço próprio, sem "de", e status (ex.: "unlisted" = só pelo link)
      const plan = buildImport(yd, { priceCents: ov?.priceCents ?? priceCents, compareAtCents: ov ? (ov.compareAtCents ?? null) : compareAtCents, fix, photosManifest });
      if (ov?.status) plan.product.status = ov.status;

      await sql.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(hashtext('lento-catalog-sync'))`; // dois builds ao mesmo tempo não duplicam
        const [again] = await tx`select 1 from products where yd_product_id = ${ydId} limit 1`;
        if (again) return;
        const slug = await uniqueSlug(tx, plan.product.title);
        const p = plan.product;
        const [prod] = await tx`
          insert into products (title, slug, description, category_id, status, price_cents, compare_at_cents,
                                yd_product_id, yd_synced_at, option1_name, option2_name)
          values (${p.title}, ${slug}, ${p.description}, ${categoryId}, ${p.status}, ${p.priceCents}, ${p.compareAtCents},
                  ${p.ydProductId}, now(), ${p.option1Name}, ${p.option2Name})
          returning id`;
        for (const v of plan.variants) {
          await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                   values (${prod.id}, ${v.option1}, ${v.option1Hex}, ${v.option2}, ${v.sku}, ${v.ydSku}, ${v.productionCostCents}, ${v.weightGrams}, ${v.sortOrder})`;
        }
        for (const img of plan.images) {
          await tx`insert into product_images (product_id, url, alt, color, sort_order)
                   values (${prod.id}, ${img.url}, ${img.alt}, ${img.color}, ${img.sortOrder})`;
        }
        // Registros de "já aplicado": fotos e descrição já entraram, o preço também (não repetir nos outros passos).
        await tx`insert into data_patches (id) values (${patchId}) on conflict do nothing`;
        await tx`insert into data_patches (id) values (${"price:10990:" + prod.id}) on conflict do nothing`;
        if (plan.photosPatchId) await tx`insert into data_patches (id) values (${plan.photosPatchId}) on conflict do nothing`;
        if (fix?.description && fix.version && !fix.renameColor) {
          await tx`insert into data_patches (id) values (${`product-fix:${ydId}:${fix.version}`}) on conflict do nothing`;
        }
        created++;
        console.log(`[catalog-sync] importado: ${p.title} (${plan.variants.length} variações, ${plan.images.length} fotos) -> /produto/${slug}`);
      });
    } catch (err) {
      pending.push(ydId);
      console.error(`[catalog-sync] falha ao importar ${ydId} (segue o build): ${err?.message ?? err}`);
    }
  }

  if (fetchFailures >= 3) console.warn("[catalog-sync] YouDraw indisponível neste build: o que faltou fica para o próximo deploy.");

  // Juntar produtos: as variações e fotos da origem entram no produto de destino (uma vez por origem).
  for (const [src, dst] of Object.entries(sync.merge ?? {})) {
    const mergeId = `catalog-sync:merge:${src}:v1`;
    try {
      const [done] = await sql`select 1 from data_patches where id = ${mergeId}`;
      if (done || !process.env.YOUDRAW_API_KEY) continue;
      const [target] = await sql`select id from products where yd_product_id = ${dst} order by id limit 1`;
      if (!target) { console.warn(`[catalog-sync] junção ${src} -> ${dst}: destino ainda não está na loja.`); continue; }
      const yd = await fetchYdProduct(src);
      const blocker = importBlocker(yd, { hasOwnPhotos: !!productPhotosFor(photosManifest, yd?.id ?? "") });
      if (blocker) { console.warn(`[catalog-sync] junção ${src} adiada: ${blocker}.`); continue; }
      const plan = buildImport(yd, { priceCents, compareAtCents, fix: null, photosManifest });
      await sql.begin(async (tx) => {
        const [again] = await tx`select 1 from data_patches where id = ${mergeId}`;
        if (again) return;
        const [mx] = await tx`select coalesce(max(sort_order), 0) as s from variants where product_id = ${target.id}`;
        const [mi] = await tx`select coalesce(max(sort_order), 0) as s from product_images where product_id = ${target.id}`;
        for (const v of plan.variants) {
          await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                   values (${target.id}, ${v.option1}, ${v.option1Hex}, ${v.option2}, ${v.sku}, ${v.ydSku}, ${v.productionCostCents}, ${v.weightGrams}, ${Number(mx.s) + 1 + v.sortOrder})`;
        }
        for (const img of plan.images) {
          await tx`insert into product_images (product_id, url, alt, color, sort_order)
                   values (${target.id}, ${img.url}, ${img.alt}, ${img.color}, ${Number(mi.s) + 1 + img.sortOrder})`;
        }
        await tx`update products set updated_at = now() where id = ${target.id}`;
        await tx`insert into data_patches (id) values (${mergeId}) on conflict do nothing`;
      });
      console.log(`[catalog-sync] junção: ${plan.variants.length} variações e ${plan.images.length} fotos de ${src} entraram no produto ${target.id}.`);
    } catch (err) {
      console.error(`[catalog-sync] falha na junção ${src} (segue o build): ${err?.message ?? err}`);
    }
  }

  // Segunda leva de aposentadoria (uma vez): só quando os substitutos já estão na loja.
  for (const wave of ["v2", "v3"]) {
  const retire2 = (sync[`retire_${wave}`] ?? []).filter((id) => typeof id === "string" && id);
  if (retire2.length) {
    const r2 = `catalog-sync:retire:${wave}`;
    const [done2] = await sql`select 1 from data_patches where id = ${r2}`;
    const have2 = await sql`select distinct yd_product_id from products where yd_product_id = any(${toImport})`;
    if (!done2 && have2.length === toImport.length) {
      const novos = toImport.filter((id) => !retire2.includes(id));
      await sql.begin(async (tx) => {
        const old = await tx`update products set status = 'archived', updated_at = now()
                             where yd_product_id = any(${retire2}) and status <> 'archived' returning id, slug`;
        for (const o of old) {
          const heirs = await tx`select id from products where yd_product_id = any(${novos}) and status = 'active'
                                 and slug ~ ${"^" + o.slug.replace(/[^a-z0-9-]/g, "") + "-[0-9]+$"} order by id`;
          if (heirs.length !== 1) continue;
          await tx`update products set slug = ${`${o.slug}-antigo-${o.id}`} where id = ${o.id}`;
          await tx`update products set slug = ${o.slug} where id = ${heirs[0].id}`;
        }
        await tx`insert into data_patches (id) values (${r2}) on conflict do nothing`;
        console.log(`[catalog-sync] leva ${wave}: ${old.length} produto(s) arquivado(s).`);
      });
    }
  }
  }

  // Aposentar os antigos: só com TODOS os novos já na loja, e uma única vez.
  const retireId = "catalog-sync:retire:v1";
  const [retired] = await sql`select 1 from data_patches where id = ${retireId}`;
  if (retired || !toRetire.length) {
    if (!created && !pending.length && !missing.length) console.log("[catalog-sync] nada a fazer.");
    return;
  }
  const have = await sql`select distinct yd_product_id from products where yd_product_id = any(${toImport})`;
  if (have.length < toImport.length) {
    console.warn(`[catalog-sync] ${have.length}/${toImport.length} produtos novos na loja: os antigos continuam no ar até completar.`);
    return;
  }
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext('lento-catalog-sync'))`;
    const old = await tx`
      update products set status = 'archived', updated_at = now()
      where yd_product_id = any(${toRetire}) and status <> 'archived'
      returning id, slug, title`;
    // O novo produto herda o endereço do antigo (links e anúncios antigos caem no substituto); o antigo guarda "-antigo".
    for (const o of old) {
      const heirs = await tx`
        select id, slug from products
        where yd_product_id = any(${toImport}) and slug ~ ${"^" + o.slug.replace(/[^a-z0-9-]/g, "") + "-[0-9]+$"}
        order by id`;
      if (heirs.length !== 1) continue;
      const archivedSlug = `${o.slug}-antigo-${o.id}`;
      await tx`update products set slug = ${archivedSlug} where id = ${o.id}`;
      await tx`update products set slug = ${o.slug} where id = ${heirs[0].id}`;
      console.log(`[catalog-sync] endereço /produto/${o.slug} passou para o produto novo.`);
    }
    await tx`insert into data_patches (id) values (${retireId}) on conflict do nothing`;
    console.log(`[catalog-sync] ${old.length} produto(s) antigo(s) arquivado(s) (lista: ${toRetire.length}).`);
  });
}

/**
 * Black Lento estendida (uma única vez, tabela data_patches): prazo até 07/12/2026, texto da faixa, 15% de desconto no Pix
 * (a tela e o link de pagamento leem o mesmo valor, sales.pixDiscountPercent) e frete grátis a partir de R$ 219 sobre o
 * subtotal de lista (duas camisetas de R$ 109,90 = R$ 219,80 qualificam). Ajusta também os textos já salvos nas faixas.
 */
async function applyBlackEstendida(sql) {
  const patchId = "store:black-estendida:v1";
  const [done] = await sql`select 1 from data_patches where id = ${patchId}`;
  if (done) return;
  const [row] = await sql`select data from settings where id = 'store'`;
  if (!row) {
    console.log("[migrate] sem configurações salvas: valem os padrões do código (já com a Black estendida).");
    await sql`insert into data_patches (id) values (${patchId}) on conflict do nothing`;
    return;
  }
  const data = row.data && typeof row.data === "object" ? row.data : {};
  const freeShip = (t) => (typeof t === "string" ? t.replace(/R\$\s*299(?!\d)/g, "R$ 219") : t);
  const bars = { ...(data.bars ?? {}) };
  const sales = { ...(data.sales ?? {}) };
  bars.promoText = "BLACK LENTO ESTENDIDA: 15% OFF NO PIX + ATÉ 39% OFF > Últimos dias";
  bars.promoEndsAt = "2026-12-07T23:59:00-03:00";
  if (Array.isArray(bars.messages)) bars.messages = bars.messages.map(freeShip);
  if (Array.isArray(bars.benefits)) {
    bars.benefits = bars.benefits.map((b) => ({
      ...b,
      strong: typeof b?.strong === "string" ? b.strong.replace(/^(\s*)5(\s*%)/, (_m, pre, post) => `${pre}15${post}`) : b?.strong,
      text: freeShip(b?.text),
    }));
  }
  sales.pixDiscountPercent = 15;
  sales.freeShippingThresholdCents = 21900;
  await sql.begin(async (tx) => {
    // (…)::text::jsonb: o JSON vai como texto e o servidor converte, qualquer que seja o serializador de jsonb do driver.
    await tx`update settings
             set data = jsonb_set(jsonb_set(data, '{bars}', (${JSON.stringify(bars)})::text::jsonb), '{sales}', (${JSON.stringify(sales)})::text::jsonb),
                 updated_at = now()
             where id = 'store'`;
    const [check] = await tx`
      select data->'bars'->>'promoText' as promo, data->'bars'->>'promoEndsAt' as ends,
             (data->'sales'->>'pixDiscountPercent')::numeric as pix, (data->'sales'->>'freeShippingThresholdCents')::int as ship
      from settings where id = 'store'`;
    if (check.promo !== bars.promoText || check.ends !== bars.promoEndsAt || Number(check.pix) !== 15 || check.ship !== 21900) {
      throw new Error("a conferência depois do update não bateu (revertido)");
    }
    await tx`insert into data_patches (id) values (${patchId}) on conflict do nothing`;
  });
  console.log("[migrate] Black Lento estendida aplicada: Pix 15%, frete grátis a partir de R$ 219, prazo 07/12.");
}

/** Texto curto da faixa da Black: no celular o texto longo era cortado ("…NO P"). Uma única vez; só troca o texto. */
async function applyPromoTextoCurto(sql) {
  const patchId = "store:promo-texto-curto:v1";
  const [done] = await sql`select 1 from data_patches where id = ${patchId}`;
  if (done) return;
  const [row] = await sql`select data from settings where id = 'store'`;
  if (row?.data?.bars) {
    const bars = { ...row.data.bars, promoText: "BLACK ESTENDIDA: 15% OFF NO PIX" };
    await sql`update settings set data = jsonb_set(data, '{bars}', (${JSON.stringify(bars)})::text::jsonb), updated_at = now() where id = 'store'`;
  }
  await sql`insert into data_patches (id) values (${patchId}) on conflict do nothing`;
  console.log("[migrate] texto da faixa da Black encurtado.");
}

/**
 * Pix a 20% durante a Black (decisão do dono em 30/11): uma única vez. Troca o percentual (a tela e o pagamento leem o
 * mesmo valor, sales.pixDiscountPercent), o texto da faixa e o "15% OFF" do benefício. Para voltar atrás, edite no painel.
 */
/** Produtos sem categoria (ex.: E01 Classic antigo) entram em Camisetas, para o trilho de navegação. Uma vez. */
async function applyCategoryFix(sql) {
  const id = "fix-category-null:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const cat = await findTshirtCategoryId(sql);
  if (!cat) return;
  const r = await sql`update products set category_id = ${cat}, updated_at = now() where category_id is null and status <> 'archived' returning id`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(`[migrate] categoria corrigida em ${r.length} produto(s).`);
}

/**
 * Preço por tecido (estudo de 01/12/2026, gestao/PRECOS-MARGENS.md), sem preço "de" (só valeria se já vendido por aquele valor).
 * O tecido sai do maior custo de produção das variações. Pilotos ("unlisted") ficam como estão. Uma vez.
 */
async function applyPrecoPorTecido(sql) {
  const id = "pricing:por-tecido:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const tiers = [
    [3600, 11990], // Classic (R$ 30,63)
    [4600, 13990], // Suedine (R$ 41,57)
    [6000, 14990], // Cotton (R$ 48,91)
    [9800, 22990], // Heavy Boxy (R$ 94,24)
    [11000, 24990], // Texture (R$ 104,25)
  ];
  await sql.begin(async (tx) => {
    const rows = await tx`select p.id, p.title, max(v.production_cost_cents) as cost from products p
                          join variants v on v.product_id = p.id
                          where p.status = 'active' group by p.id, p.title`;
    for (const r of rows) {
      const cost = Number(r.cost) || 0;
      const tier = tiers.find(([max]) => cost > 0 && cost <= max);
      if (!tier) { console.warn(`[migrate] preço: ${r.title} sem faixa (custo ${cost}), mantido.`); continue; }
      await tx`update products set price_cents = ${tier[1]}, compare_at_cents = null, updated_at = now() where id = ${r.id}`;
      await tx`update variants set price_cents = null where product_id = ${r.id}`;
      console.log(`[migrate] preço: ${r.title} -> ${tier[1]}`);
    }
    const [row] = await tx`select data from settings where id = 'store'`;
    if (row?.data?.menu) {
      const menu = row.data.menu.map((m) => (/40%/.test(m.label ?? "") ? { ...m, label: "Black: 20% off no Pix", href: "/produtos" } : m));
      await tx`update settings set data = ${JSON.stringify({ ...row.data, menu })}::text::jsonb where id = 'store'`;
    }
    await tx`update banners set title = replace(title, 'até 40% off', '20% off no Pix') where title ilike '%40% off%'`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
}

/** Preço "de" (ancoragem) de volta, ~30-35% acima do preço por tecido. Decisão do dono em 01/12/2026. Uma vez. */
async function applyPrecoDe(sql) {
  const id = "pricing:de-por-tecido:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const de = { 11990: 17990, 13990: 19990, 14990: 21990, 22990: 32990, 24990: 34990 };
  for (const [por, ant] of Object.entries(de)) {
    await sql`update products set compare_at_cents = ${ant}, updated_at = now() where status = 'active' and price_cents = ${Number(por)}`;
  }
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
}

/** Pixel da Meta da LENTO: "CD02 - Limpo" (conta C01 090124, portfólio do dono), aprovado em 01/12/2026. Só preenche se estiver vazio. */
async function applyMetaPixel(sql) {
  const id = "tracking:meta-pixel:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const [row] = await sql`select data from settings where id = 'store'`;
  if (row?.data) {
    const tracking = { ...(row.data.tracking ?? {}) };
    if (!String(tracking.metaPixelId ?? "").trim()) {
      tracking.metaPixelId = "401002402350096";
      await sql`update settings set data = ${JSON.stringify({ ...row.data, tracking })}::text::jsonb where id = 'store'`;
      console.log("[migrate] pixel da Meta configurado.");
    }
  }
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
}

/**
 * Redefinir a senha do admin sem o painel: com ADMIN_RESET_PASSWORD (e ADMIN_EMAIL) nas variáveis de ambiente da Vercel,
 * o próximo deploy grava a nova senha (cria a conta se não existir). Depois, apague ADMIN_RESET_PASSWORD da Vercel.
 */
async function applyAdminReset(sql) {
  const pass = process.env.ADMIN_RESET_PASSWORD;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!pass || !email) return;
  const hash = await bcrypt.hash(pass, 11);
  const r = await sql`update admin_users set password_hash = ${hash} where lower(email) = ${email} returning id`;
  if (!r.length) await sql`insert into admin_users (email, name, password_hash) values (${email}, ${"Administrador"}, ${hash})`;
  console.log("[migrate] senha do admin redefinida. Apague ADMIN_RESET_PASSWORD da Vercel.");
}

/** Banner com foto (Black Lento) como 1º slide da home. Uma vez. */
async function applyBannerBlack(sql) {
  const id = "banner:black-foto:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  await sql`insert into banners (eyebrow, title, subtitle, cta_label, href, image_desktop, image_mobile, bg_color, text_color, is_active, sort_order)
            values ('Black Lento', 'Black Lento: 20% off no Pix', 'Frete grátis a partir de 2 camisetas', 'Ver a coleção', '/produtos',
                    '/banners/banner-black-desktop.jpg', '/banners/banner-black-mobile.jpg', '#C4252F', '#F1E9D8', true, -10)`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log("[migrate] banner da Black com foto criado.");
}

/** Despesas já conhecidas (dono, 03/12/2026). Uma vez; depois o painel é a fonte. */
async function applyDespesasIniciais(sql) {
  const id = "despesas:iniciais:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const add = (day, category, description, cents, recurrence, ref = null, source = "manual") =>
    sql`insert into expenses (date, category, description, amount_cents, recurrence, source, external_ref)
        values (${`${day}T12:00:00-03:00`}, ${category}, ${description}, ${cents}, ${recurrence}, ${source}, ${ref})
        on conflict (external_ref) do nothing`;
  await add("2026-12-01", "ferramentas", "Higgsfield — plano Lite anual (fotos com IA) · confirmar valor", 7000, "anual");
  await add("2026-12-03", "dominio", "Domínio lentoclub.com.br (Registro.br)", 4000, "anual");
  await add("2026-12-02", "anuncios", "Anúncios Meta (campanhas LENTO)", 3597, "unica", "meta:3765004703782009:2026-12-02", "meta");
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log("[migrate] despesas iniciais lançadas.");
}

/** "86 sessões / 120 eventos": sessões (pessoas/navegadores distintos) e eventos lado a lado. O pixel da Meta conta
 * eventos (cada toque em Comprar), então é o número de eventos que se compara com ele; sessões dizem quantas pessoas. */
function sessoesEventos(r) {
  const s = r?.sessoes ?? 0;
  const e = r?.eventos ?? 0;
  return `${s} ${s === 1 ? "sessão" : "sessões"} / ${e} ${e === 1 ? "evento" : "eventos"}`;
}

/** As quatro etapas do funil de uma origem (ou do dia), cada uma com sessões e eventos. t = { view, add_to_cart, ... }. */
function linhaEtapas(t, semCheckoutView = "0 sessões / 0 eventos") {
  return (
    `viu ${sessoesEventos(t.view)} · carrinho ${sessoesEventos(t.add_to_cart)} · ` +
    `abriu checkout ${t.checkout_view ? sessoesEventos(t.checkout_view) : semCheckoutView} · enviou checkout ${sessoesEventos(t.checkout)}`
  );
}

/** Relatório do funil no log do build (só números, sem dados pessoais): sessões e eventos por etapa e pedidos, por origem. */
async function reportFunil(sql) {
  const desde = "2026-11-29T00:00:00-03:00";
  const etapas = await sql`
    select coalesce(nullif(utm_source, ''), 'sem-utm') as origem, type,
           count(distinct session_id)::int as sessoes, count(*)::int as eventos
    from product_events where created_at >= ${desde} group by 1, 2 order by 1, 2`;
  const porOrigem = {};
  for (const r of etapas) (porOrigem[r.origem] ??= {})[r.type] = r;
  for (const [origem, t] of Object.entries(porOrigem)) console.log(`[funil] ${origem}: ${linhaEtapas(t, "-")}`);
  // Todas as origens juntas (a mesma sessão pode aparecer em duas origens, então as sessões não são a soma das linhas acima)
  const totais = await sql`
    select type, count(distinct session_id)::int as sessoes, count(*)::int as eventos
    from product_events where created_at >= ${desde} group by 1`;
  console.log(`[funil] todas as origens: ${linhaEtapas(Object.fromEntries(totais.map((r) => [r.type, r])), "-")}`);
  // Onde as pessoas pararam no checkout: o passo mais adiante que cada sessão alcançou (src/lib/checkout-steps.mjs). Só contagens.
  const parou = await paradaNoCheckout(sql, { desde });
  if (!parou.inicio) console.log("[funil] checkout parou em: ainda sem dados (a medição por passo começou agora)");
  else {
    const quando = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(parou.inicio);
    console.log(
      `[funil] checkout parou em: ${parou.degraus.map((d) => `${d.rotulo} ${d.n}`).join(" · ")}` +
        ` (de ${parou.total} ${parou.total === 1 ? "sessão que abriu" : "sessões que abriram"} o checkout desde ${quando}; origem teste fora)`,
    );
  }
  const pedidos = await sql`
    select coalesce(nullif(utm->>'utm_source', ''), 'sem-utm') as origem, status, count(*)::int as n,
           count(*) filter (where created_at >= now() - interval '48 hours')::int as n48h
    from orders where created_at >= ${desde} group by 1, 2 order by 1, 2`;
  for (const r of pedidos) console.log(`[funil] pedidos ${r.origem} ${r.status}: ${r.n} (últimas 48h: ${r.n48h})`);
  // Checkout abandonado (src/lib/checkout-leads.ts): só contagens. "Viraram pedido" = algum pedido com o e-mail criado depois do lead.
  const [leads] = await sql`
    select count(*)::int as total,
           count(*) filter (where reminder1_at is not null)::int as l1,
           count(*) filter (where reminder2_at is not null)::int as l2,
           count(*) filter (where exists (select 1 from orders o where lower(o.email) = l.email and o.created_at >= l.created_at))::int as pedidos
    from checkout_leads l`;
  console.log(`[funil] leads de checkout: ${leads.total} · lembrete 1: ${leads.l1} · lembrete 2: ${leads.l2} · viraram pedido: ${leads.pedidos}`);
  // Painel: quantas contas e quando cada uma entrou pela última vez (sem e-mail nem nome)
  const contas = await sql`select id, to_char(last_login_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as entrou from admin_users order by id`;
  console.log(`[seguranca] contas do painel: ${contas.length} · última entrada: ${contas.map((c) => `#${c.id} ${c.entrou ?? "nunca"}`).join(" · ")}`);
  const inicial = process.env.ADMIN_PASSWORD;
  if (inicial) {
    const senhas = await sql`select password_hash from admin_users`;
    const igual = (await Promise.all(senhas.map((c) => bcrypt.compare(inicial, c.password_hash)))).some(Boolean);
    console.log(`[seguranca] senha do painel ainda é a inicial: ${igual ? "SIM, trocar em Minha conta" : "não"}`);
  }
  const [blq] = await sql`select count(*)::int as n, coalesce(max(attempts), 0)::int as t from buyer_blocks`;
  console.log(`[seguranca] bloqueios (CPF e e-mail): ${blq.n} · mais tentativas barradas de um só: ${blq.t}`);
  const [clube] = await sql`select count(*)::int as n, count(*) filter (where source = 'compra')::int as compra from subscribers`;
  console.log(`[funil] lista do clube: ${clube.n} e-mails (${clube.compra} pela compra)`);
  // Pós-venda: respostas do bilhete do e-mail "a caminho" (src/lib/pos-venda.ts), só a contagem por opção
  const respostas = await sql`select data->>'resposta' as r, count(*)::int as n from order_events where type = 'pesquisa' group by 1`;
  const porResposta = Object.fromEntries(respostas.map((x) => [x.r, x.n]));
  const [{ enviados }] = await sql`select count(distinct order_id)::int as enviados from order_events where type = 'a_caminho'`;
  console.log(
    `[funil] pesquisa: ${["indicacao", "instagram", "anuncio", "google", "outro"].map((k) => `${k} ${porResposta[k] ?? 0}`).join(" · ")}` +
      ` (pedidos com "a caminho": ${enviados})`,
  );
  // Avaliações por situação (só contagens): as que esperam o dono aprovar no painel não aparecem na loja
  const [av] = await sql`
    select count(*) filter (where status = 'approved')::int as aprovadas, count(*) filter (where status = 'approved' and order_id is not null)::int as aprovadas_pedido,
           count(*) filter (where status = 'pending')::int as aguardando, count(*) filter (where status = 'pending' and order_id is not null)::int as aguardando_pedido
    from reviews`;
  console.log(`[avaliacoes] aprovadas ${av.aprovadas} (feitas pelo pedido: ${av.aprovadas_pedido}) · aguardando aprovação ${av.aguardando} (feitas pelo pedido: ${av.aguardando_pedido})`);
  // Cupons da recompensa da pesquisa e do clube: só o código e se está valendo
  const [cfg] = await sql`select data->'sales'->>'thankYouCouponCode' as volta from settings where id = 'store'`;
  const codigos = [...new Set(["VOLTA10", "MEMBRO10", (cfg?.volta ?? "").trim().toUpperCase()].filter(Boolean))];
  const cupons = await sql`select upper(code) as code, is_active, starts_at, ends_at, max_uses, used_count from coupons where upper(code) in ${sql(codigos)}`;
  const agora = new Date();
  const estado = (c) =>
    !c ? "não existe"
    : !c.is_active ? "inativo"
    : c.ends_at && c.ends_at < agora ? "inativo (vencido)"
    : c.starts_at && c.starts_at > agora ? "inativo (ainda não começou)"
    : c.max_uses != null && c.used_count >= c.max_uses ? "inativo (esgotado)"
    : "ativo";
  console.log(`[cupons] ${codigos.map((k) => `${k} ${estado(cupons.find((c) => c.code === k))}`).join(" · ")}`);
}

/**
 * Funil por anúncio da Meta, em PESSOAS (sessões): quantas abriram um produto, puseram no carrinho e chegaram ao checkout, no
 * total e por dia, e quais peças abriram e escolheram. Mostra qual anúncio traz gente que compra e se a página que ele abre
 * põe na frente o que o vídeo mostrou ("abriu produto" ÷ visitas da Meta = quem não saiu direto da lista). Só contagens.
 */
async function reportFunilAnuncios(sql) {
  const desde = "2026-12-15T00:00:00-03:00"; // estreia dos anúncios do desconto progressivo
  const linhas = await sql`
    select coalesce(nullif(e.utm_campaign, ''), '-') || '/' || coalesce(nullif(e.utm_content, ''), '-') as anuncio, e.type, p.slug,
           to_char(e.created_at at time zone 'America/Sao_Paulo', 'MM/DD') as dia, e.session_id::text as pessoa
    from product_events e join products p on p.id = e.product_id
    where e.utm_source = 'meta' and e.created_at >= ${desde}
    group by 1, 2, 3, 4, 5`;
  const pessoas = (lista) => new Set(lista.map((l) => l.pessoa)).size;
  const etapas = (lista) =>
    [["abriu produto", "view"], ["carrinho", "add_to_cart"], ["abriu checkout", "checkout_view"], ["enviou", "checkout"]]
      .map(([rotulo, tipo]) => `${rotulo} ${pessoas(lista.filter((l) => l.type === tipo))}`)
      .join(" · ");
  const agrupa = (lista, chave) => {
    const g = new Map();
    for (const l of lista) g.set(l[chave], [...(g.get(l[chave]) ?? []), l]);
    return [...g];
  };
  const pecas = (lista) =>
    agrupa(lista, "slug")
      .map(([slug, l]) => [slug, pessoas(l)])
      .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
      .slice(0, 14)
      .map(([slug, n]) => `${slug} ${n}`)
      .join(", ") || "nenhuma";
  const anuncios = agrupa(linhas, "anuncio").sort((x, y) => pessoas(y[1]) - pessoas(x[1]));
  if (!anuncios.length) console.log("[funil-anuncio] sem visitas da Meta no período");
  for (const [anuncio, lista] of anuncios) {
    console.log(`[funil-anuncio] ${anuncio}: ${etapas(lista)}`);
    if (pessoas(lista) < 5) continue;
    const dias = agrupa(lista, "dia").sort((x, y) => x[0].localeCompare(y[0]));
    console.log(`[funil-anuncio] ${anuncio} por dia (mês/dia): ${dias.map(([dia, l]) => `${dia} ${etapas(l)}`).join(" | ")}`);
    console.log(`[funil-anuncio] ${anuncio} peças abertas: ${pecas(lista.filter((l) => l.type === "view"))}`);
    console.log(`[funil-anuncio] ${anuncio} peças no carrinho: ${pecas(lista.filter((l) => l.type === "add_to_cart"))}`);
  }
}

/** Pedidos um a um no log do build, SEM dados pessoais (nada de nome, e-mail, telefone, documento ou endereço; só a UF):
 * data, status, origem (UTM), itens, valores, promoção, forma de pagamento, lembrete e se a pessoa já era cliente/assinante.
 * Também o funil por dia nos últimos 10 dias. Serve para entender o que faz alguém pagar. */
async function reportPedidos(sql) {
  const desde = "2026-11-29T00:00:00-03:00";
  const fmt = (c) => (c == null ? "-" : (c / 100).toFixed(2).replace(".", ","));
  const pedidos = await sql`
    select o.id, o.number, o.status, o.payment_status, o.state as uf, o.subtotal_cents, o.discount_cents, o.shipping_cents,
           o.total_cents, o.promo, o.coupon_code, o.capture_method, o.installments, o.shipping_service, o.shipping_days,
           o.utm, to_char(o.payment_reminder_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as lembrete1,
           to_char(o.payment_reminder2_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as lembrete2,
           to_char(o.created_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as criado,
           to_char(o.paid_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as pago,
           round(extract(epoch from (o.paid_at - o.created_at)) / 60)::int as min_ate_pagar,
           (select count(*) from orders o2 where lower(o2.email) = lower(o.email) and o2.created_at < o.created_at)::int as pedidos_antes,
           exists(select 1 from subscribers s where lower(s.email) = lower(o.email)) as no_clube,
           exists(select 1 from reviews r where r.source = 'legado'
                    and lower(split_part(trim(r.name), ' ', 1)) = lower(split_part(trim(o.name), ' ', 1))
                    and (r.city is null or r.city = '' or lower(r.city) like '%' || lower(o.city) || '%')) as avaliou_antes
    from orders o where o.created_at >= ${desde} order by o.created_at`;
  for (const o of pedidos) {
    const itens = await sql`select title, variant_label, quantity from order_items where order_id = ${o.id}`;
    const ev = await sql`select type, to_char(created_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as t from order_events where order_id = ${o.id} order by created_at`;
    const u = o.utm || {};
    console.log(
      `[pedidos] #${o.number ?? o.id} · criado ${o.criado} · ${o.status}/${o.payment_status}` +
        (o.pago ? ` · pago ${o.pago} (${o.min_ate_pagar} min depois)` : "") +
        ` · origem ${u.utm_source || "sem-utm"}/${u.utm_medium || "-"}/${u.utm_campaign || "-"}/${u.utm_content || "-"}` +
        ` · itens: ${itens.map((i) => `${i.title} (${i.variant_label}) x${i.quantity}`).join("; ")}` +
        ` · subtotal ${fmt(o.subtotal_cents)} desconto ${fmt(o.discount_cents)} frete ${fmt(o.shipping_cents)} total ${fmt(o.total_cents)}` +
        ` · promo ${o.promo || "-"} · cupom ${o.coupon_code || "-"} · pagamento ${o.capture_method || "-"}${o.installments ? ` ${o.installments}x` : ""}` +
        ` · frete ${o.shipping_service || "-"} ${o.shipping_days ?? "-"}d · UF ${o.uf} · lembretes ${[o.lembrete1, o.lembrete2].filter(Boolean).join(" e ") || "nenhum"}` +
        ` · já comprou antes: ${o.pedidos_antes} · no clube: ${o.no_clube ? "sim" : "não"} · parece cliente de antes do site: ${o.avaliou_antes ? "sim" : "não"}` +
        ` · eventos: ${ev.map((e) => `${e.type}@${e.t}`).join(", ")}`,
    );
  }
  // Falhas ao gerar o link de pagamento: o motivo devolvido, sem dado pessoal (e-mails e números longos mascarados)
  const falhas = await sql`
    select o.number, e.message, to_char(e.created_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as t
    from order_events e join orders o on o.id = e.order_id
    where e.type = 'checkout_error' and e.created_at >= ${desde} order by e.created_at`;
  for (const f of falhas) {
    const msg = String(f.message ?? "").replace(/[^\s@"']+@[^\s@"']+/g, "<e-mail>").replace(/\d{5,}/g, "<n>").slice(0, 400);
    console.log(`[pedidos] falha no link #${f.number} @${f.t}: ${msg}`);
  }
  // Compra enviada à Meta pelo servidor: enviado, falhou ou pulado, com o motivo (e-mails, números longos e chaves mascarados)
  const capi = await sql`
    select o.number, e.message, to_char(e.created_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as t
    from order_events e join orders o on o.id = e.order_id
    where e.type = 'meta' and e.created_at >= ${desde} order by e.created_at`;
  for (const c of capi) {
    const msg = String(c.message ?? "").replace(/[^\s@"']+@[^\s@"']+/g, "<e-mail>").replace(/\bEAA\w+/g, "<chave>").replace(/\d{5,}/g, "<n>").slice(0, 300);
    console.log(`[pedidos] Meta #${c.number} @${c.t}: ${msg}`);
  }
  // Formato (nunca o valor) dos campos que vão para a InfinitePay nos pedidos com falha: o que ela pode ter recusado
  const formas = await sql`
    select o.number,
           length(regexp_replace(o.phone, '\\D', '', 'g'))::int as tel_digitos, left(regexp_replace(o.phone, '\\D', '', 'g'), 2) = '55' as tel_55,
           array_length(regexp_split_to_array(trim(o.name), '\\s+'), 1)::int as nome_palavras, length(o.name)::int as nome_len,
           o.name ~ '[^[:alpha:][:space:]''.-]' as nome_simbolo, o.email ~ '[A-Z]' as email_maiuscula, o.email ~ '\\s' as email_espaco,
           length(regexp_replace(o.cep, '\\D', '', 'g'))::int as cep_digitos, length(o.street)::int as rua_len,
           o.street_number ~ '^\\d+$' as numero_so_digitos, length(o.street_number)::int as numero_len,
           length(o.complement)::int as compl_len, length(o.neighborhood)::int as bairro_len, length(o.city)::int as cidade_len, o.state
    from orders o where exists (select 1 from order_events e where e.order_id = o.id and e.type = 'checkout_error') and o.created_at >= ${desde}`;
  for (const f of formas) {
    const { number, ...forma } = f;
    console.log(`[pedidos] formato dos campos #${number}: ${JSON.stringify(forma)}`);
  }
  const dias = await sql`
    select to_char(created_at at time zone 'America/Sao_Paulo', 'DD/MM') as dia, type,
           count(distinct session_id)::int as sessoes, count(*)::int as eventos
    from product_events where created_at >= now() - interval '10 days' group by 1, 2 order by 1, 2`;
  const porDia = {};
  for (const r of dias) (porDia[r.dia] ??= {})[r.type] = r;
  for (const [dia, t] of Object.entries(porDia)) console.log(`[funil-dia] ${dia}: ${linhaEtapas(t)}`);
}

/**
 * Raio-X dos pedidos abertos e não pagos dos últimos 3 dias, SEM dado pessoal: cada passo com hora (e-mails, links e números longos mascarados), o
 * Pix gerado, quais outros pedidos são da mesma pessoa (mesmo CPF, telefone, CEP ou conexão; só os números) e o caminho dela na loja antes
 * e depois do pedido. Também quantas pessoas vieram de cada origem em 30 dias. Responde "o que aconteceu com essa compra?".
 */
async function reportRaioX(sql) {
  const limpa = (s) => String(s ?? "").replace(/https?:\/\/\S+/g, "<link>").replace(/[^\s@"']+@[^\s@"']+/g, "<e-mail>").replace(/\d{6,}/g, "<n>").slice(0, 220);
  const aparelho = (ua) => (!ua ? "-" : `${/iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "outro"}${/; wv\)|FBAN|FBAV|Instagram|ChatGPT/i.test(ua) ? " dentro de um app" : ""}`);
  const hora = (coluna) => sql`to_char(${sql(coluna)} at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI:SS')`;
  const pedidos = await sql`
    select o.id, o.number, o.created_at, ${hora("created_at")} as criado, o.total_cents, o.pressa_cents, ${hora("pressa_until")} as prazo, o.checkout_url is not null as link, o.client_user_agent as ua,
           (select string_agg(x.number || case when x.document = o.document then ' cpf' else '' end || case when x.phone = o.phone then ' telefone' else '' end
                     || case when x.cep = o.cep then ' cep' else '' end || case when lower(x.email) = lower(o.email) then ' e-mail' else '' end
                     || case when x.client_ip = o.client_ip then ' conexão' else '' end, '; ' order by x.number)
              from orders x where x.id <> o.id and ((x.document <> '' and x.document = o.document) or (x.phone <> '' and x.phone = o.phone) or x.client_ip = o.client_ip or lower(x.email) = lower(o.email))) as mesma_pessoa
    from orders o where o.created_at >= now() - interval '3 days' and o.status = 'pending_payment' and o.archived_at is null order by o.created_at`;
  for (const o of pedidos) {
    console.log(`[raio-x] #${o.number} · criado ${o.criado} · total agora ${(o.total_cents / 100).toFixed(2)} · desconto com pressa ${(o.pressa_cents / 100).toFixed(2)} até ${o.prazo ?? "-"} · link do cartão: ${o.link ? "sim" : "não"} · aparelho: ${aparelho(o.ua)} · mesma pessoa em: ${o.mesma_pessoa ?? "nenhum outro"}`);
    for (const e of await sql`select type, message, ${hora("created_at")} as t from order_events where order_id = ${o.id} order by created_at`) console.log(`[raio-x] #${o.number} ${e.t} ${e.type}: ${limpa(e.message)}`);
    for (const c of await sql`select status, amount_cents, ${hora("created_at")} as t from pix_charges where order_id = ${o.id} order by created_at`) console.log(`[raio-x] #${o.number} ${c.t} código Pix de ${(c.amount_cents / 100).toFixed(2)}: ${c.status}`);
    const pessoas = await sql`select distinct session_id::text as s from product_events where type = 'checkout' and created_at between ${o.created_at}::timestamptz - interval '2 minutes' and ${o.created_at}::timestamptz + interval '1 minute'`;
    for (const { s } of pessoas) {
      const passos = await sql`select e.type, p.slug, v.option1 || ' ' || v.option2 as variacao, e.utm_source, ${hora("e.created_at")} as t
        from product_events e join products p on p.id = e.product_id left join variants v on v.id = e.variant_id
        where e.session_id = ${s}::uuid and e.created_at between ${o.created_at}::timestamptz - interval '24 hours' and ${o.created_at}::timestamptz + interval '12 hours' order by e.created_at, e.id`;
      const linhas = passos.map((p) => `${p.t.slice(6)} ${p.type} ${p.slug}${p.variacao ? ` (${p.variacao})` : ""}`);
      for (let i = 0; i < Math.min(linhas.length, 60); i += 12) console.log(`[raio-x] #${o.number} caminho, origem ${passos[0].utm_source || "direto"}, passos ${i + 1} a ${Math.min(i + 12, linhas.length)} de ${linhas.length}: ${linhas.slice(i, i + 12).join(" | ")}`);
    }
  }
  const origens = await sql`
    select coalesce(nullif(utm_source, ''), 'direto') as origem, count(distinct session_id) filter (where type = 'view')::int as viram, count(distinct session_id) filter (where type = 'add_to_cart')::int as carrinho,
           count(distinct session_id) filter (where type = 'checkout')::int as enviaram, min(to_char(created_at at time zone 'America/Sao_Paulo', 'DD/MM')) filter (where type = 'view') as desde
    from product_events where created_at >= now() - interval '30 days' group by 1 order by 2 desc limit 15`;
  console.log(`[raio-x] origem em 30 dias (viram produto/carrinho/enviaram pedido): ${origens.map((o) => `${o.origem} ${o.viram}/${o.carrinho}/${o.enviaram}`).join(" · ")}`);
}

/**
 * Resultado desde o início no log do build (o mesmo do topo de /admin/despesas, src/lib/breakeven.ts), sem dado pessoal:
 * número do pedido, valor pago e custo da fábrica. Imposto + taxa do Pix ESTIMADO em 7% (mesma constante de breakeven.ts).
 */
async function reportResultado(sql) {
  const pedidos = await pedidosPagosResultado(sql);
  const cats = await despesasPorCategoria(sql);
  const brl = (c) => `${c < 0 ? "-" : ""}${(Math.abs(c) / 100).toFixed(2).replace(".", ",")}`;
  const receita = pedidos.reduce((s, p) => s + p.receitaCents, 0);
  const fabrica = pedidos.reduce((s, p) => s + (p.fabricaCents ?? 0), 0);
  // Premissa do painel (Configurações → finance; padrão 1%: sem CNPJ, só a taxa do Pix), a mesma de src/lib/breakeven.ts
  const [cfg] = await sql`select (data->'finance'->>'impostoPct')::numeric as pct from settings where id = 'store'`;
  const pctImposto = cfg?.pct == null ? 1 : Number(cfg.pct);
  const imposto = Math.round((receita * pctImposto) / 100);
  const sobrou = receita - fabrica - imposto;
  const despesas = cats.reduce((s, c) => s + c.cents, 0);
  const falta = Math.max(0, despesas - sobrou);
  const bruto = despesas > 0 ? Math.max(0, Math.min(100, Math.round((Math.max(0, sobrou) / despesas) * 100))) : 100;
  const pct = falta > 0 ? Math.min(99, bruto) : 100;
  console.log(
    `[resultado] pedidos ${pedidos.map((p) => `#${p.numero} ${brl(p.receitaCents)}/${p.fabricaCents == null ? "sem custo" : brl(p.fabricaCents)}`).join(" · ")}`,
  );
  // Ecobags que podem ir de brinde (src/lib/catalog.ts, queryGiftOptions): ativas, com SKU da YouDraw e estoque
  const ecos = await sql`
    select p.slug, (select v.yd_sku from variants v where v.product_id = p.id and v.is_active and v.yd_sku is not null
                     and (v.stock is null or v.stock > 0) order by v.sort_order, v.id limit 1) as sku
    from products p where p.status = 'active' and p.title ilike 'ecobag%' order by p.sort_order, p.id`;
  console.log(`[brinde] ecobags: ${ecos.map((e) => `${e.slug} ${e.sku ? `sku ${e.sku}` : "SEM SKU (fora do brinde)"}`).join(" · ") || "nenhuma"}`);
  // Anúncios: lotes manuais ainda no banco e dias reais da Meta por conta (src/lib/meta-spend.ts)
  const meta = await sql`
    select case when external_ref like 'lote:%' then 'lote' else split_part(external_ref, ':', 2) end as conta,
           count(*)::int as n, coalesce(sum(amount_cents), 0)::int as cents,
           to_char(min(date) at time zone 'America/Sao_Paulo', 'DD/MM') as de, to_char(max(date) at time zone 'America/Sao_Paulo', 'DD/MM') as ate
    from expenses where category = 'anuncios' and (external_ref like 'lote:%' or external_ref like 'meta:%') group by 1 order by 1`;
  console.log(`[meta-gastos] no banco: ${meta.map((m) => `${m.conta === "lote" ? "lotes" : `conta ${m.conta}`} ${m.n} linha(s) ${brl(m.cents)} (${m.de} a ${m.ate})`).join(" · ") || "nada"}`);
  const [rodada] = await sql`select data from settings where id = 'meta-gastos'`;
  const u = rodada?.data;
  console.log(`[meta-gastos] última importação: ${u ? `${u.em} (${u.origem}) ${u.ok ? "ok" : "INCOMPLETA"}: ${String(u.resumo).slice(0, 700)}` : "nenhuma registrada ainda"}`);
  console.log(
    `[resultado] receita ${brl(receita)} · fábrica ${brl(fabrica)} · imposto e taxa (${String(pctImposto).replace(".", ",")}%, estimado) ${brl(imposto)} · sobrou ${brl(sobrou)}` +
      ` · despesas ${brl(despesas)} (${cats.map((c) => `${c.categoria} ${brl(c.cents)}`).join(", ")}) · resultado ${brl(sobrou - despesas)} · ${pct}% do caminho`,
  );
}

/**
 * Saldo e gasto da Meta agora (o mesmo do cartão "Anúncios agora" e de /api/relatorio/anuncios), mais o que o token pode fazer e
 * quais contas da LENTO ele enxerga: dá para conferir o acesso pelo log, sem abrir o painel. Só lê, com limite de tempo, e uma
 * falha da Meta nunca derruba o build.
 */
async function reportAnuncios(sql) {
  const token = process.env.META_ADS_ACCESS_TOKEN?.trim();
  if (token) {
    const t = await conferirToken({ token });
    const podeEditar = t.permissoes?.some((p) => p === "ads_management" || p === "business_management");
    const permissoes = t.permissoes ? `${t.permissoes.join(", ") || "nenhuma"} (${podeEditar ? "ATENÇÃO: também pode editar" : "só leitura"})` : `não lidas (${t.motivo})`;
    const contas = t.contas
      ? `${META_ACCOUNTS_FIXED.map((id) => `${id} ${t.contas.includes(id) ? "sim" : "NÃO"}`).join(", ")}, outras ${t.contas.filter((id) => !META_ACCOUNTS_FIXED.includes(id)).length}`
      : `não lidas (${t.motivo})`;
    console.log(`[meta-anuncios] token: permissões ${permissoes} · enxerga as contas: ${contas}`);
  }
  const r = await relatorioAnuncios({ token, contas: metaAccountIds(process.env), pedidos: await pedidosPagosResultado(sql), msPorChamada: 8_000, msTotal: 12_000 });
  for (const linha of relatorioParaLog(r)) console.log(`[meta-anuncios] ${linha}`);
}

/**
 * Caixa de e-mail do painel (/admin/emails): a chave da Resend que está na Vercel consegue ler as caixas, ou só envia? Dá para saber
 * pelo log, sem abrir o painel. Só lê, com limite de tempo, e não escreve endereço, assunto nem nome de ninguém.
 */
async function reportCaixaEmail() {
  const chave = (process.env.RESEND_INBOX_KEY || process.env.RESEND_API_KEY || "").trim();
  if (!chave) return console.log("[caixa-email] sem chave da Resend neste ambiente");
  const de = process.env.RESEND_INBOX_KEY ? "RESEND_INBOX_KEY" : "RESEND_API_KEY";
  const base = (process.env.VERCEL_ENV !== "production" && process.env.RESEND_API_URL) || "https://api.resend.com";
  const r = await fetch(`${base.replace(/\/$/, "")}/inboxes?limit=20`, { headers: { Authorization: `Bearer ${chave}`, "User-Agent": "painel-loja/1.0" }, signal: AbortSignal.timeout(8_000) });
  const j = await r.json().catch(() => null);
  if (r.ok) {
    const caixas = (j?.data ?? []).map((c) => `${/^contato@/i.test(c.email_address) ? "Contato" : "Admin"}: ${c.unread ?? 0} não lidas, ${c.from_name ? "com" : "sem"} nome de remetente`);
    return console.log(`[caixa-email] ${de}: acesso total, lê ${caixas.length} caixas (${caixas.join(" · ") || "nenhuma"})`);
  }
  const soEnvio = r.status === 401 && j?.name === "restricted_api_key";
  console.log(`[caixa-email] ${de}: ${soEnvio ? "só envia. Falta trocar a permissão dela para Full access em resend.com/api-keys" : `a Resend recusou (HTTP ${r.status}${j?.name ? `, ${j.name}` : ""})`}`);
}

/**
 * Pix na loja (Mercado Pago): a chave que está na Vercel vale e a conta recebe Pix? E o que aconteceu com os códigos gerados
 * nos últimos 30 dias. Dá para saber pelo log, sem abrir o painel. Só lê, com limite de tempo, e não escreve a chave nem dado
 * de cliente.
 */
async function reportMercadoPago(sql) {
  const chave = (process.env.MERCADOPAGO_ACCESS_TOKEN || "").trim();
  if (!chave) return console.log("[mercadopago] sem chave neste ambiente: o Pix segue pela InfinitePay");
  const base = (process.env.VERCEL_ENV !== "production" && process.env.MERCADOPAGO_API_URL) || "https://api.mercadopago.com";
  const avisos = process.env.MERCADOPAGO_WEBHOOK_SECRET ? "com assinatura" : "sem assinatura (opcional)";
  try {
    const r = await fetch(`${base.replace(/\/$/, "")}/v1/payment_methods`, { headers: { Authorization: `Bearer ${chave}` }, redirect: "error", signal: AbortSignal.timeout(8_000) });
    const j = await r.json().catch(() => null);
    const pix = Array.isArray(j) ? j.find((m) => m?.id === "pix") : null;
    if (!r.ok) console.log(`[mercadopago] chave RECUSADA (HTTP ${r.status}): o Pix cai na InfinitePay até trocar MERCADOPAGO_ACCESS_TOKEN na Vercel`);
    else console.log(`[mercadopago] chave aceita · Pix ${pix ? (pix.status === "active" ? "liberado" : `com situação "${pix.status}"`) : "NÃO aparece na lista da conta"} · avisos ${avisos}`);
  } catch (err) {
    console.log(`[mercadopago] sem resposta (${err?.name ?? "erro"}): a chave não foi conferida nesta publicação`);
  }
  const rows = await sql`select status, count(*)::int as n from pix_charges where created_at > now() - interval '30 days' group by status order by n desc`;
  const nome = { creating: "sem resposta", pending: "esperando", paid: "pagos", expired: "venceram", canceled: "cancelados", failed: "falharam", refunded: "devolvidos" };
  console.log(`[pix] códigos em 30 dias: ${rows.map((x) => `${x.n} ${nome[x.status] ?? x.status}`).join(" · ") || "nenhum"}`);
}

/** Gasto real de anúncio da LENTO por dia (Meta, só campanhas "LENTO": a conta também tem a ECL, de outro negócio).
 *  Conferido na Meta em 08/12/2026: 02/12 40,39 · 03/12 44,52 · 04/12 31,33 · 05/12 1,80 = R$ 118,04.
 *  Recibos de pagamento e Pix de saldo da Meta não são custo da LENTO (misturam a ECL; Pix é crédito). */
async function applyAnunciosLento(sql) {
  const id = "despesas:anuncios-lento:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const dias = [["2026-12-02", 4039], ["2026-12-03", 4452], ["2026-12-04", 3133], ["2026-12-05", 180]];
  for (const [day, cents] of dias) {
    await sql`insert into expenses (date, category, description, amount_cents, recurrence, source, external_ref)
              values (${`${day}T12:00:00-03:00`}, 'anuncios', 'Anúncios Meta (campanhas LENTO)', ${cents}, 'unica', 'meta', ${`meta:3765004703782009:${day}`})
              on conflict (external_ref) do update set amount_cents = excluded.amount_cents, category = 'anuncios', source = 'meta'`;
  }
  const rows = await sql`select to_char(date at time zone 'America/Sao_Paulo', 'DD/MM') as dia, description, amount_cents, source
                         from expenses where category = 'anuncios' order by date`;
  for (const r of rows) console.log(`[migrate] despesa anúncio ${r.dia} ${r.source} R$ ${(r.amount_cents / 100).toFixed(2)} | ${r.description}`);
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log("[migrate] gasto real de anúncios da LENTO lançado (R$ 118,04 de 02 a 05/12).");
}

/** Tira as notas internas "(Revise este texto…)" das páginas e escreve o "Sobre o clube". Uma vez. */
async function applyPaginasRevisadas(sql) {
  const id = "paginas:revisadas:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const nota = String.raw`\s*\(Revise este texto[^)]*\)\s*$`;
  await sql`update pages set body = regexp_replace(body, ${nota}, '') where body like ${"%(Revise este texto%"}`;
  const sobre = `Lento Social Club. Members only. Est. 2026, Brasil.

A Lento nasceu de uma ideia simples: no meio da pressa, desacelerar é um luxo — e um jeito de viver. O clube é para quem chega tarde, fica até o fim e não pede licença para ser quem é.

O que fazemos
Camisetas oversized com estampa grande nas costas, desenhadas no Brasil. Cada coleção conta uma história — o café torrado devagar, a manga rosa do pé, o domingo de corrida que termina no pão de queijo — com humor, referência e cuidado no desenho.

Como fazemos
Cada peça é produzida sob demanda, depois da sua compra, em algodão de gramatura alta e estampa em DTF de alta definição. Isso evita estoque parado e desperdício, e garante que a sua chega nova. As edições são limitadas: quando uma estampa sai do catálogo, ela não volta igual.

As regras do clube
01. Dress code: none.
02. Membership: for life.
03. Arrive late, leave later.

Bem-vindo ao clube.`;
  await sql`update pages set body = ${sobre} where slug = 'sobre'`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log("[migrate] páginas revisadas (sem notas internas) e Sobre o clube reescrito.");
}

/** Tira "sob demanda" das páginas (dono, 03/12): fala de cuidado e edição limitada, não do processo. Uma vez. */
async function applyPaginasSemSobDemanda(sql) {
  const id = "paginas:sem-sob-demanda:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const como = `Como fazemos
Cada peça é preparada com cuidado para o seu pedido, em algodão de gramatura alta e estampa de alta definição. As edições são limitadas: quando uma estampa sai do catálogo, ela não volta igual.`;
  await sql`update pages set body = regexp_replace(body, ${String.raw`Como fazemos\n[^\n]*`}, ${como}) where slug = 'sobre'`;
  const prazos = `Preparo do pedido
Cada peça é preparada para você depois da confirmação do pagamento. O preparo leva até 5 dias úteis.

Entrega
O prazo de entrega aparece no carrinho ao informar o CEP e é somado ao prazo de preparo. Assim que o pedido é enviado, você recebe o código de rastreio por e-mail.

Rastreio
Acompanhe seu pedido a qualquer momento na página Rastreie seu pedido.`;
  await sql`update pages set body = ${prazos} where slug = 'prazos-e-entregas' and body like ${"%sob demanda%"}`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log("[migrate] páginas sem 'sob demanda'.");
}

/**
 * Política de privacidade: conta o que vai para a Meta (medição de anúncios) e corrige o "somente", que valia só para
 * pagamento, preparo e transporte. Uma vez só; se o dono já mudou a frase no painel, ela fica como está e só a seção entra.
 */
async function applyPrivacidadeMeta(sql) {
  const id = "paginas:privacidade-meta:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  // Pega a frase do ar ("a empresa que prepara o pedido") e a do seed ("a empresa de produção")
  const antes = "Seus dados são compartilhados somente com os parceiros[^\\n]*transportadora\\.";
  const depois =
    "Para concluir a compra, compartilhamos seus dados com o meio de pagamento, a empresa que prepara o pedido e a transportadora. Para medir nossos anúncios, alguns dados também vão para a Meta, como explicamos abaixo.";
  const secao = `Medição de anúncios (Meta)
Usamos ferramentas da Meta, dona do Instagram e do Facebook, para saber quais anúncios trazem visitas e vendas. Quando você compra, enviamos à Meta os itens e o valor do pedido e, em código (hash), seu e-mail, celular, cidade, estado e CEP.
Também enviamos, sem código, seu endereço de IP, o navegador usado e os identificadores dos cookies da Meta. Seu CPF nunca é enviado à Meta.`;
  await sql`update pages set body = regexp_replace(body, ${antes}, ${depois}) where slug = 'politica-de-privacidade'`;
  await sql`update pages set body = body || ${"\n\n" + secao} where slug = 'politica-de-privacidade' and body not like ${"%Medição de anúncios (Meta)%"}`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log("[migrate] política de privacidade: medição de anúncios (Meta).");
}

/** Complemento da seção da Meta (dono, 24/12): e-mail e celular também vão em hash de quem preenche e não compra. Uma vez. */
async function applyPrivacidadeMetaPreenchimento(sql) {
  const id = "paginas:privacidade-meta:v2";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const frase =
    "Quando você preenche seu e-mail ou celular na loja, no checkout por exemplo, esses dados também podem ir para a Meta em código (hash), mesmo que você não conclua a compra.";
  const ancora = "Também enviamos, sem código, seu endereço de IP";
  await sql`update pages set body = replace(body, ${ancora}, ${frase + "\n" + ancora}) where slug = 'politica-de-privacidade' and body not like ${"%" + frase + "%"}`;
  const [ok] = await sql`select 1 from pages where slug = 'politica-de-privacidade' and body like ${"%" + frase + "%"}`;
  if (!ok) return console.warn("[migrate] política de privacidade: trecho não encontrado, frase da Meta não entrou.");
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log("[migrate] política de privacidade: Meta também recebe dados de quem preenche e não compra.");
}

async function applyPrivacidadeLembretes(sql) {
  const id = "paginas:privacidade-lembretes:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const secao = `Lembretes de compra
Se você começar uma compra e informar seu e-mail no checkout, podemos enviar até 2 lembretes sobre as peças que ficaram no carrinho. Cada e-mail traz um link para parar os lembretes, e você também pode pedir isso a qualquer momento pelo nosso atendimento.`;
  await sql`update pages set body = body || ${"\n\n" + secao} where slug = 'politica-de-privacidade' and body not like ${"%Lembretes de compra%"}`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log("[migrate] política de privacidade: seção de lembretes de compra.");
}

/** Prazo único "até 12 dias úteis" (dono, 14/12): zera o "de", põe o "até" em 12 e alinha a página Prazos e entregas. Uma vez. */
async function applyPrazo12(sql) {
  const id = "store:prazo-12:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const [row] = await sql`select data from settings where id = 'store'`;
  if (row?.data) {
    const sales = { ...(row.data.sales ?? {}), deliveryDaysMin: 0, deliveryDaysMax: 12 };
    await sql`update settings set data = jsonb_set(data, '{sales}', (${JSON.stringify(sales)})::text::jsonb), updated_at = now() where id = 'store'`;
  }
  const texto = `Prazo de entrega
Seu pedido chega em até 12 dias úteis, contados a partir da confirmação do pagamento. Esse prazo já inclui o preparo da peça e o envio.

Frete e rastreio
O valor do frete aparece no carrinho ao informar o CEP. Assim que o pedido é enviado, você recebe o código de rastreio por e-mail.

Acompanhe seu pedido a qualquer momento na página Rastreie seu pedido.`;
  await sql`update pages set body = ${texto} where slug = 'prazos-e-entregas' and body like ${"%Preparo do pedido%"}`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log("[migrate] prazo único de 12 dias úteis aplicado.");
}

/**
 * Item e cupom só para o teste de compra do dono (14/12): produto de R$ 5,00, oculto (só pelo link /produto/teste-de-compra),
 * sem ligação com a YouDraw (nada é produzido) e cupom TESTE de frete grátis (até 10 usos). Uma vez; apagar pelo painel depois.
 */
async function applyTesteDeCompra(sql) {
  const id = "store:teste-de-compra:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  await sql.begin(async (tx) => {
    const [exists] = await tx`select id from products where slug = 'teste-de-compra'`;
    if (!exists) {
      const [prod] = await tx`
        insert into products (title, slug, description, status, price_cents, option1_name)
        values ('Teste de compra (não é produto)', 'teste-de-compra', 'Item interno para testar o pagamento. Não é enviado.', 'unlisted', 500, 'Tamanho')
        returning id`;
      await tx`insert into variants (product_id, option1, sku, sort_order) values (${prod.id}, 'Único', 'TESTE-COMPRA', 0)`;
      await tx`insert into product_images (product_id, url, alt, color, sort_order)
               select ${prod.id}, url, 'Teste de compra', '', 0 from product_images order by id limit 1`;
    }
    await tx`insert into coupons (code, type, value, max_uses, is_active, description)
             values ('TESTE', 'free_shipping', 0, 10, true, 'Só para o teste de compra do dono')
             on conflict (code) do nothing`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
  console.log("[migrate] item e cupom de teste de compra criados.");
}

/**
 * 2ª compra de teste do dono (18/12), mesmo molde do applyTesteDeCompra: item oculto ("unlisted": só pelo link
 * /produto/item-de-teste; fora da vitrine, da busca, das coleções e dos feeds, que só leem "active"), sem SKU da YouDraw
 * (nada vai para a fábrica; o aviso interno "falha YouDraw" é esperado), R$ 5,00 (mínimo da InfinitePay é R$ 1,00; no Pix
 * de 10% fica R$ 4,50). O título não começa com "Camiseta/Moletom/Baby Look": fica fora do desconto progressivo e do brinde
 * (isShirt em src/lib/promo.ts). Cupom TESTE18: frete grátis, 1 uso, até 31/12. Uma vez; apagar pelo painel depois.
 */
async function applyTesteDeCompra18(sql) {
  const id = "store:teste-de-compra-18-12:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  await sql.begin(async (tx) => {
    const [exists] = await tx`select id from products where slug = 'item-de-teste'`;
    if (!exists) {
      const [prod] = await tx`
        insert into products (title, slug, description, status, price_cents, option1_name, category_id, is_new, is_featured)
        values ('ITEM DE TESTE — não comprar', 'item-de-teste',
                'Produto de teste interno da LENTO. Não é enviado. Não compre.', 'unlisted', 500, 'Tamanho', null, false, false)
        returning id`;
      await tx`insert into variants (product_id, option1, sku, yd_sku, sort_order) values (${prod.id}, 'Único', 'TESTE-1812', null, 0)`;
      await tx`insert into product_images (product_id, url, alt, color, sort_order)
               values (${prod.id}, '/brand/lento-emblem.png', 'Item de teste', '', 0)`;
      // sem esta marca, o applyStorePatches do próximo deploy põe o item a "de R$ 179,90 por R$ 109,90"
      await tx`insert into data_patches (id) values (${"price:10990:" + prod.id}) on conflict do nothing`;
    }
    await tx`insert into coupons (code, type, value, max_uses, ends_at, is_active, description)
             values ('TESTE18', 'free_shipping', 0, 1, '2026-12-31T23:59:59-03:00', true, 'Só para a compra de teste do dono (18/12)')
             on conflict (code) do nothing`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
  const [p] = await sql`select status, price_cents from products where slug = 'item-de-teste'`;
  const [c] = await sql`select type, max_uses, used_count, is_active, to_char(ends_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as fim from coupons where code = 'TESTE18'`;
  console.log(
    `[migrate] teste 18/12: item-de-teste ${p?.status ?? "não existe"} R$ ${((p?.price_cents ?? 0) / 100).toFixed(2)} · ` +
      `cupom TESTE18 ${c ? `${c.type} ${c.used_count}/${c.max_uses} até ${c.fim} ${c.is_active ? "ativo" : "inativo"}` : "não existe"}`,
  );
}

/**
 * Frete alinhado (18/12, aprovado pelo dono): a faixa de benefícios dizia "Frete grátis pra todo o Brasil", mas a sacola
 * diz "Frete grátis acima de R$ 90" (a ecobag sozinha paga frete). A faixa passa a dizer o piso, lido das configurações. Uma vez.
 */
async function applyFreteAlinhado(sql) {
  const id = "store:frete-alinhado:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const [row] = await sql`select data from settings where id = 'store'`;
  const bars = row?.data?.bars;
  const piso = Number(row?.data?.sales?.freeShippingThresholdCents ?? 0);
  let n = 0;
  if (Array.isArray(bars?.benefits) && piso > 0) {
    const reais = (piso / 100).toFixed(2).replace(".", ",").replace(/,00$/, "");
    bars.benefits = bars.benefits.map((b) => {
      if (!/frete grátis/i.test(b?.strong ?? "") || !/todo o brasil/i.test(b?.text ?? "")) return b;
      n++;
      return { ...b, text: `acima de R$ ${reais} pra todo o Brasil` };
    });
    if (n) await sql`update settings set data = jsonb_set(data, '{bars}', (${JSON.stringify(bars)})::text::jsonb), updated_at = now() where id = 'store'`;
  }
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(`[migrate] frete alinhado: ${n} benefício(s) com o piso do frete grátis.`);
}

/**
 * Aba SALE (20/12, aprovado pelo dono): os 2 moletons com 13% a menos, arredondado para ,90 e sem preço "de" riscado.
 * Careca E07 R$ 229,90 → R$ 199,90; Capuz Boxy E02 R$ 349,90 → R$ 304,90. Só troca se o preço ainda for o antigo (não
 * desfaz uma mudança feita no painel). Entra também o item "Sale" no menu, antes de "Ver tudo". As regras (fora do
 * progressivo, selo e lista) ficam em src/lib/sale.ts. Uma vez.
 */
async function applySaleMoletons(sql) {
  const id = "sale:moletons-13:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const precos = [
    ["moletom-e07-chess-dept-careca", 22990, 19990],
    ["moletom-e02-run-club-capuz-boxy", 34990, 30490],
  ];
  const feitos = [];
  await sql.begin(async (tx) => {
    for (const [slug, antes, depois] of precos) {
      const r = await tx`update products set price_cents = ${depois}, compare_at_cents = null, updated_at = now()
                         where slug = ${slug} and price_cents = ${antes} returning id`;
      for (const { id: pid } of r) {
        await tx`update variants set price_cents = ${depois} where product_id = ${pid} and price_cents is not null`;
        await tx`insert into data_patches (id) values (${"price:10990:" + pid}) on conflict do nothing`;
        feitos.push(`${slug} R$ ${(depois / 100).toFixed(2)}`);
      }
    }
    const [row] = await tx`select data from settings where id = 'store'`;
    const menu = Array.isArray(row?.data?.menu) ? row.data.menu : null;
    if (menu && !menu.some((m) => /sale=1/.test(m?.href ?? ""))) {
      const item = { label: "Sale", href: "/produtos?sale=1", highlight: true };
      const i = menu.findIndex((m) => m?.href === "/produtos");
      const novo = i >= 0 ? [...menu.slice(0, i), item, ...menu.slice(i)] : [...menu, item];
      await tx`update settings set data = jsonb_set(data, '{menu}', (${JSON.stringify(novo)})::text::jsonb), updated_at = now() where id = 'store'`;
      feitos.push("menu com Sale");
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
  console.log(`[migrate] SALE: ${feitos.join(" · ") || "nada mudou (preços já diferentes dos antigos)"}.`);
}

/**
 * SALE com preço "de" (22/12, aprovado pelo dono): os 2 moletons mostram riscado o preço que a loja cobrou de 18 a 22/12,
 * antes da SALE (E07 R$ 229,90 e E02 R$ 349,90, ver applyLancamentosC16), e saem de Lançamentos. O riscado só entra se o
 * preço de venda ainda for o da SALE. Exceção à regra "sem de/por", só para estes dois. Uma vez.
 */
async function applySaleMoletonsDe(sql) {
  const id = "sale:moletons-de-por:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const precos = [
    ["moletom-e07-chess-dept-careca", 22990, 19990],
    ["moletom-e02-run-club-capuz-boxy", 34990, 30490],
  ];
  const feitos = [];
  await sql.begin(async (tx) => {
    for (const [slug, de, por] of precos) {
      const novo = await tx`update products set is_new = false, updated_at = now() where slug = ${slug} returning id`;
      const riscado = await tx`update products set compare_at_cents = ${de}, updated_at = now()
                               where slug = ${slug} and price_cents = ${por} returning id`;
      feitos.push(`${slug}: fora de Lançamentos ${novo.length}, "de" ${riscado.length}`);
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
  console.log(`[migrate] SALE de/por: ${feitos.join(" · ")}.`);
}

/**
 * Despesas atualizadas (23/12, pedido do dono): a importação diária da Meta está parada (falta META_ADS_ACCESS_TOKEN na
 * Vercel), então os anúncios da LENTO de 06/12 a 23/12 entram em 2 lotes. Só campanhas da LENTO (nunca ECL nem Luminar).
 * - 06 a 18/12: R$ 107,74 (total conferido da LENTO até 18/12 = R$ 225,78, menos os R$ 118,04 de 02 a 05/12 já lançados).
 * - 19 a 23/12: R$ 37,86 (por diferença; conferir na Meta).
 * Total de anúncios da LENTO: R$ 263,64. Quando a importação diária voltar, troque os lotes pelos dias. Uma vez.
 */
async function applyDespesasAtualizacao2312(sql) {
  const id = "despesas:atualizacao-23-12:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const lotes = [
    ["2026-12-18", 10774, "Anúncios Meta (LENTO), 06 a 18/12, soma por campanha", "lote:lento:2026-12-06_18"],
    ["2026-12-23", 3786, "Anúncios Meta (LENTO), 19 a 23/12, soma por diferença; conferir na Meta", "lote:lento:2026-12-19_23"],
  ];
  let n = 0;
  await sql.begin(async (tx) => {
    for (const [day, cents, description, ref] of lotes) {
      const r = await tx`insert into expenses (date, category, description, amount_cents, recurrence, source, external_ref)
                         values (${`${day}T12:00:00-03:00`}, 'anuncios', ${description}, ${cents}, 'unica', 'manual', ${ref})
                         on conflict (external_ref) do nothing returning id`;
      n += r.length;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
  const [t] = await sql`select coalesce(sum(amount_cents), 0)::int as total,
                               coalesce(sum(amount_cents) filter (where category = 'anuncios'), 0)::int as anuncios from expenses`;
  const brl = (c) => (c / 100).toFixed(2).replace(".", ",");
  console.log(`[migrate] despesas 23/12: ${n} lote(s) de anúncios lançado(s); anúncios R$ ${brl(t.anuncios)}, total R$ ${brl(t.total)}.`);
}

/**
 * Higgsfield com o valor real (extrato do cartão do dono, plano anual cobrado em 01/12/2026): R$ 69,51 + IOF R$ 2,43 −
 * estorno de IOF R$ 0,05 = R$ 71,89. Atualiza a linha lançada em 01/12 como estimativa (R$ 70,00, "confirmar valor");
 * não cria linha nova. Se a linha não existir mais (apagada ou editada no painel), só registra no log. Uma vez.
 */
async function applyHiggsfieldValorReal(sql) {
  const id = "despesas:higgsfield-valor-real:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const r = await sql.begin(async (tx) => {
    const linhas = await tx`
      update expenses
      set amount_cents = 7189,
          description = 'Higgsfield: plano anual (US$ 12) no cartão: R$ 69,51 + IOF R$ 2,43 − estorno R$ 0,05'
      where category = 'ferramentas' and description ilike 'Higgsfield%'
        and (date at time zone 'America/Sao_Paulo')::date = '2026-12-01'
      returning id`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    return linhas;
  });
  const [t] = await sql`select coalesce(sum(amount_cents) filter (where category = 'ferramentas'), 0)::int as ferramentas,
                               coalesce(sum(amount_cents), 0)::int as total from expenses`;
  const brl = (c) => (c / 100).toFixed(2).replace(".", ",");
  console.log(
    `[migrate] Higgsfield: ${r.length ? `${r.length} linha(s) com o valor real R$ 71,89` : "linha de 01/12 não encontrada (nada mudou)"}; ` +
      `ferramentas R$ ${brl(t.ferramentas)}, despesas R$ ${brl(t.total)}.`,
  );
}

/** Camiseta Plano de Sábado (19/12, aprovado pelo dono): sai o "de R$ 179,90" riscado; fica só R$ 119,90. Uma vez. */
async function applyPlanoDeSabadoSemDe(sql) {
  const id = "pricing:plano-de-sabado-sem-de:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const r = await sql`update products set compare_at_cents = null, updated_at = now()
                      where slug = 'camiseta-plano-de-sabado-oversized-classic' and compare_at_cents is not null returning id, price_cents`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(`[migrate] Plano de Sábado: preço "de" removido de ${r.length} produto(s) (venda ${r.map((x) => x.price_cents).join(", ")}).`);
}

/** E01 Social Club Texture (18/12, aprovado pelo dono): sai o "de R$ 200,00" riscado; o preço de venda fica. Uma vez. */
async function applyE01TextureSemDe(sql) {
  const id = "pricing:e01-texture-sem-de:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const r = await sql`update products set compare_at_cents = null, updated_at = now()
                      where slug = 'camiseta-e01-social-club-oversized-texture' and compare_at_cents is not null returning id, price_cents`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(`[migrate] E01 Texture: preço "de" removido de ${r.length} produto(s) (venda ${r.map((x) => x.price_cents).join(", ")}).`);
}

/** C15 (15/12): os 5 produtos novos entraram com "de R$ 179,90"; a loja não usa preço "de" nas Classic. Tira, uma vez. */
async function applyC15SemDe(sql) {
  const id = "pricing:c15-sem-de:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const yd = ["68d6a98c-6ddc-4749-ba50-37766a065d9b", "83251f82-2735-4887-a1e2-8aa54a92fff3", "5a87ccae-b690-4037-8eae-054323f2d71f", "2bad354a-b890-4b84-9528-a218bce2b404", "0bcdc2ef-3583-48ca-a6b9-d328b69b4006"];
  const r = await sql`update products set compare_at_cents = null, updated_at = now() where yd_product_id = any(${yd}) returning id`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(`[migrate] C15: preço "de" removido de ${r.length} produto(s).`);
}

/** C15 (16/12): os 5 produtos novos entram em "Lançamentos". Uma vez. */
async function applyC15Novos(sql) {
  const id = "c15:lancamento:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const yd = ["68d6a98c-6ddc-4749-ba50-37766a065d9b", "83251f82-2735-4887-a1e2-8aa54a92fff3", "5a87ccae-b690-4037-8eae-054323f2d71f", "2bad354a-b890-4b84-9528-a218bce2b404", "0bcdc2ef-3583-48ca-a6b9-d328b69b4006"];
  const r = await sql`update products set is_new = true, updated_at = now() where yd_product_id = any(${yd}) returning id`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(`[migrate] C15: ${r.length} produto(s) em Lançamentos.`);
}

/** E02 Run Club (16/12): selo "Mais vendida" (tag da loja, aparece em vermelho no card). Uma vez. */
async function applyE02MaisVendida(sql) {
  const id = "tags:e02-mais-vendida:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const r = await sql`update products set tags = array_append(coalesce(tags, '{}'), 'Mais vendida'), updated_at = now()
                      where slug like 'camiseta-e02-run-club%' and status = 'active' and not ('Mais vendida' = any(coalesce(tags, '{}'))) returning id`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(`[migrate] E02: selo Mais vendida em ${r.length} produto(s).`);
}

async function applyPix20(sql) {
  const patchId = "store:pix-20:v1";
  const [done] = await sql`select 1 from data_patches where id = ${patchId}`;
  if (done) return;
  const [row] = await sql`select data from settings where id = 'store'`;
  if (row?.data) {
    const bars = { ...(row.data.bars ?? {}), promoText: "BLACK ESTENDIDA: 20% OFF NO PIX" };
    if (Array.isArray(bars.benefits)) {
      bars.benefits = bars.benefits.map((b) => ({ ...b, strong: typeof b?.strong === "string" ? b.strong.replace(/^(\s*)15(\s*%)/, (_m, pre, post) => `${pre}20${post}`) : b?.strong }));
    }
    const sales = { ...(row.data.sales ?? {}), pixDiscountPercent: 20 };
    await sql.begin(async (tx) => {
      await tx`update settings
               set data = jsonb_set(jsonb_set(data, '{bars}', (${JSON.stringify(bars)})::text::jsonb), '{sales}', (${JSON.stringify(sales)})::text::jsonb),
                   updated_at = now()
               where id = 'store'`;
      const [c] = await tx`select (data->'sales'->>'pixDiscountPercent')::numeric as pix from settings where id = 'store'`;
      if (Number(c.pix) !== 20) throw new Error("conferência do Pix 20% não bateu (revertido)");
      await tx`insert into data_patches (id) values (${patchId}) on conflict do nothing`;
    });
  } else {
    await sql`insert into data_patches (id) values (${patchId}) on conflict do nothing`;
  }
  console.log("[migrate] Pix a 20% aplicado.");
}

/** Depoimentos de clientes de antes do site (avaliações da loja, sem produto, source "legado"). Aprovado pelo dono. Uma vez. */
async function applyReviewsLegado(sql) {
  const id = "reviews:legado:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const list = JSON.parse(readFileSync(new URL("../src/data/reviews-legado.json", import.meta.url), "utf8"));
  await sql.begin(async (tx) => {
    for (const r of list) {
      await tx`insert into reviews (product_id, name, city, rating, body, source, status, created_at)
               values (null, ${r.name}, ${r.city}, ${r.rating}, ${r.body}, 'legado', 'approved', ${r.createdAt})`;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
  console.log(`[migrate] ${list.length} avaliações de antes do site inseridas.`);
}

/**
 * Nomes dos depoimentos legados trocados pelos nomes abreviados enviados pelo dono (o v1 já rodou com os nomes antigos).
 * Casa pela data de criação (única por depoimento, na mesma ordem do arquivo). Uma vez.
 */
async function applyReviewsLegadoNomes(sql) {
  const id = "reviews:legado-nomes:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const list = JSON.parse(readFileSync(new URL("../src/data/reviews-legado.json", import.meta.url), "utf8"));
  await sql.begin(async (tx) => {
    for (const r of list) {
      await tx`update reviews set name = ${r.name} where source = 'legado' and product_id is null and created_at = ${r.createdAt}`;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
  console.log("[migrate] nomes dos depoimentos legados atualizados.");
}

/**
 * E01 Social Club Oversized Texture na vitrine (aprovado pelo dono em 04/12/2026: "deixa já ela funcionando no site").
 * O produto da YouDraw fa8cb536 (antes o piloto Azul, oculto) agora tem 4 cores x 6 tamanhos: vira UM produto ativo,
 * com as variações ligadas aos SKUs da YouDraw, R$ 186,25 no cartão (Pix 20% = R$ 149,00) e "de" R$ 249,90.
 * Roda antes das fotos/descrição (product-photos.json e product-fixes.json), que entram em seguida. Uma vez.
 */
async function applyE01Texture(sql) {
  const id = "product:e01-texture-4cores:v1";
  const ydId = "fa8cb536-2206-4c10-88d3-5b0cfb6b842d";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const title = "Camiseta E01 Social Club — Oversized Texture";
  const cost = 10425;
  const rows = [
    ["Azul Mediterrâneo", "#2e5e8c", "P", "VNGR30ms"],
    ["Azul Mediterrâneo", "#2e5e8c", "M", "sIiT7LMa"],
    ["Azul Mediterrâneo", "#2e5e8c", "G", "9YjUITQs"],
    ["Azul Mediterrâneo", "#2e5e8c", "GG", "uERGvKyo"],
    ["Azul Mediterrâneo", "#2e5e8c", "G2", "OtDAGsQu"],
    ["Azul Mediterrâneo", "#2e5e8c", "G3", "0Xmt9PEq"],
    ["Chumbo Cassino", "#3e4247", "P", "kUrkoNfK"],
    ["Chumbo Cassino", "#3e4247", "M", "xRRDZdBo"],
    ["Chumbo Cassino", "#3e4247", "G", "PVPtqHGu"],
    ["Chumbo Cassino", "#3e4247", "GG", "dEzP9MZk"],
    ["Chumbo Cassino", "#3e4247", "G2", "W7WAEzMx"],
    ["Chumbo Cassino", "#3e4247", "G3", "JFmpGgNL"],
    ["Preto", "#000000", "P", "p8o4eUB1"],
    ["Preto", "#000000", "M", "6nNDEPNZ"],
    ["Preto", "#000000", "G", "J4Q29pL4"],
    ["Preto", "#000000", "GG", "dPXKiCpq"],
    ["Preto", "#000000", "G2", "Pje2s3Sv"],
    ["Preto", "#000000", "G3", "MJh1psgh"],
    ["Bege Costeiro", "#d8c3a5", "P", "hXfNpuhW"],
    ["Bege Costeiro", "#d8c3a5", "M", "RT0e4Rcu"],
    ["Bege Costeiro", "#d8c3a5", "G", "MwA3381s"],
    ["Bege Costeiro", "#d8c3a5", "GG", "ggxci4qp"],
    ["Bege Costeiro", "#d8c3a5", "G2", "hsy5bMqM"],
    ["Bege Costeiro", "#d8c3a5", "G3", "ZRQxiVpM"],
  ];
  await sql.begin(async (tx) => {
    const categoryId = await findTshirtCategoryId(tx);
    let [prod] = await tx`select id, slug from products where yd_product_id = ${ydId} order by id limit 1`;
    if (!prod) {
      const slug = await uniqueSlug(tx, title);
      [prod] = await tx`insert into products (title, slug, description, category_id, status, price_cents, yd_product_id, yd_synced_at, option1_name, option2_name)
                        values (${title}, ${slug}, '', ${categoryId}, 'active', 18625, ${ydId}, now(), 'Cor', 'Tamanho') returning id, slug`;
    }
    const wanted = slugify(title);
    const [taken] = await tx`select 1 from products where slug = ${wanted} and id <> ${prod.id}`;
    const slug = taken ? prod.slug : wanted;
    await tx`update products set title = ${title}, slug = ${slug}, status = 'active', price_cents = 18625, compare_at_cents = 24990,
             category_id = coalesce(${categoryId}, category_id), option1_name = 'Cor', option2_name = 'Tamanho', updated_at = now()
             where id = ${prod.id}`;
    for (const [i, [color, hex, size, sku]] of rows.entries()) {
      const [v] = await tx`select id from variants where product_id = ${prod.id} and yd_sku = ${sku} limit 1`;
      if (v) {
        await tx`update variants set option1 = ${color}, option1_hex = ${hex}, option2 = ${size}, sku = ${sku}, price_cents = null,
                 production_cost_cents = ${cost}, is_active = true, sort_order = ${i} where id = ${v.id}`;
      } else {
        await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                 values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
      }
    }
    const skus = rows.map((r) => r[3]);
    await tx`update variants set is_active = false where product_id = ${prod.id} and (yd_sku is null or not (yd_sku = any(${skus})))`;
    await tx`insert into data_patches (id) values (${"price:10990:" + prod.id}) on conflict do nothing`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] E01 Oversized Texture ativo: /produto/${slug} (${rows.length} variações).`);
  });
}

/** Bege Costeiro do E01 Texture: a arte creme sumia no bege. Os SKUs Bege passam ao produto irmão na YouDraw
 *  (e65b33f9, mesma base e placement, arte vinho #6B1E2B). Pedidos vão à YouDraw só pelo SKU. */
async function applyE01TextureBegeVinho(sql) {
  const id = "product:e01-texture-bege-vinho:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const ydId = "fa8cb536-2206-4c10-88d3-5b0cfb6b842d";
  const map = [
    ["hXfNpuhW", "ECucSgoQ"], // P
    ["RT0e4Rcu", "ej5lGEVP"], // M
    ["MwA3381s", "MwUNo1gM"], // G
    ["ggxci4qp", "NyhE3Ll2"], // GG
    ["hsy5bMqM", "2DRvR11Z"], // G2
    ["ZRQxiVpM", "gBZ0PGVA"], // G3
  ];
  await sql.begin(async (tx) => {
    const [prod] = await tx`select id from products where yd_product_id = ${ydId} order by id limit 1`;
    if (!prod) return;
    let n = 0;
    for (const [from, to] of map) {
      const r = await tx`update variants set yd_sku = ${to}, sku = ${to}, production_cost_cents = 10425
                         where product_id = ${prod.id} and yd_sku = ${from}`;
      n += r.count;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] E01 Texture Bege Costeiro com arte vinho: ${n} SKU(s) religados.`);
  });
}

/**
 * Black fora da vitrine (aprovado pelo dono em 04/12/2026): tira do menu salvo o item "Black: 20% off no Pix" (desktop e
 * celular leem o mesmo menu) e desativa categorias da Black, se existirem, sem apagar nem mover produtos. A URL antiga
 * /colecao/black* redireciona para /produtos (next.config.ts). A faixa do topo com o contador continua (código). Uma vez.
 */
async function applyBlackForaDaVitrine(sql) {
  const id = "store:black-fora-da-vitrine:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  await sql.begin(async (tx) => {
    const [row] = await tx`select data from settings where id = 'store'`;
    if (Array.isArray(row?.data?.menu)) {
      const menu = row.data.menu.filter((m) => !/black/i.test(m?.label ?? ""));
      if (menu.length !== row.data.menu.length) {
        await tx`update settings set data = jsonb_set(data, '{menu}', (${JSON.stringify(menu)})::text::jsonb), updated_at = now() where id = 'store'`;
        console.log(`[migrate] menu: ${row.data.menu.length - menu.length} item(ns) da Black removido(s).`);
      }
    }
    const cats = await tx`update categories set is_active = false
                          where is_active and (slug ilike 'black%' or name ilike 'black%') returning slug`;
    if (cats.length) console.log(`[migrate] categoria(s) da Black ocultada(s): ${cats.map((c) => c.slug).join(", ")}.`);
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
}

/**
 * Hero da home com os 3 banners aprovados pelo dono (04/12/2026), na ordem: 1 Black (última chamada), 2 E01 Texture,
 * 3 Clube (foto editorial). Desativa os banners antigos (sem apagar). O título vira o alt da imagem. Uma vez.
 * O slide da Black saiu do banco em 06/12 (applyPromoPorFase): o 1º slide agora vem de src/lib/promo.ts, por fase.
 * Texture e Clube saíram em 09/12 (applyHeroV2): no lugar, Plano de Sábado e Run Club.
 */
async function applyHeroTresBanners(sql) {
  const id = "banner:hero-3-opcoes:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const slides = [
    ["Black Lento", "Black Lento, última chamada: 20% off no Pix e frete grátis para todo o Brasil, até 07/12. Duas pessoas de costas vestindo a camiseta E01 Social Club, off-white e preta", "Frete grátis pra todo o Brasil", "Ver a coleção", "/produtos", "hero-1-black", "#0D0D0D", "#F1E9D8"],
    ["Lançamento", "Lançamento E01 Texture: camiseta oversized de malha Texture 300 g/m² em quatro cores, Azul Mediterrâneo, Chumbo Cassino, Preto e Bege Costeiro", "Quatro cores. Malha Texture 300 g/m².", "Conhecer as cores", "/produto/camiseta-e01-social-club-oversized-texture", "hero-2-texture", "#F4EFE6", "#111111"],
    ["Lento Social Club", "Lento Social Club: Members only. Dress code: none. Modelo de costas em estúdio branco vestindo a camiseta E01 Texture Azul Mediterrâneo", "Arrive late, leave later.", "Entrar no clube", "/produtos", "hero-3-clube", "#F0EEF0", "#111111"],
  ];
  await sql.begin(async (tx) => {
    const off = await tx`update banners set is_active = false where is_active returning id`;
    for (const [i, [eyebrow, title, subtitle, cta, href, file, bg, fg]] of slides.entries()) {
      await tx`insert into banners (eyebrow, title, subtitle, cta_label, href, image_desktop, image_mobile, bg_color, text_color, is_active, sort_order)
               values (${eyebrow}, ${title}, ${subtitle}, ${cta}, ${href}, ${`/banners/${file}-desktop.jpg`}, ${`/banners/${file}-mobile.jpg`}, ${bg}, ${fg}, true, ${i + 1})`;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] hero: ${off.length} banner(s) antigo(s) desativado(s), 3 novos ativos (Black, Texture, Clube).`);
  });
}

/**
 * Promoções por fase (aprovado pelo dono em 06/12/2026; regras e datas em src/lib/promo.ts): o 1º slide do hero passa
 * a vir do código e troca sozinho (Black prorrogada até 10/12 23:59 → Leve 2 a partir de 11/12 00:00). Desativa o
 * banner antigo da Black ("termina 07/12" na arte), sem apagar, deixa o Pix do painel em 10% (vale fora das promoções;
 * a Black aplica 20% pelo código até 10/12 e o Leve 2, 10%) e desliga a faixa vermelha do painel ("BLACK ESTENDIDA",
 * prazo 07/12), que voltaria com texto vencido. Uma vez.
 */
async function applyPromoPorFase(sql) {
  const id = "store:promo-por-fase:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  await sql.begin(async (tx) => {
    const off = await tx`update banners set is_active = false
                         where is_active and image_desktop in ('/banners/hero-1-black-desktop.jpg', '/banners/banner-black-desktop.jpg')
                         returning id`;
    const [row] = await tx`select data from settings where id = 'store'`;
    if (row?.data && typeof row.data === "object") {
      const sales = { ...(row.data.sales ?? {}), pixDiscountPercent: 10 };
      // a faixa vermelha do painel ("BLACK ESTENDIDA", prazo 07/12) não volta depois da Black: fica desligada, com o texto
      // e o prazo da prorrogação, para o dono religar com outro texto se quiser (durante as promoções a faixa vem do código)
      const bars = { ...(row.data.bars ?? {}), promoEnabled: false, promoText: "BLACK LENTO PRORROGADA: 20% OFF NO PIX", promoEndsAt: "2026-12-10T23:59:59-03:00" };
      await tx`update settings
               set data = jsonb_set(jsonb_set(data, '{sales}', (${JSON.stringify(sales)})::text::jsonb), '{bars}', (${JSON.stringify(bars)})::text::jsonb),
                   updated_at = now()
               where id = 'store'`;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] promoções por fase: ${off.length} banner(s) antigo(s) da Black desativado(s); Pix do painel em 10% (fora das promoções); faixa vermelha do painel desligada.`);
  });
}

/**
 * C08 Plano de Sábado — Oversized Classic (aprovado pelo dono em 08/12/2026: "pode"). UM produto na loja com 4 cores;
 * como a arte muda por cor, cada cor é um produto irmão na YouDraw (85e9ba08 laranja, f9b11749 verde, d725aac3 rosa,
 * 0339138a preta) e o pedido vai pelo SKU da variação. R$ 119,90 (de R$ 179,90, igual às Classic). Fotos e bolinhas vêm
 * de product-photos.json (chave 85e9ba08), aplicadas logo depois. Uma vez.
 */
async function applyPlanoDeSabado(sql) {
  const id = "product:c08-plano-de-sabado:v1";
  const ydId = "85e9ba08-c44f-4a22-b447-2c128d2e3a10";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const title = "Camiseta Plano de Sábado — Oversized Classic";
  const description = `O plano era correr às 6:30. Saiu 8:50. A corrida leve terminou 9:05 e o resto foi café sem pressa. Nas costas, o cartaz do Lento Run Club com o plano de sábado rabiscado à mão por cima, horários riscados e adiados. No peito, do lado esquerdo: "Lento Run Club · desde amanhã".

Tecido: malha Classic 100% algodão, oversized, de corte largo que mantém a forma.
Estampa: DTF de alta definição nas costas e no peito. As letras grandes são feitas de linhas finas, para a estampa ficar leve no corpo.
Cuidados: lave do avesso, em água fria, e não passe ferro sobre a estampa. Ela dura mais.

Edição limitada da linha Clube.`;
  const cost = 3403;
  const rows = [
    ["Off-White Laranja", "#EE6A2E", "P", "IdcJtZYC"], // 85e9ba08
    ["Off-White Laranja", "#EE6A2E", "M", "s1QvAfLl"], // 85e9ba08
    ["Off-White Laranja", "#EE6A2E", "G", "LJpeMz5W"], // 85e9ba08
    ["Off-White Laranja", "#EE6A2E", "GG", "uPVErwhe"], // 85e9ba08
    ["Off-White Laranja", "#EE6A2E", "G1", "Bee2vumm"], // 85e9ba08
    ["Off-White Laranja", "#EE6A2E", "G2", "Z0yMDQBM"], // 85e9ba08
    ["Off-White Verde", "#1F6B45", "P", "9we5eLH5"], // f9b11749
    ["Off-White Verde", "#1F6B45", "M", "rdito5q8"], // f9b11749
    ["Off-White Verde", "#1F6B45", "G", "YMwcrF7v"], // f9b11749
    ["Off-White Verde", "#1F6B45", "GG", "JE8Sw9yA"], // f9b11749
    ["Off-White Verde", "#1F6B45", "G1", "FHAEBpr1"], // f9b11749
    ["Off-White Verde", "#1F6B45", "G2", "SUmSIOMg"], // f9b11749
    ["Off-White Rosa", "#F07AA3", "P", "TCFWEChg"], // d725aac3
    ["Off-White Rosa", "#F07AA3", "M", "PXtToA4c"], // d725aac3
    ["Off-White Rosa", "#F07AA3", "G", "EjtH6RFe"], // d725aac3
    ["Off-White Rosa", "#F07AA3", "GG", "ecnahvuB"], // d725aac3
    ["Off-White Rosa", "#F07AA3", "G1", "DNfDHRKu"], // d725aac3
    ["Off-White Rosa", "#F07AA3", "G2", "YDkIsTEx"], // d725aac3
    ["Preta", "#000000", "P", "lG3zcUin"], // 0339138a
    ["Preta", "#000000", "M", "rkuZBOWT"], // 0339138a
    ["Preta", "#000000", "G", "yC06Qgrs"], // 0339138a
    ["Preta", "#000000", "GG", "lGsTkToI"], // 0339138a
    ["Preta", "#000000", "G1", "nxmjTx79"], // 0339138a
    ["Preta", "#000000", "G2", "jqWGR5Ld"], // 0339138a
  ];
  await sql.begin(async (tx) => {
    const categoryId = await findTshirtCategoryId(tx);
    let [prod] = await tx`select id, slug from products where yd_product_id = ${ydId} order by id limit 1`;
    if (!prod) {
      const slug = await uniqueSlug(tx, title);
      [prod] = await tx`insert into products (title, slug, description, category_id, status, price_cents, compare_at_cents, is_new, yd_product_id, yd_synced_at, option1_name, option2_name)
                        values (${title}, ${slug}, ${description}, ${categoryId}, 'active', 11990, 17990, true, ${ydId}, now(), 'Cor', 'Tamanho') returning id, slug`;
    }
    for (const [i, [color, hex, size, sku]] of rows.entries()) {
      const [v] = await tx`select id from variants where product_id = ${prod.id} and yd_sku = ${sku} limit 1`;
      if (v) continue;
      await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
               values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
    }
    await tx`insert into data_patches (id) values (${"price:10990:" + prod.id}) on conflict do nothing`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] Plano de Sábado ativo: /produto/${prod.slug} (${rows.length} variações).`);
  });
}

/**
 * Ecobags (aprovadas pelo dono em 09/12/2026: vender a R$ 69,90 e dar a Sabadin de brinde a partir de 3 camisetas,
 * regra em src/lib/promo.ts). Base Ecobag Classic da YouDraw (28), bege, tamanho único, custo R$ 27,03. Fotos em
 * product-photos.json (chaves 287534c9 e 4dd7f8e6), aplicadas logo depois. Uma vez.
 */
async function applyEcobags(sql) {
  const id = "product:ecobags:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const cuidados = `Tecido: 100% algodão, cor natural (bege), tamanho único.
Estampa: DTF de alta definição.
Cuidados: lave do avesso, em água fria, e não passe ferro sobre a estampa. Ela dura mais.`;
  const bags = [
    {
      ydId: "287534c9-313e-411c-b1d2-695b1bbf8212",
      sku: "r9GciK7y",
      title: "Ecobag Sabadin — Lento Run Club",
      description: `A ecobag do Plano de Sábado: o horário riscado à mão (6:30 virou 8:50), a corrida leve e o café sem pressa, sobre um LENTO RUN CLUB gigante em tom sobre tom. Cabe o pão da padaria, a garrafa e a camiseta da corrida.

${cuidados}`,
    },
    {
      ydId: "4dd7f8e6-ae8a-44fe-9a4b-8b1f7760ef77",
      sku: "tNviRKLP",
      title: "Ecobag Claramente sou uma ecobag — LENTO",
      description: `Claramente, uma ecobag. Algodão cru e o selo LENTO no canto: vai da feira ao trabalho sem pedir licença.

${cuidados}`,
    },
  ];
  await sql.begin(async (tx) => {
    let [cat] = await tx`select id from categories where slug = 'acessorios' order by id limit 1`;
    if (!cat) [cat] = await tx`insert into categories (name, slug, sort_order) values ('Acessórios', 'acessorios', 20) returning id`;
    for (const b of bags) {
      let [prod] = await tx`select id, slug from products where yd_product_id = ${b.ydId} order by id limit 1`;
      if (!prod) {
        const slug = await uniqueSlug(tx, b.title);
        [prod] = await tx`insert into products (title, slug, description, category_id, status, price_cents, compare_at_cents, is_new, yd_product_id, yd_synced_at, option1_name, option2_name)
                          values (${b.title}, ${slug}, ${b.description}, ${cat.id}, 'active', 6990, null, true, ${b.ydId}, now(), 'Cor', 'Tamanho') returning id, slug`;
      }
      const [v] = await tx`select id from variants where product_id = ${prod.id} and yd_sku = ${b.sku} limit 1`;
      if (!v) {
        await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                 values (${prod.id}, 'Bege', '#D4C4A8', 'Único', ${b.sku}, ${b.sku}, 2703, 0, 0)`;
      }
      // fora do "de R$ 179,90 por R$ 109,90" das camisetas (applyStorePatches)
      await tx`insert into data_patches (id) values (${"price:10990:" + prod.id}) on conflict do nothing`;
      console.log(`[migrate] ecobag ativa: /produto/${prod.slug} (R$ 69,90).`);
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
}

/** As ecobags saíram no 1º deploy com o preço único das camisetas (R$ 109,90, "de" R$ 179,90). Volta para R$ 69,90 sem "de". Uma vez. */
async function applyEcobagsPreco(sql) {
  const id = "product:ecobags-preco:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const ids = ["287534c9-313e-411c-b1d2-695b1bbf8212", "4dd7f8e6-ae8a-44fe-9a4b-8b1f7760ef77"];
  await sql.begin(async (tx) => {
    const prods = await tx`update products set price_cents = 6990, compare_at_cents = null, updated_at = now()
                           where yd_product_id in ${tx(ids)} returning id, slug`;
    for (const p of prods) {
      await tx`update variants set price_cents = null where product_id = ${p.id}`;
      await tx`insert into data_patches (id) values (${"price:10990:" + p.id}) on conflict do nothing`;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] ecobags em R$ 69,90: ${prods.map((p) => p.slug).join(", ") || "nenhuma na loja"}.`);
  });
}

/**
 * Low Cortisol Club (aprovada pelo dono em 09/12/2026: "Low Cortisol estou de acordo"), linha Clubs. Base 40 Oversized
 * Classic, Off-White e Branca, custo R$ 30,63, R$ 119,90 sem "de". Arte em design/c09-clubs/low-cortisol (sem ®: a marca
 * não tem registro no INPI). Fotos em product-photos.json (chave 4e04c6ac). Uma vez.
 */
async function applyLowCortisol(sql) {
  const id = "product:c09-low-cortisol:v1";
  const ydId = "4e04c6ac-bec4-49f4-88fb-52025913f07e";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const title = "Camiseta Low Cortisol Club — Oversized Classic";
  const description = `Cortisol baixo, ritmo próprio. Nas costas, LOW CORTISOL CLUB escrito à mão em azul de caneta, como bilhete pregado na geladeira. No peito, do lado esquerdo, a assinatura LENTO Club na mesma letra.

Tecido: malha Classic 100% algodão, oversized, de corte largo que mantém a forma.
Estampa: DTF de alta definição nas costas e no peito.
Cuidados: lave do avesso, em água fria, e não passe ferro sobre a estampa. Ela dura mais.

Edição limitada da linha Clubs.`;
  const cost = 3063;
  const rows = [
    ["Off-White", "#EFEFDC", "P", "kYjqNiAJ"], ["Off-White", "#EFEFDC", "M", "2kw2jRbk"], ["Off-White", "#EFEFDC", "G", "Yl11rcmi"],
    ["Off-White", "#EFEFDC", "GG", "ay89DUD5"], ["Off-White", "#EFEFDC", "G1", "2ETvrnJs"], ["Off-White", "#EFEFDC", "G2", "PmE4o1v1"],
    ["Branca", "#FFFFFF", "P", "jULygXxM"], ["Branca", "#FFFFFF", "M", "1otJY5Eg"], ["Branca", "#FFFFFF", "G", "Q3g1jDQy"],
    ["Branca", "#FFFFFF", "GG", "1JKtS0jY"], ["Branca", "#FFFFFF", "G1", "19mC1Wrk"], ["Branca", "#FFFFFF", "G2", "uFYOAZmv"],
  ];
  await sql.begin(async (tx) => {
    const categoryId = await findTshirtCategoryId(tx);
    let [prod] = await tx`select id, slug from products where yd_product_id = ${ydId} order by id limit 1`;
    if (!prod) {
      const slug = await uniqueSlug(tx, title);
      [prod] = await tx`insert into products (title, slug, description, category_id, status, price_cents, compare_at_cents, is_new, yd_product_id, yd_synced_at, option1_name, option2_name)
                        values (${title}, ${slug}, ${description}, ${categoryId}, 'active', 11990, null, true, ${ydId}, now(), 'Cor', 'Tamanho') returning id, slug`;
    }
    for (const [i, [color, hex, size, sku]] of rows.entries()) {
      const [v] = await tx`select id from variants where product_id = ${prod.id} and yd_sku = ${sku} limit 1`;
      if (v) continue;
      await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
               values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
    }
    // fora do "de R$ 179,90 por R$ 109,90" antigo (applyStorePatches)
    await tx`insert into data_patches (id) values (${"price:10990:" + prod.id}) on conflict do nothing`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] Low Cortisol Club ativa: /produto/${prod.slug} (${rows.length} variações, R$ 119,90).`);
  });
}

/**
 * Clubs 2 (dono, 10/12/2026: "Essas estampas foram criadas agora há pouco... pode só criar os produtos na loja e na
 * YouDraw"): Running Late Club, Long Coffee Zero Hurry, Low Endurance Culture, Go Slow e Espresso Yourself. Oversized
 * Classic (base 40), Off-White e Branca, R$ 119,90 sem "de", estampa só nas costas no tamanho máximo. Mesmo formato do
 * applyClubsC09: produtos e SKUs em src/data/c12-produtos.json e fotos em product-photos.json (versão c12-v1). Uma vez.
 */
async function applyClubsC12(sql) {
  const id = "product:c12-clubs2:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const prods = JSON.parse(readFileSync(new URL("../src/data/c12-produtos.json", import.meta.url), "utf8"));
  const photos = JSON.parse(readFileSync(new URL("../src/data/product-photos.json", import.meta.url), "utf8"));
  await sql.begin(async (tx) => {
    const tshirt = await findTshirtCategoryId(tx);
    for (const p of prods) {
      let [prod] = await tx`select id, slug from products where yd_product_id = ${p.yd} order by id limit 1`;
      if (!prod) {
        const slug = await uniqueSlug(tx, p.title);
        [prod] = await tx`insert into products (title, slug, description, category_id, status, price_cents, compare_at_cents, is_new, yd_product_id, yd_synced_at, option1_name, option2_name)
                          values (${p.title}, ${slug}, ${p.desc}, ${tshirt}, 'active', ${p.price}, null, true, ${p.yd}, now(), 'Cor', 'Tamanho') returning id, slug`;
      }
      for (const [i, [color, hex, size, sku, cost]] of p.rows.entries()) {
        const [v] = await tx`select id from variants where product_id = ${prod.id} and yd_sku = ${sku} limit 1`;
        if (v) continue;
        await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                 values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
      }
      const ph = photos[p.yd];
      if (ph?.images?.length) {
        await tx`delete from product_images where product_id = ${prod.id}`;
        for (const [i, img] of ph.images.entries()) {
          await tx`insert into product_images (product_id, url, alt, color, sort_order) values (${prod.id}, ${img.url}, ${img.alt ?? ""}, ${img.color ?? ""}, ${i})`;
        }
        await tx`insert into data_patches (id) values (${`product-photos:${p.yd}:${ph.version}`}) on conflict do nothing`;
      }
      await tx`insert into data_patches (id) values (${"price:10990:" + prod.id}) on conflict do nothing`;
      console.log(`[migrate] Clubs 2: /produto/${prod.slug} (${p.rows.length} variações, R$ ${(p.price / 100).toFixed(2)}).`);
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
}

/**
 * Dopamine Off White, letra azul (dono, 10/12/2026): o dono apagou na YouDraw a versão com a estampa pequena (a12891c0)
 * e pediu de novo no tamanho que ele usou na letra branca. Produto novo 4cfb6fc3; as 6 variações Off White da loja
 * passam para os SKUs novos (mesmo custo, R$ 55,21). A foto nova entra pelo manifesto (versão c09-v3). Uma vez.
 */
async function applyDopamineOffWhiteV2(sql) {
  const id = "variants:c09-dopamine-off-white:v2";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const troca = { PitPWArs: "37BfJyWp", iobgMYCv: "jbQRdDxa", N6ThenX7: "5MMgUM5j", Hn8Xu1se: "d4o6d7YW", IjrFgRwN: "WTNVgH9g", "24ZQ9NQH": "sMFZxdhv" };
  await sql.begin(async (tx) => {
    let n = 0;
    for (const [velho, novo] of Object.entries(troca)) {
      const r = await tx`update variants set sku = ${novo}, yd_sku = ${novo} where yd_sku = ${velho} or sku = ${velho}`;
      n += r.count;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] Dopamine Off White v2: ${n} variações no produto novo da YouDraw.`);
  });
}

/**
 * Conferência site × YouDraw (10/12/2026). Corrige variações que apontavam para SKUs que não existem mais na YouDraw:
 * - Low Cortisol Branca: o dono juntou as cores no produto e1f39bf8 e apagou o edf96a72; Branca passa aos SKUs novos.
 * - E01 Suedine: a YouDraw trocou o XG por G1/G2/G3 na base Suedine; o XG da loja vira G1 (mesmo custo, R$ 41,57).
 * Uma vez.
 */
async function applySkusConferidos(sql) {
  const id = "variants:skus-conferidos:2026-12-10";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const fixes = [
    { yd: "e1f39bf8-19e6-4da0-9c84-15ca00fd8196", color: "Branca", size: "P", sku: "miXHJsDQ" },
    { yd: "e1f39bf8-19e6-4da0-9c84-15ca00fd8196", color: "Branca", size: "M", sku: "91vUHvme" },
    { yd: "e1f39bf8-19e6-4da0-9c84-15ca00fd8196", color: "Branca", size: "G", sku: "oqiD1M4j" },
    { yd: "e1f39bf8-19e6-4da0-9c84-15ca00fd8196", color: "Branca", size: "GG", sku: "diPN4Nm8" },
    { yd: "e1f39bf8-19e6-4da0-9c84-15ca00fd8196", color: "Branca", size: "G1", sku: "97R5EAMn" },
    { yd: "e1f39bf8-19e6-4da0-9c84-15ca00fd8196", color: "Branca", size: "G2", sku: "MQnQQ0zC" },
    { oldSku: "hJJQKlkQ", size: "G1", sku: "GvuJ50fk" },
    { oldSku: "LTmoQgl1", size: "G1", sku: "2JKQRJYF" },
    { oldSku: "m5g29Zu7", size: "G1", sku: "YRqOck6m" },
  ];
  await sql.begin(async (tx) => {
    let n = 0;
    for (const f of fixes) {
      const r = f.oldSku
        ? await tx`update variants set option2 = ${f.size}, sku = ${f.sku}, yd_sku = ${f.sku} where yd_sku = ${f.oldSku} or sku = ${f.oldSku}`
        : await tx`update variants v set sku = ${f.sku}, yd_sku = ${f.sku} from products p
                   where p.id = v.product_id and p.yd_product_id = ${f.yd} and v.option1 = ${f.color} and v.option2 = ${f.size}`;
      n += r.count;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] SKUs conferidos com a YouDraw: ${n} variações corrigidas.`);
  });
}

/**
 * Low Cortisol Club v2 (dono, 10/12/2026: "centralizar e deixar um pouquinho maior"): costas centralizadas com 35 cm.
 * Produtos novos na YouDraw (e1f39bf8 Off-White, edf96a72 Branca); o produto da loja passa a apontar para eles, com os
 * SKUs novos, e ganha as fotos novas. Os produtos antigos da YouDraw (4e04c6ac, 833eb5c7) devem ser apagados lá. Uma vez.
 */
async function applyLowCortisolV2(sql) {
  const id = "product:c09-low-cortisol:v2";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const oldYd = "4e04c6ac-bec4-49f4-88fb-52025913f07e", newYd = "e1f39bf8-19e6-4da0-9c84-15ca00fd8196";
  const skus = {
    "Off-White": { P: "c1rvU2OI", M: "bWANccFV", G: "XR8j8han", GG: "gTv5rVJG", G1: "C4OVu6BI", G2: "8BNkrxB4" },
    Branca: { P: "DTZeP9by", M: "JvtMxXFU", G: "Q887AML0", GG: "G2k8oqUj", G1: "RivvadVH", G2: "lJuQJP7w" },
  };
  const manifest = JSON.parse(readFileSync(new URL("../src/data/product-photos.json", import.meta.url), "utf8"));
  const photos = manifest[newYd];
  await sql.begin(async (tx) => {
    const [prod] = await tx`select id, slug from products where yd_product_id in (${oldYd}, ${newYd}) order by id limit 1`;
    if (!prod) { console.log("[migrate] Low Cortisol v2: produto ainda não está na loja."); return; }
    await tx`update products set yd_product_id = ${newYd}, updated_at = now() where id = ${prod.id}`;
    const vs = await tx`select id, option1, option2 from variants where product_id = ${prod.id}`;
    for (const v of vs) {
      const sku = skus[v.option1]?.[v.option2];
      if (sku) await tx`update variants set sku = ${sku}, yd_sku = ${sku} where id = ${v.id}`;
    }
    if (photos?.images?.length) {
      await tx`delete from product_images where product_id = ${prod.id}`;
      for (const [i, img] of photos.images.entries()) {
        await tx`insert into product_images (product_id, url, alt, color, sort_order) values (${prod.id}, ${img.url}, ${img.alt}, ${img.color}, ${i})`;
      }
      await tx`insert into data_patches (id) values (${`product-photos:${newYd}:${photos.version}`}) on conflict do nothing`;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] Low Cortisol v2: /produto/${prod.slug} com SKUs e fotos novos (${vs.length} variações).`);
  });
}

/**
 * Linha Clubs (dono, 10/12/2026: "pode criá-las e anunciar"; ecobags Low Cortisol e Run Club). Dados em
 * src/data/c09-produtos.json (produtos e SKUs da YouDraw) e fotos em product-photos.json, aplicadas junto. Camisetas
 * Classic a R$ 119,90; Dopamine na Streetwear 30.1 (custo R$ 55,21) a R$ 129,90; ecobags a R$ 69,90. Sem "de/por". Uma vez.
 */
async function applyClubsC09(sql) {
  const id = "product:c09-clubs:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const prods = JSON.parse(readFileSync(new URL("../src/data/c09-produtos.json", import.meta.url), "utf8"));
  const photos = JSON.parse(readFileSync(new URL("../src/data/product-photos.json", import.meta.url), "utf8"));
  await sql.begin(async (tx) => {
    const tshirt = await findTshirtCategoryId(tx);
    let [acc] = await tx`select id from categories where slug = 'acessorios' order by id limit 1`;
    if (!acc) [acc] = await tx`insert into categories (name, slug, sort_order) values ('Acessórios', 'acessorios', 20) returning id`;
    for (const p of prods) {
      const categoryId = p.cat === "acessorios" ? acc.id : tshirt;
      let [prod] = await tx`select id, slug from products where yd_product_id = ${p.yd} order by id limit 1`;
      if (!prod) {
        const slug = await uniqueSlug(tx, p.title);
        [prod] = await tx`insert into products (title, slug, description, category_id, status, price_cents, compare_at_cents, is_new, yd_product_id, yd_synced_at, option1_name, option2_name)
                          values (${p.title}, ${slug}, ${p.desc}, ${categoryId}, 'active', ${p.price}, null, true, ${p.yd}, now(), 'Cor', 'Tamanho') returning id, slug`;
      }
      for (const [i, [color, hex, size, sku, cost]] of p.rows.entries()) {
        const [v] = await tx`select id from variants where product_id = ${prod.id} and yd_sku = ${sku} limit 1`;
        if (v) continue;
        await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                 values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
      }
      const ph = photos[p.yd];
      if (ph?.images?.length) {
        await tx`delete from product_images where product_id = ${prod.id}`;
        for (const [i, img] of ph.images.entries()) {
          await tx`insert into product_images (product_id, url, alt, color, sort_order) values (${prod.id}, ${img.url}, ${img.alt ?? ""}, ${img.color ?? ""}, ${i})`;
        }
        await tx`insert into data_patches (id) values (${`product-photos:${p.yd}:${ph.version}`}) on conflict do nothing`;
      }
      await tx`insert into data_patches (id) values (${"price:10990:" + prod.id}) on conflict do nothing`;
      console.log(`[migrate] Clubs: /produto/${prod.slug} (${p.rows.length} variações, R$ ${(p.price / 100).toFixed(2)}).`);
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
}

/**
 * Dopamine v2 na loja (dono, 10/12/2026): a versão bordô (Branca e Areia) foi excluída da YouDraw e o dono aumentou a
 * estampa da versão de letra branca, que ganhou Areia e Mescla. Desativa as variações bordô (Branca e Areia antigas,
 * sem apagar o histórico), cria Areia e Mescla com letra branca (src/data/c09-dopamine-v2.json) e troca as fotos pelos
 * mockups atuais da YouDraw (product-photos.json, versão c09-v2). Uma vez.
 */
async function applyDopamineV2(sql) {
  const id = "product:c09-dopamine:v2";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const data = JSON.parse(readFileSync(new URL("../src/data/c09-dopamine-v2.json", import.meta.url), "utf8"));
  const photos = JSON.parse(readFileSync(new URL("../src/data/product-photos.json", import.meta.url), "utf8"))[data.yd];
  const bordo = ["Branca", "Areia Saint Tropez"];
  await sql.begin(async (tx) => {
    const [prod] = await tx`select id, slug from products where yd_product_id = ${data.yd} order by id limit 1`;
    if (!prod) { console.log("[migrate] Dopamine v2: produto ainda não está na loja."); return; }
    const novos = new Set(data.novos.map((r) => r[3]));
    const off = await tx`update variants set is_active = false
                         where product_id = ${prod.id} and option1 in ${tx(bordo)} and yd_sku not in ${tx([...novos])}
                         returning id`;
    const [{ max }] = await tx`select coalesce(max(sort_order), 0) as max from variants where product_id = ${prod.id}`;
    for (const [i, [color, hex, size, sku, cost]] of data.novos.entries()) {
      const [v] = await tx`select id from variants where product_id = ${prod.id} and yd_sku = ${sku} limit 1`;
      if (v) continue;
      await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
               values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${max + 1 + i})`;
    }
    if (photos?.images?.length) {
      await tx`delete from product_images where product_id = ${prod.id}`;
      for (const [i, img] of photos.images.entries()) {
        await tx`insert into product_images (product_id, url, alt, color, sort_order) values (${prod.id}, ${img.url}, ${img.alt}, ${img.color}, ${i})`;
      }
      await tx`insert into data_patches (id) values (${`product-photos:${data.yd}:${photos.version}`}) on conflict do nothing`;
    }
    await tx`update products set description = replace(description, 'Letra branca nas cores fortes, bordô na branca e na areia, azul piscina na off white.', 'Letra branca em 9 cores e azul piscina na off white.'),
                                 updated_at = now() where id = ${prod.id}`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] Dopamine v2: ${off.length} variações bordô desativadas, ${data.novos.length} novas (Areia e Mescla), fotos da YouDraw.`);
  });
}

/**
 * Popup "Entre pro clube" ligado já (dono, 09/12/2026: "liga, quero vender"), antes da sexta. Grava também a marca do
 * cron da sexta (club:popup-leve2) para ele não religar se for desligado no painel depois. Uma vez.
 */
async function applyClubPopupAgora(sql) {
  const id = "club:popup-agora:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  await sql.begin(async (tx) => {
    await tx`update settings
             set data = jsonb_set(data, '{club}', coalesce(data->'club', '{}'::jsonb) || '{"popupEnabled": true}'::jsonb), updated_at = now()
             where id = 'store'`;
    await tx`insert into data_patches (id) values ('club:popup-leve2') on conflict do nothing`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
  console.log("[migrate] popup \"Entre pro clube\" ligado (10% na 1ª compra, cupom do painel).");
}

/**
 * Hero v2 (aprovado pelo dono em 09/12/2026: "Sim" para colocar os banners no site). O 1º slide continua vindo de
 * src/lib/promo.ts por fase, agora com as artes v2 (Black até 10/12 23:59, Leve 2 a partir de 11/12 00:00); 2º slide
 * Plano de Sábado e 3º Run Club (E02 Off-White). Desativa os slides antigos da Texture e do Clube, sem apagar (a foto do
 * Clube mostrava a camiseta com o comprimento errado). Artes em design/banners/v2/folha.js; o título vira o alt. Uma vez.
 */
async function applyHeroV2(sql) {
  const id = "banner:hero-v2:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const slides = [
    ["Novo · Lento Run Club", "Plano de Sábado: o plano era 6:30, saímos 8:50. Camiseta Oversized Classic em 4 cores; de costas, as versões off-white laranja, preta e off-white verde, com o cartaz do Lento Run Club rabiscado à mão", "Corrida leve, café sem pressa. 4 cores. Oversized Classic.", "Ver a estampa", "/produto/camiseta-plano-de-sabado-oversized-classic", "hero-2-plano-de-sabado", "#1A1A1A", "#F1E9D8", 2],
    ["Depto. de atletismo", "Run Club. Pace: dá pra conversar. Camiseta E02 Run Club off-white de costas, com a pista de corrida estampada. Frete grátis, troca grátis e 3x sem juros", "Frete grátis · Troca grátis · 3x sem juros", "Entrar pro clube", "/produto/camiseta-e02-run-club-off-white-oversized-classic", "hero-3-run-club", "#F1E9D8", "#0D0D0D", 3],
  ];
  await sql.begin(async (tx) => {
    const off = await tx`update banners set is_active = false
                         where is_active and image_desktop in ('/banners/hero-2-texture-desktop.jpg', '/banners/hero-3-clube-desktop.jpg')
                         returning id`;
    for (const [eyebrow, title, subtitle, cta, href, file, bg, fg, sort] of slides) {
      const desktop = `/banners/${file}-desktop.jpg`;
      const mobile = `/banners/${file}-mobile.jpg`;
      const [cur] = await tx`select id from banners where image_desktop = ${desktop} order by id limit 1`;
      if (cur) {
        await tx`update banners set eyebrow = ${eyebrow}, title = ${title}, subtitle = ${subtitle}, cta_label = ${cta}, href = ${href},
                 image_mobile = ${mobile}, bg_color = ${bg}, text_color = ${fg}, is_active = true, sort_order = ${sort}
                 where id = ${cur.id}`;
      } else {
        await tx`insert into banners (eyebrow, title, subtitle, cta_label, href, image_desktop, image_mobile, bg_color, text_color, is_active, sort_order)
                 values (${eyebrow}, ${title}, ${subtitle}, ${cta}, ${href}, ${desktop}, ${mobile}, ${bg}, ${fg}, true, ${sort})`;
      }
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] hero v2: ${off.length} banner(s) antigo(s) desativado(s) (Texture, Clube); ativos Plano de Sábado e Run Club (o 1º slide vem de src/lib/promo.ts).`);
  });
}

/**
 * Seis ecobags novas (dono, 23/12/2026: "Publica na loja as seis ecobags novas por R$ 69,90 cada"). Dados em
 * src/data/ecobags-verao.json, fotos de frente e verso em product-photos.json. Acessórios, sem "de", em Lançamentos. Uma vez.
 */
async function applyEcobagsVerao(sql) {
  const id = "product:ecobags-verao:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const prods = JSON.parse(readFileSync(new URL("../src/data/ecobags-verao.json", import.meta.url), "utf8"));
  const photos = JSON.parse(readFileSync(new URL("../src/data/product-photos.json", import.meta.url), "utf8"));
  await sql.begin(async (tx) => {
    const [cat] = await tx`select id from categories where slug = 'acessorios' order by id limit 1`;
    if (!cat) throw new Error("categoria Acessórios não encontrada");
    for (const p of prods) {
      const [ja] = await tx`select slug from products where yd_product_id = ${p.yd} limit 1`;
      if (ja) {
        console.log(`[migrate] ecobag já existia, não mexi: /produto/${ja.slug}.`);
        continue;
      }
      const slug = await uniqueSlug(tx, p.title);
      const [prod] = await tx`insert into products (title, slug, description, category_id, status, price_cents, compare_at_cents, is_new, yd_product_id, yd_synced_at, option1_name, option2_name)
                              values (${p.title}, ${slug}, ${p.desc}, ${cat.id}, 'active', ${p.price}, null, true, ${p.yd}, now(), 'Cor', 'Tamanho') returning id`;
      for (const [i, [color, hex, size, sku, cost]] of p.rows.entries()) {
        await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                 values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
      }
      const ph = photos[p.yd];
      for (const [i, img] of ph.images.entries()) {
        await tx`insert into product_images (product_id, url, alt, color, sort_order) values (${prod.id}, ${img.url}, ${img.alt}, ${img.color}, ${i})`;
      }
      await tx`insert into data_patches (id) values (${`product-photos:${p.yd}:${ph.version}`}), (${"price:10990:" + prod.id}) on conflict do nothing`;
      console.log(`[migrate] ecobag nova: /produto/${slug} (R$ ${(p.price / 100).toFixed(2)}, ${ph.images.length} fotos).`);
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
}

/**
 * Slide da ecobag de brinde (Gestor, 16/12/2026: "um banner no lugar do Plano de Sábado"). Desativa o slide do Plano de
 * Sábado (sem apagar) e põe a ecobag no 2º lugar. Arte em design/banners/modelos-v1/ecobag.js; o título vira o alt. Uma vez.
 */
async function applyHeroEcobag(sql) {
  const id = "banner:hero-ecobag:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const title = "Três peças mais ecobag de brinde. A Ecobag Sabadin, com o Lento Run Club e o plano de sábado rabiscado à mão, ao lado de uma pessoa de costas com a camiseta Run Club";
  await sql.begin(async (tx) => {
    const off = await tx`update banners set is_active = false where is_active and image_desktop = '/banners/hero-2-plano-de-sabado-desktop.jpg' returning id`;
    const [cur] = await tx`select id from banners where image_desktop = '/banners/hero-2-ecobag-brinde-desktop.jpg' order by id limit 1`;
    if (cur) {
      await tx`update banners set is_active = true, sort_order = 2 where id = ${cur.id}`;
    } else {
      await tx`insert into banners (eyebrow, title, subtitle, cta_label, href, image_desktop, image_mobile, bg_color, text_color, is_active, sort_order)
               values ('Brinde', ${title}, 'Ecobag Sabadin', 'Montar meu kit', '/produtos', '/banners/hero-2-ecobag-brinde-desktop.jpg', '/banners/hero-2-ecobag-brinde-mobile.jpg', '#F1E9D8', '#0D0D0D', true, 2)`;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] hero ecobag: ${off.length} slide(s) do Plano de Sábado desativado(s); ecobag de brinde ativa no 2º lugar.`);
  });
}

/** Slide da ecobag de brinde com a Sabadin como sai da YouDraw hoje (dono, 22/12/2026: "Trocar as duas"). Só troca as imagens. Uma vez. */
async function applyHeroEcobagV2(sql) {
  const id = "banner:hero-ecobag:v2";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  await sql.begin(async (tx) => {
    const d = await tx`update banners set image_desktop = '/banners/hero-2-ecobag-brinde-v2-desktop.jpg' where image_desktop = '/banners/hero-2-ecobag-brinde-desktop.jpg' returning id`;
    const m = await tx`update banners set image_mobile = '/banners/hero-2-ecobag-brinde-v2-mobile.jpg' where image_mobile = '/banners/hero-2-ecobag-brinde-mobile.jpg' returning id`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] hero ecobag v2: imagem nova em ${d.length} (computador) e ${m.length} (celular) slide(s).`);
  });
}

/**
 * Peito a 13 cm (dono, 17/12/2026: "Pode recriar"). A YouDraw não move o peito de um produto pronto, então 16 produtos da
 * Oversized Classic foram recriados com o logo 13 cm do meio e 0,5 cm mais baixo (costas, custo, cores e tamanhos iguais).
 * As variações passam a apontar para os SKUs novos. Só muda variants.yd_sku: o sku da loja (id do catálogo da Meta) fica
 * como está; o products.yd_product_id foi religado depois, em applyYdRelinkPeito13 (roda antes). Os produtos antigos
 * seguem ativos na YouDraw (pedido criado antes da troca, com o SKU antigo em order_items, continua sendo produzido).
 * Pares em src/data/sku-remap-peito13.json (origem: design/peito-13cm/mapa.json). Uma vez.
 */
async function applySkuRemapPeito13(sql) {
  const data = JSON.parse(readFileSync(new URL("../src/data/sku-remap-peito13.json", import.meta.url), "utf8"));
  const id = data.patchId;
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const pairs = data.produtos.flatMap((p) => p.skus.map(([from, to, color, size]) => ({ from, to, color, size, ref: p.ref })));
  await sql.begin(async (tx) => {
    const [pre] = await tx`select count(*)::int as n from variants where yd_sku = any(${pairs.map((p) => p.to)})`;
    const byStatus = {};
    const missing = [];
    const otherSize = [];
    let n = 0;
    for (const p of pairs) {
      const rows = await tx`update variants v set yd_sku = ${p.to} from products pr
                            where pr.id = v.product_id and v.yd_sku = ${p.from}
                            returning pr.status, v.option2`;
      if (!rows.length) missing.push(`${p.from} (${p.ref} ${p.color} ${p.size})`);
      for (const r of rows) {
        n++;
        byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
        if (r.option2 !== p.size) otherSize.push(`${p.from}: loja ${r.option2}, YouDraw ${p.size}`);
      }
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    const st = Object.entries(byStatus).map(([s, c]) => `${c} ${s}`).join(", ") || "nenhuma";
    console.log(`[migrate] peito 13 cm: ${n} variação(ões) com SKU novo da YouDraw (${st}); ${pairs.length} pares no mapa.`);
    if (missing.length) console.log(`[migrate] peito 13 cm: ${missing.length} SKU(s) antigo(s) não achado(s) na loja: ${missing.join("; ")}`);
    if (pre.n) console.warn(`[migrate] peito 13 cm: ${pre.n} variação(ões) já usavam um SKU novo antes da troca.`);
    if (otherSize.length) console.warn(`[migrate] peito 13 cm: tamanho diferente em ${otherSize.length}: ${otherSize.join("; ")}`);
  });
}

/**
 * Peito a 13 cm, 2ª etapa (dono, 18/12/2026: "Pode religar"): os produtos da loja passam a apontar para os 16 produtos
 * novos da YouDraw (products.yd_product_id antigo -> novo, arquivados incluídos), para os antigos poderem ser inativados.
 * Os manifestos chaveados pelo id da YouDraw (catalog-sync.json, product-photos.json, product-fixes.json) já usam os ids
 * novos; para nada ser importado, juntado ou reaplicado de novo, cada registro de data_patches que contém o id antigo
 * (catalog-sync:import, product-photos, product-fix...) ganha a cópia com o id novo, na mesma transação.
 * Roda FORA do safeStep e antes das fotos e do catalog-sync: se falhar, o build para (melhor que importar em duplicado).
 * Pares em src/data/sku-remap-peito13.json. Uma vez.
 */
async function applyYdRelinkPeito13(sql) {
  const id = "yd-product-relink:peito13:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const data = JSON.parse(readFileSync(new URL("../src/data/sku-remap-peito13.json", import.meta.url), "utf8"));
  const pairs = data.produtos.map((p) => ({ from: p.old_id, to: p.new_id, ref: p.ref }));
  if (pairs.some((p) => !/^[0-9a-f-]{36}$/.test(p.from) || !/^[0-9a-f-]{36}$/.test(p.to))) throw new Error("sku-remap-peito13.json: id inválido");
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext('lento-catalog-sync'))`;
    const byStatus = {};
    const semLoja = [];
    let n = 0;
    let marks = 0;
    for (const p of pairs) {
      const rows = await tx`update products set yd_product_id = ${p.to}, updated_at = now() where yd_product_id = ${p.from} returning status`;
      if (!rows.length) semLoja.push(p.ref);
      for (const r of rows) { n++; byStatus[r.status] = (byStatus[r.status] ?? 0) + 1; }
      const m = await tx`insert into data_patches (id)
                         select replace(id, ${p.from}, ${p.to}) from data_patches where strpos(id, ${p.from}) > 0
                         on conflict do nothing returning id`;
      marks += m.length;
    }
    const [left] = await tx`select count(*)::int as n from products where yd_product_id = any(${pairs.map((p) => p.from)})`;
    if (left.n) throw new Error(`${left.n} produto(s) ainda com id antigo`);
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    const st = Object.entries(byStatus).map(([s, c]) => `${c} ${s}`).join(", ") || "nenhum";
    console.log(`[migrate] peito 13 cm: ${n} produto(s) religado(s) aos ids novos da YouDraw (${st}); ${marks} registro(s) de data_patches copiados para os ids novos.`);
    if (semLoja.length) console.log(`[migrate] peito 13 cm: sem produto próprio na loja (ok para os irmãos do Plano de Sábado): ${semLoja.join(", ")}`);
  });
}

/**
 * Lançamentos de 18/12/2026 (dono: "lance os novos itens na loja, se precisa categoria, pode criar"). 9 produtos da
 * YouDraw viram 6 na loja (src/data/c16-produtos.json; os de mais de uma origem juntam as cores pelos SKUs): Texture,
 * moletons Careca e Capuz Boxy, Manga Longa, Baby Look e Ecobag. Preço sem "de", em Lançamentos (is_new). Cria as
 * categorias Moletons e Feminino e põe as duas no menu. Fotos de product-photos.json (versão c16-v1). Uma vez.
 */
async function applyLancamentosC16(sql) {
  const id = "product:c16-lancamentos:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const prods = JSON.parse(readFileSync(new URL("../src/data/c16-produtos.json", import.meta.url), "utf8"));
  const photos = JSON.parse(readFileSync(new URL("../src/data/product-photos.json", import.meta.url), "utf8"));
  await sql.begin(async (tx) => {
    const cats = { camisetas: await findTshirtCategoryId(tx) };
    for (const [slug, name, sort] of [["acessorios", "Acessórios", 20], ["moletons", "Moletons", 5], ["feminino", "Feminino", 8]]) {
      let [c] = await tx`select id from categories where slug = ${slug} order by id limit 1`;
      if (!c) [c] = await tx`insert into categories (name, slug, sort_order) values (${name}, ${slug}, ${sort}) returning id`;
      cats[slug] = c.id;
    }
    for (const p of prods) {
      let [prod] = await tx`select id, slug from products where yd_product_id = ${p.yd} order by id limit 1`;
      if (!prod) {
        const slug = await uniqueSlug(tx, p.title);
        [prod] = await tx`insert into products (title, slug, description, category_id, status, price_cents, compare_at_cents, is_new, yd_product_id, yd_synced_at, option1_name, option2_name)
                          values (${p.title}, ${slug}, ${p.desc}, ${cats[p.cat] ?? null}, 'active', ${p.price}, null, true, ${p.yd}, now(), 'Cor', 'Tamanho') returning id, slug`;
      }
      for (const [i, [color, hex, size, sku, cost]] of p.rows.entries()) {
        const [v] = await tx`select id from variants where product_id = ${prod.id} and yd_sku = ${sku} limit 1`;
        if (v) continue;
        await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                 values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
      }
      const ph = photos[p.yd];
      if (ph?.images?.length) {
        await tx`delete from product_images where product_id = ${prod.id}`;
        for (const [i, img] of ph.images.entries()) {
          await tx`insert into product_images (product_id, url, alt, color, sort_order) values (${prod.id}, ${img.url}, ${img.alt ?? ""}, ${img.color ?? ""}, ${i})`;
        }
        await tx`insert into data_patches (id) values (${`product-photos:${p.yd}:${ph.version}`}) on conflict do nothing`;
      }
      await tx`insert into data_patches (id) values (${"price:10990:" + prod.id}) on conflict do nothing`;
      console.log(`[migrate] lançamentos: /produto/${prod.slug} (${p.rows.length} variações, R$ ${(p.price / 100).toFixed(2)}, ${ph?.images?.length ?? 0} fotos).`);
    }
    // Menu do topo: Moletons e Feminino depois de Camisetas (só se o menu salvo ainda não tem os links).
    const [row] = await tx`select data from settings where id = 'store'`;
    const menu = row?.data?.menu;
    if (Array.isArray(menu)) {
      const add = [{ label: "Moletons", href: "/colecao/moletons", highlight: false }, { label: "Feminino", href: "/colecao/feminino", highlight: false }]
        .filter((m) => !menu.some((x) => x.href === m.href));
      const at = menu.findIndex((x) => x.href === "/colecao/camisetas");
      menu.splice(at >= 0 ? at + 1 : menu.length, 0, ...add);
      await tx`update settings set data = jsonb_set(data, '{menu}', ${JSON.stringify(menu)}::jsonb) where id = 'store'`;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
}

/**
 * Linha 300G e lançamentos de janeiro (dono, 26/12/2026: "Aprovei a linha 300G e o lançamento"). Na publicação: a E01 e a
 * E03 de 300 g trocam "Heavy" por "300G" no nome (endereço, SKU e cadastro na YouDraw, onde a base segue "Texture", ficam
 * iguais) e os 3 produtos novos (src/data/c17-produtos.json) entram como RASCUNHO, com as fotos c17-v1. Quem põe no ar e muda
 * preço, cada um na sua data, é src/lib/programacao.ts. Uma vez.
 */
async function applyLinha300g(sql) {
  const id = "product:linha-300g:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const prods = JSON.parse(readFileSync(new URL("../src/data/c17-produtos.json", import.meta.url), "utf8"));
  const photos = JSON.parse(readFileSync(new URL("../src/data/product-photos.json", import.meta.url), "utf8"));
  await sql.begin(async (tx) => {
    for (const slug of ["camiseta-e01-social-club-oversized-texture", "camiseta-e03-nothing-to-prove-oversized-texture"]) {
      const [p] = await tx`update products set title = replace(title, '— Heavy', '— 300G'), updated_at = now() where slug = ${slug} returning id, title`;
      if (!p) continue;
      await tx`update product_images set alt = replace(alt, 'Oversized Texture', '300G') where product_id = ${p.id}`;
      console.log(`[migrate] linha 300G: /produto/${slug} agora se chama "${p.title}".`);
    }
    const cat = await findTshirtCategoryId(tx);
    for (const p of prods) {
      const [exists] = await tx`select id from products where yd_product_id = ${p.yd} or slug = ${p.slug} limit 1`;
      if (exists) {
        console.warn(`[migrate] linha 300G: ${p.key} já existe na loja; não mexi.`);
        continue;
      }
      const [prod] = await tx`insert into products (title, slug, description, category_id, status, price_cents, compare_at_cents, is_new, yd_product_id, yd_synced_at, option1_name, option2_name)
                              values (${p.title}, ${p.slug}, ${p.desc}, ${cat}, 'draft', ${p.price}, null, true, ${p.yd}, now(), 'Cor', 'Tamanho') returning id`;
      for (const [i, [color, hex, size, sku, cost]] of p.rows.entries()) {
        await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                 values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
      }
      const ph = photos[p.yd];
      for (const [i, img] of ph.images.entries()) {
        await tx`insert into product_images (product_id, url, alt, color, sort_order) values (${prod.id}, ${img.url}, ${img.alt}, ${img.color}, ${i})`;
      }
      await tx`insert into data_patches (id) values (${`product-photos:${p.yd}:${ph.version}`}), (${"price:10990:" + prod.id}) on conflict do nothing`;
      console.log(`[migrate] linha 300G: rascunho /produto/${p.slug} (${p.rows.length} variações, R$ ${(p.price / 100).toFixed(2)}, ${ph.images.length} fotos).`);
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
}

/** 29/12/2026: a camiseta do telefone passa a se chamar só pelo código, E08 (nome, endereço e texto; ainda rascunho). Uma vez. */
async function applyE08(sql) {
  const id = "product:e08:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const p = JSON.parse(readFileSync(new URL("../src/data/c17-produtos.json", import.meta.url), "utf8")).find((x) => x.key === "e08");
  await sql.begin(async (tx) => {
    const n = await tx`update products set title = ${p.title}, slug = ${p.slug}, description = ${p.desc}, updated_at = now()
                       where yd_product_id = ${p.yd} and status = 'draft' returning id`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] E08: ${n.length} rascunho renomeado para /produto/${p.slug}.`);
  });
}

/**
 * F*CK THE PACE com a estampa nova (dono, 29/12/2026: nota de rodapé "Greece, 336 BC. Nobody asked."). A YouDraw não troca a arte
 * de um produto pronto, então ele foi refeito lá: a peça da loja passa a apontar para o novo (id, SKUs, fotos e texto), tudo junto.
 * Pedido feito antes guarda o SKU antigo e não muda. Uma vez. Roda antes de applyProductPhotos, que casa as fotos pelo id novo.
 */
async function applyPaceV2(sql) {
  const id = "product:pace-300g:v2";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const map = JSON.parse(readFileSync(new URL("../src/data/pace-v2.json", import.meta.url), "utf8"));
  const p = JSON.parse(readFileSync(new URL("../src/data/c17-produtos.json", import.meta.url), "utf8")).find((x) => x.yd === map.to);
  await sql.begin(async (tx) => {
    const [prod] = await tx`update products set yd_product_id = ${map.to}, description = ${p.desc}, updated_at = now() where yd_product_id = ${map.from} returning id`;
    let n = 0;
    if (prod) {
      for (const [from, to] of map.skus) {
        n += (await tx`update variants set sku = ${to}, yd_sku = ${to} where product_id = ${prod.id} and yd_sku = ${from} returning id`).length;
      }
      if (n !== map.skus.length) throw new Error(`F*CK THE PACE: ${n} de ${map.skus.length} SKUs trocados; nada mudou`);
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(prod ? `[migrate] F*CK THE PACE: estampa nova ligada (${n} SKUs).` : "[migrate] F*CK THE PACE: já nasce com a estampa nova.");
  });
}

/**
 * New Luxury (Heavy Boxy), 29/12/2026: cria o rascunho com variações e fotos; quem põe à venda é a etapa dos lançamentos. A tabela
 * de medidas padrão da loja é da modelagem oversized e não vale para o corte boxy: fica escondida (espaço em branco) até a certa
 * entrar pelo painel. Uma vez.
 */
async function applyNewLuxury(sql) {
  const id = "product:new-luxury:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const p = JSON.parse(readFileSync(new URL("../src/data/c17-produtos.json", import.meta.url), "utf8")).find((x) => x.key === "new-luxury");
  const ph = JSON.parse(readFileSync(new URL("../src/data/product-photos.json", import.meta.url), "utf8"))[p.yd];
  await sql.begin(async (tx) => {
    let [prod] = await tx`select id from products where yd_product_id = ${p.yd} or slug = ${p.slug} limit 1`;
    if (!prod) {
      const cat = await findTshirtCategoryId(tx);
      [prod] = await tx`insert into products (title, slug, description, category_id, status, price_cents, compare_at_cents, is_new, yd_product_id, yd_synced_at, option1_name, option2_name)
                        values (${p.title}, ${p.slug}, ${p.desc}, ${cat}, 'draft', ${p.price}, null, true, ${p.yd}, now(), 'Cor', 'Tamanho') returning id`;
      for (const [i, [color, hex, size, sku, cost]] of p.rows.entries()) {
        await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
                 values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
      }
      for (const [i, img] of ph.images.entries()) {
        await tx`insert into product_images (product_id, url, alt, color, sort_order) values (${prod.id}, ${img.url}, ${img.alt}, ${img.color}, ${i})`;
      }
      await tx`update products set size_chart = ' ' where id = ${prod.id}`;
      await tx`insert into data_patches (id) values (${`product-photos:${p.yd}:${ph.version}`}), (${"price:10990:" + prod.id}) on conflict do nothing`;
      console.log(`[migrate] New Luxury: rascunho /produto/${p.slug} (${p.rows.length} variações, ${ph.images.length} fotos).`);
    } else console.warn("[migrate] New Luxury: já existe na loja; não mexi.");
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
  });
}

/**
 * New Luxury, 01/01/2027: R$ 219,90 e duas cores novas na mesma página, "Chumbo e azul" e "Chumbo e rosa" (a mesma malha, com outra
 * caneta). Na YouDraw cada caneta é um produto à parte; o pedido vai pelo SKU da variação, então aqui elas são cores da mesma peça.
 * Só acrescenta: não apaga nem reordena o que já está na loja. Uma vez. Publicado com o ok do dono em 01/01 ("Publicar tudo").
 */
async function applyNewLuxuryCores(sql) {
  const id = "product:new-luxury:cores-e-preco:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const p = JSON.parse(readFileSync(new URL("../src/data/c17-produtos.json", import.meta.url), "utf8")).find((x) => x.key === "new-luxury");
  const ph = JSON.parse(readFileSync(new URL("../src/data/product-photos.json", import.meta.url), "utf8"))[p.yd];
  await sql.begin(async (tx) => {
    const [prod] = await tx`select id from products where yd_product_id = ${p.yd} limit 1`;
    if (!prod) throw new Error("New Luxury: a peça não está na loja");
    const preco = await tx`update products set price_cents = ${p.price} where id = ${prod.id} and price_cents = 22990 returning id`;
    const skus = new Set((await tx`select yd_sku from variants where yd_sku is not null`).map((v) => v.yd_sku));
    const urls = new Set((await tx`select url from product_images where product_id = ${prod.id}`).map((i) => i.url));
    let n = 0;
    let f = 0;
    for (const [i, [color, hex, size, sku, cost]] of p.rows.entries()) {
      if (skus.has(sku)) continue;
      await tx`insert into variants (product_id, option1, option1_hex, option2, sku, yd_sku, production_cost_cents, weight_grams, sort_order)
               values (${prod.id}, ${color}, ${hex}, ${size}, ${sku}, ${sku}, ${cost}, 0, ${i})`;
      n++;
    }
    for (const [i, img] of ph.images.entries()) {
      if (urls.has(img.url)) continue;
      await tx`insert into product_images (product_id, url, alt, color, sort_order) values (${prod.id}, ${img.url}, ${img.alt}, ${img.color}, ${i})`;
      f++;
    }
    await tx`update products set updated_at = now() where id = ${prod.id}`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] New Luxury: ${preco.length ? "preço novo, " : ""}${n} variações e ${f} fotos a mais.`);
  });
}

/**
 * Medidas de cada modelagem da YouDraw (src/data/medidas-youdraw.json) no campo "Tabela de medidas" das peças que estão sem nenhuma.
 * Tabela posta pelo painel fica como está. Uma vez.
 */
async function applyMedidas(sql) {
  const id = "products:medidas-youdraw:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const guia = JSON.parse(readFileSync(new URL("../src/data/medidas-youdraw.json", import.meta.url), "utf8"));
  const cm = (n) => String(n).replace(".", ",");
  const texto = (tamanhos) => ["Tamanho | Largura (cm) | Comprimento (cm)", ...Object.entries(tamanhos).map(([t, [l, c]]) => `${t} | ${cm(l)} | ${cm(c)}`)].join("\n");
  await sql.begin(async (tx) => {
    let n = 0;
    for (const [slug, modelagem] of Object.entries(guia.pecas)) {
      if (!guia.modelagens[modelagem]) throw new Error(`medidas: modelagem sem guia (${modelagem})`);
      n += (await tx`update products set size_chart = ${texto(guia.modelagens[modelagem])}, updated_at = now() where slug = ${slug} and trim(size_chart) = '' returning id`).length;
    }
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] medidas: ${n} peça(s) com a tabela da própria modelagem.`);
  });
}

/**
 * Devolve a um pedido aberto o desconto com pressa que venceu, por mais algumas horas. Só quando o dono pede, um pedido por vez:
 * #1036 em 02/01/2027 ("Devolver o desconto"). Depois do novo prazo ele volta sozinho ao preço normal. Uma vez por pedido.
 */
async function devolverDesconto(sql, numero, horas) {
  const id = `pedido-${numero}:desconto-de-volta:v1`;
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const brl = (c) => `R$ ${(c / 100).toFixed(2).replace(".", ",")}`;
  await sql.begin(async (tx) => {
    const [o] = await tx`
      update orders set discount_cents = discount_cents + pressa_cents, total_cents = total_cents - pressa_cents, pressa_expired_at = null,
             pressa_until = now() + make_interval(hours => ${horas}::int), checkout_url = null, updated_at = now()
      where number = ${numero} and status = 'pending_payment' and payment_status = 'pending' and pressa_cents > 0 and pressa_expired_at is not null
      returning id, pressa_cents, total_cents, to_char(pressa_until at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') as ate`;
    if (o) await tx`insert into order_events (order_id, type, message) values (${o.id}, 'pressa_devolvida', ${`Desconto com pressa devolvido pelo dono: ${brl(o.pressa_cents)}, até ${o.ate}. O pedido ficou em ${brl(o.total_cents)}.`})`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(o ? `[migrate] pedido #${numero}: desconto de ${brl(o.pressa_cents)} devolvido até ${o.ate}; total ${brl(o.total_cents)}.` : `[migrate] pedido #${numero}: não estava aberto com o desconto vencido; nada mudou.`);
  });
}

/**
 * 6x sem juros a partir de R$ 199 (dono, 02/01/2027, "Publicar tudo"). Era R$ 200: com o desconto com pressa, a peça de R$ 219,90 caía para
 * R$ 199,90, e 2 camisetas Classic para R$ 199,80, e o 6x que a página promete sumia no checkout. Só se a regra ainda é a de R$ 200: o que o
 * dono puser no painel não muda. Uma vez.
 */
async function applyParcelas199(sql) {
  const id = "store:6x-a-partir-de-199:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const [row] = await sql`select data from settings where id = 'store'`;
  const sales = row?.data?.sales ?? {};
  const era = sales.installmentsHighFromCents ?? 20000;
  const muda = Boolean(row?.data) && era === 20000;
  if (muda) await sql`update settings set data = jsonb_set(data, '{sales}', (${JSON.stringify({ ...sales, installmentsHighFromCents: 19900 })})::text::jsonb), updated_at = now() where id = 'store'`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(muda ? "[migrate] parcelas: 6x sem juros a partir de R$ 199." : `[migrate] parcelas: a regra do painel é outra (${era}); nada mudou.`);
}

/** A faixa preta dizia "Até 6x sem juros acima de R$ 200"; a regra é R$ 199 desde 02/01/2027 (ok do dono). Só troca esse trecho. Uma vez. */
async function applyFaixa199(sql) {
  const id = "store:faixa-6x-199:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const [row] = await sql`select data->'bars' as bars from settings where id = 'store'`;
  const antes = JSON.stringify(row?.bars ?? null);
  const depois = antes.replace(/sem juros acima de R\$[\s\u00a0]*200(?![\d.,])/g, "sem juros a partir de R$ 199");
  if (depois !== antes) await sql`update settings set data = jsonb_set(data, '{bars}', (${depois})::text::jsonb), updated_at = now() where id = 'store'`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(depois !== antes ? "[migrate] faixa: 6x sem juros a partir de R$ 199." : "[migrate] faixa: o texto do 6x não estava lá; nada mudou.");
}

/** No log de toda publicação, só leitura: peça de vestir à venda sem tabela de medidas, e variação à venda com código da YouDraw que já foi trocado. */
async function logPecas(sql) {
  const sem = await sql`select slug from products where status = 'active' and title not ilike 'ecobag%' and trim(size_chart) = '' order by slug`;
  const trocados = JSON.parse(readFileSync(new URL("../src/data/sku-remap-peito13.json", import.meta.url), "utf8")).produtos.flatMap((p) => p.skus.map(([de]) => de));
  const velhos = await sql`select p.slug, count(*)::int as n from variants v join products p on p.id = v.product_id where p.status = 'active' and v.yd_sku = any(${trocados}) group by 1 order by 1`;
  const sku = await sql`select count(*)::int as n, count(v.yd_sku)::int as com from variants v join products p on p.id = v.product_id where p.status = 'active'`;
  console.log(`[pecas] à venda sem tabela de medidas: ${sem.map((p) => p.slug).join(", ") || "nenhuma"} · códigos da YouDraw em ${sku[0].com} de ${sku[0].n} variações; já trocados e ainda em uso: ${velhos.map((v) => `${v.slug} (${v.n})`).join(", ") || "nenhum"}`);
}

/**
 * Lançamentos de 29/12/2026 na própria publicação, sem esperar a 1ª visita: o mesmo que src/lib/programacao.ts faz, com a mesma
 * marca em data_patches (quem chegar primeiro aplica; o outro não repete).
 */
async function applyLancamentos2912(sql) {
  for (const [id, slug] of [["new-luxury", "camiseta-new-luxury-boxy"], ["pace-300g", "camiseta-ninguem-perguntou-o-pace-300g"], ["lucky-300g", "camiseta-lucky-300g"], ["e08", "camiseta-e08-oversized-suedine"]]) {
    await sql.begin(async (tx) => {
      const [first] = await tx`insert into data_patches (id) values (${`lancamento:${id}:v1`}) on conflict do nothing returning id`;
      if (!first) return;
      const on = await tx`update products set status = 'active', is_new = true, created_at = now(), updated_at = now()
                          where slug = ${slug} and status in ('draft', 'unlisted') returning id`;
      if (!on.length) throw new Error(`${slug} não está na loja como rascunho`);
      console.log(`[migrate] lançamento: /produto/${slug} à venda.`);
    });
  }
}

/**
 * Tamanho G3 da linha 300G: a YouDraw está sem estoque em todas as cores (conferido em 26/12/2026) e a loja vendia mesmo
 * assim. Fica "esgotado" na E01 e na E03 até o fornecedor repor: para voltar, limpar o estoque da variação no painel. Uma vez.
 */
async function applyG3Esgotado300g(sql) {
  const id = "stock:300g-g3-esgotado:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  await sql.begin(async (tx) => {
    const n = await tx`update variants set stock = 0 where option2 = 'G3' and stock is null and product_id in
                       (select id from products where slug in ('camiseta-e01-social-club-oversized-texture', 'camiseta-e03-nothing-to-prove-oversized-texture')) returning id`;
    await tx`insert into data_patches (id) values (${id}) on conflict do nothing`;
    console.log(`[migrate] linha 300G: ${n.length} variações G3 marcadas como esgotadas (sem estoque na YouDraw).`);
  });
}

/**
 * Quem já comprou entra na lista do clube (dono, 29/12/2026), uma vez, com a data do pagamento. Mesma regra de
 * src/lib/clube.ts, que cuida dos próximos: fora os pedidos de teste, os cancelados e quem pediu para sair. Nenhum e-mail sai.
 */
async function applyClubeCompradores(sql) {
  const id = "clube:compradores:v1";
  await sql.begin(async (tx) => {
    const [first] = await tx`insert into data_patches (id) values (${id}) on conflict do nothing returning id`;
    if (!first) return;
    const novos = await tx`
      insert into subscribers (email, name, source, created_at)
      select distinct on (lower(trim(o.email))) lower(trim(o.email)), trim(o.name), 'compra', coalesce(o.paid_at, o.created_at)
      from orders o
      where o.payment_status = 'paid' and o.status <> 'canceled' and trim(o.email) <> ''
        and o.payment_provider is distinct from 'teste' and lower(trim(coalesce(o.utm->>'utm_source', ''))) <> 'teste'
        and not exists (select 1 from data_patches d where d.id = 'newsletter-unsub:' || lower(trim(o.email)))
      order by lower(trim(o.email)), coalesce(o.paid_at, o.created_at)
      on conflict (email) do nothing returning id`;
    console.log(`[migrate] clube: ${novos.length} clientes que já compraram entraram na lista.`);
  });
}

/**
 * Bloqueia o comprador dos pedidos de teste de 30/12 à noite (dono, 31/12/2026), uma vez: o CPF do #1034 e os e-mails usados com ele.
 * CPF e e-mail saem do banco e ficam só nele. Quem já pagou algum pedido fica de fora. Os próximos: botão no pedido (src/lib/bloqueio.ts).
 */
async function applyBloqueio3012(sql) {
  const id = "bloqueio:pedidos-30-12:v1";
  await sql.begin(async (tx) => {
    const [first] = await tx`insert into data_patches (id) values (${id}) on conflict do nothing returning id`;
    if (!first) return;
    const lista = await tx`select number, regexp_replace(document, '\\D', '', 'g') as cpf, lower(trim(email)) as email, payment_status, client_ip from orders where number between 1028 and 1034 order by number`;
    const cpf = lista.find((o) => o.number === 1034)?.cpf;
    console.log(`[seguranca] pedidos de 30/12, final do CPF: ${lista.map((o) => `#${o.number} …${o.cpf.slice(-5)} ${o.payment_status}`).join(" · ") || "nenhum"}`);
    const comIp = lista.filter((o) => o.client_ip);
    console.log(`[seguranca] IP guardado em ${comIp.length} de ${lista.length} pedidos · ${new Set(comIp.map((o) => o.client_ip)).size} IP(s) diferente(s)`);
    if (!cpf) return;
    // Vai para o texto do boletim (src/lib/boletim.ts), junto com os dados que o banco já tem
    const nota = "Na mesma noite, os registros do servidor mostram formulários com defeito enviados às páginas de rastreio e de pagamento (22h09 às 22h21) e à entrada do painel administrativo (22h52). A loja recusou todos, e não foi encontrado acesso ao painel nem a dados de clientes. Não está provado que foi a mesma pessoa.";
    await tx`update orders set admin_note = ${nota} where number = 1034 and admin_note = ''`;
    const [{ pagos }] = await tx`select count(*)::int as pagos from orders where payment_status = 'paid' and regexp_replace(document, '\\D', '', 'g') = ${cpf}`;
    if (pagos) return void console.log(`[seguranca] CPF com ${pagos} pedido(s) pago(s): nada foi bloqueado.`);
    const novos = await tx`
      insert into buyer_blocks (key, order_number)
      select distinct on (k) k, number from (
        select 'cpf:' || ${cpf}::text as k, 1034 as number
        union all
        select 'email:' || lower(trim(o.email)), o.number from orders o
        where o.number between 1028 and 1034 and regexp_replace(o.document, '\\D', '', 'g') = ${cpf}
          and not exists (select 1 from orders p where lower(trim(p.email)) = lower(trim(o.email)) and p.payment_status = 'paid')
      ) x order by k, number
      on conflict (key) do nothing returning key`;
    console.log(`[seguranca] bloqueados: ${novos.filter((n) => n.key.startsWith("cpf:")).length} CPF e ${novos.filter((n) => n.key.startsWith("email:")).length} e-mail(s).`);
  });
}

/** Brinde encerrado (dono, 01/01/2027: "Pode encerrar"): a descrição da ecobag não promete mais. Uma vez. */
async function applyBrindeEncerrado(sql) {
  const id = "produto:brinde-encerrado:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const r = await sql`update products set description = regexp_replace(description, '\\s*Levando 3 camisetas, ela vai de brinde[^\\n]*', ''), updated_at = now()
                      where description like '%Levando 3 camisetas, ela vai de brinde%' returning id`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(`[migrate] brinde encerrado: ${r.length} descrição(ões) sem a promessa.`);
}

/** O banner "3 peças + ecobag de brinde" sai da home com o fim da promoção (dono, 01/01/2027). Uma vez: dá para religar no painel. */
async function applyBannerBrindeFora(sql) {
  const id = "banner:ecobag-brinde-fora:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const r = await sql`update banners set is_active = false where is_active and image_desktop like '/banners/hero-2-ecobag-brinde%' returning id`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(`[migrate] banner da ecobag de brinde: ${r.length} desligado(s).`);
}

/** O brinde pode chegar em outro pacote (dono, 31/12/2026): a descrição da ecobag dizia "no mesmo pacote". Uma vez. */
async function applyBrindeOutroPacote(sql) {
  const id = "produto:brinde-outro-pacote:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const r = await sql`update products set description = replace(description, 'vai de brinde no mesmo pacote.', 'vai de brinde. Pode chegar em um pacote separado.'), updated_at = now()
                      where description like '%vai de brinde no mesmo pacote.%' returning id`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log(`[migrate] brinde em outro pacote: ${r.length} descrição(ões) corrigida(s).`);
}

/** A política de privacidade avisa que quem compra entra no clube e como sair (dono, 29/12/2026). Uma vez. */
async function applyPrivacidadeClube(sql) {
  const id = "paginas:privacidade-clube:v1";
  const [done] = await sql`select 1 from data_patches where id = ${id}`;
  if (done) return;
  const secao = `Clube LENTO
Quem compra na LENTO entra no clube e pode receber por e-mail nossos lançamentos e promoções. Cada e-mail do clube traz um link para sair da lista, e você também pode pedir isso a qualquer momento pelo nosso atendimento.`;
  await sql`update pages set body = body || ${"\n\n" + secao} where slug = 'politica-de-privacidade' and body not like ${"%Clube LENTO%"}`;
  await sql`insert into data_patches (id) values (${id}) on conflict do nothing`;
  console.log("[migrate] política de privacidade: seção do clube.");
}

/** Roda uma etapa que nunca pode derrubar o deploy: erro vira log e o build segue. */
async function safeStep(name, fn) {
  try {
    await fn();
  } catch (err) {
    console.error(`[migrate] etapa "${name}" falhou (o build segue, tenta de novo no próximo deploy):`, err?.message ?? err);
  }
}

config({ path: [".env.local", ".env"], quiet: true });

const url = process.env.DATABASE_URL;
if (!url) {
  if (process.env.VERCEL) {
    console.error("[migrate] DATABASE_URL não definida. Conecte um banco Postgres (Vercel → Storage → Neon) e publique de novo.");
    process.exit(1);
  }
  console.warn("[migrate] DATABASE_URL não definida — pulando migrações.");
  process.exit(0);
}
if (process.env.VERCEL_ENV === "preview") {
  // O build de preview roda com o mesmo DATABASE_URL da produção: migração ou patch de um ramo ainda não aprovado
  // mudaria o banco da loja. Só a produção migra.
  console.log("[migrate] preview: migrações e patches pulados (o banco é o da produção).");
  process.exit(0);
}

const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
try {
  await migrate(drizzle(sql), { migrationsFolder: "drizzle" });
  console.log("[migrate] banco atualizado.");
  const [{ count }] = await sql`select count(*)::int as count from settings`;
  if (count === 0) {
    const withDemo = process.env.SEED_DEMO !== "false";
    await seedFreshDatabase(sql, { withDemo });
    console.log(`[migrate] banco novo: dados iniciais criados${withDemo ? " (com produtos de demonstração)" : ""}.`);
  }
  await safeStep("e01-texture", () => applyE01Texture(sql));
  await safeStep("e01-texture-bege-vinho", () => applyE01TextureBegeVinho(sql));
  await safeStep("plano-de-sabado", () => applyPlanoDeSabado(sql));
  await safeStep("ecobags", () => applyEcobags(sql));
  await safeStep("ecobags-preco", () => applyEcobagsPreco(sql));
  await safeStep("club-popup-agora", () => applyClubPopupAgora(sql));
  await safeStep("low-cortisol", () => applyLowCortisol(sql));
  await safeStep("low-cortisol-v2", () => applyLowCortisolV2(sql));
  await safeStep("clubs-c09", () => applyClubsC09(sql));
  await safeStep("dopamine-v2", () => applyDopamineV2(sql));
  await safeStep("skus-conferidos", () => applySkusConferidos(sql));
  await safeStep("dopamine-off-white-v2", () => applyDopamineOffWhiteV2(sql));
  await safeStep("clubs-c12", () => applyClubsC12(sql));
  await safeStep("lancamentos-c16", () => applyLancamentosC16(sql));
  await safeStep("linha-300g", () => applyLinha300g(sql));
  await safeStep("pace-v2", () => applyPaceV2(sql));
  await safeStep("e08", () => applyE08(sql));
  await safeStep("new-luxury", () => applyNewLuxury(sql));
  await safeStep("lancamentos-29-12", () => applyLancamentos2912(sql));
  await safeStep("new-luxury-cores", () => applyNewLuxuryCores(sql));
  await safeStep("medidas", () => applyMedidas(sql));
  await safeStep("parcelas-199", () => applyParcelas199(sql));
  await safeStep("faixa-199", () => applyFaixa199(sql));
  await safeStep("pecas", () => logPecas(sql));
  await safeStep("desconto-1036", () => devolverDesconto(sql, 1036, 24));
  await safeStep("300g-g3-esgotado", () => applyG3Esgotado300g(sql));
  await safeStep("bloqueio-30-12", () => applyBloqueio3012(sql));
  await safeStep("banner-brinde-fora", () => applyBannerBrindeFora(sql));
  await safeStep("brinde-outro-pacote", () => applyBrindeOutroPacote(sql));
  await safeStep("brinde-encerrado", () => applyBrindeEncerrado(sql));
  await safeStep("ecobags-verao", () => applyEcobagsVerao(sql));
  await applyYdRelinkPeito13(sql); // fora do safeStep: tem que vir antes das fotos e do catalog-sync, ou o build para
  await applyProductPhotos(sql);
  await applyProductFixes(sql);
  await applyStorePatches(sql);
  await safeStep("catalog-sync", () => applyCatalogSync(sql));
  await safeStep("sku-remap-peito13", () => applySkuRemapPeito13(sql));
  await safeStep("black-estendida", () => applyBlackEstendida(sql));
  await safeStep("promo-texto-curto", () => applyPromoTextoCurto(sql));
  await safeStep("pix-20", () => applyPix20(sql));
  await safeStep("prazo-12", () => applyPrazo12(sql));
  await safeStep("teste-de-compra", () => applyTesteDeCompra(sql));
  await safeStep("teste-de-compra-18-12", () => applyTesteDeCompra18(sql));
  await safeStep("frete-alinhado", () => applyFreteAlinhado(sql));
  await safeStep("e01-texture-sem-de", () => applyE01TextureSemDe(sql));
  await safeStep("plano-de-sabado-sem-de", () => applyPlanoDeSabadoSemDe(sql));
  await safeStep("sale-moletons", () => applySaleMoletons(sql));
  await safeStep("despesas-23-12", () => applyDespesasAtualizacao2312(sql));
  await safeStep("higgsfield-valor-real", () => applyHiggsfieldValorReal(sql));
  await safeStep("sale-moletons-de", () => applySaleMoletonsDe(sql));
  await safeStep("c15-sem-de", () => applyC15SemDe(sql));
  await safeStep("c15-novos", () => applyC15Novos(sql));
  await safeStep("e02-mais-vendida", () => applyE02MaisVendida(sql));
  await safeStep("category-fix", () => applyCategoryFix(sql));
  await safeStep("preco-por-tecido", () => applyPrecoPorTecido(sql));
  await safeStep("preco-de", () => applyPrecoDe(sql));
  await safeStep("meta-pixel", () => applyMetaPixel(sql));
  await safeStep("admin-reset", () => applyAdminReset(sql));
  await safeStep("banner-black", () => applyBannerBlack(sql));
  await safeStep("despesas-iniciais", () => applyDespesasIniciais(sql));
  await safeStep("paginas-revisadas", () => applyPaginasRevisadas(sql));
  await safeStep("paginas-sem-sob-demanda", () => applyPaginasSemSobDemanda(sql));
  await safeStep("reviews-legado", () => applyReviewsLegado(sql));
  await safeStep("reviews-legado-nomes", () => applyReviewsLegadoNomes(sql));
  await safeStep("black-fora-da-vitrine", () => applyBlackForaDaVitrine(sql));
  await safeStep("hero-tres-banners", () => applyHeroTresBanners(sql));
  await safeStep("promo-por-fase", () => applyPromoPorFase(sql));
  await safeStep("hero-v2", () => applyHeroV2(sql));
  await safeStep("hero-ecobag", () => applyHeroEcobag(sql));
  await safeStep("hero-ecobag-v2", () => applyHeroEcobagV2(sql));
  await safeStep("anuncios-lento", () => applyAnunciosLento(sql));
  await safeStep("privacidade-lembretes", () => applyPrivacidadeLembretes(sql));
  await safeStep("privacidade-meta", () => applyPrivacidadeMeta(sql));
  await safeStep("privacidade-meta-2", () => applyPrivacidadeMetaPreenchimento(sql));
  await safeStep("privacidade-clube", () => applyPrivacidadeClube(sql));
  await safeStep("clube-compradores", () => applyClubeCompradores(sql));
  await safeStep("checkout-passos", () => marcarInicioDosPassos(sql));
  await safeStep("funil", () => reportFunil(sql));
  await safeStep("funil-anuncio", () => reportFunilAnuncios(sql));
  await safeStep("pedidos", () => reportPedidos(sql));
  await safeStep("raio-x", () => reportRaioX(sql));
  await safeStep("resultado", () => reportResultado(sql));
  await safeStep("anuncios-agora", () => reportAnuncios(sql));
  await safeStep("caixa-email", () => reportCaixaEmail());
  await safeStep("mercadopago", () => reportMercadoPago(sql));
} catch (err) {
  console.error("[migrate] falhou:", err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
