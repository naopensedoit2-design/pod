import "server-only";
import { isMercadoPagoConfigured } from "./mercadopago";
import type { StoreSettings } from "./settings-schema";

/**
 * Checkout Integrado da InfinitePay (https://www.infinitepay.io/checkout-documentacao).
 * - Handle (InfiniteTag sem "$") identifica a conta que recebe. Com INFINITEPAY_HANDLE definida (Vercel),
 *   vale SOMENTE a env e o painel não consegue trocar a conta; o valor do painel é só fallback.
 * - API Key (inchk_...) é opcional e fica só no servidor (INFINITEPAY_API_KEY). Com ela dá para
 *   aplicar desconto no Pix, parcelas sem juros, link de pagamento único e validade.
 */
const REAL_API_URL = "https://api.checkout.infinitepay.io";
/**
 * Só fora da produção da Vercel, INFINITEPAY_API_URL troca o endereço da API por um servidor falso local
 * (scripts/mock-infinitepay.mjs), para testar link que falha, link vencido e repetição sem tocar na InfinitePay de verdade.
 * Na produção da Vercel vale sempre o endereço real (mesma regra do PROMO_NOW).
 */
const API_URL =
  process.env.INFINITEPAY_API_URL && process.env.VERCEL_ENV !== "production" ? process.env.INFINITEPAY_API_URL.replace(/\/$/, "") : REAL_API_URL;

/** Quanto tempo o link de pagamento vale na InfinitePay (valid_until, só com a API Key). */
export const LINK_VALID_HOURS = 48;

export type InfinitePayConfig = { handle: string; apiKey: string };

/** InfiniteTag travada pela env (Vercel). Quando existe, o painel não altera a conta de recebimento. */
export function infinitePayHandleFromEnv(): string {
  return (process.env.INFINITEPAY_HANDLE ?? "").replace(/^\$/, "").trim();
}

export function getInfinitePayConfig(settings: StoreSettings): InfinitePayConfig {
  return {
    handle: (infinitePayHandleFromEnv() || settings.integrations.infinitepayHandle || "").replace(/^\$/, "").trim(),
    apiKey: process.env.INFINITEPAY_API_KEY ?? "",
  };
}

export function isInfinitePayConfigured(settings: StoreSettings): boolean {
  const c = getInfinitePayConfig(settings);
  return Boolean(c.handle || c.apiKey);
}

/** Modo de teste: permite simular pagamentos quando a InfinitePay ainda não está configurada. */
export function isPaymentTestMode(settings: StoreSettings): boolean {
  // Na loja de verdade nunca, mesmo com a variável ligada ou a InfinitePay desconfigurada: pagamento simulado seria pedido de graça.
  if (process.env.VERCEL_ENV === "production" || isInfinitePayConfigured(settings)) return false;
  return process.env.PAYMENTS_TEST_MODE === "true" || process.env.NODE_ENV === "development";
}

/**
 * O Pix sai na própria loja (Mercado Pago, src/lib/pix-charges.ts)? Só com a chave dele na Vercel e com a InfinitePay
 * configurada: ela continua com o cartão e o Apple Pay, e é o plano B quando o Mercado Pago não responde.
 */
export function isPixInStore(settings: StoreSettings): boolean {
  return isMercadoPagoConfigured() && isInfinitePayConfigured(settings);
}

/** O desconto no Pix só existe quando pode ser aplicado de verdade (API Key da InfinitePay, Pix na loja) ou em modo de teste. */
export function isPixDiscountEnabled(settings: StoreSettings): boolean {
  return Boolean(getInfinitePayConfig(settings).apiKey) || isPixInStore(settings) || isPaymentTestMode(settings);
}

/** Desconto no Pix do painel (vale fora das promoções de src/lib/promo.ts). */
export function effectivePixDiscount(settings: StoreSettings): number {
  return isPixDiscountEnabled(settings) ? settings.sales.pixDiscountPercent : 0;
}

/** Desconto no Pix que vale agora: o da promoção em vigor ou, sem promoção, o do painel. Mesma regra da tela (resolvePricing). */
export function pixPercentFor(settings: StoreSettings, promo: { pixDiscountPercent: number } | null): number {
  if (!isPixDiscountEnabled(settings)) return 0;
  return promo ? promo.pixDiscountPercent : settings.sales.pixDiscountPercent;
}

export type CheckoutLinkInput = {
  orderNsu: string;
  items: { description: string; quantity: number; priceCents: number }[];
  redirectUrl: string;
  webhookUrl: string;
  customer: { name: string; email: string; phone: string };
  address: { cep: string; street: string; number: string; neighborhood: string; city: string; state: string; complement?: string };
  pixDiscountPercent: number;
  installmentsNoInterest: number;
  validHours?: number;
};

export async function createCheckoutLink(
  config: InfinitePayConfig,
  input: CheckoutLinkInput,
): Promise<{ url: string; raw: unknown }> {
  const body: Record<string, unknown> = {
    items: input.items.map((i) => ({ description: i.description.slice(0, 120), quantity: i.quantity, price: i.priceCents })),
    order_nsu: input.orderNsu,
    redirect_url: input.redirectUrl,
    webhook_url: input.webhookUrl,
    customer: { name: input.customer.name, email: input.customer.email, phone_number: input.customer.phone },
    address: {
      cep: input.address.cep,
      street: input.address.street,
      number: input.address.number,
      neighborhood: input.address.neighborhood,
      city: input.address.city,
      state: input.address.state,
      complement: input.address.complement || undefined,
    },
  };
  if (config.handle) body.handle = config.handle;

  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (config.apiKey) {
    headers["X-Api-Key"] = config.apiKey;
    const options: Record<string, unknown> = {
      single_payment: true,
      require_delivery_address: false,
      payment_methods_enabled: ["credit_card", "pix"],
      assured_installments: input.installmentsNoInterest,
      valid_until: new Date(Date.now() + (input.validHours ?? LINK_VALID_HOURS) * 3600_000).toISOString(),
    };
    if (input.pixDiscountPercent > 0) options.discounts = { pix: input.pixDiscountPercent };
    body.options = options;
  }

  const post = () =>
    fetch(`${API_URL}/links`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  let res = await post();
  // se a InfinitePay não aceitar % com casas decimais, tenta de novo com o inteiro abaixo (nunca dá desconto a mais)
  const opts = body.options as { discounts?: { pix: number } } | undefined;
  if (!res.ok && res.status < 500 && opts?.discounts && !Number.isInteger(opts.discounts.pix)) {
    console.warn("[infinitepay] desconto Pix decimal recusado; usando inteiro:", (await res.text()).slice(0, 200));
    opts.discounts.pix = Math.floor(opts.discounts.pix);
    if (opts.discounts.pix <= 0) delete opts.discounts;
    res = await post();
  }
  // Pedido #1011 (15/12): "Invalid checkout link params". Cliente e endereço são só pré-preenchimento da página da InfinitePay
  // (require_delivery_address: false; o pedido se liga pelo order_nsu): se ela recusar os parâmetros, tenta uma vez sem eles,
  // e a pessoa digita lá. Um dado fora do formato que ela espera (telefone, endereço) não pode mais impedir o pagamento.
  if (!res.ok && res.status >= 400 && res.status < 500 && (body.customer || body.address)) {
    console.warn(`[infinitepay] parâmetros recusados (HTTP ${res.status}); tentando sem o pré-preenchimento do cliente:`, (await res.text()).slice(0, 200));
    delete body.customer;
    delete body.address;
    res = await post();
  }
  // Validade curta (desconto com pressa) recusada: melhor um link que vale mais tempo do que ninguém conseguir pagar.
  if (!res.ok && res.status >= 400 && res.status < 500 && input.validHours && body.options) {
    console.warn(`[infinitepay] validade de ${input.validHours} h recusada (HTTP ${res.status}); usando ${LINK_VALID_HOURS} h:`, (await res.text()).slice(0, 200));
    (body.options as Record<string, unknown>).valid_until = new Date(Date.now() + LINK_VALID_HOURS * 3600_000).toISOString();
    res = await post();
  }
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const msg = (json?.message as string) || (json?.error as string) || text.slice(0, 300) || `HTTP ${res.status}`;
    throw new Error(`InfinitePay recusou o link: ${msg}`);
  }
  const data = (json?.data as Record<string, unknown> | undefined) ?? undefined;
  const url = [json?.url, json?.link, json?.checkout_url, json?.payment_url, data?.url, data?.link].find(
    (v): v is string => typeof v === "string" && v.startsWith("http"),
  );
  if (!url) throw new Error(`Resposta da InfinitePay sem URL: ${text.slice(0, 300)}`);
  return { url, raw: json };
}

export type PaymentCheckResult = {
  success: boolean;
  paid: boolean;
  amount?: number;
  paid_amount?: number;
  installments?: number;
  capture_method?: string;
};

export async function paymentCheck(
  config: InfinitePayConfig,
  input: { orderNsu: string; transactionNsu: string; slug: string },
): Promise<PaymentCheckResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (config.apiKey) headers["X-Api-Key"] = config.apiKey;
  const res = await fetch(`${API_URL}/payment_check`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      handle: config.handle || undefined,
      order_nsu: input.orderNsu,
      transaction_nsu: input.transactionNsu,
      slug: input.slug,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`payment_check HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as PaymentCheckResult;
}
