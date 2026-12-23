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
 * @param {{ desde?: Date | string | null, dias?: number }} [opts] só conta quem abriu o checkout a partir de `desde` ou dos últimos `dias` dias (além do início da medição)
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
  const pedido = comoData(opts.desde) ?? (opts.dias ? new Date(Date.now() - opts.dias * 86_400_000) : null);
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

// ----------------------------------------------------------------------------- painel "Crescimento" (admin)
// As mesmas regras do relatório do build ([funil] e [pedidos]): pessoas = sessões anônimas distintas, por origem (utm_source);
// pedido pago = payment_status 'paid'. Ficam FORA das contas os pedidos de teste (pagamento simulado) e tudo com origem "teste".

/** Pedido que conta nas contas (alias "o"): não é simulação e não veio da origem "teste". */
const contaPedido = (/** @type {import("postgres").Sql} */ sql) =>
  sql`o.payment_provider <> 'teste' and coalesce(nullif(lower(o.utm->>'utm_source'), ''), 'sem-utm') <> 'teste'`;

/**
 * Vendas do período (últimos `dias` dias): pedidos pagos, receita (o que entrou de verdade, já com o desconto do Pix), ticket médio
 * e os pedidos que estão aguardando pagamento.
 * @param {import("postgres").Sql} sql
 * @param {{ dias: number }} opts
 * @returns {Promise<{ pagos: number, receitaCents: number, ticketCents: number, aguardando: number, aguardandoCents: number }>}
 */
export async function resumoVendas(sql, { dias }) {
  const [pago] = await sql`
    select count(*)::int as n, coalesce(sum(coalesce(o.paid_amount_cents, o.total_cents)), 0)::bigint as cents
    from orders o
    where o.payment_status = 'paid' and o.paid_at >= now() - make_interval(days => ${dias}::int) and ${contaPedido(sql)}`;
  const [espera] = await sql`
    select count(*)::int as n, coalesce(sum(o.total_cents), 0)::bigint as cents
    from orders o
    where o.payment_status = 'pending' and o.status = 'pending_payment'
      and o.created_at >= now() - make_interval(days => ${dias}::int) and ${contaPedido(sql)}`;
  const receitaCents = Number(pago?.cents ?? 0);
  const pagos = Number(pago?.n ?? 0);
  return {
    pagos,
    receitaCents,
    ticketCents: pagos ? Math.round(receitaCents / pagos) : 0,
    aguardando: Number(espera?.n ?? 0),
    aguardandoCents: Number(espera?.cents ?? 0),
  };
}

/** @typedef {{ viu: number, carrinho: number, checkoutAberto: number, enviou: number, pagos: number }} EtapasFunil */

/**
 * Funil em PESSOAS por origem, nos últimos `dias` dias: viram um produto, colocaram no carrinho, abriram o checkout, tocaram em pagar
 * (sessões anônimas distintas) e pagaram (pedidos pagos da origem). `todas` conta as sessões uma vez só (a mesma sessão pode
 * aparecer em duas origens, então não é a soma das linhas).
 * @param {import("postgres").Sql} sql
 * @param {{ dias: number }} opts
 * @returns {Promise<{ origens: ({ origem: string } & EtapasFunil)[], todas: EtapasFunil }>}
 */
export async function funilPorOrigem(sql, { dias }) {
  const eventos = await sql`
    select coalesce(nullif(lower(utm_source), ''), 'sem-utm') as origem,
           count(distinct session_id) filter (where type = 'view')::int as viu,
           count(distinct session_id) filter (where type = 'add_to_cart')::int as carrinho,
           count(distinct session_id) filter (where type = 'checkout_view')::int as checkout_aberto,
           count(distinct session_id) filter (where type = 'checkout')::int as enviou
    from product_events
    where created_at >= now() - make_interval(days => ${dias}::int) and coalesce(nullif(lower(utm_source), ''), 'sem-utm') <> 'teste'
    group by 1`;
  const [soma] = await sql`
    select count(distinct session_id) filter (where type = 'view')::int as viu,
           count(distinct session_id) filter (where type = 'add_to_cart')::int as carrinho,
           count(distinct session_id) filter (where type = 'checkout_view')::int as checkout_aberto,
           count(distinct session_id) filter (where type = 'checkout')::int as enviou
    from product_events
    where created_at >= now() - make_interval(days => ${dias}::int) and coalesce(nullif(lower(utm_source), ''), 'sem-utm') <> 'teste'`;
  const pagos = await sql`
    select coalesce(nullif(lower(o.utm->>'utm_source'), ''), 'sem-utm') as origem, count(*)::int as n
    from orders o
    where o.payment_status = 'paid' and o.paid_at >= now() - make_interval(days => ${dias}::int) and ${contaPedido(sql)}
    group by 1`;
  /** @type {Map<string, { origem: string } & EtapasFunil>} */
  const mapa = new Map();
  const vazio = (/** @type {string} */ origem) => ({ origem, viu: 0, carrinho: 0, checkoutAberto: 0, enviou: 0, pagos: 0 });
  for (const e of eventos) {
    mapa.set(e.origem, { ...vazio(e.origem), viu: e.viu, carrinho: e.carrinho, checkoutAberto: e.checkout_aberto, enviou: e.enviou });
  }
  for (const p of pagos) mapa.set(p.origem, { ...(mapa.get(p.origem) ?? vazio(p.origem)), pagos: p.n });
  const origens = [...mapa.values()].sort((a, b) => b.viu - a.viu || b.pagos - a.pagos || a.origem.localeCompare(b.origem));
  const totalPagos = origens.reduce((s, o) => s + o.pagos, 0);
  return {
    origens,
    todas: { viu: soma?.viu ?? 0, carrinho: soma?.carrinho ?? 0, checkoutAberto: soma?.checkout_aberto ?? 0, enviou: soma?.enviou ?? 0, pagos: totalPagos },
  };
}

/**
 * Cupons usados em pedidos PAGOS dos últimos `dias` dias: quantos pedidos e quanto de desconto o cupom deu (o valor vem do
 * registro do pedido na criação; a promoção da fase não entra aqui).
 * @param {import("postgres").Sql} sql
 * @param {{ dias: number }} opts
 * @returns {Promise<{ cupom: string, pedidos: number, descontoCents: number }[]>}
 */
export async function cuponsUsados(sql, { dias }) {
  const linhas = await sql`
    select upper(o.coupon_code) as cupom, count(*)::int as pedidos,
           coalesce(sum(nullif(e.data->>'couponCents', '')::int), 0)::bigint as desconto
    from orders o
    left join lateral (select data from order_events where order_id = o.id and type = 'created' order by id limit 1) e on true
    where o.payment_status = 'paid' and o.coupon_code is not null and o.coupon_code <> ''
      and o.paid_at >= now() - make_interval(days => ${dias}::int) and ${contaPedido(sql)}
    group by 1 order by 2 desc, 1`;
  return linhas.map((l) => ({ cupom: l.cupom, pedidos: l.pedidos, descontoCents: Number(l.desconto) }));
}

/**
 * Últimos pedidos (qualquer status), do mais novo para o mais antigo. Sem dado pessoal: número, data, valor, origem e situação.
 * `teste` = pedido de teste (pagamento simulado ou origem "teste"): aparece na lista, mas fora das contas.
 * @param {import("postgres").Sql} sql
 * @param {{ limite?: number }} [opts]
 * @returns {Promise<{ id: number, numero: number, criado: string, status: string, pagamento: string, totalCents: number, origem: Record<string, string> | null, teste: boolean }[]>}
 */
export async function ultimosPedidos(sql, { limite = 10 } = {}) {
  const linhas = await sql`
    select o.id, o.number, o.created_at, o.status, o.payment_status, o.total_cents, o.utm,
           (o.payment_provider = 'teste' or coalesce(nullif(lower(o.utm->>'utm_source'), ''), 'sem-utm') = 'teste') as teste
    from orders o order by o.created_at desc, o.id desc limit ${limite}::int`;
  return linhas.map((l) => ({
    id: l.id,
    numero: l.number,
    criado: String(l.created_at instanceof Date ? l.created_at.toISOString() : l.created_at),
    status: l.status,
    pagamento: l.payment_status,
    totalCents: l.total_cents,
    origem: l.utm ?? null,
    teste: Boolean(l.teste),
  }));
}

/**
 * Todos os pedidos PAGOS desde o início, para o "Resultado e ponto de equilíbrio" (painel Despesas). Mesmo critério de
 * /admin/crescimento (pagamento confirmado, fora os pedidos de teste e a origem "teste"). Sem dado pessoal: id, número, data
 * do pagamento, o que o cliente pagou (valor pago, senão o total) e o custo da fábrica (null quando ainda não há).
 * @param {import("postgres").Sql} sql
 * @returns {Promise<{ id: number, numero: number, pagoEm: Date | null, receitaCents: number, fabricaCents: number | null }[]>}
 */
export async function pedidosPagosResultado(sql) {
  const linhas = await sql`
    select o.id, o.number, o.paid_at, coalesce(o.paid_amount_cents, o.total_cents)::int as receita, o.yd_cost_cents
    from orders o
    where o.payment_status = 'paid' and ${contaPedido(sql)}
    order by coalesce(o.paid_at, o.created_at), o.id`;
  return linhas.map((l) => ({
    id: l.id,
    numero: l.number,
    pagoEm: comoData(l.paid_at),
    receitaCents: Number(l.receita),
    fabricaCents: l.yd_cost_cents == null ? null : Number(l.yd_cost_cents),
  }));
}

/**
 * Despesas desde o início, por categoria (centavos), da maior para a menor.
 * @param {import("postgres").Sql} sql
 * @returns {Promise<{ categoria: string, cents: number }[]>}
 */
export async function despesasPorCategoria(sql) {
  const linhas = await sql`select category, coalesce(sum(amount_cents), 0)::bigint as cents from expenses group by 1 order by 2 desc, 1`;
  return linhas.map((l) => ({ categoria: l.category, cents: Number(l.cents) }));
}
