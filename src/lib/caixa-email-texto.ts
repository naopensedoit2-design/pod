/**
 * Contas e textos da caixa de e-mail do painel (/admin/emails) que não dependem de banco, rede nem navegador:
 * valem no servidor, na tela e nos testes (scripts/caixa-email-test.ts).
 */

export type Pasta = "inbox" | "sent" | "archive" | "spam" | "trash";

export const PASTAS: { id: Pasta; rotulo: string; vazio: string }[] = [
  { id: "inbox", rotulo: "Entrada", vazio: "Tudo em dia por aqui." },
  { id: "sent", rotulo: "Enviados", vazio: "Nada enviado por esta caixa ainda." },
  { id: "archive", rotulo: "Arquivados", vazio: "Nenhuma conversa arquivada." },
  { id: "spam", rotulo: "Spam", vazio: "Nenhum spam." },
  { id: "trash", rotulo: "Lixeira", vazio: "A lixeira está vazia." },
];

export const ehPasta = (v: string | null | undefined): v is Pasta => PASTAS.some((p) => p.id === v);

/** Caixas de setor. Qualquer outra tem nome de pessoa: é a de quem cuida da loja (o endereço dela não fica escrito no código). */
const SETORES = new Set(["contato", "atendimento", "sac", "suporte", "vendas", "pedidos", "trocas", "financeiro", "marketing", "parcerias", "imprensa", "loja", "clube", "equipe", "ola", "oi"]);

const inicioDe = (email: string) => email.split("@")[0]?.trim().toLowerCase() ?? "";
const comMaiuscula = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const ehCaixaPessoal = (email: string) => Boolean(inicioDe(email)) && !SETORES.has(inicioDe(email));

/** Nome curto da caixa: "Contato", "Vendas"… e "Admin" para a pessoal. Com mais de uma pessoal (`todas`), cada uma mostra o próprio nome. */
export function rotuloCaixa(email: string, todas: readonly string[] = []): string {
  const inicio = inicioDe(email);
  if (!inicio) return email;
  return ehCaixaPessoal(email) && todas.filter(ehCaixaPessoal).length < 2 ? "Admin" : comMaiuscula(inicio);
}

/** Nome de remetente sugerido nos ajustes: a caixa pessoal assina com o nome da pessoa, as outras com o da marca. */
export const remetenteSugerido = (email: string) => (ehCaixaPessoal(email) ? `${comMaiuscula(inicioDe(email).split(/[._+-]/)[0])} da LENTO` : "LENTO");

/** Ordem das abas: a do cliente (Contato) primeiro, depois as outras por nome. */
export function ordenarCaixas<T extends { email: string }>(caixas: readonly T[]): T[] {
  const peso = (e: string) => (e.toLowerCase().startsWith("contato@") ? 0 : 1);
  return [...caixas].sort((a, b) => peso(a.email) - peso(b.email) || a.email.localeCompare(b.email));
}

export type Pessoa = { nome: string; email: string };

/** `Ana Souza <ana@exemplo.com>` → nome e endereço. Sem nome, `nome` fica vazio. */
export function lerEndereco(bruto: string | null | undefined): Pessoa {
  const s = (bruto ?? "").trim();
  const m = /^(.*?)<([^<>]+)>\s*$/.exec(s);
  if (!m) return { nome: "", email: s.toLowerCase() };
  const nome = m[1].trim().replace(/^"(.*)"$/, "$1").replace(/\\(["\\])/g, "$1").trim();
  const email = m[2].trim().toLowerCase();
  return { nome: nome.toLowerCase() === email ? "" : nome, email };
}

/** Nome para mostrar: o nome escrito, senão o começo do endereço ("ana.souza@…" → "ana.souza"). */
export const nomeDe = (p: Pessoa) => p.nome || p.email.split("@")[0] || p.email || "Sem remetente";

export const DOMINIO_LOJA = "lentoclub.com.br";
/** "no-reply", "nao-responder", "googlebase-noreply", "donotreply", "mailer-daemon"… */
const SEM_RESPOSTA = /(^|[^a-z])(no|nao|não|do-?not)[._-]?(reply|respond\w*)|^(mailer-daemon|postmaster)$/i;

/** loja = aviso que a própria loja mandou; automatico = robô que não lê resposta; pessoa = o resto (cliente, parceiro…). */
export type TipoRemetente = "pessoa" | "automatico" | "loja";

export function tipoDeRemetente(email: string): TipoRemetente {
  const [local = "", dominio = ""] = email.toLowerCase().split("@");
  if (dominio === DOMINIO_LOJA) return "loja";
  return SEM_RESPOSTA.test(local) ? "automatico" : "pessoa";
}

const ehDaLoja = (p: Pessoa) => p.email.endsWith(`@${DOMINIO_LOJA}`);

/**
 * Com quem é a conversa. O "de" da lista é de quem escreveu por último: depois da resposta da loja ele vira a própria caixa, e
 * quem interessa é o destinatário. `respondida` = a última palavra foi da loja.
 */
export function contraparte(c: { de: Pessoa; para: readonly Pessoa[] }, caixaEmail: string): { com: Pessoa; respondida: boolean } {
  const caixa = caixaEmail.toLowerCase();
  if (c.de.email !== caixa) return { com: c.de, respondida: false };
  const outra = c.para.find((p) => p.email !== caixa) ?? c.para[0];
  return outra ? { com: outra, respondida: outra.email !== caixa } : { com: c.de, respondida: false };
}

/** Quem é o cliente da conversa aberta: o último que escreveu de fora da loja; sem ninguém de fora, o primeiro destinatário. */
export function clienteDaConversa(mensagens: readonly { minha: boolean; de: Pessoa; para: readonly Pessoa[]; responderPara: readonly Pessoa[] }[]): Pessoa | null {
  for (const m of [...mensagens].reverse()) {
    if (m.minha) continue;
    if (!ehDaLoja(m.de)) return m.de;
    const resposta = m.responderPara.find((p) => !ehDaLoja(p));
    if (resposta) return resposta;
  }
  for (const m of mensagens) {
    const fora = m.para.find((p) => p.email && !ehDaLoja(p));
    if (fora) return fora;
  }
  return null;
}

/** Endereços de fora da loja que aparecem numa lista de conversas (para achar os pedidos de uma vez só). */
export const enderecosDeFora = (conversas: readonly { de: Pessoa; para: readonly Pessoa[] }[]): string[] => [
  ...new Set(conversas.flatMap((c) => [c.de, ...c.para]).filter((p) => p.email && !ehDaLoja(p)).map((p) => p.email)),
];

/** Até duas letras para o círculo do remetente. */
export function iniciais(p: Pessoa): string {
  const partes = nomeDe(p).replace(/[^\p{L}\p{N}\s.]/gu, " ").split(/[\s.]+/).filter(Boolean);
  const letras = partes.length > 1 ? partes[0][0] + partes[partes.length - 1][0] : (partes[0] ?? "?").slice(0, 1);
  return letras.toUpperCase();
}

/** Mesma pessoa, sempre a mesma cor (0 a n-1). */
export function corDaPessoa(email: string, n: number): number {
  let h = 0;
  for (const c of email.toLowerCase()) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return h % n;
}

const FUSO = "America/Sao_Paulo";
const diaBr = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(d);
/** Quantos dias de calendário (em Brasília) separam os dois momentos: 0 = hoje, 1 = ontem. */
const diasAtras = (d: Date, agora: Date) => Math.round((Date.parse(`${diaBr(agora)}T12:00:00Z`) - Date.parse(`${diaBr(d)}T12:00:00Z`)) / 86_400_000);

/** Hora curta da lista: "14:32", "ontem", "seg.", "18 de dez.", "18/12/25". Sempre no horário de Brasília. */
export function quando(iso: string, agora: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dias = diasAtras(d, agora);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, ...o }).format(d);
  if (dias <= 0) return f({ hour: "2-digit", minute: "2-digit" });
  if (dias === 1) return "ontem";
  if (dias < 7) return f({ weekday: "short" });
  if (diaBr(d).slice(0, 4) === diaBr(agora).slice(0, 4)) return f({ day: "numeric", month: "short" });
  return f({ day: "2-digit", month: "2-digit", year: "2-digit" });
}

/** Título do grupo na lista: "Hoje", "Ontem", "Últimos 7 dias", "Este mês", "Outubro", "Outubro de 2025". */
export function grupoDaData(iso: string, agora: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const [dia, hoje] = [diaBr(d), diaBr(agora)];
  const dias = diasAtras(d, agora);
  if (dias <= 0) return "Hoje";
  if (dias === 1) return "Ontem";
  if (dias < 7) return "Últimos 7 dias";
  if (dia.slice(0, 7) === hoje.slice(0, 7)) return "Este mês";
  const mes = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, month: "long" }).format(d);
  const nome = mes[0].toUpperCase() + mes.slice(1);
  return dia.slice(0, 4) === hoje.slice(0, 4) ? nome : `${nome} de ${dia.slice(0, 4)}`;
}

/** Data do cabeçalho da mensagem: "hoje, 14:32", "ontem, 14:32", "16 de dez., 14:32", "16/12/25, 14:32". */
export function quandoCompleto(iso: string, agora: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(d);
  const dias = diasAtras(d, agora);
  if (dias <= 1) return `${dias <= 0 ? "hoje" : "ontem"}, ${hora}`;
  const mesmoAno = diaBr(d).slice(0, 4) === diaBr(agora).slice(0, 4);
  const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, ...(mesmoAno ? { day: "numeric", month: "short" } : { day: "2-digit", month: "2-digit", year: "2-digit" }) }).format(d);
  return `${dia}, ${hora}`;
}

export function tamanhoLegivel(bytes: number | null | undefined): string {
  if (!bytes || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

/** Anexos de um envio: a Vercel recusa pedido acima de 4,5 MB, e o texto e os campos também contam. */
export const LIMITE_ANEXOS = 4_000_000;
export const MAXIMO_DE_ANEXOS = 10;

export const ehImagem = (nome: string | null | undefined) => /\.(jpe?g|png|gif|webp|avif)$/i.test(nome ?? "");

const EMAIL_OK = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:.]{2,}$/;

/** "ana@x.com, bruno@y.com" → lista sem repetição; devolve também o que não parece endereço. */
export function lerDestinatarios(texto: string): { certos: string[]; errados: string[] } {
  const certos: string[] = [];
  const errados: string[] = [];
  for (const parte of texto.split(/[,;\n]+/)) {
    const p = parte.trim();
    if (!p) continue;
    const { email } = lerEndereco(p);
    if (!EMAIL_OK.test(email)) errados.push(p);
    else if (!certos.includes(email)) certos.push(email);
  }
  return { certos, errados };
}

/** Assunto numa linha só, no limite da Resend (2000) e sem caracteres de controle. */
export const limparAssunto = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Quebra o texto em pedaços comuns e links (http, https e www), para virar <a> no e-mail e na tela. */
export function pedacosComLinks(texto: string): { texto: string; href?: string }[] {
  const partes: { texto: string; href?: string }[] = [];
  const re = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
  let fim = 0;
  for (const m of texto.matchAll(re)) {
    // pontuação no fim da frase não faz parte do endereço
    const url = m[0].replace(/[.,;:!?)\]]+$/, "");
    if (m.index > fim) partes.push({ texto: texto.slice(fim, m.index) });
    partes.push({ texto: url, href: /^www\./i.test(url) ? `https://${url}` : url });
    fim = m.index + url.length;
  }
  if (fim < texto.length) partes.push({ texto: texto.slice(fim) });
  return partes;
}

const linhaHtml = (s: string) =>
  pedacosComLinks(s)
    .map((p) => (p.href ? `<a href="${esc(p.href)}" style="color:#1f3d9c">${esc(p.texto)}</a>` : esc(p.texto)))
    .join("")
    .replace(/\n/g, "<br>");

/**
 * O que sai para o cliente: e-mail de pessoa para pessoa (sem moldura de propaganda, que cai mais em Promoções), com a
 * assinatura da caixa embaixo. O texto é escapado: nada do que se digita vira código.
 */
export function montarCorpo(texto: string, assinatura: string): { html: string; text: string } {
  const corpo = texto.replace(/\r\n?/g, "\n").trim();
  const ass = assinatura.replace(/\r\n?/g, "\n").trim();
  const paragrafos = corpo
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px">${linhaHtml(p)}</p>`)
    .join("");
  const rodape = ass
    ? `<div style="margin-top:28px;padding-top:14px;border-top:1px solid #e5e5e5;font-size:13px;line-height:1.5;color:#777">${assinaturaHtml(ass)}</div>`
    : "";
  return {
    html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6">${paragrafos}${rodape}</div>`,
    text: ass ? `${corpo}\n\n-- \n${ass}` : corpo,
  };
}

/** A primeira linha da assinatura fica em destaque (nome); as outras, discretas. "lentoclub.com.br" sozinho numa linha vira link. */
function assinaturaHtml(ass: string): string {
  const [nome, ...resto] = ass.split("\n");
  const site = /^(?:[a-z0-9-]+\.)+(?:com|net|org|club|br)(?:\.br)?$/i;
  const linhas = resto.map((l) => {
    const t = l.trim();
    return site.test(t) ? `<a href="https://${esc(t.toLowerCase())}" style="color:#777">${esc(t)}</a>` : linhaHtml(t);
  });
  return [`<strong style="color:#333">${esc(nome.trim())}</strong>`, ...linhas].join("<br>");
}

export const ASSINATURA_PADRAO = "LENTO Social Club\nlentoclub.com.br";

/**
 * Separa o que a pessoa escreveu do texto antigo que o programa dela colou embaixo ("Em 25 de dez… escreveu:", linhas com ">").
 * Só para e-mail em texto puro; o de HTML é tratado na tela.
 */
export function separarCitacao(texto: string): { novo: string; citado: string } {
  const linhas = texto.replace(/\r\n?/g, "\n").split("\n");
  const abre = /^\s*(em|on)\b.{6,200}\b(escreveu|wrote)\s*:\s*$/i;
  const divisor = /^\s*-{2,}\s*(mensagem original|original message|mensagem encaminhada|forwarded message)\s*-{2,}/i;
  let corte = -1;
  for (let i = 0; i < linhas.length; i++) {
    const junta = `${linhas[i]} ${linhas[i + 1] ?? ""}`;
    if (divisor.test(linhas[i]) || abre.test(linhas[i]) || (/^\s*(em|on)\b/i.test(linhas[i]) && abre.test(junta))) {
      corte = i;
      break;
    }
    if (/^\s*>/.test(linhas[i]) && linhas.slice(i).every((l) => !l.trim() || /^\s*>/.test(l))) {
      corte = i;
      break;
    }
  }
  if (corte <= 0) return { novo: texto.trim(), citado: "" };
  const novo = linhas.slice(0, corte).join("\n").trim();
  return novo ? { novo, citado: linhas.slice(corte).join("\n").trim() } : { novo: texto.trim(), citado: "" };
}

const ENTIDADES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", hellip: "…", ndash: "–", mdash: "—", ldquo: "“", rdquo: "”", rsquo: "’", ccedil: "ç", atilde: "ã", otilde: "õ", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", acirc: "â", ecirc: "ê", ocirc: "ô", agrave: "à" };

function entidade(tudo: string, nome: string): string {
  const n = /^#x?[0-9a-f]+$/i.test(nome) ? Number.parseInt(nome.slice(/^#x/i.test(nome) ? 2 : 1), /^#x/i.test(nome) ? 16 : 10) : Number.NaN;
  if (n > 0 && n <= 0x10ffff) return String.fromCodePoint(n);
  return Object.hasOwn(ENTIDADES, nome) ? ENTIDADES[nome] : " ";
}

/** Começo da mensagem em uma linha, para a conversa recolhida e para a citação na hora de responder. */
export function resumoDaMensagem(m: { texto: string | null; html: string | null }, limite = 140): string {
  const bruto = m.texto?.trim()
    ? separarCitacao(m.texto).novo
    : (m.html ?? "")
        .slice(0, 80_000)
        .replace(/<(style|script|head|title)\b[\s\S]*?<\/\1>/gi, " ")
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<[^>]*>/g, " ")
        .replace(/&(#?\w+);/g, entidade);
  // espaços e os caracteres invisíveis que os e-mails de propaganda usam para encher a prévia
  const limpo = bruto.replace(/[\s\u00ad\u034f\u200b-\u200f\u2007\ufeff]+/g, " ").trim();
  return limpo.length > limite ? `${limpo.slice(0, limite).trimEnd()}…` : limpo;
}

/** Quem recebe se a resposta for "a todos": todo mundo da mensagem, menos a própria caixa. */
export function todosDaMensagem(m: { responderPara: readonly Pessoa[]; para: readonly Pessoa[]; cc: readonly Pessoa[] }, caixaEmail: string): Pessoa[] {
  const vistos = new Set([caixaEmail.toLowerCase()]);
  return [...m.responderPara, ...m.para, ...m.cc].filter((p) => p.email && !vistos.has(p.email) && vistos.add(p.email));
}

/** Junta um texto pronto (link de pagamento, rastreio…) ao que já foi escrito, sem repetir. */
export function juntarTexto(escrito: string, novo: string): string {
  if (escrito.includes(novo)) return escrito;
  return escrito.trim() ? `${escrito.trimEnd()}\n\n${novo}` : novo;
}

/** "Re:" uma vez só. */
export const assuntoDeResposta = (assunto: string | null) => (assunto && /^\s*re\s*:/i.test(assunto) ? assunto : `Re: ${assunto || "(sem assunto)"}`);

const DATA_URI_GRANDE = /(["'(])data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]{400000,}(["')])/gi;
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/**
 * Fotos coladas no corpo chegam inteiras dentro do HTML. A Vercel não entrega resposta acima de 4,5 MB, então as enormes saem
 * do texto (continuam na lista de anexos, em tamanho original).
 */
export function tirarFotosGigantes(html: string, limite = 2_500_000): { html: string; tirou: boolean } {
  const limpo = html.replace(DATA_URI_GRANDE, `$1${PIXEL}$2`);
  if (limpo.length <= limite) return { html: limpo, tirou: limpo !== html };
  return { html: limpo.replace(/(["'(])data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]{2000,}(["')])/gi, `$1${PIXEL}$2`).slice(0, limite), tirou: true };
}
