import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import {
  ASSINATURA_PADRAO,
  DOMINIO_LOJA,
  lerEndereco,
  limparAssunto,
  montarCorpo,
  ordenarCaixas,
  rotuloCaixa,
  tirarFotosGigantes,
  type Pasta,
} from "./caixa-email-texto";
import { ehApelido } from "./caixa-email-chaves";
import type { Caixa, Conversa, Falha, Mensagem, Motivo, RespostaRemetente } from "./caixa-email-tipos";

/**
 * As caixas de entrada da Resend (a do Contato e a do Admin) dentro do painel, em /admin/emails.
 *
 * - Nada é copiado para o banco: cada tela lê a Resend na hora, então o painel e o site da Resend mostram sempre o mesmo.
 *   No banco fica só a assinatura de cada caixa (linha "caixa-email" da tabela `settings`).
 * - A chave que lê as caixas precisa de "Full access" na Resend. A dos e-mails de pedido pode ser só de envio ("Sending
 *   access"): por isso existe RESEND_INBOX_KEY, separada. Sem ela, vale a RESEND_API_KEY; se essa só envia, a tela explica
 *   o passo que falta (motivo "so-envio").
 * - Nenhum endereço, assunto ou texto de e-mail vai para o log.
 * - Limite da Resend: 10 chamadas por segundo para a conta inteira, junto com os e-mails da loja.
 */
const REAL_API_URL = "https://api.resend.com";
/** Só fora da produção da Vercel, RESEND_API_URL aponta para a Resend de mentira (scripts/mock-resend.mjs), como na InfinitePay. */
const API_URL =
  process.env.RESEND_API_URL && process.env.VERCEL_ENV !== "production" ? process.env.RESEND_API_URL.replace(/\/$/, "") : REAL_API_URL;

const chave = () => (process.env.RESEND_INBOX_KEY || process.env.RESEND_API_KEY || "").trim();

const TEXTOS: Record<Motivo, string> = {
  sessao: "Sua sessão no painel acabou. Entre de novo para continuar.",
  "sem-chave": "A loja ainda não tem a chave da Resend neste ambiente.",
  "so-envio": "A chave da Resend que a loja usa só envia e-mails. Para ler as caixas falta uma chave com acesso total.",
  "chave-invalida": "A Resend não reconheceu a chave. Ela pode ter sido apagada ou colada pela metade.",
  "nao-encontrada": "Esta conversa não existe mais na Resend.",
  limite: "Muitas ações ao mesmo tempo. Espere alguns segundos e tente de novo.",
  cota: "O limite de e-mails do plano grátis da Resend acabou (100 por dia e 3.000 por mês, somando os recebidos). O do dia volta às 21h, horário de Brasília.",
  "cota-busca": "As buscas de hoje acabaram no plano da Resend. Voltam às 21h, horário de Brasília.",
  repetida: "Esta mensagem já tinha sido enviada.",
  recusada: "A Resend recusou o envio. Confira o endereço e o texto.",
  "fora-do-ar": "A Resend não respondeu agora. Tente de novo em instantes.",
};

export const falha = (motivo: Motivo, texto = TEXTOS[motivo]): Falha => ({ ok: false, motivo, texto });

/** Traduz o erro da Resend (https://resend.com/docs/api-reference/errors) para um motivo que a tela sabe explicar. */
export function motivoDoErro(status: number, nome: string, mensagem: string): Motivo {
  if (nome === "restricted_api_key" && status === 401) return "so-envio";
  if (nome === "invalid_permission") return "so-envio";
  if (nome === "missing_api_key" || nome === "restricted_api_key" || nome === "suspended_api_key" || /api key is invalid/i.test(mensagem)) return "chave-invalida";
  if (nome === "daily_search_quota_exceeded") return "cota-busca";
  if (nome === "daily_quota_exceeded" || nome === "monthly_quota_exceeded" || nome === "email_above_quota") return "cota";
  if (status === 429 || nome === "resource_locked" || nome === "concurrent_idempotent_requests") return "limite";
  // mesma chave de envio com outro texto: não saiu nada agora (a tela troca a chave e o próximo toque envia)
  if (nome === "invalid_idempotent_request") return "recusada";
  if (status === 409) return "repetida"; // rascunho que já tinha sido enviado
  if (status === 404) return "nao-encontrada";
  if (status >= 500) return "fora-do-ar";
  return "recusada";
}

type Resposta<T> = { ok: true; dados: T; usoHoje: number | null } | Falha;
type Opcoes = { corpo?: unknown; idem?: string; ms?: number };

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function chamar<T>(metodo: "GET" | "POST" | "PATCH" | "DELETE", caminho: string, { corpo, idem, ms = 12_000 }: Opcoes = {}): Promise<Resposta<T>> {
  const key = chave();
  if (!key) return falha("sem-chave");
  // Repetir é seguro na leitura e quando a Resend disse "espere" (429: ela não fez nada). Envio só repete com a mesma idem.
  for (let tentativa = 1; ; tentativa++) {
    let res: Response;
    try {
      res = await fetch(`${API_URL}${caminho}`, {
        method: metodo,
        headers: {
          Authorization: `Bearer ${key}`,
          "User-Agent": "painel-loja/1.0",
          ...(corpo === undefined ? {} : { "Content-Type": "application/json" }),
          ...(idem ? { "Idempotency-Key": idem } : {}),
        },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
        cache: "no-store",
        signal: AbortSignal.timeout(ms),
      });
    } catch {
      if (tentativa === 1 && metodo === "GET") continue;
      return falha("fora-do-ar");
    }
    const usoHoje = Number.parseInt(res.headers.get("x-resend-daily-quota") ?? "", 10);
    if (res.ok) {
      const dados = (await res.json().catch(() => null)) as T | null;
      return dados === null ? falha("fora-do-ar") : { ok: true, dados, usoHoje: Number.isFinite(usoHoje) ? usoHoje : null };
    }
    const erro = (await res.json().catch(() => null)) as { name?: string; message?: string } | null;
    const motivo = motivoDoErro(res.status, erro?.name ?? "", erro?.message ?? "");
    if (tentativa < 3 && motivo === "limite") {
      const espera = Number(res.headers.get("retry-after"));
      await dormir(Math.min(Number.isFinite(espera) && espera > 0 ? espera * 1000 : 600 * tentativa, 2_000));
      continue;
    }
    if (tentativa === 1 && motivo === "fora-do-ar" && metodo === "GET") continue;
    console.warn(`[caixa-email] ${metodo} respondeu ${res.status} (${motivo})`);
    return falha(motivo);
  }
}

/** Ids da Resend (caixa, conversa, mensagem, anexo) são UUID: qualquer outra coisa nem sai daqui (não vira pedaço de endereço). */
export const ehId = (v: string | null | undefined): v is string => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v ?? "");

/** A Resend aceita o id ou o endereço da caixa no caminho: o apelido da tela ("contato") vira o endereço completo. */
export const enderecoDaCaixa = (apelido: string | null | undefined): string | null => (ehApelido(apelido) ? `${apelido}@${DOMINIO_LOJA}` : null);
const noCaminho = (caixa: string) => encodeURIComponent(caixa);

// ------------------------------------------------------------------------------------------------ caixas e ajustes

type CaixaApi = { id: string; email_address: string; from_name: string | null; unread: number };

const LINHA = "caixa-email";

async function lerAssinaturas(): Promise<Record<string, string>> {
  const linha = await db.query.settings.findFirst({ where: eq(settings.id, LINHA) });
  const a = (linha?.data as { assinaturas?: unknown } | undefined)?.assinaturas;
  return a && typeof a === "object" ? (a as Record<string, string>) : {};
}

const assinaturaDe = (assinaturas: Record<string, string>, email: string) =>
  typeof assinaturas[email.toLowerCase()] === "string" ? assinaturas[email.toLowerCase()] : ASSINATURA_PADRAO;

export async function lerCaixas(): Promise<{ ok: true; caixas: Caixa[]; usoHoje: number | null } | Falha> {
  const [r, assinaturas] = await Promise.all([chamar<{ data: CaixaApi[] }>("GET", "/inboxes?limit=20"), lerAssinaturas()]);
  if (!r.ok) return r;
  const enderecos = r.dados.data.map((c) => c.email_address);
  const caixas = r.dados.data.map((c) => ({
    id: c.id,
    email: c.email_address,
    rotulo: rotuloCaixa(c.email_address, enderecos),
    nome: c.from_name?.trim() || null,
    naoLidas: c.unread ?? 0,
    assinatura: assinaturaDe(assinaturas, c.email_address),
  }));
  return { ok: true, caixas: ordenarCaixas(caixas), usoHoje: r.usoHoje };
}

async function lerCaixa(caixa: string): Promise<{ ok: true; caixa: CaixaApi; assinatura: string } | Falha> {
  const [r, assinaturas] = await Promise.all([chamar<CaixaApi>("GET", `/inboxes/${noCaminho(caixa)}`), lerAssinaturas()]);
  return r.ok ? { ok: true, caixa: r.dados, assinatura: assinaturaDe(assinaturas, r.dados.email_address) } : r;
}

/** Regras da Resend para o nome do remetente: até 78 letras, sem ":", "<", ">" nem quebra de linha. Vazio = tirar o nome. */
export const limparNomeRemetente = (nome: string) => nome.replace(/[\u0000-\u001f\u007f:<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 78);

export async function salvarAjustesDaCaixa(caixa: string, nome: string, assinatura: string): Promise<{ ok: true } | Falha> {
  const atual = await lerCaixa(caixa);
  if (!atual.ok) return atual;
  const limpo = limparNomeRemetente(nome);
  if (limpo !== (atual.caixa.from_name ?? "")) {
    const r = await chamar("PATCH", `/inboxes/${noCaminho(caixa)}`, { corpo: { from_name: limpo } });
    if (!r.ok) return r;
  }
  const assinaturas = { ...(await lerAssinaturas()), [atual.caixa.email_address.toLowerCase()]: assinatura.replace(/\r\n?/g, "\n").trim().slice(0, 600) };
  const data = { assinaturas };
  const updatedAt = new Date();
  await db.insert(settings).values({ id: LINHA, data, updatedAt }).onConflictDoUpdate({ target: settings.id, set: { data, updatedAt } });
  return { ok: true };
}

// ------------------------------------------------------------------------------------------------ conversas

type ConversaApi = {
  id: string;
  subject: string | null;
  from: string | null;
  to: string[] | null;
  email_count: number;
  has_attachment: boolean;
  read: boolean;
  received_at: string;
  folder: Pasta;
};

export const POR_PAGINA = 30;

export async function lerConversas(
  caixa: string,
  o: { pasta: Pasta; busca?: string; soNaoLidas?: boolean; depois?: string | null },
): Promise<{ ok: true; conversas: Conversa[]; mais: boolean } | Falha> {
  const q = new URLSearchParams({ limit: String(POR_PAGINA) });
  // a busca da Resend aceita até 256 letras e 32 palavras
  const busca = (o.busca ?? "").trim().split(/\s+/).slice(0, 32).join(" ").slice(0, 256);
  // procurando, vale olhar a caixa inteira (menos spam e lixeira): quem busca não lembra se arquivou
  q.set("folders", busca && o.pasta !== "spam" && o.pasta !== "trash" ? "inbox,archive,sent" : o.pasta);
  if (busca) q.set("query", busca);
  if (o.soNaoLidas) q.set("read", "false");
  if (ehId(o.depois)) q.set("after", o.depois);
  const r = await chamar<{ has_more: boolean; data: ConversaApi[] }>("GET", `/inboxes/${noCaminho(caixa)}/threads${busca ? "/search" : ""}?${q}`);
  if (!r.ok) return r;
  return {
    ok: true,
    mais: Boolean(r.dados.has_more),
    conversas: r.dados.data.map((t) => ({
      id: t.id,
      assunto: t.subject?.trim() || "(sem assunto)",
      de: lerEndereco(t.from),
      para: (t.to ?? []).map(lerEndereco),
      mensagens: t.email_count ?? 1,
      anexo: Boolean(t.has_attachment),
      lida: Boolean(t.read),
      em: t.received_at,
      pasta: t.folder,
    })),
  };
}

type MensagemApi = {
  id: string;
  direction: "inbound" | "outbound";
  from: string;
  to: string[] | null;
  cc: string[] | null;
  reply_to: string[] | null;
  html: string | null;
  text: string | null;
  attachments: { id: string; filename: string | null; size: number | null }[] | null;
  read: boolean;
  received_at: string;
};

/** Uma resposta da Vercel não passa de 4,5 MB: conversa comprida com foto colada em cada mensagem divide esse espaço. */
const HTML_POR_CONVERSA = 3_200_000;

export async function lerConversa(
  caixa: string,
  conversaId: string,
): Promise<{ ok: true; id: string; assunto: string; pasta: Pasta; mensagens: Mensagem[]; cortada: boolean } | Falha> {
  const base = `/inboxes/${noCaminho(caixa)}/threads/${conversaId}`;
  const [t, m] = await Promise.all([chamar<ConversaApi>("GET", base), chamar<{ has_more: boolean; data: MensagemApi[] }>("GET", `${base}/emails?limit=100`)]);
  if (!t.ok) return t;
  if (!m.ok) return m;
  const lista = m.dados.data;
  const porMensagem = Math.max(150_000, Math.floor(HTML_POR_CONVERSA / Math.max(1, lista.length)));
  return {
    ok: true,
    id: conversaId,
    assunto: t.dados.subject?.trim() || "(sem assunto)",
    pasta: t.dados.folder,
    cortada: Boolean(m.dados.has_more),
    mensagens: lista.map((e) => {
      const de = lerEndereco(e.from);
      const responder = (e.reply_to ?? []).map(lerEndereco).filter((p) => p.email);
      const html = e.html ? tirarFotosGigantes(e.html, porMensagem) : null;
      return {
        id: e.id,
        minha: e.direction === "outbound",
        de,
        para: (e.to ?? []).map(lerEndereco),
        cc: (e.cc ?? []).map(lerEndereco),
        responderPara: e.direction === "outbound" ? (e.to ?? []).map(lerEndereco) : responder.length ? responder : [de],
        html: html?.html ?? null,
        texto: e.text?.slice(0, 200_000) ?? null,
        fotoGrande: html?.tirou ?? false,
        anexos: (e.attachments ?? []).map((a) => ({ id: a.id, nome: a.filename?.trim() || "anexo", tamanho: a.size })),
        lida: Boolean(e.read),
        em: e.received_at,
      };
    }),
  };
}

/** Lida ou não lida, ou outra pasta. "sent" é a Resend que decide: não dá para mover para lá. */
export async function mudarConversa(caixa: string, conversaId: string, mudanca: { read?: boolean; folder?: Exclude<Pasta, "sent"> }): Promise<{ ok: true } | Falha> {
  const r = await chamar("PATCH", `/inboxes/${noCaminho(caixa)}/threads/${conversaId}`, { corpo: mudanca });
  return r.ok ? { ok: true } : r;
}

/**
 * O remetente é quem diz ser? Vem do servidor que recebeu a mensagem (quem manda não consegue falsificar). DMARC reprovado =
 * o domínio que aparece não assinou aquele e-mail: é o sinal clássico de golpe com nome de empresa conhecida.
 */
export async function conferirRemetente(mensagemId: string): Promise<RespostaRemetente> {
  const r = await chamar<{ authentication: { spf: string; dkim: string; dmarc: string } | null }>("GET", `/emails/receiving/${mensagemId}?html_format=cid`);
  if (!r.ok) return r;
  const a = r.dados.authentication;
  if (!a) return { ok: true, confianca: "sem-prova" };
  if (a.dmarc === "fail" || (a.dmarc !== "pass" && a.spf === "fail" && a.dkim !== "pass")) return { ok: true, confianca: "suspeito" };
  return { ok: true, confianca: a.dmarc === "pass" || a.dkim === "pass" ? "confirmado" : "sem-prova" };
}

/** Endereço temporário (1 hora) do arquivo no servidor da Resend. */
export async function linkDoAnexo(mensagemId: string, anexoId: string, minha: boolean): Promise<{ ok: true; url: string } | Falha> {
  const r = await chamar<{ download_url: string }>("GET", `/emails/${minha ? "" : "receiving/"}${mensagemId}/attachments/${anexoId}`);
  if (!r.ok) return r;
  let url: URL;
  try {
    url = new URL(r.dados.download_url);
  } catch {
    return falha("fora-do-ar");
  }
  // o navegador só é mandado para fora se for mesmo um endereço seguro (local: a Resend de mentira usa http)
  if (url.protocol !== "https:" && API_URL === REAL_API_URL) return falha("fora-do-ar");
  return { ok: true, url: url.toString() };
}

// ------------------------------------------------------------------------------------------------ enviar

export type AnexoEnvio = { filename: string; content: string; content_type: string };

const TEMPO_ENVIO = 45_000;

/** Responde a uma mensagem da conversa. A Resend cuida do destinatário, do "Re:" e de manter tudo na mesma conversa. */
export async function responder(o: {
  caixa: string;
  conversaId: string;
  mensagemId: string;
  texto: string;
  paraTodos: boolean;
  anexos: AnexoEnvio[];
  idem: string;
}): Promise<{ ok: true } | Falha> {
  const c = await lerCaixa(o.caixa);
  if (!c.ok) return c;
  const r = await chamar("POST", `/inboxes/${noCaminho(o.caixa)}/threads/${o.conversaId}/emails/${o.mensagemId}/reply`, {
    corpo: { ...montarCorpo(o.texto, c.assinatura), ...(o.paraTodos ? { reply_all: true } : {}), ...(o.anexos.length ? { attachments: o.anexos } : {}) },
    idem: o.idem,
    ms: TEMPO_ENVIO,
  });
  return r.ok ? { ok: true } : r;
}

export async function encaminhar(o: {
  caixa: string;
  conversaId: string;
  mensagemId: string;
  para: string[];
  texto: string;
  anexos: AnexoEnvio[];
  idem: string;
}): Promise<{ ok: true } | Falha> {
  const c = await lerCaixa(o.caixa);
  if (!c.ok) return c;
  const r = await chamar("POST", `/inboxes/${noCaminho(o.caixa)}/threads/${o.conversaId}/emails/${o.mensagemId}/forward`, {
    // sem recado: vai só a assinatura em cima do original (a Resend aceita encaminhar sem texto, mas não com texto vazio)
    corpo: { to: o.para, ...(o.texto.trim() || c.assinatura ? montarCorpo(o.texto, c.assinatura) : {}), ...(o.anexos.length ? { attachments: o.anexos } : {}) },
    idem: o.idem,
    ms: TEMPO_ENVIO,
  });
  return r.ok ? { ok: true } : r;
}

/**
 * Mensagem nova: a Resend pede um rascunho e depois o envio dele (assim a conversa nasce dentro da caixa, em "Enviados").
 * Se o envio falhar, o rascunho é apagado para não sobrar lixo na caixa.
 */
export async function enviarNova(o: { caixa: string; para: string[]; assunto: string; texto: string; anexos: AnexoEnvio[]; idem: string }): Promise<{ ok: true } | Falha> {
  const c = await lerCaixa(o.caixa);
  if (!c.ok) return c;
  const rascunho = await chamar<{ id: string }>("POST", `/inboxes/${noCaminho(o.caixa)}/drafts`, {
    corpo: { to: o.para, subject: limparAssunto(o.assunto), ...montarCorpo(o.texto, c.assinatura), ...(o.anexos.length ? { attachments: o.anexos } : {}) },
    idem: `${o.idem}:rascunho`,
    ms: TEMPO_ENVIO,
  });
  if (!rascunho.ok) return rascunho;
  if (!ehId(rascunho.dados.id)) return falha("fora-do-ar");
  const envio = await chamar("POST", `/inboxes/${noCaminho(o.caixa)}/drafts/${rascunho.dados.id}/send`, { idem: `${o.idem}:envio`, ms: TEMPO_ENVIO });
  if (envio.ok) return { ok: true };
  // "repetida" = já saiu numa tentativa anterior; "fora-do-ar" = pode ter saído: nos dois casos o rascunho fica quieto
  if (envio.motivo === "repetida") return { ok: true };
  if (envio.motivo !== "fora-do-ar") await chamar("DELETE", `/inboxes/${noCaminho(o.caixa)}/drafts/${rascunho.dados.id}`);
  return envio;
}
