// Resend de mentira, só para testar a caixa de e-mail do painel no computador: nenhum e-mail sai de verdade e as pessoas são inventadas.
//
// Uso:
//   node scripts/mock-resend.mjs [porta]          (padrão 4020)
// e, ao subir a loja (next dev), aponte para ele:
//   RESEND_INBOX_KEY=re_falsa RESEND_API_URL=http://localhost:4020 npm run dev
// (RESEND_API_URL só vale fora da produção da Vercel. RESEND_API_KEY fica vazia: os e-mails da loja continuam só no log.)
//
// Responde às mesmas rotas que a loja usa: caixas, conversas, busca, mensagens, responder, encaminhar, rascunho + envio, anexos e
// autenticação do remetente. Controle (só para o teste):
//   POST /__cenario?nome=X   normal | so-envio | chave-invalida | vazia | espera (429 nas próximas 2) | cota | fora (500) | lenta
//   GET  /__log              tudo que foi "enviado", em ordem (JSON)
//   GET  /__estado           pasta e lida de cada conversa
//   POST /__limpar           volta tudo ao começo
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? process.env.PORT ?? 4020);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const CONTATO = uuid(1);
const ADMIN = uuid(2);

let cenario = "normal";
let esperas = 0;
let contador = 5000;
/** @type {{ tipo: string, caixa: string, idem: string | null, corpo: any, em: string }[]} */
let log = [];
let idempotencia = new Map();
let caixas, conversas, rascunhos;

const ha = (min) => new Date(Date.now() - min * 60_000).toISOString();
const H = 60;
const D = 24 * 60;
const ANA = "Ana Souza <ana.souza@exemplo.com.br>";
const BRUNO = "Bruno Lima <bruno.lima@exemplo.com.br>";
const CARLA = "Carla Mendes <carla.mendes@exemplo.com.br>";
const LOJA = "contato@lentoclub.com.br";
const gmail = (t) => `<div dir="ltr">${t}</div>`;
const citado = (quem, t) =>
  `<br><div class="gmail_quote"><div dir="ltr" class="gmail_attr">Em qui., 24 de dez. de 2026 às 10:12, ${quem} escreveu:<br></div><blockquote class="gmail_quote" style="margin:0 0 0 .8ex;border-left:1px #ccc solid;padding-left:1ex">${t}</blockquote></div>`;

// Foto pequena de verdade (retângulo) para a miniatura do anexo
const FOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="#d9cfbd"/><rect x="210" y="250" width="480" height="640" rx="36" fill="#1d1d1f"/><text x="450" y="600" font-family="Helvetica" font-size="78" font-weight="800" fill="#f1e9d8" text-anchor="middle">LENTO</text></svg>`;

const PROPAGANDA = `<!doctype html><html><head><style>@import url("http://rastreador.exemplo/estilo.css"); .cta{background:#0a7;color:#fff;padding:14px 26px;border-radius:6px;text-decoration:none;display:inline-block}</style></head>
<body bgcolor="#f3f3f3" style="margin:0"><table width="640" align="center" cellpadding="0" cellspacing="0" style="width:640px;background:#ffffff"><tr><td><img src="https://imagens.exemplo.com/capa.jpg" width="640" height="260" alt="Capa da edição"></td></tr>
<tr><td style="padding:32px;font-family:Georgia,serif;font-size:18px;line-height:1.6"><h1 style="margin:0 0 12px;font-size:30px">Dez marcas pequenas para ver em 2027</h1><p>Uma seleção de quem faz roupa com história, do Recife a Porto Alegre.</p><p><a class="cta" href="https://revista.exemplo.com/marcas?utm=1">Ler a matéria</a></p></td></tr></table><img src="https://rastreador.exemplo/p.gif" width="1" height="1"></body></html>`;

const MALICIOSO = `<html><head><meta http-equiv="refresh" content="0;url=https://golpe.exemplo"><base href="https://golpe.exemplo/"><link rel="stylesheet" href="https://golpe.exemplo/a.css"><script>window.top.INVADIDO=1</script></head>
<body onload="window.top.INVADIDO=2"><h2>Sua conta será bloqueada</h2><img src=x onerror="window.top.INVADIDO=3"><svg onload="window.top.INVADIDO=4"><script>window.top.INVADIDO=5</script></svg>
<form action="https://golpe.exemplo/senha"><input name="senha" placeholder="Sua senha"><button>Confirmar</button></form><iframe src="https://golpe.exemplo"></iframe>
<p><a id="js" href="javascript:window.top.INVADIDO=6">Clique para confirmar</a> ou <a id="ok" href="https://golpe.exemplo/entrar">entre aqui</a></p><div style="position:fixed;inset:0;background:url(https://golpe.exemplo/fundo.png)">fundo</div></body></html>`;

let nMsg = 100;
const msg = (de, para, min, o = {}) => ({
  id: uuid(nMsg++),
  direction: o.minha ? "outbound" : "inbound",
  from: de,
  to: [para],
  cc: o.cc ?? [],
  bcc: [],
  reply_to: o.reply_to ?? [],
  subject: o.assunto ?? null,
  message_id: `<${nMsg}@exemplo>`,
  html: o.html ?? null,
  text: o.text ?? null,
  attachments: o.anexos ?? [],
  read: o.lida ?? true,
  received_at: ha(min),
  _auth: o.auth === undefined ? { spf: "pass", dkim: "pass", dmarc: "pass" } : o.auth,
});

function comecar() {
  cenario = "normal";
  esperas = 0;
  contador = 5000;
  log = [];
  idempotencia = new Map();
  rascunhos = new Map();
  nMsg = 100;
  caixas = [
    { id: CONTATO, name: "contato", email_address: LOJA, from_name: null },
    { id: ADMIN, name: "marina", email_address: "marina@lentoclub.com.br", from_name: null },
  ];
  const c = (n, caixa, folder, assunto, mensagens) => ({ id: uuid(n), caixa, folder, subject: assunto, mensagens });
  conversas = [
    c(11, CONTATO, "inbox", "Dúvida sobre o tamanho", [
      msg(ANA, LOJA, 18, {
        lida: false,
        html: gmail("Oi! Tudo bem?<br><br>Adorei a camiseta da Tartaruga, mas fiquei na dúvida entre a M e a G. Tenho 1,74 m e uso M normalmente, só que gosto mais soltinha.<br><br>Qual tu me indica? 🐢<br><br>Obrigada!<br>Ana"),
        text: "Oi! Tudo bem?",
      }),
    ]),
    c(12, CONTATO, "inbox", "Re: Seu pedido #9020 está te esperando ✦ LENTO", [
      msg(BRUNO, LOJA, 2 * H + 7, {
        lida: false,
        text: "Opa, boa tarde. Fui pagar o Pix agora e deu que o código venceu.\nComo faço pra pagar? Ainda quero as duas.\n\nBruno\n\nEm qui., 24 de dez. de 2026 às 09:40, LENTO <pedidos@lentoclub.com.br> escreveu:\n> Seu pedido está te esperando, Bruno.\n> O pedido #9020 foi criado, mas o pagamento ainda não caiu.",
      }),
    ]),
    c(13, CONTATO, "inbox", "Quando chega minha camiseta?", [
      msg(CARLA, LOJA, D + 5 * H, { html: gmail("Oi, comprei a Cooper pro meu namorado e queria saber se chega antes do dia 30 🙏"), text: "Oi" }),
      msg(`LENTO <${LOJA}>`, "carla.mendes@exemplo.com.br", D + 4 * H, {
        minha: true,
        html: `<div style="font-size:15px;line-height:1.6"><p>Oi, Carla! Chega sim: a previsão da transportadora é 29/12.</p><p>Rastreio do pedido #9019: LT123456789BR</p></div>`,
        text: "Oi, Carla!",
      }),
      msg(CARLA, LOJA, D + 1 * H, {
        html: gmail("Chegou hoje! Olha como ficou 😍 Amei demais, já quero a próxima.") + citado("LENTO &lt;contato@lentoclub.com.br&gt;", "Oi, Carla! Chega sim: a previsão da transportadora é 29/12."),
        text: "Chegou hoje!",
        anexos: [{ id: uuid(901), filename: "foto-da-carla.svg.png", size: 412_330 }],
      }),
    ]),
    c(14, CONTATO, "inbox", "Seu código é 000000", [
      msg("Pagamentos Exemplo <nao-responder@pagamentos.exemplo.com>", LOJA, 5 * H, { lida: false, html: "<p>Use o código <b>000000</b> para confirmar seu e-mail. Não passe para ninguém.</p>" }),
    ]),
    c(15, CONTATO, "inbox", "⚠️ Configurações da loja alteradas (1 campo)", [
      msg("LENTO <pedidos@lentoclub.com.br>", LOJA, 2 * D, { html: `<div style="font-family:Arial"><h1 style="font-size:20px">Configurações da loja alteradas</h1><p>Frete grátis: de R$ 299 para todo o Brasil.</p></div>` }),
    ]),
    c(16, CONTATO, "inbox", "Dez marcas pequenas para ver em 2027", [msg("Revista Exemplo <newsletter@revista.exemplo.com>", LOJA, 4 * D, { html: PROPAGANDA })]),
    c(17, CONTATO, "inbox", "Sua página será desativada em 24 horas", [
      msg("Suporte de Anúncios <aviso@ajuda-paginas.exemplo>", LOJA, 9 * D, { html: MALICIOSO, auth: { spf: "fail", dkim: "gray", dmarc: "fail" } }),
    ]),
    c(18, CONTATO, "sent", "Sua ecobag de brinde", [
      msg(`LENTO <${LOJA}>`, "diego.alves@exemplo.com.br", 3 * D, { minha: true, html: "<p>Oi, Diego! A ecobag vai junto com as três camisetas.</p>", text: "Oi, Diego!" }),
    ]),
    c(19, CONTATO, "archive", "Troca de tamanho", [msg("Edu Ramos <edu.ramos@exemplo.com.br>", LOJA, 20 * D, { text: "Quero trocar a G por uma M, pode ser?\nObrigado!" })]),
    c(20, CONTATO, "spam", "Ganhe 10 mil seguidores hoje", [msg("Growth Team <promo@seguidores.exemplo>", LOJA, 6 * D, { html: "<p>Boost now!</p>", auth: { spf: "gray", dkim: "gray", dmarc: "gray" } })]),
    c(31, ADMIN, "inbox", "Proposta de parceria: lookbook de verão", [
      msg("Paula Rocha <paula@estudio.exemplo.com>", "marina@lentoclub.com.br", 55, {
        lida: false,
        cc: ["Rafa Lima <rafa@estudio.exemplo.com>"],
        html: gmail("Oi, Marina!<br><br>Sou fotógrafa em Florianópolis e acompanho a LENTO. Queria propor um lookbook de verão com três peças, em troca de roupa.<br><br>Mandei a proposta em anexo. Topa conversar?<br><br>Beijo,<br>Paula"),
        anexos: [{ id: uuid(902), filename: "proposta-lookbook.pdf", size: 1_843_200 }, { id: uuid(903), filename: "referencias.zip", size: 9_120_000 }],
      }),
    ]),
    c(32, ADMIN, "inbox", "Novo acesso à sua conta", [msg("Contas Exemplo <no-reply@contas.exemplo.com>", "marina@lentoclub.com.br", D + 9 * H, { html: "<p>Detectamos um novo acesso em um iPhone.</p>" })]),
  ];
  // bastante conversa antiga, para a rolagem e o "ver mais"
  const nomes = ["Fábio Nunes", "Gabi Torres", "Hugo Pires", "Isa Prado", "João Vidal", "Kátia Melo", "Léo Brito", "Mari Dias", "Nando Reis Silva", "Olívia Cruz"];
  const assuntos = ["Vocês têm loja física?", "Troca de cor", "Nota fiscal do pedido", "Quando volta a Caipirinha Club?", "Tamanho XGG", "Parceria", "Cupom não entrou", "Prazo para o Recife", "Lavagem da estampa", "Obrigado!"];
  for (let i = 0; i < 34; i++) {
    const nome = nomes[i % 10];
    const email = `${nome.toLowerCase().normalize("NFD").replace(/[^a-z ]/g, "").replace(/ /g, ".")}${i > 9 ? i : ""}@exemplo.com.br`;
    conversas.push(c(200 + i, CONTATO, "inbox", assuntos[(i * 3) % 10], [msg(`${nome} <${email}>`, LOJA, (12 + i * 1.6) * D, { text: `Mensagem de teste número ${i + 1}.` })]));
  }
}
comecar();

const ultima = (t) => t.mensagens[t.mensagens.length - 1];
const paraLista = (t) => {
  const u = ultima(t);
  return {
    id: t.id,
    subject: t.subject,
    from: u.from,
    to: u.to,
    cc: u.cc,
    bcc: u.bcc,
    labels: [],
    email_count: t.mensagens.length,
    has_attachment: t.mensagens.some((m) => m.attachments.length > 0),
    has_draft: false,
    read: t.mensagens.every((m) => m.read),
    received_at: u.received_at,
    folder: t.folder,
  };
};
const publica = (m) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== "_auth"));
const paraCaixa = (cx) => ({
  ...cx,
  unread: conversas.filter((t) => t.caixa === cx.id && t.folder === "inbox" && t.mensagens.some((m) => !m.read)).length,
  last_received: null,
  created_at: ha(30 * D),
  updated_at: ha(D),
});

function lerCorpo(req) {
  return new Promise((resolve) => {
    const partes = [];
    req.on("data", (c) => partes.push(c));
    req.on("end", () => {
      try {
        resolve(partes.length ? JSON.parse(Buffer.concat(partes).toString("utf8")) : null);
      } catch {
        resolve(null);
      }
    });
  });
}

const json = (res, status, obj, extra = {}) => {
  res.writeHead(status, { "content-type": "application/json", ...extra });
  res.end(JSON.stringify(obj));
};
const erro = (res, status, name, message, extra) => json(res, status, { statusCode: status, name, message }, extra);
/** No registro, o anexo vira nome + tamanho (o conteúdo em base64 só atrapalha a leitura). */
const semConteudo = (corpo) => (corpo?.attachments ? { ...corpo, attachments: corpo.attachments.map((a) => ({ ...a, content: `${Buffer.from(a.content ?? "", "base64").length} bytes` })) } : corpo);

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  const p = url.pathname;
  const partes = p.split("/").filter(Boolean);

  // --- controle do teste e arquivos
  if (p === "/__cenario") {
    cenario = url.searchParams.get("nome") ?? "normal";
    esperas = cenario === "espera" ? 2 : 0;
    return json(res, 200, { cenario });
  }
  if (p === "/__log") return json(res, 200, log);
  if (p === "/__estado") return json(res, 200, conversas.map((t) => ({ id: t.id, assunto: t.subject, folder: t.folder, read: t.mensagens.every((m) => m.read), mensagens: t.mensagens.length })));
  if (p === "/__limpar") {
    comecar();
    return json(res, 200, { ok: true });
  }
  if (partes[0] === "arquivo") {
    const foto = partes[1] === uuid(901);
    res.writeHead(200, { "content-type": foto ? "image/svg+xml" : "application/octet-stream", "content-disposition": foto ? "inline" : `attachment; filename="${partes[1]}.bin"` });
    return res.end(foto ? FOTO : "arquivo de teste");
  }

  // --- as mesmas recusas da Resend
  if (!req.headers["user-agent"]) return erro(res, 403, "validation_error", "Missing User-Agent");
  if (!/^Bearer re_/.test(req.headers.authorization ?? "")) return erro(res, 401, "missing_api_key", "Missing API Key");
  if (cenario === "fora") return erro(res, 500, "application_error", "falha simulada");
  if (cenario === "chave-invalida") return erro(res, 400, "validation_error", "API key is invalid");
  if (esperas > 0) {
    esperas--;
    return erro(res, 429, "rate_limit_exceeded", "Too many requests", { "retry-after": "1" });
  }
  if (cenario === "lenta") await new Promise((r) => setTimeout(r, 2500));
  const envio = req.method === "POST" && /(\/reply|\/drafts|\/send)$/.test(p);
  if (cenario === "so-envio" && !envio) return erro(res, 401, "restricted_api_key", "This API key is restricted to only send emails.");
  if (cenario === "cota" && req.method === "POST") return erro(res, 429, "daily_quota_exceeded", "You have exceeded your daily email sending quota.");

  const corpo = req.method === "GET" ? null : await lerCorpo(req);
  const idem = req.headers["idempotency-key"] ?? null;
  const chaveIdem = idem ? `${req.method} ${p} ${idem}` : null;
  if (chaveIdem && idempotencia.has(chaveIdem)) {
    const g = idempotencia.get(chaveIdem);
    if (g.corpo !== JSON.stringify(corpo)) return erro(res, 409, "invalid_idempotent_request", "This idempotency key has been used with another body");
    return json(res, 200, g.resposta, { "idempotent-replayed": "true" });
  }
  const feito = (status, resposta) => {
    if (chaveIdem) idempotencia.set(chaveIdem, { corpo: JSON.stringify(corpo), resposta });
    return json(res, status, resposta, { "x-resend-daily-quota": String(log.length + 7) });
  };

  // --- e-mail recebido (autenticação) e anexos
  if (partes[0] === "emails") {
    const recebido = partes[1] === "receiving";
    const [emailId, , anexoId] = partes.slice(recebido ? 2 : 1);
    const m = conversas.flatMap((t) => t.mensagens).find((x) => x.id === emailId && (x.direction === "inbound") === recebido);
    if (!m) return erro(res, 404, "not_found", "Email not found");
    if (!anexoId) return json(res, 200, { object: "email", id: m.id, from: m.from, authentication: m._auth });
    const a = m.attachments.find((x) => x.id === anexoId);
    if (!a) return erro(res, 404, "not_found", "Attachment not found");
    return json(res, 200, { object: "attachment", ...a, content_type: "application/octet-stream", content_disposition: "attachment", download_url: `http://localhost:${port}/arquivo/${a.id}?assinatura=teste`, expires_at: ha(-60) });
  }

  if (partes[0] !== "inboxes") return erro(res, 404, "not_found", "The requested endpoint does not exist");
  if (partes.length === 1) return json(res, 200, { object: "list", has_more: false, data: caixas.map(paraCaixa) }, { "x-resend-daily-quota": String(log.length + 7) });
  const cx = caixas.find((c) => c.id === partes[1] || c.email_address === decodeURIComponent(partes[1]));
  if (!cx) return erro(res, 404, "not_found", "Inbox not found");
  if (partes.length === 2) {
    if (req.method === "PATCH") {
      if (/[:<>\r\n]/.test(corpo.from_name ?? "")) return erro(res, 400, "validation_error", "Invalid from_name");
      if ("from_name" in corpo) cx.from_name = corpo.from_name || null;
      log.push({ tipo: "ajustes", caixa: cx.email_address, idem, corpo, em: new Date().toISOString() });
    }
    return json(res, 200, paraCaixa(cx));
  }

  // --- rascunho e envio (mensagem nova)
  if (partes[2] === "drafts") {
    if (req.method === "POST" && partes.length === 3) {
      const id = uuid(contador++);
      rascunhos.set(id, corpo);
      return feito(201, { object: "inbox_draft", id });
    }
    const r = rascunhos.get(partes[3]);
    if (!r) return erro(res, 404, "not_found", "Draft not found");
    if (req.method === "DELETE") {
      rascunhos.delete(partes[3]);
      return json(res, 200, { object: "inbox_draft", id: partes[3], deleted: true });
    }
    if (partes[4] === "send") {
      if (r.enviado) return erro(res, 409, "validation_error", "Draft was already sent");
      if (r.to.some((e) => /@recusado\./.test(e))) return erro(res, 422, "validation_error", "Invalid `to` field");
      r.enviado = true;
      const m = msg(`${cx.from_name ? `${cx.from_name} <${cx.email_address}>` : cx.email_address}`, r.to[0], 0, { minha: true, html: r.html, text: r.text, anexos: (r.attachments ?? []).map((a, i) => ({ id: uuid(contador + 100 + i), filename: a.filename, size: Buffer.from(a.content, "base64").length })) });
      m.to = r.to;
      conversas.unshift({ id: uuid(contador++), caixa: cx.id, folder: "sent", subject: r.subject, mensagens: [m] });
      log.push({ tipo: "nova", caixa: cx.email_address, idem, corpo: semConteudo(r), em: new Date().toISOString() });
      return feito(200, { id: m.id });
    }
  }

  if (partes[2] !== "threads") return erro(res, 404, "not_found", "not found");
  const lista = conversas.filter((t) => t.caixa === cx.id && cenario !== "vazia");
  if (partes.length === 3 || partes[3] === "search") {
    const pastas = (url.searchParams.get("folders") ?? "inbox").split(",");
    const lida = url.searchParams.get("read");
    const palavras = (url.searchParams.get("query") ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    let achadas = lista.filter((t) => pastas.includes(t.folder));
    if (lida) achadas = achadas.filter((t) => String(t.mensagens.every((m) => m.read)) === lida);
    if (palavras.length) {
      achadas = achadas.filter((t) => t.mensagens.some((m) => palavras.every((w) => `${t.subject} ${m.from} ${m.to} ${m.text} ${m.html}`.toLowerCase().includes(w))));
    }
    achadas.sort((a, b) => ultima(b).received_at.localeCompare(ultima(a).received_at));
    const depois = url.searchParams.get("after");
    const ini = depois ? achadas.findIndex((t) => t.id === depois) + 1 : 0;
    const limite = Number(url.searchParams.get("limit") ?? 20);
    return json(res, 200, { object: "list", has_more: achadas.length > ini + limite, data: achadas.slice(ini, ini + limite).map(paraLista) });
  }
  const t = lista.find((x) => x.id === partes[3]);
  if (!t) return erro(res, 404, "not_found", "Thread not found");
  if (partes.length === 4) {
    if (req.method === "PATCH") {
      if (typeof corpo.read === "boolean") t.mensagens.forEach((m) => (m.read = corpo.read));
      if (corpo.folder) t.folder = corpo.folder;
    }
    return json(res, 200, paraLista(t));
  }
  if (partes.length === 5) return json(res, 200, { object: "list", has_more: false, data: t.mensagens.map(publica) });
  const alvo = t.mensagens.find((m) => m.id === partes[5]);
  if (!alvo) return erro(res, 404, "not_found", "Email not found");
  if (partes[6] === "reply" || partes[6] === "forward") {
    if (!corpo?.html && !corpo?.text && partes[6] === "reply") return erro(res, 422, "missing_required_field", "html or text is required");
    const destino = partes[6] === "forward" ? [].concat(corpo.to) : alvo.direction === "outbound" ? alvo.to : alvo.reply_to.length ? alvo.reply_to : [alvo.from];
    const m = msg(`${cx.from_name ? `${cx.from_name} <${cx.email_address}>` : cx.email_address}`, destino[0], 0, {
      minha: true,
      html: corpo.html,
      text: corpo.text,
      anexos: (corpo.attachments ?? []).map((a, i) => ({ id: uuid(contador + 100 + i), filename: a.filename, size: Buffer.from(a.content, "base64").length })),
    });
    m.to = destino;
    contador++;
    t.mensagens.push(m);
    log.push({ tipo: partes[6], caixa: cx.email_address, idem, corpo: { ...semConteudo(corpo), _para: destino }, em: new Date().toISOString() });
    return feito(200, { id: m.id });
  }
  return erro(res, 404, "not_found", "not found");
}).listen(port, "127.0.0.1", () => console.log(`Resend de teste em http://127.0.0.1:${port} (POST /__cenario?nome=X, GET /__log, GET /__estado, POST /__limpar)`));
