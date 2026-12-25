import { ehPasta, type Pasta } from "./caixa-email-texto";

/**
 * Endereços das leituras da tela de e-mails. A página (servidor) e a tela (navegador) usam os mesmos, para os dados do primeiro
 * carregamento já caírem no lugar certo do SWR. A caixa vai pelo apelido ("contato"), que é também o que aparece no endereço da
 * tela (/admin/emails?caixa=contato): dá para pedir a lista antes mesmo de saber o id da caixa.
 */
export const CHAVE_CAIXAS = "/api/admin/emails/caixas";

export type Filtro = { caixa: string; pasta: Pasta; busca: string; soNaoLidas: boolean };

export function chaveConversas(f: Filtro, depois?: string | null): string {
  const q = new URLSearchParams({ caixa: f.caixa, pasta: f.pasta });
  if (f.busca) q.set("busca", f.busca);
  if (f.soNaoLidas) q.set("naoLidas", "1");
  if (depois) q.set("depois", depois);
  return `/api/admin/emails/conversas?${q}`;
}

export const chaveConversa = (caixa: string, id: string) => `/api/admin/emails/conversa?${new URLSearchParams({ caixa, id })}`;
export const chaveRemetente = (mensagem: string) => `/api/admin/emails/remetente?${new URLSearchParams({ id: mensagem })}`;
export const enderecoDoAnexo = (mensagem: string, anexo: string, minha: boolean) =>
  `/api/admin/emails/anexo?${new URLSearchParams({ mensagem, anexo, ...(minha ? { minha: "1" } : {}) })}`;

export const CAIXA_PADRAO = "contato";
/** "contato@lentoclub.com.br" → "contato". */
export const apelidoDaCaixa = (email: string) => email.split("@")[0].toLowerCase();
export const ehApelido = (v: string | null | undefined): v is string => /^[a-z0-9][a-z0-9._-]{0,60}$/.test(v ?? "");

export type Escrever = "nova" | "responder" | "todos" | "encaminhar";
const RESPOSTAS: readonly string[] = ["responder", "todos", "encaminhar"] satisfies Escrever[];

export type EstadoDaTela = { caixa: string; pasta: Pasta; conversa: string | null; escrever: Escrever | null };

/** O que o endereço da tela diz (?caixa=contato&pasta=archive&conversa=…&escrever=responder), igual no servidor e no navegador. */
export function estadoDoEndereco(ler: (nome: string) => string | null): EstadoDaTela {
  const [caixa, pasta, conversa, escrever] = [ler("caixa"), ler("pasta"), ler("conversa") || null, ler("escrever") ?? ""];
  return {
    caixa: ehApelido(caixa) ? caixa : CAIXA_PADRAO,
    pasta: ehPasta(pasta) ? pasta : "inbox",
    conversa,
    escrever: escrever === "nova" || (conversa && RESPOSTAS.includes(escrever)) ? (escrever as Escrever) : null,
  };
}

export function enderecoDaTela(e: Pick<EstadoDaTela, "caixa" | "pasta"> & Partial<EstadoDaTela>): string {
  const q = new URLSearchParams();
  if (e.caixa !== CAIXA_PADRAO) q.set("caixa", e.caixa);
  if (e.pasta !== "inbox") q.set("pasta", e.pasta);
  if (e.conversa) q.set("conversa", e.conversa);
  if (e.escrever) q.set("escrever", e.escrever);
  return `/admin/emails${q.size ? `?${q}` : ""}`;
}
