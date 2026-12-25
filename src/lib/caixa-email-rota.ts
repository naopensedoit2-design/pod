import "server-only";
import { getAdmin } from "./auth";
import { falha } from "./caixa-email";

/**
 * Leituras da caixa de e-mail (/api/admin/emails/*): só com a sessão do painel (sem ela, 401), nunca em cache. São rotas, e não
 * server actions, porque o navegador faz as actions uma de cada vez: abrir uma conversa não pode esperar a lista terminar.
 */
const CABECALHOS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store, max-age=0" };

export const responderJson = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: CABECALHOS });

/** Roda a leitura só para quem está logado. Falha da Resend volta com 200 e `ok: false`, com o motivo que a tela explica. */
export async function leituraDoPainel(ler: () => Promise<unknown>): Promise<Response> {
  if (!(await getAdmin())) return responderJson(falha("sessao"), 401);
  return responderJson(await ler());
}
