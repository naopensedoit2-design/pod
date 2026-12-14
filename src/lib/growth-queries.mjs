// Consultas de crescimento usadas pelo relatório do build ([funil], scripts/migrate.mjs) e pelo painel "Crescimento" do admin.
// JavaScript puro de propósito (o migrate.mjs roda em Node puro). Cada função recebe o cliente `sql` do postgres.js
// (no build, o do migrate.mjs; no admin, o `sqlClient` de src/db) e devolve só números: nenhum dado pessoal.
import { CHECKOUT_STEPS, STEP_PAGAR } from "./checkout-steps.mjs";

/**
 * Data vinda do banco: o drizzle (usado no app e no migrate) faz o cliente do postgres.js devolver data e hora como TEXTO, e um
 * cliente "puro" devolve Date. Aceita os dois. Ao mandar data para o banco, use sempre toISOString() (texto serve nos dois jeitos).
 * @param {Date | string | null | undefined} v
 * @returns {Date | null}
 */
export function comoData(v) {
  if (v == null) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Marca (uma vez) quando a medição por passo do checkout começou: sem ela, "só abriu" contaria quem abriu antes dos passos existirem. */
export const MARCA_PASSOS = "checkout-passos:inicio";

/**
 * Registra o início da medição por passo (a primeira vez que o build com esta medição roda). Escreve só uma linha em
 * data_patches, a tabela de marcas que o build já usa.
 * @param {import("postgres").Sql} sql
 */
export async function marcarInicioDosPassos(sql) {
  await sql`insert into data_patches (id) values (${MARCA_PASSOS}) on conflict do nothing`;
}

/**
 * Onde as pessoas pararam no checkout: das sessões que abriram o checkout (depois do início da medição), até que passo
 * cada uma chegou. Cada sessão conta uma vez, no passo mais adiante que alcançou: só abriu, e-mail, nome, celular, CPF, CEP,
 * endereço ou tocou em pagar. Sessões de origem "teste" ficam de fora.
 * @param {import("postgres").Sql} sql
 * @param {{ desde?: Date | string | null }} [opts] só conta quem abriu o checkout a partir daqui (além do início da medição)
 * @returns {Promise<{ inicio: Date | null, total: number, degraus: { rotulo: string, n: number }[] }>}
 */
export async function paradaNoCheckout(sql, opts = {}) {
  const [marca] = await sql`select applied_at from data_patches where id = ${MARCA_PASSOS}`;
  let inicio = comoData(marca?.applied_at);
  if (!inicio) {
    // build antigo sem a marca: vale o primeiro passo gravado
    const [p] = await sql`select min(created_at) as t from product_events where type in ${sql(CHECKOUT_STEPS.map((s) => s.type))}`;
    inicio = comoData(p?.t);
  }
  if (!inicio) return { inicio: null, total: 0, degraus: [] };
  const pedido = comoData(opts.desde);
  const desde = pedido && pedido.getTime() > inicio.getTime() ? pedido : inicio;
  const desdeIso = desde.toISOString();

  const ordem = [...CHECKOUT_STEPS.map((s) => s.type), STEP_PAGAR.type];
  const sessoes = await sql`
    with abriu as (
      select session_id from product_events
      where type = 'checkout_view' and created_at >= ${desdeIso} and coalesce(nullif(utm_source, ''), 'sem-utm') <> 'teste'
      group by session_id
    )
    select a.session_id, coalesce(array_agg(distinct e.type) filter (where e.type is not null), '{}') as tipos
    from abriu a
    left join product_events e on e.session_id = a.session_id and e.created_at >= ${desdeIso} and e.type in ${sql(ordem)}
    group by a.session_id`;

  const contagem = new Array(ordem.length + 1).fill(0); // 0 = só abriu; 1..n = passo mais adiante
  for (const s of sessoes) {
    const tipos = /** @type {string[]} */ (s.tipos);
    let passo = 0;
    ordem.forEach((t, i) => {
      if (tipos.includes(t)) passo = i + 1;
    });
    contagem[passo]++;
  }
  const rotulos = ["só abriu", ...CHECKOUT_STEPS.map((s) => s.label), STEP_PAGAR.label];
  return { inicio: desde, total: sessoes.length, degraus: rotulos.map((rotulo, i) => ({ rotulo, n: contagem[i] })) };
}
