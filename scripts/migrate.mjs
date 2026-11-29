// Aplica as migrações do banco e, num banco novo, cria os dados iniciais.
// Roda automaticamente antes do `next build` (inclusive na Vercel).
import { readFileSync } from "node:fs";
import { config } from "dotenv";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { seedFreshDatabase } from "./seed-data.mjs";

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
  await applyProductPhotos(sql);
  await applyProductFixes(sql);
  await applyStorePatches(sql);
} catch (err) {
  console.error("[migrate] falhou:", err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
