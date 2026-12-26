import "server-only";
import { centsToMpAmount, isMpOrderId, pixOrderBody, readMpOrder, type MpPix, type PixOrderInput } from "./mercadopago-order";

/**
 * Mercado Pago (API de Orders): só as três chamadas que a loja usa: criar um Pix, ler e cancelar.
 * Documentação: https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/overview
 *
 * A chave (Access Token de produção) fica só na Vercel, em MERCADOPAGO_ACCESS_TOKEN. Sem ela, o Pix na loja não existe e
 * tudo continua pela InfinitePay. Nada daqui escreve a chave, o corpo enviado ou a resposta no log.
 */
const REAL_API_URL = "https://api.mercadopago.com";
/** Só fora da produção da Vercel: endereço do Mercado Pago de mentira (scripts/mock-mercadopago.mjs), como na InfinitePay. */
const API_URL =
  process.env.MERCADOPAGO_API_URL && process.env.VERCEL_ENV !== "production" ? process.env.MERCADOPAGO_API_URL.replace(/\/$/, "") : REAL_API_URL;

const token = () => (process.env.MERCADOPAGO_ACCESS_TOKEN ?? "").trim();

export function isMercadoPagoConfigured(): boolean {
  return Boolean(token());
}

/** Chave secreta dos avisos (webhook), do painel deles. Opcional: sem ela o aviso vale só como "vai conferir". */
export function mercadoPagoWebhookSecret(): string {
  return (process.env.MERCADOPAGO_WEBHOOK_SECRET ?? "").trim();
}

export class MercadoPagoError extends Error {
  constructor(
    message: string,
    /** HTTP da resposta; 0 = nem respondeu (rede ou demora). */
    readonly status: number,
    /** Código do erro deles ("idempotency_key_already_used", "invalid_properties"…). */
    readonly code: string,
  ) {
    super(message);
    this.name = "MercadoPagoError";
  }
}

/** Primeiro erro do corpo ({ errors: [{ code, message }] }), curto e sem e-mail, CPF ou telefone que eles repitam na mensagem. */
function readError(json: unknown): { code: string; message: string } {
  const list = (json as { errors?: unknown } | null)?.errors;
  const first = (Array.isArray(list) ? list[0] : json) as { code?: unknown; message?: unknown; error?: unknown } | null;
  const clean = (v: unknown) =>
    String(typeof v === "string" ? v : "")
      .replace(/[^\s@"']+@[^\s@"']+/g, "[e-mail]")
      .replace(/\d{8,}/g, "[número]")
      .slice(0, 200);
  return { code: clean(first?.code ?? first?.error).slice(0, 60), message: clean(first?.message) };
}

async function call(method: "GET" | "POST", path: string, opts: { body?: unknown; key?: string; timeoutMs: number }): Promise<unknown> {
  const headers: Record<string, string> = { Accept: "application/json", Authorization: `Bearer ${token()}` };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.key) headers["X-Idempotency-Key"] = opts.key;
  let res: Response;
  let text: string;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: "no-store",
      redirect: "error", // a chave nunca segue para outro endereço
      signal: AbortSignal.timeout(opts.timeoutMs),
    });
    text = await res.text();
  } catch (err) {
    throw new MercadoPagoError(`sem resposta (${(err as Error).name})`, 0, "sem_resposta");
  }
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // corpo que não é JSON: fica null e vira erro abaixo (ou em quem chamou)
  }
  if (!res.ok) {
    const e = readError(json);
    throw new MercadoPagoError(`HTTP ${res.status}${e.code ? ` ${e.code}` : ""}${e.message ? `: ${e.message}` : ""}`, res.status, e.code);
  }
  return json;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Cria a cobrança Pix. Com a mesma `key`, repetir não cria outra. Falha que passa sozinha (rede, 5xx, chave ocupada) tem uma
 * segunda chance; recusa de verdade (4xx) sai na hora, para o checkout cair logo na InfinitePay.
 */
export async function createPixOrder(input: PixOrderInput, key: string): Promise<MpPix> {
  const body = pixOrderBody(input);
  // Curto de propósito: se eles não respondem, a pessoa segue pela InfinitePay sem ficar olhando para a tela.
  const send = (timeoutMs: number) => call("POST", "/v1/orders", { body, key, timeoutMs });
  let json: unknown;
  try {
    json = await send(7_000);
  } catch (err) {
    const status = err instanceof MercadoPagoError ? err.status : -1;
    if (status !== 0 && status !== 423 && status < 500) throw err;
    await wait(status === 423 ? 900 : 300);
    json = await send(5_000);
  }
  const mp = readMpOrder(json);
  if (!mp) throw new MercadoPagoError("resposta sem o id da cobrança", 200, "resposta_invalida");
  // Chave de teste na loja no ar: o código não pode ser pago. Trata como falha (InfinitePay no lugar e aviso ao dono).
  if (mp.test && process.env.VERCEL_ENV === "production") throw new MercadoPagoError("a chave na Vercel é a de TESTE, não a de produção", 200, "chave_de_teste");
  if (mp.totalCents != null && centsToMpAmount(mp.totalCents) !== centsToMpAmount(input.amountCents))
    throw new MercadoPagoError("a cobrança voltou com outro valor", 200, "valor_diferente");
  return mp;
}

/** Lê a cobrança na API: é a única fonte de "foi pago". */
export async function getMpOrder(id: string): Promise<MpPix> {
  if (!isMpOrderId(id)) throw new MercadoPagoError("id inválido", 0, "id_invalido");
  const mp = readMpOrder(await call("GET", `/v1/orders/${encodeURIComponent(id)}`, { timeoutMs: 8_000 }));
  if (!mp || mp.id.toUpperCase() !== id.toUpperCase()) throw new MercadoPagoError("resposta de outra cobrança", 200, "resposta_invalida");
  return mp;
}

/** Cancela uma cobrança que ninguém pagou (o pedido foi pago de outro jeito, ou cancelado): o código para de funcionar no banco. */
export async function cancelMpOrder(id: string, key: string): Promise<void> {
  if (!isMpOrderId(id)) return;
  await call("POST", `/v1/orders/${encodeURIComponent(id)}/cancel`, { key, timeoutMs: 8_000 });
}
