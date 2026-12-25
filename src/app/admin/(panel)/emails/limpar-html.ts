import DOMPurify from "dompurify";

/**
 * E-mail recebido é texto de estranho: aqui ele perde tudo o que poderia agir (código, formulário, moldura, redirecionamento)
 * antes de ser desenhado. São três travas, uma cobrindo a outra:
 *   1. a limpeza deste arquivo;
 *   2. a política de conteúdo dentro do próprio documento (`CSP`): nenhum script, nenhum formulário, nenhum arquivo de fora;
 *   3. o quadro isolado que desenha o documento (`sandbox` sem allow-scripts, em corpo.tsx).
 * Só roda no navegador (a limpeza precisa do leitor de HTML dele).
 */
const FORA = [
  "script", "iframe", "frame", "frameset", "object", "embed", "applet", "form", "input", "button", "textarea", "select", "option", "dialog",
  "link", "meta", "base", "audio", "video", "source", "track", "picture", "svg", "math", "canvas", "template", "noscript", "marquee", "portal",
];

/** O padrão do DOMPurify sem os protocolos que e-mail não precisa. O final deixa passar valores comuns ("600", "center", "#fff"). */
const VALORES = /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i;

const PIXEL_NOSSO = /^https:\/\/(?:www\.)?lentoclub\.com\.br\//i;

/** Onde os programas de e-mail colam a conversa antiga. */
const CITACAO = '.gmail_quote, blockquote[type="cite"], .yahoo_quoted, .moz-cite-prefix, #divRplyFwdMsg, #appendonsend, #mail-editor-reference-message-container';
const CITACAO_ATE_O_FIM = ".moz-cite-prefix, #divRplyFwdMsg, #appendonsend, #mail-editor-reference-message-container";

const ESTILO = `
html,body{margin:0!important;padding:0!important;height:auto!important;min-height:0!important}
html{overflow-x:auto;overflow-y:hidden}
body{font:15px/1.6 "Inter Variable",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#262626;overflow-wrap:break-word;-webkit-text-size-adjust:100%}
a{color:#1f3d9c}
img{max-width:100%;height:auto}
pre{white-space:pre-wrap}
blockquote{margin:0 0 0 2px;padding-left:12px;border-left:2px solid #e5e5e5;color:#666}
.lento-foto{display:inline-block;box-sizing:border-box;max-width:100%;overflow:hidden;border-radius:6px;background:#f1f1f1;color:#8a8a8a;font:12px/1.4 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif;text-align:left;text-decoration:none;padding:8px 10px;vertical-align:middle}
details.lento-citado{margin-top:14px;color:#666}
details.lento-citado>summary{display:inline-block;cursor:pointer;list-style:none;border-radius:99px;background:#efefef;color:#555;font:700 12px/1 Helvetica,Arial,sans-serif;letter-spacing:1px;padding:5px 11px 7px;margin-bottom:10px;user-select:none}
details.lento-citado>summary::-webkit-details-marker{display:none}
@media (max-width:560px){table,div,p,h1,h2,h3,ul,ol,center,section{max-width:100%!important}}
`;

const csp = (comImagens: boolean) =>
  `default-src 'none'; style-src 'unsafe-inline'; img-src data: https://lentoclub.com.br${comImagens ? " https:" : ""}; form-action 'none'; base-uri 'none'`;

export type HtmlPronto = {
  /** Documento completo para o `srcdoc` do quadro isolado. */
  documento: string;
  /** Há imagem de fora escondida (quem manda propaganda usa imagem para saber quando e onde o e-mail foi aberto). */
  imagensEscondidas: boolean;
  /** Sobrou algo para ver depois da limpeza. */
  temConteudo: boolean;
};

const px = (v: string | null) => (v && /^\s*\d+(?:px)?\s*$/.test(v) ? Number.parseInt(v, 10) : null);

export function prepararHtml(html: string, comImagens: boolean): HtmlPronto | null {
  if (typeof window === "undefined" || !DOMPurify.isSupported) return null;
  const limpo = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    FORBID_TAGS: FORA,
    FORBID_ATTR: ["srcset", "sizes", "ping", "action", "formaction", "autofocus", "contenteditable", "popover", "popovertarget", "tabindex", "accesskey"],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: VALORES,
  });
  // Documento sem janela: mexer nele não carrega imagem nem roda nada
  const doc = new DOMParser().parseFromString(limpo, "text/html");

  for (const a of doc.querySelectorAll("a, area")) {
    if (a.hasAttribute("href") && !/^\s*(?:https?:|mailto:|tel:)/i.test(a.getAttribute("href")!)) a.removeAttribute("href");
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
  }

  let escondidas = false;
  for (const img of doc.querySelectorAll("img")) {
    const src = (img.getAttribute("src") ?? "").trim().replace(/^http:/i, "https:");
    if (/^data:image\//i.test(src) || PIXEL_NOSSO.test(src)) continue;
    const [largura, altura] = [px(img.getAttribute("width")), px(img.getAttribute("height"))];
    // ponto invisível de rastreio: some sempre, mesmo com as imagens liberadas
    if (!/^https:\/\//i.test(src) || (largura !== null && largura <= 2) || (altura !== null && altura <= 2)) {
      img.remove();
      continue;
    }
    if (comImagens) {
      img.setAttribute("src", src);
      continue;
    }
    escondidas = true;
    const alt = (img.getAttribute("alt") ?? "").trim();
    const lugar = doc.createElement("span");
    lugar.className = "lento-foto";
    lugar.textContent = alt.slice(0, 120);
    if (largura) lugar.style.width = `${largura}px`;
    if (altura) lugar.style.height = `${Math.min(altura, 220)}px`;
    if (alt || largura || altura) img.replaceWith(lugar);
    else img.remove();
  }
  // fundo e folha de estilo também buscam arquivo de fora
  const limparCss = (css: string) =>
    css.replace(/@import[^;]*;?/gi, "").replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (tudo, _aspas, endereco: string) => {
      if (/^data:image\//i.test(endereco)) return tudo;
      const seguro = endereco.trim().replace(/^http:/i, "https:");
      if (comImagens && /^https:\/\/[^"'()\s\\]+$/i.test(seguro)) return `url("${seguro}")`;
      escondidas ||= !comImagens;
      return "none";
    });
  for (const s of doc.querySelectorAll("style")) s.textContent = limparCss(s.textContent ?? "");
  for (const el of doc.querySelectorAll("[style]")) el.setAttribute("style", limparCss(el.getAttribute("style")!));
  for (const el of doc.querySelectorAll("[background]")) {
    if (comImagens) el.setAttribute("background", el.getAttribute("background")!.trim().replace(/^http:/i, "https:"));
    else {
      escondidas = true;
      el.removeAttribute("background");
    }
  }

  recolherCitacao(doc);
  const temConteudo = Boolean(doc.body.textContent?.trim() || doc.body.querySelector("img, .lento-foto"));
  const cabeca = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp(comImagens)}"><meta name="referrer" content="no-referrer"><style>${ESTILO}</style>`;
  return {
    documento: `<!doctype html><html><head>${cabeca}${doc.head.innerHTML}</head>${doc.body.outerHTML}</html>`,
    imagensEscondidas: escondidas,
    temConteudo,
  };
}

/** A conversa antiga colada embaixo fica atrás de um "•••": as mensagens anteriores já aparecem na própria tela. */
function recolherCitacao(doc: Document) {
  const q = doc.body.querySelector(CITACAO);
  if (!q) return;
  const antes = doc.createRange();
  antes.setStart(doc.body, 0);
  antes.setEndBefore(q);
  // mensagem que é só citação (encaminhada) aparece inteira
  if (!antes.toString().trim()) return;
  const levar: ChildNode[] = [q];
  if (q.matches(CITACAO_ATE_O_FIM)) for (let n = q.nextSibling; n; n = n.nextSibling) levar.push(n);
  const caixa = doc.createElement("details");
  caixa.className = "lento-citado";
  const botao = doc.createElement("summary");
  botao.textContent = "•••";
  botao.title = "Mostrar a conversa anterior";
  // linhas em branco entre o texto e a citação viram um buraco no meio da mensagem
  for (let n = q.previousSibling; n && emBranco(n); n = q.previousSibling) n.remove();
  q.before(caixa);
  caixa.append(botao, ...levar);
}

const COM_FIGURA = "img, table, hr, .lento-foto";
const emBranco = (n: ChildNode) => {
  if (n.textContent?.trim()) return false;
  const el = n.nodeType === Node.ELEMENT_NODE ? (n as Element) : null;
  return !el || !(el.matches(COM_FIGURA) || el.querySelector(COM_FIGURA));
};
