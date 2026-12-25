/**
 * Caixa de e-mail do painel (/admin/emails): contas de texto e a conversa com a Resend, contra a Resend de mentira
 * (scripts/mock-resend.mjs, que este teste sobe e derruba sozinho). Nenhum e-mail sai e nenhum banco é usado.
 *   npm run test:emails
 */
import { spawn } from "node:child_process";
import { apelidoDaCaixa, chaveConversas, ehApelido, enderecoDaTela, enderecoDoAnexo, estadoDoEndereco } from "../src/lib/caixa-email-chaves";
import {
  assuntoDeResposta,
  clienteDaConversa,
  contraparte,
  corDaPessoa,
  ehImagem,
  enderecosDeFora,
  grupoDaData,
  iniciais,
  juntarTexto,
  lerDestinatarios,
  lerEndereco,
  limparAssunto,
  montarCorpo,
  nomeDe,
  ordenarCaixas,
  pedacosComLinks,
  quando,
  quandoCompleto,
  resumoDaMensagem,
  remetenteSugerido,
  rotuloCaixa,
  separarCitacao,
  tamanhoLegivel,
  tipoDeRemetente,
  tirarFotosGigantes,
  todosDaMensagem,
} from "../src/lib/caixa-email-texto";

let ok = 0;
let bad = 0;
function check(name: string, got: unknown, want: unknown) {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) ok++;
  else {
    bad++;
    console.error(`✗ ${name}\n   veio:     ${g}\n   esperado: ${w}`);
  }
}

// ------------------------------------------------------------------ endereços e pessoas
check("endereço com nome", lerEndereco("Ana Souza <Ana@Exemplo.com>"), { nome: "Ana Souza", email: "ana@exemplo.com" });
check("nome entre aspas", lerEndereco('"Souza, Ana" <ana@exemplo.com>'), { nome: "Souza, Ana", email: "ana@exemplo.com" });
check("sem nome", lerEndereco("ana@exemplo.com"), { nome: "", email: "ana@exemplo.com" });
check("nome igual ao endereço não conta como nome", lerEndereco("ana@exemplo.com <ana@exemplo.com>").nome, "");
check("vazio não quebra", lerEndereco(null), { nome: "", email: "" });
check("nome para mostrar sem nome", nomeDe({ nome: "", email: "ana.souza@exemplo.com" }), "ana.souza");
check("iniciais", [iniciais({ nome: "Ana Souza", email: "" }), iniciais({ nome: "", email: "bruno@x.com" }), iniciais({ nome: "João da Silva", email: "" })], ["AS", "B", "JS"]);
check("cor sempre a mesma", corDaPessoa("ana@exemplo.com", 8) === corDaPessoa("ANA@exemplo.com", 8), true);
check("remetentes", ["ana@exemplo.com", "no-reply@banco.com", "nao-responder@pagamentos.com", "noreply-local@google.com", "pedidos@lentoclub.com.br", "donotreply@x.com", "mailer-daemon@x.com", "nonato@x.com", "noel@x.com", "norep@x.com"].map(tipoDeRemetente), [
  "pessoa",
  "automatico",
  "automatico",
  "automatico",
  "loja",
  "automatico",
  "automatico",
  "pessoa",
  "pessoa",
  "pessoa",
]);
check("rótulo com duas pessoais", ["ana.souza@l.com", "marina@l.com", "contato@l.com"].map((e, _, t) => rotuloCaixa(e, t)), ["Ana.souza", "Marina", "Contato"]);
check("remetente sugerido", ["marina@l.com", "ana.souza@l.com", "contato@l.com", "Vendas@l.com"].map(remetenteSugerido), ["Marina da LENTO", "Ana da LENTO", "LENTO", "LENTO"]);
check("rótulo das caixas", [rotuloCaixa("contato@lentoclub.com.br"), rotuloCaixa("marina@lentoclub.com.br"), rotuloCaixa("vendas@lentoclub.com.br")], ["Contato", "Admin", "Vendas"]);
check("rótulo sem endereço", [rotuloCaixa(""), rotuloCaixa("@l.com")], ["", "@l.com"]);
check("contato primeiro", ordenarCaixas([{ email: "marina@l.com" }, { email: "contato@l.com" }]).map((c) => c.email), ["contato@l.com", "marina@l.com"]);
check("destinatários", lerDestinatarios("ana@x.com, Bruno <bruno@y.com.br>; ana@x.com, errado@, joao"), { certos: ["ana@x.com", "bruno@y.com.br"], errados: ["errado@", "joao"] });

// ------------------------------------------------------------------ com quem é a conversa
const ana = { nome: "Ana", email: "ana@exemplo.com" };
const caixa = { nome: "", email: "contato@lentoclub.com.br" };
const pedidos = { nome: "LENTO", email: "pedidos@lentoclub.com.br" };
check("cliente escreveu por último", contraparte({ de: ana, para: [caixa] }, caixa.email), { com: ana, respondida: false });
check("loja respondeu por último", contraparte({ de: caixa, para: [ana] }, caixa.email), { com: ana, respondida: true });
check("a caixa escreveu para ela mesma", contraparte({ de: caixa, para: [caixa] }, caixa.email), { com: caixa, respondida: false });
const m = (minha: boolean, de: typeof ana, para: (typeof ana)[], responderPara = [de]) => ({ minha, de, para, responderPara });
check("cliente da conversa", clienteDaConversa([m(false, ana, [caixa]), m(true, caixa, [ana])]), ana);
check("conversa que a loja começou", clienteDaConversa([m(true, caixa, [ana])]), ana);
check("aviso da loja com resposta para o cliente", clienteDaConversa([m(false, pedidos, [caixa], [ana])]), ana);
check("só avisos da loja: ninguém", clienteDaConversa([m(false, pedidos, [caixa])]), null);
check("endereços de fora, sem repetir", enderecosDeFora([{ de: ana, para: [caixa] }, { de: caixa, para: [ana] }]), ["ana@exemplo.com"]);

// ------------------------------------------------------------------ datas (Brasília)
const agora = new Date("2026-12-25T23:30:00-03:00");
check("hoje", quando("2026-12-25T14:32:00-03:00", agora), "14:32");
check("ontem", quando("2026-12-24T23:59:00-03:00", agora), "ontem");
check("semana", quando("2026-12-21T10:00:00-03:00", agora), "seg.");
check("mesmo ano", quando("2026-11-03T10:00:00-03:00", agora), "3 de nov.");
check("outro ano", quando("2025-11-03T10:00:00-03:00", agora), "03/11/25");
check("data ruim", [quando("x", agora), quandoCompleto("x", agora)], ["", ""]);
check("data no alto da mensagem", ["2026-12-25T14:32:00-03:00", "2026-12-24T09:05:00-03:00", "2026-12-16T18:54:00-03:00", "2025-12-16T18:54:00-03:00"].map((d) => quandoCompleto(d, agora)), [
  "hoje, 14:32",
  "ontem, 09:05",
  "16 de dez., 18:54",
  "16/12/25, 18:54",
]);
check("grupos", ["2026-12-25T01:00:00-03:00", "2026-12-24T01:00:00-03:00", "2026-12-20T01:00:00-03:00", "2026-12-02T01:00:00-03:00", "2026-10-02T01:00:00-03:00", "2025-10-02T01:00:00-03:00"].map((d) => grupoDaData(d, agora)), [
  "Hoje",
  "Ontem",
  "Últimos 7 dias",
  "Este mês",
  "Outubro",
  "Outubro de 2025",
]);

// ------------------------------------------------------------------ texto que sai
check("assunto em uma linha", limparAssunto("  Oi\r\nBcc: x@y.com  "), "Oi Bcc: x@y.com");
check("resposta: Re uma vez só", [assuntoDeResposta("Dúvida"), assuntoDeResposta("Re: Dúvida"), assuntoDeResposta(null)], ["Re: Dúvida", "Re: Dúvida", "Re: (sem assunto)"]);
const corpo = montarCorpo("Oi, Ana!\r\n\r\n<script>alert(1)</script> veja https://lentoclub.com.br/produtos.\nAbraço", "LENTO Social Club\nlentoclub.com.br");
check("nada do que se digita vira código", /<script/i.test(corpo.html), false);
check("link vira link, sem o ponto final", corpo.html.includes('<a href="https://lentoclub.com.br/produtos" style="color:#1f3d9c">https://lentoclub.com.br/produtos</a>.'), true);
check("dois parágrafos", corpo.html.split("<p ").length - 1, 2);
check("assinatura com link", corpo.html.includes('<strong style="color:#333">LENTO Social Club</strong><br><a href="https://lentoclub.com.br" style="color:#777">lentoclub.com.br</a>'), true);
check("texto puro tem a assinatura", corpo.text.endsWith("Abraço\n\n-- \nLENTO Social Club\nlentoclub.com.br"), true);
check("sem assinatura", montarCorpo("Oi", "").text, "Oi");
check("aspas no link não escapam do atributo", montarCorpo('https://x.com/"onmouseover="a', "").html.includes('onmouseover="a'), false);
check("links do texto", pedacosComLinks("veja www.lento.com, ok?"), [{ texto: "veja " }, { texto: "www.lento.com", href: "https://www.lento.com" }, { texto: ", ok?" }]);

// ------------------------------------------------------------------ texto que chega
check("citação em português", separarCitacao("Quero sim!\n\nEm qui., 24 de dez. de 2026 às 10:12, LENTO <pedidos@lentoclub.com.br> escreveu:\n> Oi"), {
  novo: "Quero sim!",
  citado: "Em qui., 24 de dez. de 2026 às 10:12, LENTO <pedidos@lentoclub.com.br> escreveu:\n> Oi",
});
check("citação quebrada em duas linhas", separarCitacao("Ok\nEm qui., 24 de dez. de 2026 às 10:12, LENTO\n<pedidos@lentoclub.com.br> escreveu:\n> Oi").novo, "Ok");
check("sem citação", separarCitacao("Em casa uso M. Obrigada"), { novo: "Em casa uso M. Obrigada", citado: "" });
check("mensagem que é só citação aparece inteira", separarCitacao("> Oi\n> tudo bem"), { novo: "> Oi\n> tudo bem", citado: "" });
const foto = `<p>oi</p><img src="data:image/png;base64,${"A".repeat(500_000)}">`;
check("foto gigante sai do texto", [tirarFotosGigantes(foto).tirou, tirarFotosGigantes(foto).html.length < 300], [true, true]);
check("foto pequena fica", tirarFotosGigantes('<img src="data:image/png;base64,AAAA">').tirou, false);
check("tamanhos", [tamanhoLegivel(900), tamanhoLegivel(412_330), tamanhoLegivel(1_843_200), tamanhoLegivel(null)], ["900 B", "403 KB", "1,8 MB", ""]);
check("imagem pelo nome", [ehImagem("a.JPG"), ehImagem("a.pdf"), ehImagem(null)], [true, false, false]);

check("resumo de texto, sem a citação", resumoDaMensagem({ texto: "Oi!\n\nQuero trocar.\n\nEm qui., 24 de dez. de 2026 às 10:12, LENTO <a@b.com> escreveu:\n> Oi", html: null }), "Oi! Quero trocar.");
check(
  "resumo de HTML: sem código, estilo nem caractere invisível",
  resumoDaMensagem({ texto: null, html: "<style>p{color:red}</style><script>alert(1)</script><!-- x --><p>Promo&ccedil;&atilde;o &#38; frete&nbsp;gr&aacute;tis\u200b\u034f</p>" }),
  "Promoção & frete grátis",
);
check("resumo comprido termina em reticências", resumoDaMensagem({ texto: "a".repeat(300), html: null }, 20), `${"a".repeat(20)}…`);
check("mensagem vazia", resumoDaMensagem({ texto: " ", html: null }), "");

// ------------------------------------------------------------------ resposta
const rafa = { nome: "Rafa", email: "rafa@exemplo.com" };
check("responder a todos: sem a própria caixa e sem repetir", todosDaMensagem({ responderPara: [ana], para: [caixa, rafa], cc: [ana] }, "Contato@lentoclub.com.br"), [ana, rafa]);
check("texto pronto entra embaixo", juntarTexto("Oi, Ana!\n", "Link: x"), "Oi, Ana!\n\nLink: x");
check("texto pronto não entra duas vezes", juntarTexto("Oi\n\nLink: x", "Link: x"), "Oi\n\nLink: x");
check("texto pronto numa resposta vazia", juntarTexto("  ", "Link: x"), "Link: x");

// ------------------------------------------------------------------ endereço da tela
const ler = (busca: string) => estadoDoEndereco((n) => new URLSearchParams(busca).get(n));
check("endereço vazio abre a Entrada do Contato", ler(""), { caixa: "contato", pasta: "inbox", conversa: null, escrever: null });
check("endereço completo", ler("caixa=marina&pasta=archive&conversa=abc&escrever=todos"), { caixa: "marina", pasta: "archive", conversa: "abc", escrever: "todos" });
check("endereço inventado cai no padrão", ler("caixa=../x&pasta=nada&escrever=apagar"), { caixa: "contato", pasta: "inbox", conversa: null, escrever: null });
check("responder sem conversa aberta não existe", [ler("escrever=responder").escrever, ler("escrever=nova").escrever], [null, "nova"]);
check("vai e volta igual", ler(enderecoDaTela({ caixa: "marina", pasta: "sent", conversa: "abc", escrever: "responder" }).split("?")[1]), { caixa: "marina", pasta: "sent", conversa: "abc", escrever: "responder" });
check("endereço curto no padrão", enderecoDaTela({ caixa: "contato", pasta: "inbox" }), "/admin/emails");
check("apelido", [ehApelido("contato"), ehApelido("vendas.sul"), ehApelido("../emails"), ehApelido("a/b"), ehApelido("a@b"), ehApelido(""), ehApelido(null), apelidoDaCaixa("Contato@lentoclub.com.br")], [true, true, false, false, false, false, false, "contato"]);
check("busca vai escapada", chaveConversas({ caixa: "contato", pasta: "inbox", busca: "a&b=c", soNaoLidas: true }, "id1"), "/api/admin/emails/conversas?caixa=contato&pasta=inbox&busca=a%26b%3Dc&naoLidas=1&depois=id1");
check("anexo da loja e do cliente", [enderecoDoAnexo("m", "a", true), enderecoDoAnexo("m", "a", false)], ["/api/admin/emails/anexo?mensagem=m&anexo=a&minha=1", "/api/admin/emails/anexo?mensagem=m&anexo=a"]);

// ------------------------------------------------------------------ conversa com a Resend (de mentira)
async function comResend() {
  const porta = 4200 + Math.floor(Math.random() * 700);
  const servidor = spawn(process.execPath, ["scripts/mock-resend.mjs", String(porta)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise<void>((pronto, falhou) => {
    servidor.stdout.once("data", () => pronto());
    servidor.once("exit", () => falhou(new Error("a Resend de mentira não subiu")));
  });
  const base = `http://localhost:${porta}`;
  const cenario = (nome: string) => fetch(`${base}/__cenario?nome=${nome}`, { method: "POST" });
  const log = async () => (await (await fetch(`${base}/__log`)).json()) as { tipo: string; idem: string; corpo: Record<string, unknown> }[];
  process.env.RESEND_API_URL = base;
  process.env.RESEND_INBOX_KEY = "re_teste";
  process.env.DATABASE_URL ??= "postgres://nao-usado@localhost:1/nada";
  delete process.env.VERCEL_ENV;
  const warn = console.warn;
  console.warn = () => {}; // os erros simulados aqui de propósito
  try {
    const c = await import("../src/lib/caixa-email");
    const CONTATO = "00000000-0000-4000-8000-000000000001";
    const conversa = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

    check("id de verdade e id inventado", [c.ehId(CONTATO), c.ehId("../emails"), c.ehId(null)], [true, false, false]);
    check("caixa pelo apelido", [c.enderecoDaCaixa("contato"), c.enderecoDaCaixa("../x"), c.enderecoDaCaixa(null)], ["contato@lentoclub.com.br", null, null]);
    check("nome do remetente limpo", c.limparNomeRemetente("LENTO:\n<x>  Club"), "LENTO x Club");

    const lista = await c.lerConversas(CONTATO, { pasta: "inbox" });
    check("lista: 30 por vez e tem mais", lista.ok && [lista.conversas.length, lista.mais], [30, true]);
    if (lista.ok) {
      check("mais nova primeiro", [lista.conversas[0].de.nome, lista.conversas[0].lida], ["Ana Souza", false]);
      const resto = await c.lerConversas(CONTATO, { pasta: "inbox", depois: lista.conversas.at(-1)!.id });
      check("segunda página não repete", resto.ok && resto.conversas.some((x) => lista.conversas.some((y) => y.id === x.id)), false);
      check("segunda página acaba", resto.ok && resto.mais, false);
    }
    const naoLidas = await c.lerConversas(CONTATO, { pasta: "inbox", soNaoLidas: true });
    check("só não lidas", naoLidas.ok && naoLidas.conversas.map((x) => x.lida), [false, false, false]);
    const busca = await c.lerConversas(CONTATO, { pasta: "inbox", busca: "troca tamanho" });
    check("busca olha também os arquivados", busca.ok && busca.conversas.map((x) => x.pasta), ["archive"]);

    const t = await c.lerConversa(CONTATO, conversa(13));
    check("conversa: quem é meu e quem é do cliente", t.ok && t.mensagens.map((x) => x.minha), [false, true, false]);
    check("resposta a uma mensagem minha vai para o cliente", t.ok && t.mensagens[1].responderPara[0].email, "carla.mendes@exemplo.com.br");
    check("anexo", t.ok && t.mensagens[2].anexos.map((a) => a.nome), ["foto-da-carla.svg.png"]);
    check("conversa que não existe", await c.lerConversa(CONTATO, conversa(999)), c.falha("nao-encontrada"));

    if (t.ok) {
      const link = await c.linkDoAnexo(t.mensagens[2].id, t.mensagens[2].anexos[0].id, false);
      check("link do anexo", link.ok && link.url.startsWith(`${base}/arquivo/`), true);
    }
    const golpe = await c.lerConversa(CONTATO, conversa(17));
    check("remetente falso", golpe.ok && (await c.conferirRemetente(golpe.mensagens[0].id)), { ok: true, confianca: "suspeito" });
    const boa = await c.lerConversa(CONTATO, conversa(11));
    check("remetente confirmado", boa.ok && (await c.conferirRemetente(boa.mensagens[0].id)), { ok: true, confianca: "confirmado" });

    check("arquivar", await c.mudarConversa(CONTATO, conversa(11), { folder: "archive" }), { ok: true });
    const arquivadas = await c.lerConversas(CONTATO, { pasta: "archive" });
    check("foi para os arquivados", arquivadas.ok && arquivadas.conversas.some((x) => x.id === conversa(11)), true);

    await cenario("espera");
    const depois = await c.lerConversas(CONTATO, { pasta: "inbox" });
    check("Resend pediu para esperar: tenta de novo sozinho", depois.ok, true);
    for (const [nome, motivo] of [["so-envio", "so-envio"], ["chave-invalida", "chave-invalida"], ["fora", "fora-do-ar"]] as const) {
      await cenario(nome);
      const r = await c.lerConversas(CONTATO, { pasta: "inbox" });
      check(`motivo: ${nome}`, !r.ok && r.motivo, motivo);
    }
    await cenario("normal");
    delete process.env.RESEND_INBOX_KEY;
    delete process.env.RESEND_API_KEY;
    const semChave = await c.lerConversas(CONTATO, { pasta: "inbox" });
    check("motivo: sem chave", !semChave.ok && semChave.motivo, "sem-chave");

    check(
      "erros da Resend",
      [
        c.motivoDoErro(401, "restricted_api_key", "This API key is restricted to only send emails."),
        c.motivoDoErro(403, "restricted_api_key", "API key is not active"),
        c.motivoDoErro(401, "validation_error", "API key is invalid"),
        c.motivoDoErro(429, "monthly_quota_exceeded", ""),
        c.motivoDoErro(429, "daily_search_quota_exceeded", ""),
        c.motivoDoErro(409, "concurrent_idempotent_requests", ""),
        c.motivoDoErro(409, "invalid_idempotent_request", ""),
        c.motivoDoErro(409, "validation_error", "Draft was already sent"),
        c.motivoDoErro(422, "validation_error", "Invalid to"),
        c.motivoDoErro(503, "", ""),
      ],
      ["so-envio", "chave-invalida", "chave-invalida", "cota", "cota-busca", "limite", "recusada", "repetida", "recusada", "fora-do-ar"],
    );
    check("nada foi enviado neste teste", (await log()).length, 0);
  } finally {
    console.warn = warn;
    servidor.kill();
  }
}

comResend()
  .catch((e) => {
    bad++;
    console.error(e);
  })
  .finally(() => {
    console.log(`caixa de e-mail: ${ok} ok, ${bad} com erro`);
    process.exit(bad ? 1 : 0);
  });
