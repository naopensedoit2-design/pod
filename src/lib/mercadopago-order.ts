/**
 * Mercado Pago, API de Orders: contas e leituras puras (sem rede, sem banco, sem segredo), para o servidor e para os testes
 * (npm run test:pix). Documentação: https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/overview
 *
 * O que chega de fora (resposta da API e aviso de pagamento) é sempre conferido campo a campo aqui: um campo que faltar ou
 * vier em outro formato nunca vira "pago".
 */
import { createHmac, timingSafeEqual } from "node:crypto";

/** Quanto tempo o código do Pix vale. É o mesmo texto que a página do pedido e o e-mail mostram. */
export const PIX_VALID_HOURS = 24;

/** Id de uma order do Mercado Pago ("ORD01J…"). Tudo o que não tem essa cara é ignorado sem chamar ninguém. */
const ORDER_ID = /^ORD[0-9A-Z]{10,40}$/i;
export const isMpOrderId = (v: unknown): v is string => typeof v === "string" && ORDER_ID.test(v);

/** Centavos para o formato da API: 10799 → "107.99" (texto, com 2 casas). */
export function centsToMpAmount(cents: number): string {
  if (!Number.isInteger(cents) || cents <= 0) throw new Error("Valor do Pix inválido.");
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

/** "107.99" ou 107.99 → 10799. null quando não dá para ler com certeza (nunca zero). */
export function mpAmountToCents(v: unknown): number | null {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const s = String(v).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [int, dec = ""] = s.split(".");
  return Number(int) * 100 + Number(dec.padEnd(2, "0"));
}

export type PixOrderInput = {
  /** Número do pedido da loja: vai na referência (só letras, números, "-" e "_", até 64). */
  orderNumber: number;
  amountCents: number;
  /**
   * O único dado de quem paga que a API exige, e o único que vai. Nome, CPF e telefone ficam na loja: qualquer pessoa pode
   * pagar um Pix, e um dado fora do formato deles recusaria a cobrança (foi o que aconteceu com a InfinitePay no pedido #1011).
   */
  email: string;
  description: string;
  validHours?: number;
};

export const pixReference = (orderNumber: number) => `LENTO-${orderNumber}`;

/** Número do pedido a partir da referência ("LENTO-1023" → 1023); null se não for nossa. */
export function orderNumberFromReference(ref: unknown): number | null {
  const m = typeof ref === "string" ? ref.match(/^LENTO-(\d{1,9})$/) : null;
  return m ? Number(m[1]) : null;
}

/** Duração no formato que a API pede (ISO 8601): 24 → "P1D", 2 → "PT2H". O Pix aceita de 30 minutos a 30 dias. */
export const pixDuration = (hours: number) => (hours % 24 === 0 ? `P${hours / 24}D` : Number.isInteger(hours) ? `PT${hours}H` : `PT${Math.round(hours * 60)}M`);

/** Corpo do POST /v1/orders para um Pix. No modo automático a validade vai dentro do pagamento, nunca no topo. */
export function pixOrderBody(i: PixOrderInput): Record<string, unknown> {
  const amount = centsToMpAmount(i.amountCents);
  return {
    type: "online",
    processing_mode: "automatic",
    external_reference: pixReference(i.orderNumber),
    description: i.description.slice(0, 150),
    total_amount: amount,
    payer: { email: i.email },
    transactions: {
      payments: [{ amount, payment_method: { id: "pix", type: "bank_transfer" }, expiration_time: pixDuration(i.validHours ?? PIX_VALID_HOURS) }],
    },
  };
}

/** O que a loja usa de uma order do Mercado Pago. */
export type MpPix = {
  id: string;
  paymentId: string | null;
  /**
   * - pending: criado, esperando o pagamento (com ou sem o código pronto);
   * - paid: o dinheiro entrou inteiro;
   * - expired: venceu sem pagamento;
   * - canceled: cancelado ou recusado;
   * - refunded: devolvido (no todo ou em parte) ou contestado depois de pago;
   * - unknown: situação que a loja não conhece (nunca é tratada como paga).
   */
  state: "pending" | "paid" | "expired" | "canceled" | "refunded" | "unknown";
  status: string;
  detail: string;
  reference: string | null;
  totalCents: number | null;
  paidCents: number | null;
  /** Pix copia e cola; null enquanto o Mercado Pago ainda está gerando. */
  code: string | null;
  expiresAt: Date | null;
  /** Cobrança feita com a chave de TESTE: o código não pode ser pago de verdade, então nunca é mostrado a um cliente. */
  test: boolean;
};

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** Todo copia e cola do Pix começa com "000201" e termina no campo de conferência "6304" + 4 caracteres (padrão do Banco Central). */
export function isPixCode(v: unknown): v is string {
  return typeof v === "string" && v.length >= 50 && v.length <= 1000 && /^000201/.test(v) && /6304[0-9A-Fa-f]{4}$/.test(v);
}

function stateOf(status: string, detail: string): MpPix["state"] {
  if (status === "processed") return detail === "accredited" ? "paid" : /refund|charged/.test(detail) ? "refunded" : "unknown";
  if (status === "refunded" || status === "charged_back") return "refunded";
  if (status === "expired" || detail === "expired") return "expired";
  if (status === "canceled" || status === "cancelled" || status === "failed") return "canceled";
  if (status === "created" || status === "processing" || status === "action_required" || status === "in_review") return "pending";
  return "unknown";
}

/** Lê a resposta da API. null quando nem o id da order dá para ler. */
export function readMpOrder(json: unknown): MpPix | null {
  const o = obj(json);
  if (!isMpOrderId(o.id)) return null;
  const list = obj(o.transactions).payments;
  const pay = obj(Array.isArray(list) ? list[0] : null);
  const method = obj(pay.payment_method);
  const status = str(o.status);
  const detail = str(o.status_detail);
  let state = stateOf(status, detail);
  // A order pode seguir "action_required" por instantes depois que o pagamento dela venceu: vale o que o pagamento diz.
  if (state === "pending" && (str(pay.status) === "expired" || str(pay.status_detail) === "expired")) state = "expired";
  const expires = Date.parse(str(pay.date_of_expiration));
  return {
    id: o.id,
    paymentId: str(pay.id) || null,
    state,
    status,
    detail,
    reference: str(o.external_reference) || null,
    totalCents: mpAmountToCents(o.total_amount),
    paidCents: mpAmountToCents(o.total_paid_amount) ?? mpAmountToCents(pay.paid_amount),
    code: isPixCode(method.qr_code) ? method.qr_code : null,
    expiresAt: Number.isFinite(expires) ? new Date(expires) : null,
    test: /^ORDTST/i.test(o.id) || str(method.ticket_url).includes("/sandbox/"),
  };
}

export type PaidVerdict = { ok: true; paidCents: number } | { ok: false; reason: "nao-pago" | "referencia" | "valor-ilegivel" | "valor-menor" };

/**
 * O pagamento lido na API vale para este pedido? Só com as três respostas certas: situação "paga", referência do próprio
 * pedido e valor pago igual ou maior que o cobrado. Valor que não dá para ler nunca aprova.
 */
export function judgePaid(mp: MpPix, expected: { orderNumber: number; amountCents: number }): PaidVerdict {
  if (mp.state !== "paid") return { ok: false, reason: "nao-pago" };
  if (orderNumberFromReference(mp.reference) !== expected.orderNumber) return { ok: false, reason: "referencia" };
  const paid = mp.paidCents ?? mp.totalCents;
  if (paid == null) return { ok: false, reason: "valor-ilegivel" };
  if (paid < expected.amountCents) return { ok: false, reason: "valor-menor" };
  return { ok: true, paidCents: paid };
}

/** Aviso de pagamento (webhook): só o id da order interessa; o resto é relido na API. */
export function orderIdFromNotice(url: URL, body: unknown): string | null {
  const fromQuery = url.searchParams.get("data.id") ?? "";
  if (isMpOrderId(fromQuery)) return fromQuery.toUpperCase();
  const fromBody = obj(obj(body).data).id;
  return isMpOrderId(fromBody) ? fromBody.toUpperCase() : null;
}

/**
 * Assinatura do aviso (cabeçalho x-signature: "ts=…,v1=…"): HMAC-SHA256 de "id:<id em minúsculas>;request-id:<x-request-id>;ts:<ts>;"
 * com a chave secreta do painel deles. As partes que não vieram ficam de fora do texto assinado.
 */
export function isNoticeSignatureValid(a: { signature: string | null; requestId: string | null; dataId: string | null; secret: string }): boolean {
  if (!a.secret || !a.signature) return false;
  const parts = new Map(a.signature.split(",").map((p) => p.split("=", 2).map((x) => x.trim()) as [string, string]));
  const ts = parts.get("ts") ?? "";
  const v1 = (parts.get("v1") ?? "").toLowerCase();
  if (!/^\d{1,20}$/.test(ts) || !/^[0-9a-f]{64}$/.test(v1)) return false;
  const text = `${a.dataId ? `id:${a.dataId.toLowerCase()};` : ""}${a.requestId ? `request-id:${a.requestId};` : ""}ts:${ts};`;
  const mine = createHmac("sha256", a.secret).update(text).digest();
  return timingSafeEqual(mine, Buffer.from(v1, "hex"));
}
