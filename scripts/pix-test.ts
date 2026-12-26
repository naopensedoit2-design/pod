// Pix da loja (Mercado Pago): as contas e as regras que decidem se um pedido foi pago, sem rede e sem banco.
// Uso: npm run test:pix   (sai com erro se alguma conta não bater)
//
// Com o banco LOCAL e o Mercado Pago de mentira no ar (node scripts/mock-mercadopago.mjs 4030), o caminho inteiro também:
//   DATABASE_URL=postgres://postgres@localhost:5432/lento MERCADOPAGO_ACCESS_TOKEN=APP_USR-falso \
//   MERCADOPAGO_API_URL=http://localhost:4030 INFINITEPAY_HANDLE=teste-local INFINITEPAY_API_KEY=falsa \
//   npm run test:pix -- --banco
// Ele cria pedidos inventados, confere e apaga no fim. Recusa rodar com banco ou chaves de verdade.
import { strict as assert } from "node:assert";
import { createHmac } from "node:crypto";
import { centsToMpAmount, isNoticeSignatureValid, isPixCode, judgePaid, mpAmountToCents, orderIdFromNotice, orderNumberFromReference, pixDuration, pixOrderBody, readMpOrder, type MpPix } from "../src/lib/mercadopago-order";
import { chargeIsLive, CREATING_MS, MIN_LEFT_MS, NO_CODE_MS, pixState } from "../src/lib/pix-view";

let n = 0;
function check(name: string, got: unknown, want: unknown) {
  assert.deepEqual(got, want, `${name}: veio ${JSON.stringify(got)}, esperado ${JSON.stringify(want)}`);
  n++;
  console.log(`ok  ${name}: ${JSON.stringify(got)}`);
}
const throws = (f: () => unknown) => {
  try {
    f();
    return false;
  } catch {
    return true;
  }
};

const CODE = "00020126580014br.gov.bcb.pix0136b76aa9c2-2ec4-4110-954e-ebfe34f05b615204000053039865406200.005802BR5918TESTUSER20543760926009Sao Paulo62250521mpqrinter1046697480436304B70B";
const ID = "ORD01J49MMW3SSBK5PSV3DFR32959";

// --- dinheiro: centavos <-> texto da API, sem arredondar e sem inventar zero
check("valor: centavos viram texto com 2 casas", [10799, 100, 5, 29990, 1_234_567].map(centsToMpAmount), ["107.99", "1.00", "0.05", "299.90", "12345.67"]);
check("valor: zero, negativo e quebrado não viram cobrança", [0, -1, 10.5, NaN].map((v) => throws(() => centsToMpAmount(v))), [true, true, true, true]);
check("valor: a leitura desfaz a escrita", [10799, 100, 5, 29990].map((c) => mpAmountToCents(centsToMpAmount(c))), [10799, 100, 5, 29990]);
check("valor: número e uma casa também; o que não dá para ler é null, nunca zero", ["50", 107.99, "0.1", "1.234,56", "", null, undefined, "abc", "1.999", -3].map(mpAmountToCents), [5000, 10799, 10, null, null, null, null, null, null, null]);

// --- o que vai para o Mercado Pago
{
  const b = pixOrderBody({ orderNumber: 1023, amountCents: 13495, email: "cliente@exemplo.test", description: "Pedido #1023 · LENTO" });
  check("cobrança: corpo exato (só o e-mail de quem paga; validade dentro do pagamento)", b, {
    type: "online",
    processing_mode: "automatic",
    external_reference: "LENTO-1023",
    description: "Pedido #1023 · LENTO",
    total_amount: "134.95",
    payer: { email: "cliente@exemplo.test" },
    transactions: { payments: [{ amount: "134.95", payment_method: { id: "pix", type: "bank_transfer" }, expiration_time: "P1D" }] },
  });
  check("validade: dias inteiros e horas no formato da API", [24, 48, 2, 36].map(pixDuration), ["P1D", "P2D", "PT2H", "PT36H"]);
  check("referência: só a nossa vira número de pedido", ["LENTO-1023", "LENTO-", "lento-1023", "OUTRA-1023", "LENTO-1023x", "", null, 1023].map(orderNumberFromReference), [1023, null, null, null, null, null, null, null]);
}

// --- copia e cola
check("código: o do exemplo da documentação passa; cortado, vazio ou outro texto, não", [CODE, CODE.slice(0, -1), "", "https://exemplo.test/pix", null, `x${CODE}`].map(isPixCode), [true, false, false, false, false, false]);

// --- leitura da resposta
type Raw = Record<string, unknown>;
const order = (status: string, detail: string, extra: Raw = {}, pay: Raw = {}): Raw => ({
  id: ID,
  external_reference: "LENTO-1023",
  total_amount: "134.95",
  status,
  status_detail: detail,
  transactions: { payments: [{ id: "PAY01J49MMW3SSBK5PSV3DJ1Y2M8E", amount: "134.95", status, status_detail: detail, date_of_expiration: "2026-12-28T12:00:00.000-03:00", payment_method: { id: "pix", type: "bank_transfer", qr_code: CODE }, ...pay }] },
  ...extra,
});
const read = (r: unknown) => readMpOrder(r)!;
{
  const p = read(order("action_required", "waiting_transfer"));
  check("leitura: cobrança nova", { ...p, expiresAt: p.expiresAt?.toISOString() }, {
    id: ID, paymentId: "PAY01J49MMW3SSBK5PSV3DJ1Y2M8E", state: "pending", status: "action_required", detail: "waiting_transfer", reference: "LENTO-1023", totalCents: 13495, paidCents: null, code: CODE, expiresAt: "2026-12-28T15:00:00.000Z", test: false,
  });
  const estados: [string, string][] = [
    ["processed", "accredited"], ["processed", "partially_refunded"], ["processed", "qualquer"], ["processing", "in_process"], ["in_review", "in_review"], ["created", "created"], ["canceled", "expired"], ["failed", "expired"], ["expired", "expired"],
    ["canceled", "canceled"], ["failed", "failed"], ["refunded", "refunded"], ["charged_back", "in_process"], ["", ""], ["approved", "accredited"], ["paid", "paid"],
  ];
  check("leitura: só processed/accredited é pago; situação desconhecida nunca é", estados.map(([s, d]) => read(order(s, d)).state), [
    "paid", "refunded", "unknown", "pending", "pending", "pending", "expired", "expired", "expired", "canceled", "canceled", "refunded", "refunded", "unknown", "unknown", "unknown",
  ]);
  check("leitura: o pagamento vencido vale mais que a order ainda aberta", read(order("action_required", "waiting_transfer", {}, { status: "expired", status_detail: "expired" })).state, "expired");
  check("leitura: sem id, lista ou texto não vira cobrança", [null, undefined, [], "x", {}, { id: "123" }, { id: "PAY01J49MMW3SSBK5PSV3DJ1Y2M8E" }].map(readMpOrder), Array(7).fill(null));
  const vazio = read({ id: ID });
  check("leitura: resposta pela metade não quebra nem aprova", [vazio.state, vazio.code, vazio.totalCents, vazio.expiresAt, vazio.reference], ["unknown", null, null, null, null]);
  check("leitura: cobrança feita com chave de teste é reconhecida", [read({ ...order("action_required", "waiting_transfer"), id: "ORDTST01KABCDEFGH12345" }).test, read(order("action_required", "waiting_transfer", {}, { payment_method: { qr_code: CODE, ticket_url: "https://www.mercadopago.com.br/sandbox/payments/1/ticket" } })).test], [true, true]);
}

// --- a pergunta que vale dinheiro: este pagamento paga este pedido?
{
  const pago = (extra: Raw = {}) => read(order("processed", "accredited", { total_paid_amount: "134.95", ...extra }));
  const exp = { orderNumber: 1023, amountCents: 13495 };
  const j = (mp: MpPix) => judgePaid(mp, exp);
  check("pago: situação, referência e valor certos", j(pago()), { ok: true, paidCents: 13495 });
  check("pago: a mais também vale", j(pago({ total_paid_amount: "140.00" })), { ok: true, paidCents: 14000 });
  check("pago: sem total pago, usa o valor da cobrança", j(pago({ total_paid_amount: undefined })), { ok: true, paidCents: 13495 });
  check("não aprova: valor menor, por 1 centavo", j(pago({ total_paid_amount: "134.94" })), { ok: false, reason: "valor-menor" });
  check("não aprova: referência de outro pedido ou sem referência", [j(pago({ external_reference: "LENTO-1024" })), j(pago({ external_reference: undefined }))], Array(2).fill({ ok: false, reason: "referencia" }));
  check("não aprova: valor ilegível", j(pago({ total_paid_amount: "muito", total_amount: "muito" })), { ok: false, reason: "valor-ilegivel" });
  check("não aprova: esperando, vencido, devolvido, desconhecido", (["action_required/waiting_transfer", "canceled/expired", "refunded/refunded", "x/y"] as const).map((s) => j(read(order(...(s.split("/") as [string, string]))))), Array(4).fill({ ok: false, reason: "nao-pago" }));
}

// --- aviso de pagamento
{
  const u = (s: string) => new URL(`https://loja.test/api/webhooks/mercadopago${s}`);
  check("aviso: id no endereço ou no corpo, sempre em maiúsculas; o resto é ignorado", [
    orderIdFromNotice(u(`?data.id=${ID.toLowerCase()}&type=order`), null),
    orderIdFromNotice(u(""), { data: { id: ID } }),
    orderIdFromNotice(u("?data.id=123456&type=payment"), { data: { id: "123456" } }),
    orderIdFromNotice(u(""), "texto"),
    orderIdFromNotice(u(`?data.id=${ID}'--`), null),
  ], [ID, ID, null, null, null]);

  const secret = "segredo-de-teste";
  const requestId = "bb56a2f1-6aae-46ac-982e-9dcd3581d08e";
  const sign = (text: string, s = secret) => createHmac("sha256", s).update(text).digest("hex");
  const v1 = sign(`id:${ID.toLowerCase()};request-id:${requestId};ts:1742505638683;`);
  const ok = { signature: `ts=1742505638683,v1=${v1}`, requestId, dataId: ID, secret };
  check("assinatura: a certa passa, com espaço e com letra maiúscula também", [isNoticeSignatureValid(ok), isNoticeSignatureValid({ ...ok, signature: ` ts=1742505638683 , v1=${v1.toUpperCase()}` })], [true, true]);
  check("assinatura: outro id, outro segredo, outra hora, cortada, vazia ou sem segredo não passam", [
    { ...ok, dataId: `${ID.slice(0, -1)}X` }, { ...ok, secret: "outro" }, { ...ok, signature: `ts=1742505638684,v1=${v1}` }, { ...ok, signature: `ts=1742505638683,v1=${v1.slice(0, -2)}` }, { ...ok, signature: "" }, { ...ok, signature: null }, { ...ok, secret: "" }, { ...ok, requestId: "x" },
  ].map(isNoticeSignatureValid), Array(8).fill(false));
}

// --- o que a tela mostra
{
  const agora = Date.parse("2026-12-26T18:00:00Z");
  const c = (status: string, o: { code?: string | null; ageMs?: number; leftMs?: number | null } = {}) => ({
    status, amountCents: 13495, code: o.code === undefined ? CODE : o.code, createdAt: new Date(agora - (o.ageMs ?? 60_000)), expiresAt: o.leftMs === null ? null : new Date(agora + (o.leftMs ?? 3600_000)),
  });
  const st = (x: Parameters<typeof pixState>[0], o = { paid: false, closed: false }) => pixState(x, o, agora);
  check("tela: sem código, gerando, esperando, vencido", [st(null), st(c("creating", { code: null, ageMs: 2000 })), st(c("pending", { code: null, ageMs: 2000 })), st(c("pending")), st(c("pending", { leftMs: 0 })), st(c("expired")), st(c("canceled")), st(c("failed"))], ["none", "generating", "generating", "waiting", "expired", "expired", "none", "none"]);
  check("tela: criação que morreu no meio não prende ninguém esperando", [st(c("creating", { code: null, ageMs: CREATING_MS })), st(c("pending", { code: null, ageMs: NO_CODE_MS }))], ["none", "none"]);
  check("tela: pedido pago ou cancelado manda no resto", [st(c("pending"), { paid: true, closed: false }), st(c("pending"), { paid: false, closed: true }), st(null, { paid: true, closed: false })], ["paid", "closed", "paid"]);
  check("código vivo: serve para quem vai pagar agora", [c("pending"), c("pending", { leftMs: MIN_LEFT_MS }), c("pending", { leftMs: MIN_LEFT_MS + 1000 }), c("pending", { leftMs: null }), c("paid"), c("expired"), c("failed"), c("creating", { code: null, ageMs: 1000 }), c("creating", { code: null, ageMs: CREATING_MS })].map((x) => chargeIsLive(x, agora)), [true, false, true, true, false, false, false, true, false]);
}

if (process.argv.includes("--banco")) {
  import("./pix-banco-test").then((m) => m.run(check)).then(
    () => {
      console.log(`\n${n} conferências ok (com banco).`);
      process.exit(0);
    },
    (err) => {
      console.error(err);
      process.exit(1);
    },
  );
} else console.log(`\n${n} conferências ok.`);
