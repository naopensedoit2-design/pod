// O caminho inteiro do Pix da loja com o banco LOCAL e o Mercado Pago de mentira (modo de usar em scripts/pix-test.ts).
import { createServer, type Server } from "node:net";
import { and, asc, eq, inArray, ne } from "drizzle-orm";

type Check = (name: string, got: unknown, want: unknown) => void;

/** Recusa rodar perto de qualquer coisa de verdade: banco, fábrica, Meta ou e-mail. */
function soLocal() {
  const local = (u: string | undefined) => /^(postgres(ql)?|https?):\/\/([^@/]*@)?(localhost|127\.0\.0\.1)[:/]/.test(u ?? "");
  const erros = [
    local(process.env.DATABASE_URL) ? "" : "DATABASE_URL precisa ser o banco local",
    local(process.env.MERCADOPAGO_API_URL) ? "" : "MERCADOPAGO_API_URL precisa ser o servidor de mentira",
    process.env.VERCEL_ENV ? "VERCEL_ENV não pode estar definida" : "",
    ...["YOUDRAW_API_KEY", "META_CAPI_TOKEN", "RESEND_API_KEY", "SMTP_USER"].map((k) => (process.env[k] ? `${k} não pode estar definida` : "")),
  ].filter(Boolean);
  if (erros.length) throw new Error(`Teste recusado: ${erros.join("; ")}.`);
}

/** Correio de mentira: aceita tudo e guarda só os assuntos. */
async function correio(): Promise<{ assuntos: string[]; server: Server; url: string }> {
  const assuntos: string[] = [];
  const server = createServer((s) => {
    let dados = false;
    let buf = "";
    s.write("220 teste\r\n");
    s.on("error", () => {});
    s.on("data", (d) => {
      buf += d.toString("utf8");
      if (dados) {
        if (!buf.includes("\r\n.\r\n")) return;
        const m = /^Subject: ([\s\S]*?)\r\n(?![ \t])/m.exec(buf);
        const texto = (m?.[1] ?? "").replace(/\r\n[ \t]/g, " ").replace(/\?=\s+=\?UTF-8\?Q\?/gi, "").replace(/=\?UTF-8\?Q\?([\s\S]*?)\?=/gi, (_, q: string) => decodeURIComponent(q.replace(/_/g, " ").replace(/=([0-9A-F]{2})/g, "%$1")));
        assuntos.push(texto);
        dados = false;
        buf = "";
        return void s.write("250 ok\r\n");
      }
      for (let i = buf.indexOf("\r\n"); i >= 0; i = buf.indexOf("\r\n")) {
        const linha = buf.slice(0, i).toUpperCase();
        buf = buf.slice(i + 2);
        if (linha.startsWith("DATA")) {
          dados = true;
          s.write("354 manda\r\n");
        } else if (linha.startsWith("QUIT")) s.end("221 tchau\r\n");
        else s.write("250 ok\r\n");
      }
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { assuntos, server, url: `smtp://127.0.0.1:${(server.address() as { port: number }).port}` };
}

export async function run(check: Check) {
  soLocal();
  const post = await correio();
  process.env.SMTP_URL = post.url;
  process.env.ADMIN_NOTIFY_EMAIL = "dono@exemplo.test";

  const { db, sqlClient } = await import("../src/db");
  const { orderEvents, orderItems, orders, pixCharges } = await import("../src/db/schema");
  const { ensurePixCharge, syncPixCharge, settleOrderPix, checkPendingPix, lastPixCharge, pixViewOf, pixAmountOf } = await import("../src/lib/pix-charges");
  const { markOrderPaid, processPaidOrder, setOrderStatus, confirmInfinitePayPayment } = await import("../src/lib/fulfillment");
  const { sendPaymentReminders } = await import("../src/lib/payment-reminder");
  const { pixPrice } = await import("../src/lib/format");

  const MP = process.env.MERCADOPAGO_API_URL!;
  const BASE = "http://localhost:3999";
  const ctl = async (path: string) => (await fetch(`${MP}/${path}`, { method: "POST" })).json() as Promise<Record<string, unknown>>;
  type Req = { method: string; path: string; key: string | null; body: { payer?: unknown } | null; status: number };
  const log = async () => (await (await fetch(`${MP}/__log`)).json()) as Req[];
  const criadas = async () => (await log()).filter((l) => l.method === "POST" && l.path === "/v1/orders");
  const ids: number[] = [];

  /** Pedido inventado, do jeito que o checkout grava: 2 camisetas, com desconto, Pix de 10%. */
  async function pedido(o: Partial<typeof orders.$inferInsert> = {}, pixPercent = 10) {
    const [p] = await db
      .insert(orders)
      .values({
        token: `teste-pix-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        email: `pix-${ids.length}-${Date.now()}@exemplo.test`, name: "Cliente de Teste", phone: "11999990000", document: "52998224725",
        cep: "01310100", street: "Rua de Teste", streetNumber: "1", neighborhood: "Centro", city: "São Paulo", state: "SP",
        subtotalCents: 29990, discountCents: 4499, shippingCents: 0, totalCents: 25491, utm: { utm_source: "teste-pix" }, ...o,
      })
      .returning();
    ids.push(p.id);
    await db.insert(orderItems).values({ orderId: p.id, title: "Camiseta de teste", variantLabel: "Preto / M", unitPriceCents: 14995, quantity: 2, totalCents: 29990 });
    await db.insert(orderEvents).values({ orderId: p.id, type: "created", message: "Pedido criado (teste).", data: { pixPercent, payment: "pix" } });
    return p;
  }
  const ler = async (id: number) => (await db.query.orders.findFirst({ where: eq(orders.id, id) }))!;
  const eventos = async (id: number, type: string) => (await db.select().from(orderEvents).where(and(eq(orderEvents.orderId, id), eq(orderEvents.type, type))).orderBy(asc(orderEvents.id))).map((e) => e.message);
  const cobrancas = async (id: number) => (await db.select().from(pixCharges).where(eq(pixCharges.orderId, id)).orderBy(asc(pixCharges.id))).map((c) => c.status);
  const envelhecer = (id: number, patch: Partial<typeof pixCharges.$inferInsert>) => db.update(pixCharges).set(patch).where(eq(pixCharges.id, id));
  const gerar = async (id: number) => {
    const r = await ensurePixCharge(id, BASE);
    if (!r.ok) throw new Error(`não gerou: ${r.code} ${r.reason}`);
    return r;
  };

  await ctl("__limpar");
  try {
    // ---------------- criar
    const a = await pedido({ shippingCents: 1990, totalCents: 27481 });
    const r1 = await gerar(a.id);
    check("criar: valor = produtos com 10% + frete cheio", [r1.charge.amountCents, r1.created, r1.charge.status], [pixPrice(25491, 10) + 1990, true, "pending"]);
    check("criar: o valor é o mesmo que o checkout mostra", pixAmountOf(a, 10), r1.charge.amountCents);
    const [enviado] = await criadas();
    check("criar: só o e-mail de quem paga sai da loja", enviado.body?.payer, { email: a.email });
    const r2 = await gerar(a.id);
    check("criar de novo: devolve o mesmo código, sem chamar o Mercado Pago", [r2.created, r2.charge.id === r1.charge.id, (await criadas()).length], [false, true, 1]);
    const v = pixViewOf(await ler(a.id), r2.charge);
    check("tela: código, desenho do QR e validade prontos", [v.state, v.code === r1.charge.code, v.qr!.size > 40, v.qr!.d.length > 1000, Date.parse(v.expiresAt!) > Date.now() + 23 * 3600_000], ["waiting", true, true, true, true]);

    const b = await pedido();
    const dois = await Promise.all([1, 2, 3].map(() => ensurePixCharge(b.id, BASE)));
    check("toque triplo: um código só, e os três recebem ele", [dois.every((r) => r.ok), new Set(dois.map((r) => r.ok && r.charge.id)).size, await cobrancas(b.id)], [true, 1, ["pending"]]);

    // ---------------- pagar
    await ctl(`__pagar?quem=${a.number}`);
    const cinco = await Promise.all([1, 2, 3, 4, 5].map(() => syncPixCharge(r1.charge.id, BASE)));
    const pa = await ler(a.id);
    check("pagar: 5 conferências ao mesmo tempo confirmam uma vez só", cinco.filter((x) => x.paidNow).length, 1);
    check("pagar: o pedido fica pago, com valor, meio e transação", [pa.paymentStatus, pa.status, pa.paymentProvider, pa.captureMethod, pa.paidAmountCents, /^PAY/.test(pa.transactionNsu ?? ""), pa.invoiceSlug === r1.charge.mpOrderId], ["paid", "paid", "mercadopago", "pix", r1.charge.amountCents, true, true]);
    await syncPixCharge(r1.charge.id, BASE);
    check("pagar: conferir de novo não muda nem duplica nada", [(await eventos(a.id, "paid")).length, await eventos(a.id, "pagamento_em_dobro"), await cobrancas(a.id)], [1, [], ["paid"]]);
    const jaPago = await ensurePixCharge(a.id, BASE);
    check("pedido pago não ganha outro código", [jaPago.ok, !jaPago.ok && jaPago.code], [false, "paid"]);

    // ---------------- valores e referências erradas
    const c = await pedido();
    const rc = await gerar(c.id);
    await ctl(`__pagar?quem=${c.number}&valor=1.00`);
    await syncPixCharge(rc.charge.id, BASE);
    await syncPixCharge(rc.charge.id, BASE);
    check("valor menor: não aprova e avisa o dono uma vez", [(await ler(c.id)).paymentStatus, (await eventos(c.id, "pix_divergente")).length, post.assuntos.filter((s) => s.includes(`#${c.number}`) || s.includes("Confira um Pix")).length], ["pending", 1, 1]);
    const d = await pedido();
    const rd = await gerar(d.id);
    await ctl(`__pagar?quem=${rd.charge.mpOrderId}&referencia=LENTO-1`);
    await syncPixCharge(rd.charge.id, BASE);
    check("referência de outro pedido: não aprova", (await ler(d.id)).paymentStatus, "pending");

    // ---------------- vencer
    const e = await pedido();
    const re = await gerar(e.id);
    await ctl(`__vencer?quem=${e.number}`);
    check("vencido: a conferência percebe", (await syncPixCharge(re.charge.id, BASE)).charge?.status, "expired");
    const re2 = await gerar(e.id);
    check("vencido: gera outro, com outro id e o mesmo valor", [re2.created, re2.charge.mpOrderId !== re.charge.mpOrderId, re2.charge.amountCents === re.charge.amountCents, await cobrancas(e.id)], [true, true, true, ["expired", "pending"]]);

    const f = await pedido();
    const rf = await gerar(f.id);
    await ctl(`__pagar?quem=${f.number}`);
    await envelhecer(rf.charge.id, { expiresAt: new Date(Date.now() - 1000) });
    const antes = (await criadas()).length;
    const rf2 = await ensurePixCharge(f.id, BASE);
    check("pagou no último minuto e pediu outro código: reconhece o pagamento, sem cobrar de novo", [!rf2.ok && rf2.code, (await ler(f.id)).paymentStatus, (await criadas()).length - antes, (await eventos(f.id, "email")).length], ["paid", "paid", 0, 1]);

    const g = await pedido();
    const rg = await gerar(g.id);
    await ctl(`__faltam?quem=${g.number}&minutos=1`);
    await syncPixCharge(rg.charge.id, BASE);
    const rg2 = await gerar(g.id);
    check("código no fim da vida: ganha um novo e o antigo é cancelado lá", [rg2.created, await cobrancas(g.id), (await log()).some((l) => l.path === `/v1/orders/${rg.charge.mpOrderId}/cancel` && l.status === 200)], [true, ["canceled", "pending"], true]);

    // ---------------- Mercado Pago com problema
    const h = await pedido();
    await ctl("__modo?criar=500");
    const t0 = Date.now();
    const rh = await ensurePixCharge(h.id, BASE);
    check("fora do ar: responde rápido com a falha (2 tentativas)", [rh.ok, !rh.ok && rh.code, Date.now() - t0 < 3000, (await criadas()).filter((l) => l.status === 500).length, await cobrancas(h.id)], [false, "failed", true, 2, ["failed"]]);
    await ctl("__modo?criar=500&vezes=1");
    check("tropeço de uma vez só: a segunda tentativa resolve", (await gerar(h.id)).charge.status, "pending");
    const i = await pedido();
    await ctl("__modo?criar=400");
    const ri = await ensurePixCharge(i.id, BASE);
    check("recusa: uma tentativa só, e o motivo sai sem o e-mail do cliente", [!ri.ok && ri.reason!.includes("invalid_properties"), JSON.stringify([ri, await eventos(i.id, "pix_error")]).includes(i.email), (await criadas()).filter((l) => l.status === 400).length], [true, false, 1]);
    await ctl("__modo?criar=409&vezes=1");
    const j = await pedido();
    const rj = await gerar(j.id);
    const chaves = (await criadas()).slice(-2).map((l) => l.key);
    check("409 (chave repetida): tenta com uma chave nova", [rj.charge.status, chaves[0] !== chaves[1]], ["pending", true]);
    await ctl("__modo?criar=semcodigo&vezes=1");
    const k = await pedido();
    check("código que demora: relê a cobrança até ele aparecer", (await gerar(k.id)).charge.code?.startsWith("000201"), true);
    await ctl("__modo?criar=sandbox&vezes=1");
    process.env.VERCEL_ENV = "production";
    const rl = await ensurePixCharge((await pedido()).id, BASE);
    delete process.env.VERCEL_ENV;
    check("chave de TESTE na loja no ar: o código não é mostrado a ninguém", [rl.ok, !rl.ok && rl.reason!.includes("TESTE")], [false, true]);
    await ctl("__modo?criar=ok&ler=500");
    const m = await pedido();
    const rm = await gerar(m.id);
    const semResposta = await syncPixCharge(rm.charge.id, BASE).then(() => "respondeu", (err: Error) => err.name);
    check("leitura fora do ar: nada muda no pedido", [semResposta, (await ler(m.id)).paymentStatus, await cobrancas(m.id), await settleOrderPix(m.id, BASE)], ["MercadoPagoError", "pending", ["pending"], false]);
    await ctl("__modo?criar=ok");

    // ---------------- cancelado, em dobro, baixa manual, devolvido
    await setOrderStatus(m.id, "canceled", BASE, false);
    check("cancelar no painel: o código deixa de valer lá", [await cobrancas(m.id), (await log()).some((l) => l.path === `/v1/orders/${rm.charge.mpOrderId}/cancel` && l.status === 200)], [["canceled"], true]);
    const n1 = await pedido();
    const rn = await gerar(n1.id);
    await db.update(orders).set({ status: "canceled" }).where(eq(orders.id, n1.id));
    await ctl(`__pagar?quem=${n1.number}`);
    const sn = await syncPixCharge(rn.charge.id, BASE);
    check("pago depois de cancelado: não vai para a fábrica e o dono é avisado", [sn.paidNow, (await ler(n1.id)).status, (await ler(n1.id)).paymentStatus, (await eventos(n1.id, "pago_depois_de_cancelado")).length], [false, "canceled", "pending", 1]);

    const o1 = await pedido();
    const ro = await gerar(o1.id);
    await markOrderPaid(o1.id, { transactionNsu: "NSU-CARTAO", captureMethod: "credit_card", provider: "infinitepay", source: "InfinitePay" });
    await ctl(`__pagar?quem=${o1.number}`);
    const so = await syncPixCharge(ro.charge.id, BASE);
    check("pago no cartão e depois no Pix: avisa o dono do pagamento em dobro, uma vez", [so.paidNow, (await eventos(o1.id, "paid")).length, (await eventos(o1.id, "pagamento_em_dobro")).length, (await ler(o1.id)).transactionNsu], [false, 1, 1, "NSU-CARTAO"]);

    const p1 = await pedido();
    const rp = await gerar(p1.id);
    await markOrderPaid(p1.id, { transactionNsu: "NSU-CARTAO-2", captureMethod: "credit_card", provider: "infinitepay", source: "InfinitePay" });
    await processPaidOrder(p1.id, BASE);
    check("pago no cartão: o código Pix aberto é cancelado", [await cobrancas(p1.id), (await log()).some((l) => l.path === `/v1/orders/${rp.charge.mpOrderId}/cancel`)], [["canceled"], true]);

    const q = await pedido();
    const rq = await gerar(q.id);
    await markOrderPaid(q.id, { source: "confirmação manual" });
    await ctl(`__pagar?quem=${q.number}`);
    await syncPixCharge(rq.charge.id, BASE);
    check("baixa manual antes da confirmação: é o mesmo pagamento, não em dobro", [(await eventos(q.id, "pagamento_em_dobro")).length, /^PAY/.test((await ler(q.id)).transactionNsu ?? ""), (await ler(q.id)).paymentProvider], [0, true, "mercadopago"]);
    await ctl(`__devolver?quem=${q.number}`);
    await syncPixCharge(rq.charge.id, BASE);
    await syncPixCharge(rq.charge.id, BASE);
    check("devolvido no Mercado Pago: fica no histórico e avisa uma vez", [await cobrancas(q.id), (await eventos(q.id, "pix_devolvido")).length], [["refunded"], 1]);

    // ---------------- ninguém olhando
    const s = await pedido({ createdAt: new Date(Date.now() - 2 * 3600_000) });
    const rs = await gerar(s.id);
    await ctl(`__pagar?quem=${s.number}`);
    const u = await pedido({ createdAt: new Date(Date.now() - 2 * 3600_000 - 1000) });
    await gerar(u.id);
    post.assuntos.length = 0;
    // só os dois pedidos deste caso entram na vez do lembrete
    await db.update(orders).set({ paymentReminderAt: new Date() }).where(inArray(orders.id, ids.filter((x) => x !== s.id && x !== u.id)));
    await sendPaymentReminders(BASE, 50);
    const lembretes = post.assuntos.filter((x) => x.includes(`#${s.number}`) || x.includes(`#${u.number}`));
    check("lembrete: quem já pagou recebe a confirmação, não a cobrança", [(await ler(s.id)).paymentStatus, (await ler(s.id)).paymentReminderAt, (await eventos(s.id, "lembrete_pagamento")).length, (await eventos(s.id, "paid")).length], ["paid", null, 0, 1]);
    check("lembrete: quem não pagou segue recebendo", [(await ler(u.id)).paymentStatus, (await eventos(u.id, "lembrete_pagamento")).length, lembretes.length > 0], ["pending", 1, true]);
    void rs;

    const w = await pedido();
    await gerar(w.id);
    await ctl(`__pagar?quem=${w.number}`);
    // só o deste caso está na vez de conferir (o banco local pode ter pedidos abertos de outros testes)
    await db.update(pixCharges).set({ checkedAt: new Date() }).where(ne(pixCharges.orderId, w.id));
    const carona = await checkPendingPix(BASE, 20);
    check("de carona: acha e conclui o Pix de quem fechou a página", [carona, (await ler(w.id)).paymentStatus, (await eventos(w.id, "email")).length], [{ checked: 1, paid: 1 }, "paid", 1]);

    // ---------------- InfinitePay: aviso repetido não é pagamento em dobro
    const x = await confirmInfinitePayPayment({ orderNsu: String(o1.number), transactionNsu: "NSU-CARTAO", slug: "x", baseUrl: BASE });
    check("InfinitePay: o mesmo aviso de novo não muda nada", [x.ok, x.first, (await eventos(o1.id, "pagamento_em_dobro")).length], [true, false, 1]);
    check("última cobrança do pedido é a mais nova", (await lastPixCharge(e.id))?.id, re2.charge.id);
  } finally {
    if (ids.length) await db.delete(orders).where(inArray(orders.id, ids));
    post.server.close();
    await sqlClient.end({ timeout: 2 });
  }
}
