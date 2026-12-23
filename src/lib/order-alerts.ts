/**
 * Aviso de pedido novo no painel (pedido do dono, 23/12): lógica pura, sem navegador nem banco, usada pela rota
 * /api/admin/pedidos/novos (o que é teste) e pelo aviso do painel (o que é novo e o que já foi visto). Testada em
 * npm run test:checkout. Nada de dado pessoal: só id, número, horas, se pagou e o valor.
 */

/** Pedido recente como a rota devolve. Datas em ISO. */
export type RecentOrder = { id: number; numero: number; criadoEm: string; pagoEm: string | null; pago: boolean; valorCents: number };

/** Pedido de teste: pagamento simulado ou origem "teste" (mesmo critério de /admin/crescimento). Não dispara aviso. */
export function isTestOrder(o: { paymentProvider: string | null; utmSource: string | null | undefined }): boolean {
  return o.paymentProvider === "teste" || (o.utmSource ?? "").trim().toLowerCase() === "teste";
}

/** O que já foi visto neste navegador. `desde`: só conta o que chegou depois disto; `vistos`: pedido → estado visto. */
export type SeenState = { desde: string; vistos: Record<string, "pago" | "criado"> };

/** Quantos pedidos vistos guardar (os mais novos): o estado não cresce para sempre. */
const MAX_VISTOS = 200;

/** Primeira vez neste navegador: começa agora (pela hora do servidor). Nada que veio antes vira aviso. */
export function initialState(agora: string): SeenState {
  return { desde: agora, vistos: {} };
}

/** Lê o estado guardado; qualquer coisa estranha vira null (e o painel começa do zero, sem alarme). */
export function parseState(raw: string | null): SeenState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<SeenState>;
    if (typeof v?.desde !== "string" || Number.isNaN(Date.parse(v.desde))) return null;
    const vistos: SeenState["vistos"] = {};
    for (const [k, s] of Object.entries(v.vistos ?? {})) if (s === "pago" || s === "criado") vistos[k] = s;
    return { desde: v.desde, vistos };
  } catch {
    return null;
  }
}

const depois = (iso: string | null, desde: string) => Boolean(iso) && Date.parse(iso as string) > Date.parse(desde);

/**
 * Avisos pendentes: pagos ainda não vistos como pagos (pagamento depois de `desde`) e criados aguardando pagamento ainda não
 * vistos (criados depois de `desde`). Um pedido visto como "criado" que depois é pago volta a avisar (o pagamento é novidade).
 */
export function pendingAlerts(orders: readonly RecentOrder[], s: SeenState): { pagos: RecentOrder[]; criados: RecentOrder[] } {
  const pagos: RecentOrder[] = [];
  const criados: RecentOrder[] = [];
  for (const o of orders) {
    const visto = s.vistos[String(o.id)];
    if (o.pago) {
      if (visto !== "pago" && depois(o.pagoEm ?? o.criadoEm, s.desde)) pagos.push(o);
    } else if (!visto && depois(o.criadoEm, s.desde)) criados.push(o);
  }
  return { pagos, criados };
}

/** Marca um pedido como visto no estado em que está (abriu o pedido ou tocou em "Dispensar"). */
export function markSeen(s: SeenState, o: Pick<RecentOrder, "id" | "pago">): SeenState {
  const vistos = { ...s.vistos, [String(o.id)]: o.pago ? ("pago" as const) : ("criado" as const) };
  const ids = Object.keys(vistos);
  if (ids.length > MAX_VISTOS) for (const id of ids.sort((a, b) => Number(a) - Number(b)).slice(0, ids.length - MAX_VISTOS)) delete vistos[id];
  return { ...s, vistos };
}

/** "Marcar como vistos": tudo o que chegou até agora (hora do servidor) deixa de avisar. */
export function markAllSeen(agora: string): SeenState {
  return { desde: agora, vistos: {} };
}

/**
 * Chave que muda quando um aviso NOVO aparece nesta sessão (para o som, o título piscando e a lista se atualizar). Na primeira
 * resposta depois de abrir o painel nada é "chegada": o que já estava esperando aparece em faixa e selo, sem som.
 */
export function arrivals(prevKeys: ReadonlySet<string> | null, alerts: { pagos: RecentOrder[]; criados: RecentOrder[] }): { keys: Set<string>; pagos: number; criados: number } {
  const keys = new Set([...alerts.pagos.map((o) => `p${o.id}`), ...alerts.criados.map((o) => `c${o.id}`)]);
  if (!prevKeys) return { keys, pagos: 0, criados: 0 };
  let pagos = 0;
  let criados = 0;
  for (const k of keys) {
    if (prevKeys.has(k)) continue;
    if (k.startsWith("p")) pagos++;
    else criados++;
  }
  return { keys, pagos, criados };
}

/** Espera até a próxima consulta: 60 s; com erro, dobra a cada falha até 10 min (sem laço apertado). */
export function nextDelayMs(errors: number): number {
  return errors <= 0 ? 60_000 : Math.min(600_000, 60_000 * 2 ** errors);
}
