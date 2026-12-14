// Conferências do checkout que não precisam de banco nem de navegador: a frase do prazo, o armazenamento seguro e os
// e-mails do pedido (o "falta só o pagamento" e o "Em preparo").
// Uso: npm run test:checkout   (sai com erro se alguma conta não bater)
import { strict as assert } from "node:assert";
import type { Order, OrderItem } from "../src/db/schema";
import { orderOnTheWayEmail, orderPendingPaymentEmail } from "../src/lib/email-templates";
import { daysText, deliveryPromiseText } from "../src/lib/format";
import { posVendaConfig } from "../src/lib/pos-venda";
import { createSafeStorage } from "../src/lib/safe-storage";
import { parseSettings } from "../src/lib/settings-schema";

let n = 0;
function check(name: string, got: unknown, want: unknown) {
  assert.deepEqual(got, want, `${name}: veio ${JSON.stringify(got)}, esperado ${JSON.stringify(want)}`);
  n++;
  console.log(`ok  ${name}: ${JSON.stringify(got)}`);
}

// --- prazo prometido: "chega em {texto}"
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
  check("e-mail pendente: botão leva ao link do pagamento", m.html.includes('href="https://pagar.exemplo/abc"') && t.includes("Finalizar pagamento"), true);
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
  check("e-mail pendente: sem link, vai para a página do pedido", m.html.includes(`href="${BASE}/pedido/tok123"`), true);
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
  // "a caminho": o passo "Produzida" virou "Em preparo"
  const m = orderOnTheWayEmail(settings, BASE, { ...order, trackingCode: "AB123", carrier: "J&T", trackingUrl: null } as unknown as Order, items, posVendaConfig(settings));
  const t = text(m.html);
  check("e-mail 'a caminho': passo 'Em preparo' (sem 'Produzida')", [t.includes("Em preparo"), /produzid/i.test(t)], [true, false]);
}

console.log(`\n${n} conferências ok.`);
