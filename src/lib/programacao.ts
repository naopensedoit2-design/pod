import "server-only";
import { sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { db } from "@/db";
import { dueLaunches, type Launch } from "./lancamentos";
import { promoNowServer } from "./promo-server";

/**
 * Põe no ar os lançamentos com a data vencida (src/lib/lancamentos.ts): ativa o produto e troca os preços daquele dia, tudo
 * junto e uma vez só (tabela data_patches). Mudança feita depois no painel continua valendo.
 */

const patchOf = (l: Launch) => `lancamento:${l.id}:v1`;

/** O preview da Vercel usa o banco da loja: lá nada entra no ar. */
const canApply = () => !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";

async function applyLaunch(l: Launch): Promise<boolean> {
  return db.transaction(async (tx) => {
    const first = await tx.execute(sql`insert into data_patches (id) values (${patchOf(l)}) on conflict do nothing returning id`);
    if (!first.length) return false; // outra visita já aplicou
    if (l.slug) {
      const on = await tx.execute(sql`
        update products set status = 'active', is_new = true, created_at = now(), updated_at = now()
        where slug = ${l.slug} and status in ('draft', 'unlisted') returning id`);
      // sem a peça na loja não há o que lançar: desfaz tudo e tenta de novo na próxima
      if (!on.length && !(await tx.execute(sql`select 1 from products where slug = ${l.slug} and status = 'active'`)).length) {
        throw new Error(`produto ${l.slug} não está na loja`);
      }
    }
    for (const p of l.prices ?? []) {
      const changed = await tx.execute(sql`
        update products set price_cents = ${p.toCents}, compare_at_cents = null, updated_at = now()
        where slug = ${p.slug} and price_cents = ${p.fromCents} returning id`);
      if (!changed.length) console.warn(`[lancamentos] ${l.id}: ${p.slug} não estava em ${p.fromCents}; preço mantido.`);
    }
    return true;
  });
}

let settledUntil = 0;

/**
 * Aplica o que venceu e devolve os ids que entraram agora. Pode ser chamada à vontade: sem data vencida nem consulta o banco,
 * e depois de conferir só volta a consultar 5 minutos depois.
 */
export async function applyDueLaunches(): Promise<string[]> {
  const due = dueLaunches(promoNowServer()).filter((l) => l.slug || l.prices?.length);
  if (!due.length || !canApply() || Date.now() < settledUntil) return [];
  const applied: string[] = [];
  for (const l of due) {
    try {
      if (await applyLaunch(l)) applied.push(l.id);
    } catch (err) {
      console.error(`[lancamentos] ${l.id} não entrou: ${(err as Error).message?.slice(0, 200)}`);
    }
  }
  settledUntil = Date.now() + 300_000;
  if (applied.length) {
    console.log(`[lancamentos] no ar: ${applied.join(", ")}`);
    revalidateTag("products", { expire: 0 });
    revalidateTag("promo", { expire: 0 });
  }
  return applied;
}
