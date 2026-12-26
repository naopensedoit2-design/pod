// Mercado Pago de mentira, só para testar o Pix da loja no computador (nunca fala com o Mercado Pago de verdade).
//
// Uso:
//   node scripts/mock-mercadopago.mjs [porta]          (padrão 4030)
// e, ao subir a loja, aponte para ele (junto com a InfinitePay de teste, scripts/mock-infinitepay.mjs, que segue com o cartão):
//   MERCADOPAGO_ACCESS_TOKEN=APP_USR-falso MERCADOPAGO_API_URL=http://localhost:4030 npm run dev
// (MERCADOPAGO_API_URL só vale fora da produção da Vercel.)
//
// O que ele responde (como a API de Orders, conferindo o que a de verdade exige):
//   POST /v1/orders              cria a cobrança Pix; a mesma X-Idempotency-Key devolve a mesma cobrança
//   GET  /v1/orders/:id          lê
//   POST /v1/orders/:id/cancel   cancela (só o que ainda não foi pago)
//   GET  /v1/payment_methods     meios de pagamento da conta (com o Pix)
// Controle (só para o teste). `quem` = id da cobrança ("ORD…") ou número do pedido da loja ("1023" → a cobrança mais nova):
//   POST /__pagar?quem=…[&valor=1.00][&referencia=X][&avisar=URL][&segredo=S]   marca como paga; avisar = manda o aviso (webhook)
//   POST /__vencer?quem=…  /__devolver?quem=…  /__estado?quem=…&status=…&detail=…  /__faltam?quem=…&minutos=N (validade)
//   POST /__modo?criar=ok|500|400|401|409|lento|semcodigo|sandbox&vezes=N&ler=ok|500     falhas armadas
//   GET  /__log   tudo que chegou (sem a chave) · POST /__limpar
//
// O copia e cola gerado aqui tem a forma certa (e a conferência CRC certa), mas a chave Pix dele não existe: não dá para pagar.
import { createHmac, randomBytes } from "node:crypto";
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? process.env.PORT ?? 4030);
const orders = new Map();
const byKey = new Map();
let modo = { criar: "ok", vezes: 0, ler: "ok" };
/** @type {{ at: string, method: string, path: string, key: string | null, body: unknown, status: number }[]} */
const log = [];

const LETRAS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const novoId = (pre) => `${pre}01M${[...randomBytes(22)].map((b) => LETRAS[b % 32]).join("")}`;
const campo = (id, v) => `${id}${String(v.length).padStart(2, "0")}${v}`;

/** CRC16-CCITT (0x1021, começa em FFFF): o campo 63 do Pix. */
function crc16(s) {
  let c = 0xffff;
  for (const ch of Buffer.from(s, "utf8")) {
    c ^= ch << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, "0");
}
function copiaECola(valor, txid) {
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", "00000000-teste-nao-pagavel-000000000");
  const s = campo("00", "01") + campo("26", conta) + campo("52", "0000") + campo("53", "986") + campo("54", valor) + campo("58", "BR") + campo("59", "LOJA DE MENTIRA") + campo("60", "TESTE") + campo("62", campo("05", txid)) + "6304";
  return s + crc16(s);
}

const horas = (iso) => {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(iso ?? "");
  return m ? Number(m[1] ?? 0) * 24 + Number(m[2] ?? 0) + Number(m[3] ?? 0) / 60 : null;
};
const dinheiro = (v) => typeof v === "string" && /^\d{1,15}\.\d{2}$/.test(v) && Number(v) > 0;

/** O que a API de verdade recusa e a loja poderia errar. */
function erroDoPedido(b, req) {
  if (!/^Bearer \S+/.test(req.headers.authorization ?? "")) return [401, "unauthorized", "invalid access token"];
  const key = req.headers["x-idempotency-key"];
  if (!key || String(key).length > 128) return [400, "invalid_header", "X-Idempotency-Key"];
  if (b?.type !== "online") return [400, "invalid_properties", "type"];
  if (b.processing_mode !== "automatic") return [400, "invalid_properties", "processing_mode"];
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(b.external_reference ?? "")) return [400, "invalid_properties", "external_reference"];
  if ("expiration_time" in b) return [400, "unsupported_properties", "expiration_time só no pagamento, no modo automático"];
  const p = b.transactions?.payments;
  if (!Array.isArray(p) || p.length !== 1) return [400, "invalid_properties", "transactions.payments"];
  if (!dinheiro(b.total_amount) || p[0].amount !== b.total_amount) return [400, "invalid_total_amount", "total_amount"];
  if (p[0].payment_method?.id !== "pix" || p[0].payment_method?.type !== "bank_transfer") return [400, "invalid_properties", "payment_method"];
  const h = horas(p[0].expiration_time ?? "P1D");
  if (h == null || h < 0.5 || h > 720) return [400, "invalid_expiration_time", "expiration_time"];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.payer?.email ?? "") || b.payer.email.length > 128) return [400, "invalid_properties", "payer.email"];
  return null;
}

const resposta = (o) => JSON.parse(JSON.stringify(o));
const achar = (quem) => orders.get(String(quem).toUpperCase()) ?? [...orders.values()].reverse().find((o) => o.external_reference === `LENTO-${quem}` || o.external_reference === quem);
const pagamento = (o) => o.transactions.payments[0];
function estado(o, status, detail) {
  o.status = status;
  o.status_detail = detail;
  o.last_updated_date = new Date().toISOString();
  Object.assign(pagamento(o), { status, status_detail: detail });
}

const lerCorpo = (req) =>
  new Promise((resolve) => {
    let txt = "";
    req.on("data", (c) => (txt += c));
    req.on("end", () => {
      try {
        resolve(txt ? JSON.parse(txt) : null);
      } catch {
        resolve(null);
      }
    });
  });

async function avisar(url, o, segredo) {
  const alvo = new URL(url);
  alvo.searchParams.set("data.id", o.id);
  alvo.searchParams.set("type", "order");
  const requestId = randomBytes(16).toString("hex");
  const ts = String(Date.now());
  const v1 = createHmac("sha256", segredo || "sem-segredo").update(`id:${o.id.toLowerCase()};request-id:${requestId};ts:${ts};`).digest("hex");
  const r = await fetch(alvo, {
    method: "POST",
    headers: { "content-type": "application/json", "x-request-id": requestId, "x-signature": `ts=${ts},v1=${v1}` },
    body: JSON.stringify({ action: "order.processed", api_version: "v1", type: "order", live_mode: true, data: { id: o.id, status: o.status, status_detail: o.status_detail, external_reference: o.external_reference } }),
  });
  return r.status;
}

const servidor = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  const q = url.searchParams;
  const body = req.method === "POST" ? await lerCorpo(req) : null;
  const json = (status, obj) => {
    if (!url.pathname.startsWith("/__")) log.push({ at: new Date().toISOString(), method: req.method, path: url.pathname, key: req.headers["x-idempotency-key"] ?? null, body, status });
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(obj));
  };
  const erro = (status, code, message) => json(status, { errors: [{ code, message }] });

  // ---- controle
  if (url.pathname === "/__log") return json(200, log);
  if (url.pathname === "/__limpar") {
    orders.clear();
    byKey.clear();
    log.length = 0;
    modo = { criar: "ok", vezes: 0, ler: "ok" };
    return json(200, { ok: true });
  }
  if (url.pathname === "/__modo") {
    modo = { criar: q.get("criar") ?? "ok", vezes: Number(q.get("vezes") ?? 999), ler: q.get("ler") ?? "ok" };
    return json(200, modo);
  }
  if (url.pathname.startsWith("/__")) {
    const o = achar(q.get("quem") ?? "");
    if (!o) return json(404, { erro: "não achei essa cobrança" });
    if (url.pathname === "/__pagar") {
      estado(o, "processed", "accredited");
      o.total_paid_amount = q.get("valor") ?? o.total_amount;
      pagamento(o).paid_amount = o.total_paid_amount;
      if (q.get("referencia")) o.external_reference = q.get("referencia");
    } else if (url.pathname === "/__vencer") estado(o, "canceled", "expired");
    else if (url.pathname === "/__devolver") estado(o, "refunded", "refunded");
    else if (url.pathname === "/__faltam") pagamento(o).date_of_expiration = new Date(Date.now() + Number(q.get("minutos")) * 60_000).toISOString();
    else if (url.pathname === "/__estado") estado(o, q.get("status") ?? "", q.get("detail") ?? "");
    else return json(404, { erro: "comando desconhecido" });
    const aviso = q.get("avisar") ? await avisar(q.get("avisar"), o, q.get("segredo")).catch((e) => String(e.message)) : null;
    return json(200, { id: o.id, status: o.status, detail: o.status_detail, aviso });
  }

  // ---- API
  if (req.method === "GET" && url.pathname === "/v1/payment_methods") return json(200, [{ id: "pix", payment_type_id: "bank_transfer", status: "active" }, { id: "visa", payment_type_id: "credit_card", status: "active" }]);
  if (req.method === "POST" && url.pathname === "/v1/orders") {
    const armado = modo.vezes > 0 ? modo.criar : "ok";
    if (modo.vezes > 0 && armado !== "ok") modo.vezes--;
    if (armado === "lento") return void setTimeout(() => json(500, { errors: [{ code: "internal_error", message: "demorou" }] }), 20_000);
    if (armado === "500") return erro(500, "internal_error", "falha simulada");
    if (armado === "401") return erro(401, "unauthorized", "invalid access token");
    if (armado === "400") return erro(400, "invalid_properties", `payer.email não aceito: ${body?.payer?.email}`);
    if (armado === "409") return erro(409, "idempotency_key_already_used", "tente novamente enviando um novo valor");
    const ruim = erroDoPedido(body, req);
    if (ruim) return erro(...ruim);
    const key = req.headers["x-idempotency-key"];
    if (byKey.has(key)) return json(201, resposta(byKey.get(key)));
    const p = body.transactions.payments[0];
    const pay = novoId("PAY");
    const o = {
      id: novoId("ORD"),
      type: "online",
      processing_mode: "automatic",
      external_reference: body.external_reference,
      total_amount: body.total_amount,
      country_code: "BRA",
      status: "action_required",
      status_detail: "waiting_transfer",
      created_date: new Date().toISOString(),
      transactions: {
        payments: [
          {
            id: pay,
            amount: p.amount,
            status: "action_required",
            status_detail: "waiting_transfer",
            date_of_expiration: new Date(Date.now() + horas(p.expiration_time ?? "P1D") * 3600_000).toISOString(),
            payment_method: { id: "pix", type: "bank_transfer", ticket_url: `https://www.mercadopago.exemplo.test/${armado === "sandbox" ? "sandbox/" : ""}payments/1/ticket`, qr_code: copiaECola(p.amount, pay.slice(-20)) },
          },
        ],
      },
    };
    orders.set(o.id, o);
    byKey.set(key, o);
    const out = resposta(o);
    if (armado === "semcodigo") {
      out.status = "processing";
      out.status_detail = "in_process";
      delete out.transactions.payments[0].payment_method.qr_code;
    }
    return json(201, out);
  }
  const m = /^\/v1\/orders\/([^/]+)(\/cancel)?$/.exec(url.pathname);
  if (m) {
    if (!/^Bearer \S+/.test(req.headers.authorization ?? "")) return erro(401, "unauthorized", "invalid access token");
    const o = orders.get(m[1].toUpperCase());
    if (!o) return erro(404, "order_not_found", "order");
    if (req.method === "GET" && !m[2]) return modo.ler === "500" ? erro(500, "internal_error", "falha simulada") : json(200, resposta(o));
    if (req.method === "POST" && m[2]) {
      if (!["action_required", "created"].includes(o.status)) return erro(409, "cannot_cancel_order", o.status);
      estado(o, "canceled", "canceled");
      return json(200, resposta(o));
    }
  }
  erro(404, "not_found", url.pathname);
});
servidor.listen(port, "127.0.0.1", () => console.log(`Mercado Pago de teste em http://127.0.0.1:${port} (POST /__pagar?quem=<pedido>, GET /__log, POST /__limpar)`));
