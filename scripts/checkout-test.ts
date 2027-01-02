// Conferências do checkout que não precisam de banco nem de navegador: a frase do prazo, o armazenamento seguro e os
// e-mails do pedido (o "falta só o pagamento" e o "Em preparo").
// Uso: npm run test:checkout   (sai com erro se alguma conta não bater)
import { strict as assert } from "node:assert";
import type { Order, OrderItem } from "../src/db/schema";
import { clubLastCallEmail, orderOnTheWayEmail, orderPendingPaymentEmail, paymentReminder2Email, paymentReminderEmail } from "../src/lib/email-templates";
import { cobreOPedido } from "../src/lib/pagamento-valor";
import { isReminder2Due, REMINDER2 } from "../src/lib/payment-reminder";
import { calcularResultado, lerPremissas, pedidosParaEmpatar, rotuloImposto, IMPOSTO_E_TAXA_PCT_PADRAO, MARGEM_POR_PEDIDO_CENTS } from "../src/lib/breakeven";
import { arrivals, initialState, isTestOrder, markAllSeen, markSeen, nextDelayMs, parseState, pendingAlerts, type RecentOrder } from "../src/lib/order-alerts";
import { daysText, deliveryPromiseText } from "../src/lib/format";
import { linkState, paymentLinkInput, pixPercentOnProductsOnly } from "../src/lib/payment-link";
import { createCheckoutLink } from "../src/lib/infinitepay";
import { isLentoCampaign, metaAccountIds, parseLote, planMetaSwap, precisaImportar, readAccountSpend } from "../src/lib/meta-spend";
import { calcularTeto, conferirToken, diasDeSaldo, interpretarSaldo, IMPOSTO_META, lerCampanha, relatorioAnuncios, relatorioParaLog, semanaDoTeto, valorEmReais } from "../src/lib/meta-ads-live.mjs";
import { keyMatches, newReportKey } from "../src/lib/report-key";
import { colorFromSlug, colorSlug, productPath } from "../src/lib/color-path";
import { AD_SLUGS, listingOrder } from "../src/lib/listing-order";
import { posVendaConfig } from "../src/lib/pos-venda";
import { CHECKOUT_STEPS, CHECKOUT_STEP_TYPES, STEP_PAGAR, stepOfField, stepsFromForm } from "../src/lib/checkout-steps.mjs";
import { comoData } from "../src/lib/growth-queries.mjs";
import { formatCpf, isValidCpf } from "../src/lib/format";
import { STEP1_FIELDS, showContactFields } from "../src/lib/checkout-fields";
import { arrivalDate, arrivalText } from "../src/lib/arrival";
import { paginaDaVolta, pedidoDaVolta, pedidoDestasPecas } from "../src/lib/volta-do-pagamento";
import { mesmaCompra, type CompraNova, type PedidoAntigo } from "../src/lib/mesmo-pedido";
import { PRESSA } from "../src/lib/pressa";
import guiaMedidas from "../src/data/medidas-youdraw.json";
import { medidasDaModelagem, tabelaDeMedidas } from "../src/lib/medidas";
import { sortSizes } from "../src/lib/sizes";
import { createSafeStorage } from "../src/lib/safe-storage";
import { parseSettings } from "../src/lib/settings-schema";

let n = 0;
function check(name: string, got: unknown, want: unknown) {
  assert.deepEqual(got, want, `${name}: veio ${JSON.stringify(got)}, esperado ${JSON.stringify(want)}`);
  n++;
  console.log(`ok  ${name}: ${JSON.stringify(got)}`);
}

// --- InfinitePay: só aprova o pagamento que cobre o pedido
check("valor pago cobre: cheio, Pix com desconto, cartão com juros; não cobre: menor, zero, sem valor", [{ amount: 28776, paid_amount: 25899 }, { paid_amount: 25899 }, { amount: 28776, paid_amount: 31000 }, { amount: 100, paid_amount: 100 }, { paid_amount: 100 }, { amount: 0 }, {}].map((p) => cobreOPedido(p, 28776)), [true, true, true, false, false, false, false]);

// --- e-mail do clube (última chamada, 31/12): sempre com a saída da lista, com origem nos links e sem palavra proibida
{
  const m = clubLastCallEmail(parseSettings({}), "https://loja.test", {
    unsubUrl: "https://loja.test/api/newsletter/sair?e=a%40b.test&t=abc",
    tiers: [{ label: "2 peças", percent: 15, gift: false }, { label: "3 peças", percent: 20, gift: true }],
    example: { shirts: 3, unitCents: 11990, pixCents: 25898 },
    pixPercent: 10,
    products: [{ name: "Lucky", detail: "Linha 300G", priceCents: 21990, path: "/produto/camiseta-lucky-300g", image: "/email/novo-lucky.jpg" }],
    recess: true,
  });
  check("clube: saída da lista no e-mail", m.html.includes('href="https://loja.test/api/newsletter/sair?e=a%40b.test&amp;t=abc"'), true);
  check("clube: sem palavra proibida", /sob demanda|sob encomenda|produ[çc][ãa]o|produzid|®|undefined|NaN/i.test(m.subject + m.html.replace(/<[^>]+>/g, " ")), false);
  check("clube: links da loja com a origem do e-mail", [...m.html.matchAll(/href="https:\/\/loja\.test\/produto[^"]*"/g)].every((l) => l[0].includes("utm_source=email")), true);
}

// --- "Ver tudo", a página que os anúncios abrem: peças do anúncio primeiro, ecobags no fim, nada perdido nem repetido
{
  type Card = Parameters<typeof listingOrder>[0][number];
  const card = (slug: string, soldOut = false) => ({ slug, title: slug.startsWith("ecobag") ? "Ecobag X" : "Camiseta X", soldOut }) as Card;
  const v6 = AD_SLUGS["v6-curto-prog"];
  const loja = ["camiseta-nova", "ecobag-praia", "ecobag-nap", "moletom-x", "ecobag-cafe", ...[...v6].reverse(), "camiseta-antiga"].map((s) => card(s));
  const slugs = (l: Card[]) => l.map((p) => p.slug);
  check("ver tudo: quem vem do V6 vê as 6 peças do vídeo, na ordem dele", slugs(listingOrder(loja, "v6-curto-prog")), [...v6, "camiseta-nova", "moletom-x", "camiseta-antiga", "ecobag-praia", "ecobag-nap", "ecobag-cafe"]);
  const picole = AD_SLUGS["picole-video"];
  check("ver tudo: quem vem do vídeo do picolé vê a Go Slow e as outras camisetas dele no topo", slugs(listingOrder(["camiseta-nova", "ecobag-praia", ...[...picole].reverse()].map((s) => card(s)), "picole-video")), [...picole, "camiseta-nova", "ecobag-praia"]);
  const entradas = ["picole-ilikeit", "picole-cleanexit", "picole-foto", "picole-story"];
  check("ver tudo: as outras entradas da campanha (as 2 trilhas do vídeo, foto e story) abrem na mesma ordem", entradas.map((k) => AD_SLUGS[k]), entradas.map(() => picole));
  const semAnuncio = ["camiseta-nova", "moletom-x", ...[...v6].reverse(), "camiseta-antiga", "ecobag-praia", "ecobag-nap", "ecobag-cafe"];
  check("ver tudo: sem anúncio (ou anúncio desconhecido), só as ecobags vão para o fim", [undefined, "", "outro", "constructor"].map((u) => slugs(listingOrder(loja, u))), Array(4).fill(semAnuncio));
  check("ver tudo: peça do anúncio esgotada ou fora do ar não abre a página", slugs(listingOrder([card("camiseta-nova"), card(v6[1], true), card(v6[2])], "v6-curto-prog")), [v6[2], "camiseta-nova", v6[1]]);
}

// --- cartão do catálogo: a página abre na cor do cartão
{
  const cores = ["Azul Mediterrâneo", "Off-White Rosa", "Preto"];
  check("cor no endereço: sem acento nem espaço", cores.map(colorSlug), ["azul-mediterraneo", "off-white-rosa", "preto"]);
  check("cor no endereço: volta para a cor certa", cores.map((c) => colorFromSlug(cores, colorSlug(c))), cores);
  check("cor no endereço: desconhecida ou vazia abre na capa", [undefined, "", "verde", "constructor"].map((s) => colorFromSlug(cores, s)), [null, null, null, null]);
  check("link do catálogo: leva a cor quando há mais de uma", productPath("camiseta-x", "Preto", cores), "/produto/camiseta-x/preto");
  check("link do catálogo: cor única ou sem cor fica no endereço da peça", [productPath("camiseta-x", "Preto", ["Preto", "Preto"]), productPath("ecobag", "", ["", ""])], ["/produto/camiseta-x", "/produto/ecobag"]);
}

// --- prazo prometido: "chega em {texto}"
{
  const t = "abcDEF_-0123456789xyzABC", agora = 1_800_000_000_000, g = (o: unknown) => JSON.stringify(o);
  check("volta do pagamento: vale por 24 h; vencido, do futuro, quebrado, com código estranho ou sem nada não leva a lugar nenhum", [
    g({ token: t, em: agora - 5_000 }), g({ token: t, em: agora - 24 * 3600_000 }), g({ token: t, em: agora + 1 }), "{", g({ token: "../admin/login?x=1", em: agora }), g({ token: 7, em: agora }), "null", null,
  ].map((c) => pedidoDaVolta(c, agora)), [t, null, null, null, null, null, null, null]);
  check("volta do pagamento: o endereço é sempre o da página do pedido", paginaDaVolta(t), `/pedido/${t}?voltou=1`);
  const p = [{ variantId: 7, quantity: 1 }, { variantId: 12, quantity: 2 }], guardado = JSON.stringify({ token: t, em: agora - 60_000, pecas: "12x2 7x1" });
  check("aviso de pedido guardado: só com as mesmas peças, em qualquer ordem, e por 24 h", [
    pedidoDestasPecas(guardado, p, agora), pedidoDestasPecas(guardado, [...p].reverse(), agora), pedidoDestasPecas(guardado, [p[0]], agora), pedidoDestasPecas(guardado, [], agora), pedidoDestasPecas(guardado, p, agora + 25 * 3600_000), pedidoDestasPecas(null, p, agora), pedidoDestasPecas("x", p, agora),
  ], [t, t, null, null, null, null, null]);

  {
    const sim = process.env.NEXT_PUBLIC_PORDIA === "1" || PRESSA.porDia, dia = (s: string) => Date.parse(`2027-01-${s}:00-03:00`), g = JSON.stringify({ token: t, em: dia("05T22:00"), pecas: "12x2 7x1" });
    check("aviso de pedido guardado: com desconto novo no dia seguinte, não manda para o pedido de ontem, que já está no preço cheio", [pedidoDestasPecas(g, p, dia("05T23:00")), pedidoDestasPecas(g, p, dia("06T09:00"))], [t, sim ? null : t]);
    const fora = JSON.stringify({ token: t, em: Date.parse("2027-01-25T22:00:00-03:00"), pecas: "12x2 7x1" });
    check("aviso de pedido guardado: depois da campanha vale por 24 h, também de um dia para o outro", pedidoDestasPecas(fora, p, Date.parse("2027-01-26T09:00:00-03:00")), t);
  }

  const quem = { document: "1", email: "a@b.c", name: "Ana Lima", phone: "11", cep: "01310100", street: "Rua", streetNumber: "1", complement: "", neighborhood: "B", city: "C", state: "SP" };
  const itens = [{ variantId: 7, quantity: 1, unitPriceCents: 11990 }, { variantId: 40, quantity: 1, unitPriceCents: 0 }];
  const velho = { ...quem, status: "pending_payment", paymentStatus: "pending", paymentProvider: "infinitepay", archivedAt: null, createdAt: new Date(agora - 60_000), totalCents: 9990, items: itens } as PedidoAntigo;
  const nova: CompraNova = { ...quem, items: [...itens].reverse(), totalCents: 9990 };
  const m = (o: Partial<PedidoAntigo>, n: Partial<CompraNova> = {}) => mesmaCompra({ ...velho, ...o }, { ...nova, ...n }, agora);
  check("mesma compra: segue no pedido que já existe", [m({}), m({ totalCents: 8990 })], [true, true]);
  check("mesma compra: outro CPF, e-mail, celular, nome ou endereço é outro pedido", [m({}, { document: "2" }), m({}, { email: "x@b.c" }), m({}, { phone: "12" }), m({}, { name: "Bia Lima" }), m({}, { streetNumber: "2" }), m({}, { complement: "ap 3" }), m({}, { cep: "01310200" })], Array(7).fill(false));
  check("mesma compra: outra peça, outra quantidade, outro brinde ou valor menor na tela é outro pedido", [m({}, { items: [itens[0]] }), m({}, { items: [{ ...itens[0], quantity: 2 }, itens[1]] }), m({}, { items: [itens[0], { ...itens[1], variantId: 41 }] }), m({}, { totalCents: 9989 })], Array(4).fill(false));
  check("mesma compra: pago, cancelado, arquivado, de teste ou com mais de 24 h nunca é reaproveitado", [m({ paymentStatus: "paid", status: "paid" }), m({ status: "canceled" }), m({ archivedAt: new Date() }), m({ paymentProvider: "teste" }), m({ createdAt: new Date(agora - 24 * 3600_000) })], Array(5).fill(false));
}
const boxy = medidasDaModelagem("Camiseta Oversized Heavy Boxy");
check("medidas: a Heavy Boxy é a do painel da YouDraw", boxy.split("\n"), ["Tamanho | Largura (cm) | Comprimento (cm)", "P | 60 | 66", "M | 62 | 68,5", "G | 66 | 71", "GG | 69 | 73,5", "XG | 72 | 76"]);
check("medidas: modelagem fora do guia, vazia ou com nome de objeto fica sem tabela", ["Camiseta Nova", "", null, "constructor"].map(medidasDaModelagem), ["", "", "", ""]);
check("medidas: a página mostra só os tamanhos à venda", tabelaDeMedidas(boxy, ["m", "GG"]).split("\n").slice(1), ["M | 62 | 68,5", "GG | 69 | 73,5"]);
check("medidas: campo vazio ou só com espaço não mostra; tabela sem tamanhos aparece inteira", [tabelaDeMedidas("", ["P"]), tabelaDeMedidas(" ", ["P"]), tabelaDeMedidas("Medida | Valor\nAlça | 60 cm", ["Único"])], ["", "", "Medida | Valor\nAlça | 60 cm"]);
check(
  "medidas: em toda modelagem, do menor para o maior a peça só cresce, entre 40 e 100 cm",
  Object.entries(guiaMedidas.modelagens as Record<string, Record<string, number[]>>).filter(([, t]) => {
    const l = Object.values(t);
    return l.length < 4 || l.some(([a, b], i) => a < 40 || b > 100 || (i > 0 && (a <= l[i - 1][0] || b <= l[i - 1][1]))) || Object.keys(t).join() !== sortSizes(Object.keys(t)).join();
  }).map(([m]) => m),
  [],
);
check("medidas: toda peça aponta para uma modelagem do guia", Object.values(guiaMedidas.pecas).filter((m) => !medidasDaModelagem(m)), []);
check("início 0 → só o teto", deliveryPromiseText(0, 12), "até 12 dias úteis");
check("início igual ao fim → só o teto", deliveryPromiseText(12, 12), "até 12 dias úteis");
check("intervalo", deliveryPromiseText(10, 15), "10 a 15 dias úteis");
check("início maior que o fim → teto", deliveryPromiseText(20, 15), "até 15 dias úteis");
check("máximo 0 → sem prazo", deliveryPromiseText(10, 0), null);
check("tudo 0 → sem prazo", deliveryPromiseText(0, 0), null);
check("1 dia no singular", deliveryPromiseText(0, 1), "até 1 dia útil");
check("arredonda", deliveryPromiseText(0, 11.6), "até 12 dias úteis");
check("daysText 1 e 12", [daysText(1), daysText(12)], ["1 dia útil", "12 dias úteis"]);
check("a frase não leva 'cerca de'", /cerca de/i.test(deliveryPromiseText(10, 15) ?? ""), false);

// --- armazenamento seguro: nunca lança e cai para a memória
function fakeStorage(opts: { failRead?: boolean; failWrite?: boolean } = {}): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem(k: string) {
      if (opts.failRead) throw new DOMException("bloqueado", "SecurityError");
      return data.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      if (opts.failWrite) throw new DOMException("cheio", "QuotaExceededError");
      data.set(k, v);
    },
    removeItem(k: string) {
      data.delete(k);
    },
  };
}

{
  const real = fakeStorage();
  const s = createSafeStorage(() => real);
  s.setItem("a", "1");
  check("armazenamento normal grava no navegador", [real.data.get("a"), s.getItem("a")], ["1", "1"]);
  s.removeItem("a");
  check("remove do navegador", [real.data.has("a"), s.getItem("a")], [false, null]);
  check("chave que não existe", s.getItem("nada"), null);
}
{
  // só abrir o localStorage já lança (SecurityError em navegador embutido): tudo cai para a memória
  const s = createSafeStorage(() => {
    throw new DOMException("bloqueado", "SecurityError");
  });
  s.setItem("loja-checkout", '{"email":"a@b.co"}');
  check("navegador recusa abrir: lê da memória", s.getItem("loja-checkout"), '{"email":"a@b.co"}');
  s.removeItem("loja-checkout");
  check("navegador recusa abrir: remove da memória", s.getItem("loja-checkout"), null);
}
{
  // sem armazenamento (null): também vira memória
  const s = createSafeStorage(() => null);
  s.setItem("k", "v");
  check("sem armazenamento: memória", s.getItem("k"), "v");
}
{
  // cota cheia: o valor novo vale (memória) e vence o antigo que ficou no navegador
  const real = fakeStorage({ failWrite: true });
  real.data.set("k", "antigo");
  const s = createSafeStorage(() => real);
  s.setItem("k", "novo");
  check("cota cheia: o valor novo vence o antigo", [s.getItem("k"), real.data.get("k")], ["novo", "antigo"]);
  s.removeItem("k");
  check("cota cheia: remover limpa os dois", [s.getItem("k"), real.data.has("k")], [null, false]);
}
{
  // leitura bloqueada, escrita boa: não lança
  const s = createSafeStorage(() => fakeStorage({ failRead: true }));
  check("leitura bloqueada devolve null", s.getItem("k"), null);
}
{
  // servidor: sem plano B em memória (o valor de um visitante nunca vaza para outro)
  const s = createSafeStorage(() => null, false);
  s.setItem("k", "v");
  check("servidor: não guarda nada", s.getItem("k"), null);
}

// --- e-mail "falta só o pagamento" (src/lib/email-templates.ts)
const settings = parseSettings({ company: { whatsapp: "11900000000", email: "contato@example.com", legalName: "", document: "", address: "" } });
const order = {
  id: 1,
  number: 1008,
  token: "tok123",
  name: "maria da silva",
  email: "maria@example.com",
  checkoutUrl: "https://pagar.exemplo/abc",
  subtotalCents: 11990,
  discountCents: 0,
  shippingCents: 0,
  totalCents: 11990,
  paymentStatus: "pending",
  status: "pending_payment",
} as unknown as Order;
const items = [{ id: 1, title: "Camiseta E02 Run Club Off-White — Oversized Classic", variantLabel: "Off-White / P", quantity: 1, totalCents: 11990, unitPriceCents: 11990 }] as unknown as OrderItem[];
const BASE = "https://lentoclub.com.br";
const pix = { percent: 10, totalCents: 10791 };
// texto visível do HTML: sem as etiquetas, com os espaços juntados e sem espaço antes de pontuação (<strong>#1008</strong>.)
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").replace(/\s+([.,:;!?])/g, "$1");
const FORBIDDEN = /produ[çc][ãa]o|produzid|sob demanda|sob encomenda|®/i;
const URGENCY = /últimas|ultimas|corra|só hoje|so hoje|acaba|reservad|garanta já|garanta ja|expira|restam/i;

{
  const m = orderPendingPaymentEmail(settings, BASE, order, items, { pix, installments: 3 });
  const t = text(m.html);
  check("e-mail pendente: assunto", m.subject, "Maria, falta só o pagamento do seu pedido #1008");
  check("e-mail pendente: título", t.includes("Falta só o pagamento, Maria"), true);
  check("e-mail pendente: texto de abertura", t.includes("Recebemos o seu pedido #1008. Assim que o pagamento for confirmado, a gente já começa a preparar a sua peça."), true);
  check("e-mail pendente: pré-visualização", t.includes("Pague no Pix e o desconto já entra. Frete grátis e entrega em até 12 dias úteis."), true);
  check("e-mail pendente: peça, tamanho e quantidade", [t.includes("Camiseta E02 Run Club Off-White"), t.includes("Off-White / P · 1x")], [true, true]);
  check("e-mail pendente: total no Pix e no cartão", [t.includes("Total no Pix") && t.includes("R$ 107,91"), t.includes("Total no cartão") && t.includes("R$ 119,90")], [true, true]);
  check("e-mail pendente: parcelas", t.includes("em até 3x de R$ 39,97 sem juros"), true);
  // o botão passa pela loja (que leva ao link que vale ou refaz o link), nunca direto pela InfinitePay: o link vence em 48 h
  check("e-mail pendente: botão passa pela loja, não direto pela InfinitePay", m.html.includes(`href="${BASE}/pedido/tok123/pagar"`) && !m.html.includes("pagar.exemplo") && t.includes("Finalizar pagamento"), true);
  check("e-mail pendente: as três garantias", [t.includes("Frete grátis para todo o Brasil"), t.includes("Chega em até 12 dias úteis"), t.includes("Troca de tamanho grátis em até 30 dias")], [true, true, true]);
  check("e-mail pendente: compra segura, já pagou e dúvidas", [t.includes("Compra segura pela InfinitePay."), t.includes("Já pagou? Pode ignorar este e-mail: a confirmação chega em instantes."), t.includes("Dúvidas? Responda este e-mail ou chame no WhatsApp.")], [true, true, true]);
  check("e-mail pendente: WhatsApp é link", m.html.includes("https://wa.me/5511900000000"), true);
  check("e-mail pendente: sem palavra proibida", FORBIDDEN.test(m.subject + t), false);
  check("e-mail pendente: sem urgência falsa", URGENCY.test(m.subject + t), false);
  // ordem pedida: título, abertura, resumo, botão, garantias, compra segura, já pagou, dúvidas
  const ordem = ["Falta só o pagamento, Maria", "Recebemos o seu pedido", "Total no Pix", "Finalizar pagamento", "Frete grátis para todo o Brasil", "Compra segura pela InfinitePay.", "Já pagou?", "Dúvidas?"].map((x) => t.indexOf(x));
  check("e-mail pendente: ordem dos blocos", ordem.every((v, i) => v >= 0 && (i === 0 || v > ordem[i - 1])), true);
}
{
  // sem link de pagamento (modo de teste): o botão leva à página do pedido; sem WhatsApp: sem link e sem frase de WhatsApp
  const semLink = { ...order, checkoutUrl: null } as unknown as Order;
  const semWa = parseSettings({});
  const m = orderPendingPaymentEmail(semWa, BASE, semLink, items, { pix, installments: 3 });
  check("e-mail pendente: pedido sem link usa o mesmo botão da loja", m.html.includes(`href="${BASE}/pedido/tok123/pagar"`), true);
  check("e-mail pendente: sem WhatsApp cadastrado", [m.html.includes("wa.me"), text(m.html).includes("Dúvidas? Responda este e-mail.")], [false, true]);
}
{
  // só promete o que o pedido tem: frete pago, Pix sem desconto, prazo em intervalo
  const pago = { ...order, shippingCents: 1990, totalCents: 13880 } as unknown as Order;
  const intervalo = parseSettings({ sales: { deliveryDaysMin: 10, deliveryDaysMax: 15 } });
  const m = orderPendingPaymentEmail(intervalo, BASE, pago, items, { pix: null, installments: 1 });
  const t = text(m.html);
  check("e-mail pendente: frete pago não diz 'frete grátis'", /frete gr[aá]tis/i.test(t), false);
  check("e-mail pendente: mostra o frete cobrado", t.includes("R$ 19,90"), true);
  check("e-mail pendente: sem Pix com desconto, sem 'Total no Pix'", [t.includes("Total no Pix"), t.includes("Falta só finalizar o pagamento.")], [false, true]);
  check("e-mail pendente: prazo em intervalo", t.includes("Chega em 10 a 15 dias úteis"), true);
  check("e-mail pendente: 1 parcela não mostra 'em até 1x'", /em até 1x/.test(t), false);
  const sem = parseSettings({ sales: { deliveryDaysMin: 0, deliveryDaysMax: 0 } });
  check("e-mail pendente: prazo desligado some", text(orderPendingPaymentEmail(sem, BASE, order, items, { pix, installments: 3 }).html).includes("Chega em"), false);
}
{
  // lembrete de 1 a 48 h: o botão também passa pela loja (pedido sem link ou com o link vencido continua funcionando)
  const m = paymentReminderEmail(settings, BASE, { ...order, checkoutUrl: null } as unknown as Order, items, { label: "Desconto progressivo", pixPercent: 10, lastDay: "31/12" });
  check("lembrete: botão passa pela loja", m.html.includes(`href="${BASE}/pedido/tok123/pagar"`) && text(m.html).includes("Finalizar pagamento"), true);
  const com = paymentReminderEmail(settings, BASE, order, items, null);
  check("lembrete: com link salvo, o botão continua o da loja", com.html.includes(`href="${BASE}/pedido/tok123/pagar"`) && !com.html.includes("pagar.exemplo"), true);
}
{
  // "a caminho": o passo "Produzida" virou "Em preparo"
  const m = orderOnTheWayEmail(settings, BASE, { ...order, trackingCode: "AB123", carrier: "J&T", trackingUrl: null } as unknown as Order, items, posVendaConfig(settings));
  const t = text(m.html);
  check("e-mail 'a caminho': passo 'Em preparo' (sem 'Produzida')", [t.includes("Em preparo"), /produzid/i.test(t)], [true, false]);
}

// --- link de pagamento (src/lib/payment-link.ts): a mesma montagem na criação do pedido e ao refazer o link
const linhas = [{ title: "Camiseta Plano de Sábado — Oversized Classic", variantLabel: "Off-White / P", quantity: 1, unitPriceCents: 11990 }];
const baseOrder = { number: 1010, token: "tok", name: "Maria de Teste", email: "m@example.com", phone: "11900000000", cep: "01310100", street: "Av Paulista", streetNumber: "1000", complement: "", neighborhood: "Bela Vista", city: "São Paulo", state: "SP", totalCents: 13980, shippingCents: 1990, discountCents: 0 };
const mk = (o: Partial<typeof baseOrder>, extra: Partial<Parameters<typeof paymentLinkInput>[0]> = {}) =>
  paymentLinkInput({ order: { ...baseOrder, ...o }, lines: linhas, gift: false, promoLabel: null, pixPercent: 10, installmentsNoInterest: 3, baseUrl: BASE, ...extra });
{
  const a = mk({});
  check("link: sem desconto vai peça por peça + linha de frete", a.items, [
    { description: "Plano de Sábado · Off-White / P", quantity: 1, priceCents: 11990 },
    { description: "Frete", quantity: 1, priceCents: 1990 },
  ]);
  check("link: Pix só sobre os produtos (8,57% do total com frete)", a.pixDiscountPercent, 8.57);
  check("link: número do pedido, retorno e aviso", [a.orderNsu, a.redirectUrl, a.webhookUrl], ["1010", `${BASE}/api/pagamento/retorno?t=tok`, `${BASE}/api/webhooks/infinitepay`]);
  check("link: celular com +55", a.customer.phone, "+5511900000000");
  const d = mk({ discountCents: 3597, totalCents: 20383, shippingCents: 0 }, { lines: [{ ...linhas[0], quantity: 2 }], gift: true, promoLabel: "Leve 2" });
  check("link: com desconto vira um item só, com promoção e brinde no nome", d.items, [{ description: "2x Plano de Sábado · Off-White / P + ecobag de brinde (Leve 2)", quantity: 1, priceCents: 20383 }]);
  check("link: Pix inteiro quando o frete é grátis", d.pixDiscountPercent, 10);
  check("link: sem Pix, sem desconto", mk({}, { pixPercent: 0 }).pixDiscountPercent, 0);
  check("pixPercentOnProductsOnly: arredonda para baixo e protege contra zero", [pixPercentOnProductsOnly(10, 11990, 13980), pixPercentOnProductsOnly(10, 0, 100), pixPercentOnProductsOnly(0, 100, 100)], [8.57, 0, 0]);
}
{
  const H = 3600_000;
  const agora = Date.parse("2026-12-14T12:00:00-03:00");
  const em = (h: number) => new Date(agora - h * H);
  const url = { checkoutUrl: "https://pagar.exemplo/x" };
  check("link vale: sem link", linkState({ checkoutUrl: null }, em(0), true, agora), "none");
  check("link vale: criado há 1 h", linkState(url, em(1), true, agora), "fresh");
  check("link vale: criado há 46 h", linkState(url, em(46), true, agora), "fresh");
  check("link vale: criado há 47 h (folga de 1 h antes de vencer)", linkState(url, em(47), true, agora), "stale");
  check("link vale: criado há 49 h", linkState(url, em(49), true, agora), "stale");
  check("link vale: sem API Key não há validade, nunca vence", linkState(url, em(500), false, agora), "fresh");
  check("link vale: sem link, mesmo sem validade, é 'none'", linkState({ checkoutUrl: null }, em(500), false, agora), "none");
}

// --- "último passo" do checkout (src/lib/checkout-steps.mjs)
{
  check("passos: ordem da tela e tipo de evento de cada um", CHECKOUT_STEPS.map((x) => x.type), ["checkout_passo_cpf", "checkout_passo_email", "checkout_passo_nome", "checkout_passo_celular", "checkout_passo_cep", "checkout_passo_endereco"]);
  check("passos: o degrau final é o 'checkout' de sempre", [STEP_PAGAR.type, CHECKOUT_STEP_TYPES.includes("checkout")], ["checkout", false]);
  check("campo → passo", ["email", "name", "phone", "document", "cep", "street", "number", "complement", "neighborhood", "city", "state", "couponInput"].map((id) => stepOfField(id)), ["email", "nome", "celular", "cpf", "cep", "endereco", "endereco", "endereco", "endereco", "endereco", "endereco", null]);
  const vazio = { email: "", name: "", phone: "", document: "", cep: "", street: "", number: "" };
  check("formulário vazio não cumpre passo nenhum", stepsFromForm(vazio, isValidCpf), []);
  check("e-mail sem final, nome de uma palavra, celular curto, CPF errado: nada", stepsFromForm({ ...vazio, email: "maria@gmail", name: "Maria", phone: "(11) 9000", document: "111.444.777-34", cep: "01310-10" }, isValidCpf), []);
  check("tudo certo cumpre todos os passos", stepsFromForm({ email: "maria@example.com", name: "Maria de Teste", phone: "(11) 90000-0000", document: "111.444.777-35", cep: "01310-100", street: "Av Paulista", number: "1000" }, isValidCpf), ["email", "nome", "celular", "cpf", "cep", "endereco"]);
  check("endereço só vale com rua E número", [stepsFromForm({ ...vazio, street: "Av Paulista" }, isValidCpf).length, stepsFromForm({ ...vazio, number: "10" }, isValidCpf).length], [0, 0]);
  // o que sai do navegador é só o tipo: nenhum valor digitado entra na lista de passos
  check("passos devolvidos são só nomes de passo (nunca o valor digitado)", stepsFromForm({ ...vazio, email: "maria@example.com" }, isValidCpf), ["email"]);
  check("comoData aceita Date e texto do banco, e recusa lixo", [comoData(new Date("2026-12-14T05:46:53.980Z"))?.toISOString(), comoData("2026-12-14T05:46:53.980Z")?.toISOString(), comoData("2026-12-14 05:46:53.98+00")?.toISOString(), comoData(null), comoData("lixo")], ["2026-12-14T05:46:53.980Z", "2026-12-14T05:46:53.980Z", "2026-12-14T05:46:53.980Z", null, null]);
}

// --- 2º lembrete de pedido não pago (22/12): janela, uma vez por pedido e o texto
{
  const H = 3600_000;
  const agora = Date.parse("2026-12-23T12:00:00-03:00");
  const base = { status: "pending_payment", paymentStatus: "pending", createdAt: new Date(agora - 24 * H), paymentReminderAt: new Date(agora - 23 * H), paymentReminder2At: null } as const;
  check("lembrete 2: janela de 22 h a 48 h, 12 h depois do 1º", [REMINDER2.minAgeMs / H, REMINDER2.maxAgeMs / H, REMINDER2.minAfterFirstMs / H], [22, 48, 12]);
  check("lembrete 2: pedido de 24 h, 1º há 23 h → sai", isReminder2Due(base, agora), true);
  check("lembrete 2: pedido de 21 h → ainda não", isReminder2Due({ ...base, createdAt: new Date(agora - 21 * H) }, agora), false);
  check("lembrete 2: pedido de 49 h → não sai mais", isReminder2Due({ ...base, createdAt: new Date(agora - 49 * H) }, agora), false);
  check("lembrete 2: já enviado → não repete", isReminder2Due({ ...base, paymentReminder2At: new Date(agora - H) }, agora), false);
  check("lembrete 2: sem o 1º → espera o 1º", isReminder2Due({ ...base, paymentReminderAt: null }, agora), false);
  check("lembrete 2: 1º saiu há 3 h → espera (mínimo 12 h)", isReminder2Due({ ...base, paymentReminderAt: new Date(agora - 3 * H) }, agora), false);
  check("lembrete 2: pedido pago ou cancelado → não sai", [isReminder2Due({ ...base, paymentStatus: "paid" }, agora), isReminder2Due({ ...base, status: "canceled" }, agora)], [false, false]);

  const m = paymentReminder2Email(settings, BASE, order, items, pix);
  const t = text(m.html);
  check("lembrete 2: assunto diferente do 1º", [m.subject, m.subject === paymentReminderEmail(settings, BASE, order, items, null).subject], ["Seu pedido #1008 continua guardado ✦ LENTO", false]);
  check("lembrete 2: título e pedido guardado", [t.includes("Maria, seu pedido continua guardado."), t.includes("O pedido #1008 está aqui")], [true, true]);
  check("lembrete 2: peças do pedido", t.includes("Camiseta E02 Run Club Off-White"), true);
  check("lembrete 2: botão Finalizar pagamento leva a /pedido/<token>/pagar", [t.includes("Finalizar pagamento"), m.html.includes(`${BASE}/pedido/tok123/pagar`)], [true, true]);
  check("lembrete 2: aviso do código do Pix no WhatsApp", t.includes("No Pix, a InfinitePay manda um código no WhatsApp do celular cadastrado para confirmar. Deixe o celular por perto."), true);
  check("lembrete 2: Pix do pedido com a %", t.includes("No Pix: R$ 107,91 (10% de desconto). No cartão: R$ 119,90."), true);
  check("lembrete 2: sem desconto no Pix, sem a linha", text(paymentReminder2Email(settings, BASE, order, items, null).html).includes("No Pix: "), false);
  check("lembrete 2: prazo igual ao da loja", t.includes("Chega em até 12 dias úteis"), true);
  check("lembrete 2: dúvida → responder ou WhatsApp", [t.includes("É só responder este e-mail ou chamar no WhatsApp"), m.html.includes("wa.me/5511900000000")], [true, true]);
  check("lembrete 2: sem cupom, sem urgência, sem palavra proibida", [/cupom/i.test(t), URGENCY.test(t), FORBIDDEN.test(t)], [false, false, false]);
}

// --- Resultado e ponto de equilíbrio (painel Despesas, 23/12): números de referência do dono
{
  // receitas reais dos 3 pedidos pagos; a fábrica por pedido é fictícia, só a soma (R$ 311,37) é a de referência
  const pedidos = [
    { id: 3, numero: 1003, pagoEm: null, receitaCents: 12644, fabricaCents: 8400 },
    { id: 4, numero: 1004, pagoEm: null, receitaCents: 9592, fabricaCents: 6037 },
    { id: 19, numero: 1019, pagoEm: null, receitaCents: 25899, fabricaCents: 16700 },
  ];
  check("resultado: padrões 1% (sem CNPJ, só a taxa do Pix) e R$ 70 por pedido", [IMPOSTO_E_TAXA_PCT_PADRAO, MARGEM_POR_PEDIDO_CENTS], [1, 7000]);
  // como era até 23/12 (7%, a premissa vem de configuração): os números de referência daquele dia
  const r = calcularResultado(pedidos, 37364, 7);
  check("resultado a 7%: receita, fábrica, imposto, sobrou", [r.receitaCents, r.fabricaCents, r.impostoCents, r.sobrouCents], [48135, 31137, 3369, 13629]);
  check("resultado a 7%: despesas, resultado, falta, % do caminho", [r.despesasCents, r.resultadoCents, r.faltaCents, r.progressoPct], [37364, -23735, 23735, 36]);
  check("resultado a 7%: pedidos que faltam (sem anúncio, R$ 30, R$ 60)", [0, 3000, 6000].map((a) => pedidosParaEmpatar(r.faltaCents, a)), [4, 6, 24]);
  check("resultado: anúncio maior que a margem → nunca empata", [pedidosParaEmpatar(r.faltaCents, 7000), pedidosParaEmpatar(r.faltaCents, 9000)], [null, null]);
  check("resultado: já empatou → 0 pedidos e 100%", [pedidosParaEmpatar(0, 3000), calcularResultado(pedidos, 10000).progressoPct, calcularResultado(pedidos, 10000).faltaCents], [0, 100, 0]);
  // 24/12: padrão 1% e o Higgsfield real (despesas R$ 375,53)
  const h = calcularResultado(pedidos, 37553);
  check("resultado a 1%: taxa, sobrou, falta, % (43,98% → 44)", [h.impostoCents, h.sobrouCents, h.faltaCents, h.progressoPct], [481, 16517, 21036, 44]);
  check("resultado a 1%: pedidos que faltam (sem anúncio, R$ 30, R$ 60)", [0, 3000, 6000].map((a) => pedidosParaEmpatar(h.faltaCents, a, 7000)), [4, 6, 22]);
  check("resultado: margem de configuração muda os cenários (R$ 50 → 5, 11, nunca)", [0, 3000, 6000].map((a) => pedidosParaEmpatar(h.faltaCents, a, 5000)), [5, 11, null]);
  check("resultado: falta pouco → nunca mostra 100%", calcularResultado(pedidos, 16518).progressoPct, 99);
  check("premissas: rótulo da cascata", [rotuloImposto(0), rotuloImposto(1), rotuloImposto(1.5), rotuloImposto(6)], ["Taxa do Pix", "Taxa do Pix", "Imposto e taxa", "Imposto e taxa"]);
  check("premissas: vírgula ou ponto, R$ opcional", [lerPremissas("1,5", "70"), lerPremissas("0", "R$ 70,50"), lerPremissas("30", "500.00")], [
    { ok: true, premissas: { impostoPct: 1.5, margemCents: 7000 } },
    { ok: true, premissas: { impostoPct: 0, margemCents: 7050 } },
    { ok: true, premissas: { impostoPct: 30, margemCents: 50000 } },
  ]);
  check("premissas: inválidas são recusadas", [lerPremissas("31", "70").ok, lerPremissas("-1", "70").ok, lerPremissas("abc", "70").ok, lerPremissas("1", "500,01").ok, lerPremissas("1", "").ok, lerPremissas("", "70").ok, lerPremissas("1e3", "70").ok], [false, false, false, false, false, false, false]);
  check("premissas: configuração sem o campo usa o padrão; valor salvo manda", [parseSettings({}).finance, parseSettings({ finance: { impostoPct: 6, margemCents: 9000 } }).finance], [{ impostoPct: 1, margemCents: 7000 }, { impostoPct: 6, margemCents: 9000 }]);
  const semCusto = calcularResultado([...pedidos, { id: 20, numero: 1020, pagoEm: null, receitaCents: 20382, fabricaCents: null }], 37364);
  check("resultado: pedido pago sem custo da fábrica é listado (não some zero calado)", semCusto.semCustoFabrica, [1020]);
}

// --- Aviso de pedido novo no painel (23/12): o que é teste, o que é novo, o que já foi visto
{
  const T = (h: number) => new Date(Date.parse("2026-12-23T12:00:00Z") + h * 3600_000).toISOString();
  const ped = (id: number, criado: number, pago: number | null): RecentOrder => ({ id, numero: 1000 + id, criadoEm: T(criado), pagoEm: pago == null ? null : T(pago), pago: pago != null, valorCents: 11990 });
  check("aviso: pedido de teste (pagamento simulado ou origem teste) não avisa", [
    isTestOrder({ paymentProvider: "teste", utmSource: null }),
    isTestOrder({ paymentProvider: "infinitepay", utmSource: "Teste" }),
    isTestOrder({ paymentProvider: "infinitepay", utmSource: "meta" }),
    isTestOrder({ paymentProvider: "infinitepay", utmSource: undefined }),
  ], [true, true, false, false]);
  const s0 = initialState(T(0));
  const antigos = [ped(1, -5, -4), ped(2, -3, null)];
  check("aviso: primeira vez no navegador → nada antigo avisa", pendingAlerts(antigos, s0), { pagos: [], criados: [] });
  const lista = [...antigos, ped(3, 1, 2), ped(4, 1, null)];
  const a1 = pendingAlerts(lista, s0);
  check("aviso: pago depois de abrir → verde; criado depois → amarelo", [a1.pagos.map((o) => o.id), a1.criados.map((o) => o.id)], [[3], [4]]);
  check("aviso: pedido antigo pago agora também avisa (o pagamento é novo)", pendingAlerts([ped(5, -30, 1)], s0).pagos.map((o) => o.id), [5]);
  const s1 = markSeen(s0, ped(4, 1, null));
  check("aviso: visto como aguardando → some", pendingAlerts(lista, s1).criados.length, 0);
  check("aviso: visto como aguardando e depois pago → volta a avisar, agora verde", pendingAlerts([ped(4, 1, 3)], s1).pagos.map((o) => o.id), [4]);
  const s2 = markSeen(s1, ped(3, 1, 2));
  check("aviso: pago visto não volta", pendingAlerts(lista, s2).pagos.length, 0);
  check("aviso: marcar como vistos zera tudo até agora", pendingAlerts(lista, markAllSeen(T(5))), { pagos: [], criados: [] });
  check("aviso: estado guardado ida e volta; lixo vira null (sem alarme)", [parseState(JSON.stringify(s2)), parseState("{x"), parseState(JSON.stringify({ desde: "ontem" })), parseState(null)], [s2, null, null, null]);
  const c0 = arrivals(null, a1);
  check("aviso: 1ª resposta depois de abrir não conta como chegada (sem som)", [c0.pagos, c0.criados], [0, 0]);
  const c1 = arrivals(c0.keys, pendingAlerts([...lista, ped(6, 4, 4.5)], s0));
  check("aviso: pedido pago que chega com o painel aberto → chegada", [c1.pagos, c1.criados], [1, 0]);
  check("aviso: espera 60 s; com erro dobra até 10 min", [0, 1, 2, 5, 9].map(nextDelayMs), [60000, 120000, 240000, 600000, 600000]);
}

// --- CPF primeiro (18/12): ordem da etapa 1, máscara, validação e quando e-mail, nome e celular aparecem
{
  check("etapa 1 começa pelo CPF", [...STEP1_FIELDS], ["document", "email", "name", "phone"]);
  check("máscara do CPF enquanto digita", ["111", "1114447", "11144477735", "111.444.777-3599"].map(formatCpf), ["111", "111.444.7", "111.444.777-35", "111.444.777-35"]);
  check("CPF válido e inválido", [isValidCpf("111.444.777-35"), isValidCpf("111.444.777-34"), isValidCpf("111.111.111-11"), isValidCpf("")], [true, false, false, false]);
  const vazio = { document: "", email: "", name: "", phone: "" };
  check("sem CPF: e-mail, nome e celular escondidos", showContactFields(vazio, {}, isValidCpf), false);
  check("CPF pela metade ou errado: continuam escondidos", [showContactFields({ ...vazio, document: "111.444.7" }, {}, isValidCpf), showContactFields({ ...vazio, document: "111.444.777-34" }, {}, isValidCpf)], [false, false]);
  check("CPF completo e válido: aparecem", showContactFields({ ...vazio, document: "111.444.777-35" }, {}, isValidCpf), true);
  check("e-mail já preenchido (aparelho ou preenchimento automático): aparecem mesmo sem CPF", showContactFields({ ...vazio, email: "teste@example.com" }, {}, isValidCpf), true);
  check("erro no e-mail a mostrar: aparecem", showContactFields(vazio, { email: "Informe seu e-mail." }, isValidCpf), true);
}

// --- prazo em época do mês (src/lib/arrival.ts): sem data exata, pulando fim de semana e feriado
{
  const brt = (s: string) => new Date(`${s}T12:00:00-03:00`).getTime();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  check("18/12 + 12 dias úteis (pula fins de semana, 25/12 e 01/01) = 07/01", iso(arrivalDate(brt("2026-12-18"), 12)), "2027-01-07");
  check("18/12 → início de janeiro", arrivalText(brt("2026-12-18"), 12), "Pedidos de hoje chegam no início de janeiro");
  check("02/12 → meados de dezembro", arrivalText(brt("2026-12-02"), 12), "Pedidos de hoje chegam em meados de dezembro");
  check("12/01 → fim de janeiro", arrivalText(brt("2027-01-12"), 12), "Pedidos de hoje chegam no fim de janeiro");
  check("23h59 de 18/12 em Brasília ainda é 18/12", iso(arrivalDate(new Date("2026-12-18T23:59:00-03:00").getTime(), 1)), "2026-12-21");
  check("sem prazo configurado: nada", [arrivalText(brt("2026-12-18"), 0), arrivalText(brt("2026-12-18"), null)], [null, null]);
  check("sem palavras proibidas", /produ|sob demanda|sob encomenda|natal|presente/i.test(arrivalText(brt("2026-12-18"), 12) ?? ""), false);
}

// --- link de pagamento: a InfinitePay recusou os parâmetros (#1011) → tenta uma vez sem o pré-preenchimento do cliente
void (async () => {
  const calls: Record<string, unknown>[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: string, init: { body: string }) => {
    const b = JSON.parse(init.body) as Record<string, unknown>;
    calls.push(b);
    if (b.customer) return new Response(JSON.stringify({ message: "Invalid checkout link params" }), { status: 422 });
    return new Response(JSON.stringify({ url: "https://checkout.infinitepay.io/x" }), { status: 200 });
  }) as unknown as typeof fetch;
  try {
    const input = {
      orderNsu: "1",
      items: [{ description: "E01 · Branco Gelo / P", quantity: 1, priceCents: 13990 }],
      redirectUrl: "https://example.com/r",
      webhookUrl: "https://example.com/w",
      customer: { name: "Teste Simulacao", email: "teste@example.com", phone: "+5511999990000" },
      address: { cep: "01310100", street: "Av", number: "1", neighborhood: "B", city: "C", state: "SP" },
      pixDiscountPercent: 10,
      installmentsNoInterest: 3,
    };
    const r = await createCheckoutLink({ handle: "loja", apiKey: "" }, input);
    check("link: recusado com cliente, sai sem ele", [r.url, calls.length, "customer" in calls[1], "address" in calls[1], (calls[1].items as unknown[]).length], ["https://checkout.infinitepay.io/x", 2, false, false, 1]);
  } finally {
    globalThis.fetch = realFetch;
  }

  // --- gasto da Meta (23/12): duas contas, paginação, só LENTO, troca segura dos lotes (respostas simuladas, sem rede)
  check("meta: contas fixas + env, sem repetir", [
    metaAccountIds({}),
    metaAccountIds({ META_AD_ACCOUNT_ID: "act_2217387879164974" }),
    metaAccountIds({ META_AD_ACCOUNT_IDS: "999888777, 3765004703782009 ,abc" }),
  ], [
    ["3765004703782009", "2217387879164974"],
    ["3765004703782009", "2217387879164974"],
    ["3765004703782009", "2217387879164974", "999888777"],
  ]);
  check("meta: só campanhas LENTO (qualquer caixa), nunca ECL nem Luminar", [
    "LENTO | Frio | Carrinho", "Lento Vendas Claude Duet 20DEZ26", "lento remarketing", "ECL | Casamentos", "ECL + LENTO teste", "Luminar | Leads", "Eu Casei de Lafer | Noivas", "", null,
  ].map((n) => isLentoCampaign(n)), [true, true, true, false, false, false, false, false, false]);
  check("meta: na conta nova (só LENTO) toda campanha conta, menos ECL e Luminar; na antiga, só com LENTO no nome", [
    isLentoCampaign("Frio carrinho | antes do recesso (até 23/12)", "2217387879164974"),
    isLentoCampaign("Frio carrinho | antes do recesso (até 23/12)", "3765004703782009"),
    isLentoCampaign("ECL | Casamentos", "2217387879164974"),
    isLentoCampaign("Eu Casei de Lafer | LENTO", "3765004703782009"),
    isLentoCampaign("Luminar | Leads", "2217387879164974"),
  ], [true, false, false, false, false]);

  const range = { since: "2026-12-02", until: "2026-12-23" };
  const resp = (data: unknown[], next?: string) => new Response(JSON.stringify({ data, ...(next ? { paging: { next } } : {}) }), { status: 200 });
  const linha = (campaign_name: string, date_start: string, spend: string) => ({ campaign_name, date_start, spend, account_currency: "BRL" });
  const pedidas: string[] = [];
  const fakeFetch = (respostas: Record<string, () => Response>) => (async (url: string, init: { headers: Record<string, string> }) => {
    pedidas.push(url);
    if (init.headers.Authorization !== "Bearer TOKEN-FALSO") return new Response("{}", { status: 400 });
    const conta = /act_(\d+)/.exec(url)?.[1] ?? "";
    const pagina = new URL(url).searchParams.get("after") ?? "1";
    return (respostas[`${conta}:${pagina}`] ?? (() => new Response(JSON.stringify({ error: { message: "sem acesso" } }), { status: 403 })))();
  });
  const antiga = "3765004703782009";
  const nova = "2217387879164974";
  const ok = fakeFetch({
    [`${antiga}:1`]: () => resp([linha("LENTO | Frio", "2026-12-02", "40.39"), linha("ECL | Casamentos", "2026-12-02", "99.00"), linha("Luminar | Leads", "2026-12-07", "50.00")], `https://graph.facebook.com/act_${antiga}/insights?after=2`),
    [`${antiga}:2`]: () => resp([linha("LENTO | Frio", "2026-12-10", "60.00"), linha("lento quente", "2026-12-10", "15.75")]),
    [`${nova}:1`]: () => resp([linha("LENTO Vendas Claude Duet 20DEZ26", "2026-12-20", "7.37"), linha("LENTO | Remarketing", "2026-12-22", "20.00")]),
  });
  const rA = await readAccountSpend(antiga, range, "TOKEN-FALSO", ok);
  const rN = await readAccountSpend(nova, range, "TOKEN-FALSO", ok);
  check("meta: conta antiga com 2 páginas, sem ECL nem Luminar", [rA.ok, [...rA.days]], [true, [["2026-12-02", 4039], ["2026-12-10", 7575]]]);
  check("meta: conta nova lida", [rN.ok, rN.currency, [...rN.days]], [true, "BRL", [["2026-12-20", 737], ["2026-12-22", 2000]]]);
  check("meta: janela por time_range (não last_7d) e o token só no cabeçalho", [pedidas[0].includes("time_range"), pedidas.some((u) => u.includes("last_7d")), pedidas.some((u) => u.includes("TOKEN-FALSO"))], [true, false, false]);

  const lotes = [parseLote("lote:lento:2026-12-06_18", 10774)!, parseLote("lote:lento:2026-12-19_23", 3786)!];
  check("meta: lote lido do external_ref", lotes[0], { ref: "lote:lento:2026-12-06_18", cents: 10774, from: "2026-12-06", to: "2026-12-18" });
  // dias reais desde 06/12 = 75,75 + 7,37 + 20,00 = 103,12 ≥ metade de 145,60 → troca
  const troca = planMetaSwap([rA, rN], lotes, range);
  check("meta: tudo lido e soma plausível → lotes saem e todos os dias entram", [troca.removeLotes, troca.rows.length, troca.totalDiarioCents, troca.totalLotesCents], [true, 4, 14351, 14560]);

  const falhaNova = await readAccountSpend(nova, range, "TOKEN-FALSO", fakeFetch({}));
  check("meta: token sem acesso a uma conta → erro sem token no texto", [falhaNova.ok, /403/.test(falhaNova.error ?? ""), /TOKEN-FALSO/.test(falhaNova.error ?? "")], [false, true, false]);
  const parcial = planMetaSwap([rA, falhaNova], lotes, range);
  check("meta: falha parcial → lotes ficam e só os dias fora dos lotes entram (sem contar em dobro)", [parcial.removeLotes, parcial.rows.map((r) => r.day), /leitura incompleta/.test(parcial.motivo)], [false, ["2026-12-02"], true]);

  const pouco = planMetaSwap([{ ...rA, days: new Map([["2026-12-02", 4039], ["2026-12-10", 1000]]) }, { ...rN, days: new Map() }], lotes, range);
  check("meta: soma diária menor que metade dos lotes → lotes ficam (guarda)", [pouco.removeLotes, /metade/.test(pouco.motivo), pouco.rows.map((r) => r.day)], [false, true, ["2026-12-02"]]);
  check("meta: janela que não cobre os lotes → lotes ficam", planMetaSwap([rA, rN], lotes, { since: "2026-12-17", until: "2026-12-23" }).removeLotes, false);
  check("meta: sem lotes → grava tudo", planMetaSwap([rA, rN], [], range).rows.length, 4);

  const usd = await readAccountSpend(nova, range, "TOKEN-FALSO", fakeFetch({ [`${nova}:1`]: () => resp([{ ...linha("LENTO | X", "2026-12-20", "5.00"), account_currency: "USD" }]) }));
  check("meta: conta em outra moeda não é somada (e segura os lotes)", [usd.ok, usd.days.size, /USD/.test(usd.error ?? "")], [false, 0, true]);
  const semNome = await readAccountSpend(nova, range, "TOKEN-FALSO", fakeFetch({ [`${nova}:1`]: () => resp([linha("Frio carrinho | antes do recesso (até 23/12)", "2026-12-22", "20.89"), linha("Frio carrinho | antes do recesso (até 23/12)", "2026-12-23", "13.88")]) }));
  check("meta: importação conta a campanha da conta nova sem LENTO no nome", [...semNome.days], [["2026-12-22", 2089], ["2026-12-23", 1388]]);

  // --- "Anúncios agora" (24/12): saldo, gasto e teto ao vivo (respostas simuladas, sem rede)
  check("teto: blocos de 7 dias desde 24/12, com a virada de 30/12 para 31/12", ["2026-12-24", "2026-12-30", "2026-12-31", "2027-01-06", "2027-01-07"].map((d) => Object.values(semanaDoTeto(d)).join(" a ")), [
    "2026-12-24 a 2026-12-30", "2026-12-24 a 2026-12-30", "2026-12-31 a 2027-01-06", "2026-12-31 a 2027-01-06", "2027-01-07 a 2027-01-13",
  ]);
  const pagoEm = (iso: string, receitaCents = 12644) => ({ pagoEm: new Date(iso), receitaCents });
  // 30/12 23h30 e 31/12 00h30 em Brasília: uma compra em cada semana
  const naVirada = [pagoEm("2026-12-31T02:30:00Z"), pagoEm("2026-12-31T03:30:00Z"), { pagoEm: null, receitaCents: 0 }];
  check("teto: R$ 180 + R$ 70 por pedido pago na semana (hora de Brasília)", [
    calcularTeto(semanaDoTeto("2026-12-30"), naVirada, 2240, true),
    calcularTeto(semanaDoTeto("2026-12-31"), naVirada, 25_000, true),
    calcularTeto(semanaDoTeto("2026-12-24"), [], 17_999, true).bateu,
    calcularTeto(semanaDoTeto("2026-12-24"), [], 18_000, true).bateu,
  ], [
    { inicio: "2026-12-24", fim: "2026-12-30", gastoCents: 2240, gastoLidoCents: 2240, tetoCents: 25_000, restaCents: 22_760, pedidosPagos: 1, bateu: false },
    { inicio: "2026-12-31", fim: "2027-01-06", gastoCents: 25_000, gastoLidoCents: 25_000, tetoCents: 25_000, restaCents: 0, pedidosPagos: 1, bateu: true },
    false,
    true,
  ]);
  check("teto: se faltou ler uma conta, não diz quanto sobra; só diz que bateu quando o lido já passa", [
    [30, 18_100].map((v) => calcularTeto(semanaDoTeto("2026-12-24"), [], v, false)).map((t) => [t.gastoCents, t.gastoLidoCents, t.restaCents, t.bateu]),
  ], [[[null, 30, null, null], [null, 18_100, null, true]]]);

  check("saldo: valores que dá para ler com certeza", [
    "Saldo disponível (R$ 1.234,56 BRL)", "Available Balance (R$1,234.56 BRL)", "Saldo disponível (R$\u00a022,09)", "22.09 BRL", "R$ 1.234", "R$ 0,00", "Saldo (-R$3,50)", "R$ 22,09 (R$ 22,09)",
  ].map(valorEmReais), [123_456, 123_456, 2209, 2209, 123_400, 0, -350, 2209]);
  check("saldo: na dúvida, null (nunca um número errado)", [
    "Visa *1234", "", null, "R$ 1 234,56", "R$ 22,09 de R$ 100,00", "R$ 1,234,56", "R$ 22,9", "USD 22.09", "R$ 12.34.56",
  ].map(valorEmReais), [null, null, null, null, null, null, null, null, null]);

  type Resposta = { status?: number; body: unknown };
  const erroMeta = (code: number, message: string): Resposta => ({ status: 400, body: { error: { code, message, type: "OAuthException" } } });
  const semAcesso = erroMeta(200, "(#200) Ad account owner has NOT grant ads_management or ads_read permission");
  const lista = (data: unknown[]): Resposta => ({ body: { data } });
  const saldoPix = (texto: string): Resposta => ({ body: { funding_source_details: { id: "1", display_string: texto, type: 20 }, is_prepay_account: true, id: "act_1" } });
  const gasto = (id: string, nome: string, dia: string, spend: string) => ({ campaign_id: id, campaign_name: nome, date_start: dia, spend, account_currency: "BRL" });
  const conjunto = (extra: object = {}) => ({ data: [{ effective_status: "ACTIVE", daily_budget: "1500", ...extra }] });
  // números de 24/12 às 20h, os mesmos do conector da Meta: R$ 22,10 na antiga e R$ 0,30 na nova
  const certo: Record<string, Resposta> = {
    [`${antiga}:conta`]: { body: { account_status: 1, currency: "BRL" } },
    [`${antiga}:saldo`]: saldoPix("Saldo disponível (R$ 22,09 BRL)"),
    [`${antiga}:insights`]: lista([
      gasto("1", "LENTO Vendas Claude Duet 20DEZ26", "2026-12-24", "13.67"),
      gasto("2", "LENTO | Frio | carrinho (25-54) | teste 7 dias", "2026-12-24", "8.43"),
      gasto("9", "ECL | Casamentos", "2026-12-24", "4.00"),
      gasto("1", "LENTO Vendas Claude Duet 20DEZ26", "2026-12-23", "15.00"),
      gasto("8", "Luminar | Leads", "2026-12-22", "9.90"),
    ]),
    [`${antiga}:campaigns`]: lista([
      { id: "2", name: "LENTO | Frio | carrinho (25-54) | teste 7 dias", effective_status: "ACTIVE", daily_budget: "1100", adsets: conjunto({ daily_budget: undefined }) },
      { id: "1", name: "LENTO Vendas Claude Duet 20DEZ26", effective_status: "ACTIVE", adsets: conjunto() },
      { id: "9", name: "ECL | Casamentos", effective_status: "ACTIVE", adsets: conjunto() },
    ]),
    [`${nova}:conta`]: { body: { account_status: 1, currency: "BRL" } },
    [`${nova}:saldo`]: saldoPix("Available Balance (R$56.92 BRL)"),
    [`${nova}:insights`]: lista([gasto("7", "Frio carrinho | antes do recesso (até 23/12)", "2026-12-23", "13.88"), gasto("7", "Frio carrinho | antes do recesso (até 23/12)", "2026-12-24", "0.30")]),
    [`${nova}:campaigns`]: lista([{ id: "7", name: "Frio carrinho | antes do recesso (até 23/12)", effective_status: "ACTIVE", adsets: conjunto({ end_time: "2026-12-24T12:59:00-0300" }) }]),
  };
  const urls: string[] = [];
  const graph = (respostas: Record<string, Resposta | Error>) => async (url: string, init: { headers: Record<string, string> }) => {
    urls.push(url);
    if (init.headers.Authorization !== "Bearer TOKEN-FALSO") return new Response("{}", { status: 400 });
    const u = new URL(url);
    const conta = /act_(\d+)/.exec(u.pathname)?.[1] ?? "me";
    const fim = u.pathname.split("/").pop() ?? "";
    const tipo = ["insights", "campaigns", "permissions", "adaccounts"].includes(fim) ? fim : u.searchParams.get("fields")?.includes("funding_source") ? "saldo" : "conta";
    const r = respostas[`${conta}:${tipo}`] ?? semAcesso;
    if (r instanceof Error) throw r;
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
  };
  const agora = Date.parse("2026-12-24T23:00:00Z");
  const ler = (respostas: Record<string, Resposta | Error>, extra: object = {}) => relatorioAnuncios({ token: "TOKEN-FALSO", pedidos: [], agora, fetchImpl: graph(respostas), ...extra });

  const r1 = await ler(certo, { pedidos: [pagoEm("2026-12-09T15:00:00Z", 9592), pagoEm("2026-11-30T15:00:00Z", 5000)] });
  check("anúncios agora: tudo lido, hoje e semana iguais aos da Meta (sem ECL nem Luminar)", [r1.completo, r1.gastoHojeCents, r1.contas.map((c) => c.hojeCents), r1.semana.gastoCents, r1.semana.tetoCents, r1.semana.restaCents, r1.contas.flatMap((c) => c.falhas)], [true, 2240, [2210, 30], 2240, 18_000, 15_760, []]);
  const real = interpretarSaldo({ ok: true, json: saldoPix("Saldo disponível (R$ 125,78 BRL)").body });
  check("saldo: a API manda o da tela da Meta, com imposto (125,78 = 110,50 de anúncio)", [real.telaCents, real.anuncioCents], [12578, 11050]);
  // 24/12: 22,09 vistos na tela + recarga de 135,00 − (0,70 da noite de 23/12 + 26,77 de 24/12) com imposto; a API mandou 125,78
  check("saldo: a conta de 24/12 fecha com a leitura real, com folga de 5 centavos", Math.abs(2209 + 13500 - (70 + 2677) / (1 - IMPOSTO_META) - 12578) <= 5, true);
  check("anúncios agora: saldo da tela da Meta e o que dá de anúncio (22,09 com imposto = 19,41 de anúncio)", r1.contas.map((c) => [c.saldo.estado, c.saldo.anuncioCents, c.saldo.telaCents]), [["ok", 1941, 2209], ["ok", 5000, 5692]]);
  check("anúncios agora: dias de saldo pela conta inteira; conta sem nada rodando não gasta", r1.contas.map((c) => c.diasDeSaldo), [0.7, null]);
  check("anúncios agora: campanhas da LENTO, a encerrada aparece como encerrada e as de outros negócios só contam", r1.contas.map((c) => [c.campanhas.map((x) => [x.nome.slice(0, 13), x.situacao, x.orcamentoDiaCents, x.hojeCents]), c.outrasRodando]), [
    [[["LENTO Vendas ", "rodando", 1500, 1367], ["LENTO | Frio ", "rodando", 1100, 843]], 1],
    [[["Frio carrinho", "encerrada", null, 30]], 0],
  ]);
  check("anúncios agora: mês do portão só com pedidos do mês", r1.mes, { mes: "2026-12", receitaCents: 9592, pedidos: 1, metaCents: 1_000_000 });
  check("anúncios agora: avisa saldo para menos de 2 dias", r1.avisos, ["O saldo da Conta antiga (ECL + LENTO) dá para menos de 2 dias (R$ 19,41 de anúncio)."]);
  check("anúncios agora: token só no cabeçalho e fora do relatório", [urls.length, urls.some((u) => u.includes("TOKEN-FALSO")), JSON.stringify(r1).includes("TOKEN-FALSO")], [8, false, false]);
  check("dias de saldo: média dos dias com gasto; sem gasto ou sem saldo lido, null", [
    diasDeSaldo({ anuncioCents: 6000, contaInteiraPorDia: { "2026-12-23": 2000, "2026-12-22": 1000 }, hoje: "2026-12-24", rodando: true }),
    diasDeSaldo({ anuncioCents: 6000, contaInteiraPorDia: { "2026-12-23": 2000, "2026-12-24": 3000 }, hoje: "2026-12-24", rodando: true }),
    diasDeSaldo({ anuncioCents: 6000, contaInteiraPorDia: {}, hoje: "2026-12-24", rodando: true }),
    diasDeSaldo({ anuncioCents: null, contaInteiraPorDia: { "2026-12-23": 2000 }, hoje: "2026-12-24", rodando: true }),
  ], [4, 2, null, null]);

  const situacao = (c: object) => lerCampanha({ effective_status: "ACTIVE", ...c }, agora).situacao;
  check("campanha: a data manda mais que o 'ACTIVE' da Meta, e 1969 é o mesmo que sem data de fim", [
    situacao({ adsets: conjunto() }),
    situacao({ stop_time: "1969-12-31T15:59:59-0800", adsets: conjunto({ end_time: "1969-12-31T16:00:00-0800" }) }),
    situacao({ stop_time: "2026-12-24T19:59:00-0300", adsets: conjunto() }),
    situacao({ adsets: conjunto({ end_time: "2026-12-24T20:01:00-0300" }) }),
    situacao({ adsets: { data: [{ effective_status: "PAUSED" }] } }),
    situacao({ effective_status: "WITH_ISSUES", adsets: conjunto() }),
    situacao({ effective_status: "IN_PROCESS", adsets: conjunto() }),
  ], ["rodando", "rodando", "encerrada", "rodando", "sem conjunto rodando", "com problema", "em análise"]);
  const marcada = (c: object) => { const x = lerCampanha({ effective_status: "ACTIVE", ...c }, agora); return [x.situacao, x.inicio]; };
  check("campanha: publicada com data para começar aparece como agendada, e no dia passa a rodando", [
    marcada({ start_time: "2027-01-05T06:00:00-0300", adsets: conjunto({ start_time: "2027-01-05T06:00:00-0300" }) }),
    marcada({ adsets: conjunto({ start_time: "2026-12-24T20:01:00-0300" }) }),
    marcada({ start_time: "2026-12-24T19:59:00-0300", adsets: conjunto({ start_time: "2026-12-24T19:59:00-0300" }) }),
    marcada({ start_time: "2026-12-20T06:00:00-0300", adsets: { data: [...conjunto({ start_time: "2026-12-20T06:00:00-0300" }).data, ...conjunto({ start_time: "2027-01-05T06:00:00-0300" }).data] } }),
  ], [["agendada", "2027-01-05T09:00:00.000Z"], ["agendada", "2026-12-24T23:01:00.000Z"], ["rodando", null], ["rodando", null]]);
  const picole = lista([{ id: "20", name: "LENTO | Desconto com pressa", effective_status: "ACTIVE", daily_budget: "2000", start_time: "2027-01-05T06:00:00-0300", adsets: conjunto({ daily_budget: undefined, start_time: "2027-01-05T06:00:00-0300" }) }]);
  const agendada = async (saldo: string) => { const x = await ler({ ...certo, [`${nova}:campaigns`]: picole, [`${nova}:saldo`]: saldoPix(saldo) }); return [x.contas[1].rodando, x.contas[1].campanhas[0].situacao, x.avisos.filter((v) => v.includes("Conta nova"))]; };
  check("anúncios agora: campanha agendada em conta sem saldo avisa para recarregar antes; com saldo, não avisa", [await agendada("R$ 0,07"), await agendada("R$ 159,00")], [
    [false, "agendada", ["Uma campanha começa em 05/01 na Conta nova (LENTO), que tem R$ 0,06 de saldo: recarregue antes, senão ela não roda."]],
    [false, "agendada", []],
  ]);

  // saldo sem permissão: de dois jeitos (campo não vem ou erro só nele); o gasto continua
  const r2 = await ler({ ...certo, [`${antiga}:saldo`]: { body: { id: "act_1" } }, [`${nova}:saldo`]: semAcesso });
  check("anúncios agora: sem permissão para o saldo, o gasto continua certo", [r2.completo, r2.semana.gastoCents, r2.contas.map((c) => [c.saldo.estado, c.saldo.telaCents, c.problema]), r2.avisos], [true, 2240, [["sem-permissao", null, null], ["sem-permissao", null, null]], []]);

  check("anúncios agora: saldo negado pela Meta pede o clique certo e guarda o código dela para o log", [r2.contas.map((c) => c.falhas.map((f) => [f.leitura, f.motivo.includes("Gerenciar conta de anúncios"), f.detalhe])), relatorioParaLog(r2)[1].includes("[200: (#200) Ad account owner")], [
    [[["saldo", true, undefined]], [["saldo", true, "200: (#200) Ad account owner has NOT grant ads_management or ads_read permission"]]],
    true,
  ]);

  // token sem acesso a uma conta: incompleto e avisado, nunca zero
  const soNova = Object.fromEntries(Object.entries(certo).filter(([k]) => k.startsWith(nova)));
  const r3 = await ler(soNova);
  check("anúncios agora: conta sem acesso vira 'não lido' e o total da semana fica em aberto (nunca menor do que é)", [r3.completo, r3.contas[0].hojeCents, r3.contas[0].problema, r3.gastoHojeCents, r3.semana.gastoCents, r3.semana.gastoLidoCents, r3.semana.restaCents, r3.semana.bateu, r3.avisos], [
    false, null, { tipo: "permissao", motivo: "o token não tem acesso a esta conta de anúncios" }, null, null, 30, null, null,
    ["Falta ler o gasto da Conta antiga (ECL + LENTO). Sem isso, o total da semana não fecha."],
  ]);

  const vencido = erroMeta(190, "Error validating access token: EAABsbCS1234 Session has expired");
  const r4 = await ler(Object.fromEntries(Object.keys(certo).map((k) => [k, vencido])));
  check("anúncios agora: token vencido, com o motivo e sem o token no texto", [r4.completo, r4.contas.map((c) => c.problema), r4.avisos.length, JSON.stringify(r4).includes("EAAB")], [false, Array(2).fill({ tipo: "token", motivo: "o token da Meta venceu ou foi cancelado (precisa gerar outro)" }), 1, false]);

  const r5 = await ler({ ...certo, [`${antiga}:saldo`]: { body: { funding_source_details: { id: "1", display_string: "Visa *4321", type: 1 }, is_prepay_account: false } }, [`${nova}:saldo`]: saldoPix("Saldo: consulte a tela 123") });
  check("anúncios agora: cartão nunca vira valor (nem o final dele aparece) e texto estranho não vira número", [r5.contas.map((c) => [c.saldo.estado, c.saldo.telaCents, c.saldo.formato]), JSON.stringify(r5).includes("4321")], [[["nao-prepago", null, "tipo 1"], ["nao-lido", null, "Saldo: consulte a tela 999"]], false]);

  const r5b = await ler({ ...certo, [`${antiga}:saldo`]: { body: { funding_source_details: { id: "1", display_string: "Conta 987", type: 12 }, is_prepay_account: true } } });
  check("anúncios agora: conta pré-paga com tipo de saldo diferente não vira 'paga no cartão' nem número", [r5b.contas[0].saldo.estado, r5b.contas[0].saldo.anuncioCents, r5b.contas[0].saldo.formato, JSON.stringify(r5b).includes("987")], ["nao-lido", null, "tipo 12", false]);

  const r6 = await ler({ ...certo, [`${nova}:insights`]: Object.assign(new Error("demorou"), { name: "TimeoutError" }), [`${antiga}:campaigns`]: { status: 500, body: "<html>erro</html>" } });
  check("anúncios agora: demora ou erro da Meta em uma leitura não derruba as outras", [r6.completo, r6.contas[0].hojeCents, r6.contas[0].campanhas.length, r6.contas[1].hojeCents, r6.contas[1].saldo.telaCents, r6.contas.flatMap((c) => c.falhas.map((f) => f.leitura))], [false, 2210, 0, null, 5692, ["campanhas", "gasto"]]);

  const r7 = await relatorioAnuncios({ token: "  ", pedidos: [], agora });
  check("anúncios agora: sem token, avisa e não inventa número", [r7.semToken, r7.completo, r7.contas, r7.gastoHojeCents, r7.semana.gastoCents, r7.semana.restaCents, r7.avisos.length], [true, false, [], null, null, null, 1]);
  const r8 = await ler({ ...certo, [`${antiga}:insights`]: lista([gasto("1", "LENTO Duet", "2026-12-24", "181.00")]), [`${antiga}:saldo`]: saldoPix("R$ 0,00") });
  const parado = await ler({ ...certo, [`${nova}:saldo`]: saldoPix("R$ 0,00") });
  check("anúncios agora: saldo zerado em conta sem nada rodando não vira aviso", parado.avisos.some((a) => a.includes("Conta nova")), false);
  check("anúncios agora: teto batido e saldo zerado viram aviso", [r8.semana.bateu, r8.semana.restaCents, r8.avisos], [true, 0, ["O saldo da Conta antiga (ECL + LENTO) acabou: os anúncios dela param até recarregar.", "Teto da semana batido: R$ 181,30 de R$ 180,00."]]);

  const t1 = await conferirToken({ token: "TOKEN-FALSO", fetchImpl: graph({ "me:permissions": lista([{ permission: "ads_read", status: "granted" }, { permission: "email", status: "declined" }]), "me:adaccounts": lista([{ account_id: nova }]) }) });
  check("token: permissões dadas e contas que ele enxerga", t1, { permissoes: ["ads_read"], contas: [nova], motivo: null });
  check("log do build: uma linha por conta e uma da semana, sem token", [relatorioParaLog(r1).length, relatorioParaLog(r3)[0].includes("NÃO LIDA"), relatorioParaLog(r3)[2].includes("INCOMPLETA"), relatorioParaLog(r6)[0].includes("campanhas: não lidas"), relatorioParaLog(r7).length], [3, true, true, true, 1]);

  // --- chave do gerente (cabeçalho X-Lento-Key): só a certa passa
  const k = newReportKey();
  check("chave: a certa entra (com espaço sobrando também); errada, vazia, curta ou sem hash, não", [
    keyMatches(k.key, k.hash), keyMatches(` ${k.key}\n`, k.hash), keyMatches(newReportKey().key, k.hash), keyMatches("", k.hash), keyMatches(null, k.hash), keyMatches("curta", k.hash), keyMatches(k.key, null), keyMatches(k.key, "abc"), keyMatches(k.hash, k.hash),
  ], [true, true, false, false, false, false, false, false, false]);
  const feita = (min: number, ok: boolean) => ({ em: new Date(agora - min * 60_000).toISOString(), origem: "cron" as const, ok, resumo: "" });
  check("importação de carona: na 1ª vez, de hora em hora, ou 10 min depois de uma que não entrou inteira", [
    null, feita(5, true), feita(59, true), feita(60, true), feita(5, false), feita(10, false),
  ].map((i) => precisaImportar(i, agora)), [true, false, false, true, false, true]);
  check("chave: 32 bytes aleatórios, e o hash guardado não é a chave", [k.key.length, /^[\w-]+$/.test(k.key), k.hash.length, k.hash.includes(k.key)], [43, true, 64, false]);
})().then(
  () => console.log(`\n${n} conferências ok.`),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
