// Leitura ao vivo dos anúncios da LENTO na Meta: saldo, gasto de hoje, gasto da semana contra o teto e campanhas rodando.
// JavaScript puro de propósito (como growth-queries.mjs): o painel, a rota /api/relatorio/anuncios, a importação diária
// (meta-spend.ts) e o build (scripts/migrate.mjs, linha [meta-anuncios]) usam o mesmo código e as mesmas regras.
//
// - Só LÊ a Meta. Nada aqui cria, pausa ou muda anúncio.
// - Nunca lança por erro da Meta: cada leitura que falha volta com o motivo em português, sem token no texto.
// - Leitura que faltou vira null ("não lido"), nunca zero.

/** Conta antiga: LENTO + ECL (Eu Casei de Lafer) + Luminar, com o mesmo saldo para todas. */
export const CONTA_ANTIGA = "3765004703782009";
/** Conta nova: só LENTO. */
export const CONTA_NOVA = "2217387879164974";
export const META_ACCOUNTS_FIXED = [CONTA_ANTIGA, CONTA_NOVA];

/** @type {Record<string, string>} Nomes curtos, parecidos com os que o dono vê na Meta. */
const NOME_CONTA = { [CONTA_ANTIGA]: "Conta antiga (ECL + LENTO)", [CONTA_NOVA]: "Conta nova (LENTO)" };

/** Teto de anúncios (decisão do dono, 24/12/2026): R$ 180 por semana nas duas contas + R$ 70 por pedido pago na semana. */
export const TETO_INICIO = "2026-12-24";
export const TETO_BASE_CENTS = 18_000;
export const TETO_POR_PEDIDO_CENTS = 7_000;
/** Portão do internacional: um mês com R$ 10 mil de faturamento (gestao/INTERNACIONAL.md). */
export const META_MES_CENTS = 1_000_000;

/**
 * Imposto que a Meta repassa no Brasil desde 01/01/2026 (PIS, COFINS e ISS), "por dentro": R$ 100 de saldo viram R$ 87,85 de
 * anúncio, ou seja, cada R$ 1 de anúncio tira R$ 1,14 do saldo. O gasto das campanhas vem sem ele; o saldo, com ele.
 */
export const IMPOSTO_META = 0.1215;
/** `funding_source_details.type` da Meta para saldo pré-pago (STORED_BALANCE). Só este tipo vira valor; cartão, nunca. */
const TIPO_SALDO = 20;

/** Mesma versão da compra pelo servidor (src/lib/meta-capi.ts). */
const VERSAO = (process.env.META_GRAPH_VERSION || "v27.0").replace(/^\/|\/$/g, "");
// Fora de produção dá para apontar para um servidor de mentira (testes de tela). Em produção, sempre a Meta.
const SERVIDOR = process.env.NODE_ENV !== "production" && process.env.META_GRAPH_URL ? process.env.META_GRAPH_URL : "https://graph.facebook.com";
export const GRAPH = `${SERVIDOR}/${VERSAO}`;

/**
 * @typedef {(url: string, init: { headers: Record<string, string>, signal?: AbortSignal, cache?: RequestCache }) => Promise<Response>} FetchLike
 * @typedef {{ ok: true, json: any }} RespostaOk
 * @typedef {"permissao" | "token" | "limite" | "tempo" | "outro"} TipoErro
 * @typedef {{ ok: false, tipo: TipoErro, motivo: string, detalhe?: string }} RespostaErro `detalhe`: código e texto da Meta, sem token
 * @typedef {{
 *   estado: "ok" | "sem-permissao" | "nao-prepago" | "nao-lido" | "erro",
 *   anuncioCents: number | null,
 *   telaCents: number | null,
 *   motivo: string | null,
 *   formato: string | null,
 * }} Saldo
 * @typedef {"rodando" | "agendada" | "encerrada" | "sem conjunto rodando" | "em análise" | "com problema"} SituacaoCampanha
 * @typedef {{
 *   id: string, nome: string, situacao: SituacaoCampanha, orcamentoDiaCents: number | null, orcamentoTotalCents: number | null,
 *   inicio: string | null, fim: string | null, hojeCents: number | null, semanaCents: number | null,
 * }} Campanha
 * @typedef {{
 *   id: string, nome: string,
 *   situacao: string | null,
 *   problema: { tipo: TipoErro, motivo: string } | null,
 *   saldo: Saldo, diasDeSaldo: number | null,
 *   hojeCents: number | null, semanaCents: number | null,
 *   porDia: Record<string, number>, contaInteiraPorDia: Record<string, number>,
 *   campanhas: Campanha[], outrasRodando: number | null, rodando: boolean | null,
 *   falhas: { leitura: "conta" | "saldo" | "gasto" | "campanhas", motivo: string, detalhe?: string }[],
 * }} ContaLida
 * @typedef {{ inicio: string, fim: string }} Semana
 * @typedef {Semana & {
 *   gastoCents: number | null, gastoLidoCents: number, tetoCents: number, restaCents: number | null, pedidosPagos: number, bateu: boolean | null,
 * }} SemanaTeto
 * @typedef {{
 *   lidoEm: string, hoje: string, semToken: boolean,
 *   completo: boolean,
 *   gastoHojeCents: number | null, semana: SemanaTeto,
 *   mes: { mes: string, receitaCents: number, pedidos: number, metaCents: number },
 *   contas: ContaLida[], avisos: string[],
 * }} RelatorioAnuncios
 */

// ---------------------------------------------------------------- datas e textos

/**
 * Dia em Brasília (AAAA-MM-DD).
 * @param {number} ms
 * @returns {string}
 */
export function brDay(ms) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

/**
 * @param {string} dia AAAA-MM-DD
 * @param {number} n
 * @returns {string}
 */
export function somaDias(dia, n) {
  return new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Tira do texto qualquer coisa parecida com token (nunca vai para o log nem para a tela).
 * @param {unknown} s
 * @returns {string}
 */
export function semToken(s) {
  return String(s ?? "").replace(/EAA[A-Za-z0-9]+/g, "[token]").replace(/access_token=[^&\s"]+/g, "access_token=[token]").slice(0, 200);
}

/** @param {number} cents @returns {string} */
const brl = (cents) => `${cents < 0 ? "-" : ""}R$ ${(Math.abs(cents) / 100).toFixed(2).replace(".", ",")}`;

// ---------------------------------------------------------------- contas e campanhas

/**
 * Contas a ler: as duas fixas + as do env, só dígitos, sem repetir.
 * @param {{ META_AD_ACCOUNT_ID?: string, META_AD_ACCOUNT_IDS?: string }} env
 * @returns {string[]}
 */
export function metaAccountIds(env) {
  const extra = [env.META_AD_ACCOUNT_ID, env.META_AD_ACCOUNT_IDS]
    .filter(Boolean)
    .join(",")
    .split(/[,;\s]+/)
    .map((s) => s.trim().replace(/^act_/i, ""))
    .filter((s) => /^\d{5,}$/.test(s));
  return [...new Set([...META_ACCOUNTS_FIXED, ...extra])];
}

/**
 * Campanha da LENTO. Na conta nova, que é só da LENTO, toda campanha conta (o nome pode não ter "LENTO"). Nas outras, só com
 * "lento" no nome, em qualquer caixa. ECL (Eu Casei de Lafer) e Luminar nunca contam, em conta nenhuma.
 * @param {string | null | undefined} nome
 * @param {string} [conta]
 * @returns {boolean}
 */
export function isLentoCampaign(nome, conta) {
  const n = (nome ?? "").toLowerCase();
  if (/\becl\b/.test(n) || n.includes("lafer") || n.includes("luminar")) return false;
  return conta === CONTA_NOVA || n.includes("lento");
}

// ---------------------------------------------------------------- teto da semana

/**
 * Semana do teto: blocos de 7 dias a partir de 24/12/2026 (24 a 30/12, 31/12 a 06/01...), dias de Brasília.
 * @param {string} dia
 * @returns {Semana}
 */
export function semanaDoTeto(dia) {
  const passados = Math.round((Date.parse(`${dia}T12:00:00Z`) - Date.parse(`${TETO_INICIO}T12:00:00Z`)) / 86_400_000);
  const inicio = somaDias(TETO_INICIO, Math.floor(passados / 7) * 7);
  return { inicio, fim: somaDias(inicio, 6) };
}

/**
 * Gasto da semana contra o teto. Se faltou ler alguma conta, o total e o que sobra saem como null: só dá para dizer que bateu
 * (quando o que foi lido já passa do teto), nunca que ainda cabe.
 * @param {Semana} semana
 * @param {readonly { pagoEm: Date | null }[]} pedidos pedidos pagos (pedidosPagosResultado, que já tira os de teste)
 * @param {number} gastoLidoCents gasto da LENTO na semana, somando as contas lidas
 * @param {boolean} completo todas as contas foram lidas
 * @returns {SemanaTeto}
 */
export function calcularTeto(semana, pedidos, gastoLidoCents, completo) {
  const pagos = pedidos.filter((p) => {
    if (!p.pagoEm) return false;
    const d = brDay(p.pagoEm.getTime());
    return d >= semana.inicio && d <= semana.fim;
  }).length;
  const tetoCents = TETO_BASE_CENTS + pagos * TETO_POR_PEDIDO_CENTS;
  return {
    ...semana,
    gastoCents: completo ? gastoLidoCents : null,
    gastoLidoCents,
    tetoCents,
    restaCents: completo ? Math.max(0, tetoCents - gastoLidoCents) : null,
    pedidosPagos: pagos,
    bateu: gastoLidoCents >= tetoCents ? true : completo ? false : null,
  };
}

// ---------------------------------------------------------------- saldo

/**
 * "R$ 1.234,56", "R$1,234.56" ou "22,09 BRL" → centavos. Se houver qualquer dúvida (dois valores, formato estranho), null.
 * @param {unknown} texto
 * @returns {number | null}
 */
export function valorEmReais(texto) {
  const t = String(texto ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\u2212/g, "-");
  const fim = "(?![\\d.,]|\\s\\d)";
  const re = new RegExp(`(-\\s?)?(?:R\\$|BRL)\\s?(-\\s?)?(\\d[\\d.,]*)${fim}|(-\\s?)?(\\d[\\d.,]*)${fim}\\s?BRL`, "gi");
  const valores = new Set();
  for (const m of t.matchAll(re)) {
    const numero = (m[3] ?? m[5]).replace(/[.,]+$/, "");
    const p = /^(\d{1,3}(?:([.,])\d{3}(?:\2\d{3})*)?|\d+)(?:([.,])(\d{2}))?$/.exec(numero);
    if (!p || (p[2] && p[2] === p[3])) return null;
    const cents = Number(p[1].replace(/[.,]/g, "")) * 100 + Number(p[4] ?? 0);
    valores.add(m[1] || m[2] || m[4] ? -cents : cents);
  }
  return valores.size === 1 ? [...valores][0] : null;
}

/** @param {Partial<Saldo> & { estado: Saldo["estado"] }} s @returns {Saldo} */
const saldo = (s) => ({ anuncioCents: null, telaCents: null, motivo: null, formato: null, ...s });

/**
 * Saldo pré-pago da conta. O valor da API é o mesmo da tela da Meta e vem COM o imposto; o que dá para gastar em anúncio é menos.
 * Provado na primeira leitura real (24/12/2026, conta antiga): R$ 22,09 na tela + R$ 135,00 de recarga − R$ 27,47 de anúncio com o
 * imposto (R$ 31,27) = R$ 125,82, e a API mandou R$ 125,78. O Reportei diz o contrário na documentação dele; não vale aqui.
 * @param {RespostaOk | RespostaErro} r leitura de `funding_source_details,is_prepay_account`
 * @returns {Saldo}
 */
export function interpretarSaldo(r) {
  if (!r.ok && r.tipo !== "permissao") return saldo({ estado: "erro", motivo: r.motivo });
  const f = r.ok ? r.json?.funding_source_details : null;
  if (!r.ok || !f) {
    return saldo({ estado: "sem-permissao", motivo: "falta ligar “Gerenciar conta de anúncios” desta conta para o usuário do sistema" });
  }
  if (Number(f.type) !== TIPO_SALDO) {
    const formato = `tipo ${f.type ?? "?"}`;
    if (r.json.is_prepay_account === true) return saldo({ estado: "nao-lido", motivo: "a conta é pré-paga, mas a Meta não mandou o saldo", formato });
    return saldo({ estado: "nao-prepago", motivo: "esta conta não usa saldo pré-pago (paga no cartão ou de outra forma)", formato });
  }
  const cents = valorEmReais(f.display_string);
  if (cents == null) {
    return saldo({ estado: "nao-lido", motivo: "a Meta mandou o saldo num formato que não dá para ler com certeza", formato: String(f.display_string ?? "").replace(/\d/g, "9").slice(0, 80) });
  }
  return saldo({ estado: "ok", telaCents: cents, anuncioCents: Math.round(cents * (1 - IMPOSTO_META)) });
}

/**
 * Para quantos dias o saldo dá. Ritmo = a média dos dias com gasto entre os 3 anteriores, ou o gasto de hoje se já for maior,
 * da conta INTEIRA (na conta antiga, os outros negócios gastam do mesmo saldo). null = não dá para dizer.
 * @param {{ anuncioCents: number | null, contaInteiraPorDia: Record<string, number>, hoje: string, rodando: boolean }} p
 * @returns {number | null}
 */
export function diasDeSaldo({ anuncioCents, contaInteiraPorDia, hoje, rodando }) {
  if (anuncioCents == null || !rodando) return null;
  const antes = [1, 2, 3].map((n) => contaInteiraPorDia[somaDias(hoje, -n)] ?? 0).filter((c) => c > 0);
  const media = antes.length ? antes.reduce((s, c) => s + c, 0) / antes.length : 0;
  const ritmo = Math.max(media, contaInteiraPorDia[hoje] ?? 0);
  if (ritmo <= 0) return null;
  return Math.round((Math.max(0, anuncioCents) / ritmo) * 10) / 10;
}

// ---------------------------------------------------------------- Graph API

/**
 * @param {number | null} codigo
 * @param {string} mensagem
 * @param {number | null} http
 * @returns {{ tipo: TipoErro, motivo: string }}
 */
function explicarErro(codigo, mensagem, http) {
  if (codigo === 190 || codigo === 102) return { tipo: "token", motivo: "o token da Meta venceu ou foi cancelado (precisa gerar outro)" };
  if ([4, 17, 32, 613].includes(codigo ?? 0) || ((codigo ?? 0) >= 80_000 && (codigo ?? 0) <= 80_014) || http === 429) {
    return { tipo: "limite", motivo: "muitas leituras seguidas: a Meta pediu para esperar alguns minutos" };
  }
  if ([3, 10, 200, 294].includes(codigo ?? 0) || /missing permission|does not have permission|ads_management or ads_read/i.test(mensagem)) {
    return { tipo: "permissao", motivo: "o token não tem acesso a esta conta de anúncios" };
  }
  return { tipo: "outro", motivo: `a Meta respondeu com erro ${codigo ?? http ?? "?"}: ${semToken(mensagem).slice(0, 140)}` };
}

/**
 * Um GET na Graph API, com o token só no cabeçalho. Nunca lança.
 * @param {string} url
 * @param {{ token: string, fetchImpl: FetchLike, limiteMs: number, msPorChamada: number }} c
 * @returns {Promise<RespostaOk | RespostaErro>}
 */
async function pedir(url, c) {
  const resta = Math.min(c.msPorChamada, c.limiteMs - Date.now());
  if (resta <= 0) return { ok: false, tipo: "tempo", motivo: "a Meta demorou demais para responder" };
  try {
    const res = await c.fetchImpl(url, { headers: { Authorization: `Bearer ${c.token}` }, cache: "no-store", signal: AbortSignal.timeout(resta) });
    const texto = await res.text();
    /** @type {any} */
    let json = null;
    try {
      json = JSON.parse(texto);
    } catch {
      // página de erro em HTML ou resposta cortada: cai no erro abaixo
    }
    if (!res.ok || !json || json.error) {
      const codigo = Number(json?.error?.code) || null;
      const mensagem = String(json?.error?.message ?? texto);
      const sub = json?.error?.error_subcode ? `/${json.error.error_subcode}` : "";
      const detalhe = `${codigo ?? `HTTP ${res.status}`}${sub}: ${semToken(mensagem).replace(/\s+/g, " ")}`;
      return { ok: false, ...explicarErro(codigo, mensagem, res.ok ? null : res.status), detalhe };
    }
    return { ok: true, json };
  } catch (e) {
    const err = /** @type {Error} */ (e);
    if (err?.name === "TimeoutError" || err?.name === "AbortError") return { ok: false, tipo: "tempo", motivo: "a Meta demorou demais para responder" };
    return { ok: false, tipo: "outro", motivo: `sem conexão com a Meta (${semToken(err?.message ?? err).slice(0, 100)})` };
  }
}

/**
 * Lista com paginação. Se uma página falhar, a lista inteira falha (nunca devolve pela metade).
 * @param {string} url
 * @param {Parameters<typeof pedir>[1]} c
 * @returns {Promise<{ ok: true, linhas: any[] } | RespostaErro>}
 */
async function listar(url, c) {
  /** @type {any[]} */
  const linhas = [];
  /** @type {string | null} */
  let prox = url;
  for (let pagina = 0; prox; pagina++) {
    if (pagina >= 20) return { ok: false, tipo: "outro", motivo: "lista longa demais (20 páginas)" };
    const r = await pedir(prox, c);
    if (!r.ok) return r;
    linhas.push(...(r.json.data ?? []));
    prox = r.json.paging?.next ?? null;
  }
  return { ok: true, linhas };
}

/** @type {Record<number, string>} account_status da Meta */
const SITUACAO_CONTA = {
  1: "ativa",
  2: "desativada pela Meta",
  3: "com pagamento pendente",
  7: "em análise pela Meta",
  8: "aguardando pagamento",
  9: "em período de tolerância",
  100: "sendo encerrada",
  101: "encerrada",
};

/**
 * "2026-12-24T12:59:00-0300" → ms (o fuso da Meta vem sem os dois-pontos). Sem data de fim, a Meta pode mandar "1969-12-31...":
 * é o mesmo que não ter data, nunca "já terminou".
 * @param {unknown} t
 * @returns {number | null}
 */
const quando = (t) => {
  if (!t) return null;
  const ms = Date.parse(String(t).replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
  return Number.isNaN(ms) || ms < Date.UTC(2000, 0, 1) ? null : ms;
};
/** Valor em centavos que a Meta manda como texto; 0 ou vazio = não tem. @param {unknown} v @returns {number | null} */
const orcamento = (v) => (Number(v) > 0 ? Math.round(Number(v)) : null);
/** @param {(number | null)[]} xs @returns {number | null} */
const somaOuNull = (xs) => (xs.some((x) => x != null) ? xs.reduce((/** @type {number} */ s, x) => s + (x ?? 0), 0) : null);

/**
 * Situação de verdade de uma campanha: a Meta deixa "ACTIVE" mesmo depois da data de fim e antes da de início.
 * `inicio` só vem na campanha que ainda não começou.
 * @param {any} c campanha com `adsets`
 * @param {number} agora
 * @returns {{ situacao: SituacaoCampanha, orcamentoDiaCents: number | null, orcamentoTotalCents: number | null, inicio: string | null, fim: string | null }}
 */
export function lerCampanha(c, agora) {
  /** @type {any[]} */
  const conjuntos = c.adsets?.data ?? [];
  const passou = (/** @type {unknown} */ t) => (quando(t) ?? Infinity) <= agora;
  const ligados = conjuntos.filter((a) => a.effective_status === "ACTIVE");
  const vivos = ligados.filter((a) => !passou(a.end_time));
  const fins = ligados.map((a) => quando(a.end_time));
  const fimMs = quando(c.stop_time) ?? (fins.length && fins.every((f) => f != null) ? Math.max(.../** @type {number[]} */ (fins)) : null);
  const inicios = vivos.map((a) => quando(a.start_time) ?? 0);
  const comecaMs = Math.max(quando(c.start_time) ?? 0, inicios.length ? Math.min(...inicios) : 0);
  /** @type {SituacaoCampanha} */
  let situacao = "rodando";
  if (passou(c.stop_time) || (ligados.length > 0 && !vivos.length)) situacao = "encerrada";
  else if (c.effective_status === "WITH_ISSUES") situacao = "com problema";
  else if (c.effective_status === "IN_PROCESS") situacao = "em análise";
  else if (conjuntos.length > 0 && !vivos.length) situacao = "sem conjunto rodando";
  else if (comecaMs > agora) situacao = "agendada";
  return {
    situacao,
    inicio: situacao === "agendada" ? new Date(comecaMs).toISOString() : null,
    orcamentoDiaCents: orcamento(c.daily_budget) ?? somaOuNull(vivos.map((a) => orcamento(a.daily_budget))),
    orcamentoTotalCents: orcamento(c.lifetime_budget) ?? somaOuNull(vivos.map((a) => orcamento(a.lifetime_budget))),
    fim: fimMs == null ? null : new Date(fimMs).toISOString(),
  };
}

/**
 * Lê uma conta: situação, saldo, gasto por campanha e dia, e campanhas ligadas. São 4 pedidos separados: a falta de permissão
 * para o saldo não derruba o gasto. Nunca lança.
 * @param {string} id
 * @param {{ token: string, agora: number, fetchImpl: FetchLike, msPorChamada: number, msTotal: number }} o
 * @returns {Promise<ContaLida>}
 */
export async function lerConta(id, o) {
  const hoje = brDay(o.agora);
  const semana = semanaDoTeto(hoje);
  const c = { token: o.token, fetchImpl: o.fetchImpl, msPorChamada: o.msPorChamada, limiteMs: Date.now() + o.msTotal };
  const url = (/** @type {string} */ caminho, /** @type {Record<string, string>} */ params) => {
    const u = new URL(`${GRAPH}/act_${id}${caminho}`);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    return u.toString();
  };
  const [rConta, rSaldo, rGasto, rCampanhas] = await Promise.all([
    pedir(url("", { fields: "account_status,currency" }), c),
    pedir(url("", { fields: "funding_source_details,is_prepay_account" }), c),
    listar(
      url("/insights", {
        level: "campaign",
        time_increment: "1",
        time_range: JSON.stringify({ since: somaDias(hoje, -13), until: hoje }),
        fields: "campaign_id,campaign_name,spend,date_start,account_currency",
        limit: "500",
      }),
      c,
    ),
    listar(
      url("/campaigns", {
        effective_status: JSON.stringify(["ACTIVE", "WITH_ISSUES", "IN_PROCESS"]),
        fields: "id,name,effective_status,daily_budget,lifetime_budget,start_time,stop_time,adsets.limit(50){effective_status,daily_budget,lifetime_budget,start_time,end_time}",
        limit: "100",
      }),
      c,
    ),
  ]);

  /** @type {ContaLida["falhas"]} */
  const falhas = [];
  if (!rConta.ok) falhas.push({ leitura: "conta", motivo: rConta.motivo, detalhe: rConta.detalhe });

  // Gasto por dia: só LENTO (para o teto) e a conta inteira (para o saldo, que é dividido)
  /** @type {Record<string, number>} */
  const porDia = {};
  /** @type {Record<string, number>} */
  const contaInteiraPorDia = {};
  /** @type {Map<string, Record<string, number>>} */
  const porCampanha = new Map();
  let gastoOk = rGasto.ok;
  if (!rGasto.ok) falhas.push({ leitura: "gasto", motivo: rGasto.motivo, detalhe: rGasto.detalhe });
  else {
    const outraMoeda = [rConta.ok ? rConta.json.currency : null, ...rGasto.linhas.map((l) => l.account_currency)].find((m) => m && m !== "BRL");
    if (outraMoeda) {
      gastoOk = false;
      falhas.push({ leitura: "gasto", motivo: `a conta está em ${outraMoeda}, e só reais são somados` });
    } else {
      for (const l of rGasto.linhas) {
        const dia = l.date_start;
        const cents = Math.round(Number(l.spend ?? 0) * 100);
        if (!dia || !Number.isFinite(cents)) continue;
        contaInteiraPorDia[dia] = (contaInteiraPorDia[dia] ?? 0) + cents;
        if (!isLentoCampaign(l.campaign_name, id)) continue;
        porDia[dia] = (porDia[dia] ?? 0) + cents;
        const dela = porCampanha.get(String(l.campaign_id)) ?? {};
        dela[dia] = (dela[dia] ?? 0) + cents;
        porCampanha.set(String(l.campaign_id), dela);
      }
    }
  }
  const naSemana = (/** @type {Record<string, number>} */ dias) =>
    Object.entries(dias).reduce((s, [d, v]) => (d >= semana.inicio && d <= semana.fim ? s + v : s), 0);

  /** @type {Campanha[]} */
  let campanhas = [];
  /** @type {number | null} */
  let outrasRodando = null;
  if (!rCampanhas.ok) falhas.push({ leitura: "campanhas", motivo: rCampanhas.motivo, detalhe: rCampanhas.detalhe });
  else {
    const lidas = rCampanhas.linhas.map((l) => ({ l, ...lerCampanha(l, o.agora) }));
    outrasRodando = lidas.filter((x) => x.situacao === "rodando" && !isLentoCampaign(x.l.name, id)).length;
    campanhas = lidas
      .filter((x) => isLentoCampaign(x.l.name, id))
      .map(({ l, ...x }) => {
        const dias = porCampanha.get(String(l.id)) ?? {};
        return { id: String(l.id), nome: String(l.name ?? ""), ...x, hojeCents: gastoOk ? (dias[hoje] ?? 0) : null, semanaCents: gastoOk ? naSemana(dias) : null };
      })
      .sort((a, b) => Number(b.situacao === "rodando") - Number(a.situacao === "rodando") || (b.hojeCents ?? 0) - (a.hojeCents ?? 0));
  }

  const s = interpretarSaldo(rSaldo);
  if (s.estado !== "ok" && s.estado !== "nao-prepago") falhas.push({ leitura: "saldo", motivo: s.motivo ?? "", detalhe: rSaldo.ok ? undefined : rSaldo.detalhe });
  const rodando = rCampanhas.ok ? (outrasRodando ?? 0) > 0 || campanhas.some((x) => x.situacao === "rodando") : null;

  return {
    id,
    nome: NOME_CONTA[id] ?? `Conta ${id}`,
    situacao: rConta.ok ? (SITUACAO_CONTA[rConta.json.account_status] ?? `situação ${rConta.json.account_status}`) : null,
    // nem a conta nem o gasto vieram (token sem acesso, vencido...): um recado só, não quatro
    problema: !rConta.ok && !rGasto.ok ? { tipo: rConta.tipo, motivo: rConta.motivo } : null,
    saldo: s,
    diasDeSaldo: gastoOk ? diasDeSaldo({ anuncioCents: s.anuncioCents, contaInteiraPorDia, hoje, rodando: rodando !== false }) : null,
    hojeCents: gastoOk ? (porDia[hoje] ?? 0) : null,
    semanaCents: gastoOk ? naSemana(porDia) : null,
    porDia,
    contaInteiraPorDia,
    campanhas,
    outrasRodando,
    rodando,
    falhas,
  };
}

// ---------------------------------------------------------------- relatório

/** Avisa quando o saldo der para menos do que isto (em dias). */
export const DIAS_DE_SALDO_MIN = 2;

/**
 * O relatório inteiro (cartão "Anúncios agora", /api/relatorio/anuncios e log do build). Nunca lança por erro da Meta.
 * @param {{
 *   token: string | null | undefined, pedidos: readonly { pagoEm: Date | null, receitaCents: number }[], contas?: string[], agora?: number,
 *   fetchImpl?: FetchLike, msPorChamada?: number, msTotal?: number,
 * }} o
 * @returns {Promise<RelatorioAnuncios>}
 */
export async function relatorioAnuncios(o) {
  const agora = o.agora ?? Date.now();
  const hoje = brDay(agora);
  const fetchImpl = o.fetchImpl ?? /** @type {FetchLike} */ (fetch);
  const token = o.token?.trim();
  const contas = token
    ? await Promise.all(
        (o.contas ?? META_ACCOUNTS_FIXED).map((id) => lerConta(id, { token, agora, fetchImpl, msPorChamada: o.msPorChamada ?? 10_000, msTotal: o.msTotal ?? 20_000 })),
      )
    : [];
  const naoLidas = contas.filter((c) => c.semanaCents == null);
  const completo = contas.length > 0 && !naoLidas.length;
  const semana = calcularTeto(semanaDoTeto(hoje), o.pedidos, contas.reduce((s, c) => s + (c.semanaCents ?? 0), 0), completo);
  const mes = hoje.slice(0, 7);
  const doMes = o.pedidos.filter((p) => p.pagoEm && brDay(p.pagoEm.getTime()).startsWith(mes));

  /** @type {string[]} */
  const avisos = [];
  if (!token) avisos.push("A loja está sem o token de leitura da Meta (META_ADS_ACCESS_TOKEN na Vercel).");
  if (naoLidas.length) avisos.push(`Falta ler o gasto da ${naoLidas.map((c) => c.nome).join(" e da ")}. Sem isso, o total da semana não fecha.`);
  for (const c of contas) {
    if (c.situacao && c.situacao !== "ativa") avisos.push(`${c.nome}: ${c.situacao}.`);
    if (c.rodando !== false && c.saldo.anuncioCents != null && c.saldo.anuncioCents <= 0) avisos.push(`O saldo da ${c.nome} acabou: os anúncios dela param até recarregar.`);
    else if (c.diasDeSaldo != null && c.diasDeSaldo < DIAS_DE_SALDO_MIN) {
      avisos.push(`O saldo da ${c.nome} dá para menos de ${DIAS_DE_SALDO_MIN} dias (${brl(c.saldo.anuncioCents ?? 0)} de anúncio).`);
    }
    const marcada = c.campanhas.find((x) => x.situacao === "agendada");
    if (marcada?.inicio && c.saldo.anuncioCents != null && c.saldo.anuncioCents < (marcada.orcamentoDiaCents ?? 1)) {
      const [, m, d] = brDay(Date.parse(marcada.inicio)).split("-");
      avisos.push(`Uma campanha começa em ${d}/${m} na ${c.nome}, que tem ${brl(c.saldo.anuncioCents)} de saldo: recarregue antes, senão ela não roda.`);
    }
  }
  if (semana.bateu) avisos.push(`Teto da semana batido: ${brl(semana.gastoLidoCents)} de ${brl(semana.tetoCents)}.`);

  return {
    lidoEm: new Date(agora).toISOString(),
    hoje,
    semToken: !token,
    completo,
    gastoHojeCents: completo ? contas.reduce((s, c) => s + (c.hojeCents ?? 0), 0) : null,
    semana,
    mes: { mes, receitaCents: doMes.reduce((s, p) => s + p.receitaCents, 0), pedidos: doMes.length, metaCents: META_MES_CENTS },
    contas,
    avisos,
  };
}

/**
 * O que o token pode fazer e que contas ele enxerga, para o log do build (só ids, nunca o token).
 * @param {{ token: string, fetchImpl?: FetchLike }} o
 * @returns {Promise<{ permissoes: string[] | null, contas: string[] | null, motivo: string | null }>}
 */
export async function conferirToken({ token, fetchImpl = /** @type {FetchLike} */ (fetch) }) {
  const c = { token: token.trim(), fetchImpl, msPorChamada: 8_000, limiteMs: Date.now() + 12_000 };
  const [p, a] = await Promise.all([listar(`${GRAPH}/me/permissions`, c), listar(`${GRAPH}/me/adaccounts?fields=account_id&limit=100`, c)]);
  return {
    permissoes: p.ok ? p.linhas.filter((l) => l.status === "granted").map((l) => String(l.permission)) : null,
    contas: a.ok ? a.linhas.map((l) => String(l.account_id)) : null,
    motivo: !p.ok ? p.motivo : !a.ok ? a.motivo : null,
  };
}

/**
 * Linhas curtas do relatório para o log do build.
 * @param {RelatorioAnuncios} r
 * @returns {string[]}
 */
export function relatorioParaLog(r) {
  if (r.semToken) return ["sem token de leitura neste ambiente (META_ADS_ACCESS_TOKEN)"];
  const valor = (/** @type {number | null} */ v) => (v == null ? "não lido" : brl(v));
  const dm = (/** @type {string} */ d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const linhas = r.contas.map((c) => {
    if (c.problema) return `conta ${c.id} NÃO LIDA: ${c.problema.motivo}`;
    const s = c.saldo;
    const dias = c.diasDeSaldo == null ? "" : `, ${String(c.diasDeSaldo).replace(".", ",")} dia(s)`;
    const saldoTxt = s.estado === "ok" ? `${valor(s.anuncioCents)} de anúncio, ${valor(s.telaCents)} com imposto${dias}` : `${s.estado}${s.formato ? ` [${s.formato}]` : ""}`;
    const camp = c.rodando == null ? "não lidas" : c.campanhas.map((x) => `${x.nome.slice(0, 40)} [${x.situacao}] hoje ${valor(x.hojeCents)}`).join(" · ") || "nenhuma da LENTO ligada";
    const outras = c.outrasRodando ? ` · ${c.outrasRodando} de outros negócios rodando` : "";
    const falhas = c.falhas.length ? ` · falhou: ${c.falhas.map((f) => `${f.leitura} (${f.motivo}${f.detalhe ? ` [${f.detalhe}]` : ""})`).join("; ")}` : "";
    return `conta ${c.id} ${c.situacao ?? "?"} · hoje ${valor(c.hojeCents)} · semana ${valor(c.semanaCents)} · saldo: ${saldoTxt} · campanhas: ${camp}${outras}${falhas}`;
  });
  linhas.push(
    `semana ${dm(r.semana.inicio)} a ${dm(r.semana.fim)}: ${r.completo ? "" : "INCOMPLETA, pelo menos "}${brl(r.semana.gastoLidoCents)} de ${brl(r.semana.tetoCents)} (${r.semana.pedidosPagos} pedido(s) pago(s)) · mês ${r.mes.mes}: ${brl(r.mes.receitaCents)} em ${r.mes.pedidos} pedido(s)`,
  );
  return linhas;
}
