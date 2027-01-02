import "server-only";
import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { orderEvents, orders, type Order, type OrderItem } from "@/db/schema";
import { addEvent, getOrderWithItems } from "@/lib/fulfillment";
import {
  createCheckoutLink,
  getInfinitePayConfig,
  isInfinitePayConfigured,
  isPixDiscountEnabled,
  LINK_VALID_HOURS,
  pixPercentFor,
  type CheckoutLinkInput,
} from "@/lib/infinitepay";
import { promoAt, promoById } from "@/lib/promo";
import { promoNowServer } from "@/lib/promo-server";
import { horasDoPrazo, PRESSA, pressaNoPedido } from "@/lib/pressa";
import { vencerPressa } from "@/lib/pressa-server";
import { alertPaymentLinkFailure } from "@/lib/link-alert";
import { assuredInstallments } from "@/lib/pricing-server";
import { getSettingsFresh } from "@/lib/settings";

/** % equivalente sobre o total do link para que o desconto do Pix incida só nos produtos (nunca no frete). Arredonda para baixo. */
export function pixPercentOnProductsOnly(percent: number, productsCents: number, totalCents: number): number {
  if (percent <= 0 || totalCents <= 0 || productsCents <= 0) return 0;
  return Math.floor((percent * productsCents * 100) / totalCents) / 100;
}

type LinkOrder = Pick<
  Order,
  "number" | "token" | "name" | "email" | "phone" | "cep" | "street" | "streetNumber" | "complement" | "neighborhood" | "city" | "state" | "totalCents" | "shippingCents" | "discountCents"
>;

/**
 * O que a InfinitePay recebe para um pedido: a mesma montagem na hora de criar o pedido (createOrderAction) e na hora de
 * refazer o link (ensurePaymentLink), para o cliente ver o mesmo nome de peça e o mesmo valor nas duas.
 * `lines` = só as peças pagas (sem o brinde); `gift` = o pedido leva a ecobag; `promoLabel` = nome da promoção que deu desconto.
 */
export function paymentLinkInput(a: {
  order: LinkOrder;
  lines: readonly { title: string; variantLabel?: string | null; quantity: number; unitPriceCents: number }[];
  gift: boolean;
  promoLabel: string | null;
  pixPercent: number;
  installmentsNoInterest: number;
  baseUrl: string;
  /** Desconto com pressa no pedido: o link vale 1 h, ou até o prazo, se o desconto foi devolvido por mais tempo. */
  pressa?: boolean;
  pressaUntil?: Date | null;
}): CheckoutLinkInput {
  const { order, lines } = a;
  const total = order.totalCents;
  const shipping = order.shippingCents;
  // A página da InfinitePay só mostra a descrição (sem foto) e corta em ~50 letras: nome curto + cor/tamanho
  // primeiro, para o cliente ver o que está pagando; o brinde aparece escrito.
  const short = (l: { title: string; variantLabel?: string | null }) =>
    `${l.title.replace(/^camiseta\s+/i, "").replace(/\s+—\s+oversized\s+\S+$/i, "")}${l.variantLabel ? ` · ${l.variantLabel}` : ""}`;
  const giftNote = a.gift ? " + ecobag de brinde" : "";
  const items =
    order.discountCents > 0
      ? [
          {
            description: `${lines.map((l) => `${l.quantity > 1 ? `${l.quantity}x ` : ""}${short(l)}`).join(" + ")}${giftNote}${a.promoLabel ? ` (${a.promoLabel})` : ""}`,
            quantity: 1,
            priceCents: total,
          },
        ]
      : [
          ...lines.map((l, i) => ({
            description: `${short(l)}${i === lines.length - 1 ? giftNote : ""}`,
            quantity: l.quantity,
            priceCents: l.unitPriceCents,
          })),
          ...(shipping > 0 ? [{ description: "Frete", quantity: 1, priceCents: shipping }] : []),
        ];
  return {
    orderNsu: String(order.number),
    items,
    redirectUrl: `${a.baseUrl}/api/pagamento/retorno?t=${order.token}`,
    webhookUrl: `${a.baseUrl}/api/webhooks/infinitepay`,
    customer: { name: order.name, email: order.email, phone: `+55${order.phone.replace(/^55(?=\d{10,11}$)/, "")}` },
    address: {
      cep: order.cep,
      street: order.street,
      number: order.streetNumber,
      neighborhood: order.neighborhood,
      city: order.city,
      state: order.state,
      complement: order.complement,
    },
    // a InfinitePay aplica o % sobre o total do link (frete incluso): ajusta para o desconto cair só nos produtos
    pixDiscountPercent: pixPercentOnProductsOnly(a.pixPercent, total - shipping, total),
    installmentsNoInterest: a.installmentsNoInterest,
    ...(a.pressa ? { validHours: horasDoPrazo(a.pressaUntil, 1, LINK_VALID_HOURS) } : {}),
  };
}

// ----------------------------------------------------------------------------- refazer o link

/** O link vale 48 h na InfinitePay; 1 h de folga para o cliente não cair num link que venceu há minutos. */
const FRESH_MS = (LINK_VALID_HOURS - 1) * 3600_000;

/** none = o pedido nunca ganhou link; fresh = o link existe e ainda vale; stale = o link já venceu (ou está perto). */
export type LinkState = "none" | "fresh" | "stale";

/** Sem a API Key da InfinitePay o link não tem validade (não há valid_until): nunca vence. */
export function linkState(o: { checkoutUrl: string | null }, linkCreatedAt: Date, hasExpiry: boolean, now = Date.now()): LinkState {
  if (!o.checkoutUrl) return "none";
  if (!hasExpiry) return "fresh";
  return now - linkCreatedAt.getTime() < FRESH_MS ? "fresh" : "stale";
}

/** Quando o link atual foi criado: o último evento "checkout" do pedido (o 1º link ou o refeito); sem ele, a criação do pedido. */
export async function linkCreatedAt(orderId: number, orderCreatedAt: Date): Promise<Date> {
  const [ev] = await db
    .select({ at: orderEvents.createdAt })
    .from(orderEvents)
    .where(and(eq(orderEvents.orderId, orderId), eq(orderEvents.type, "checkout")))
    .orderBy(desc(orderEvents.id))
    .limit(1);
  return ev?.at ?? orderCreatedAt;
}

export type EnsureLinkResult =
  | { ok: true; url: string; created: boolean }
  | { ok: false; code: "not_found" | "paid" | "canceled" | "not_configured" | "failed"; error: string };

/** Pix que o pedido tinha na criação (evento "created"): o link refeito cobra o mesmo que o cliente viu; sem o registro, o de hoje. */
export async function pixPercentOf(orderId: number, settings: Awaited<ReturnType<typeof getSettingsFresh>>): Promise<number> {
  if (!isPixDiscountEnabled(settings)) return 0;
  const [ev] = await db
    .select({ data: orderEvents.data })
    .from(orderEvents)
    .where(and(eq(orderEvents.orderId, orderId), eq(orderEvents.type, "created")))
    .orderBy(orderEvents.id)
    .limit(1);
  const stored = Number((ev?.data as { pixPercent?: unknown } | null)?.pixPercent);
  return Number.isFinite(stored) && stored >= 0 && stored <= 100 ? stored : pixPercentFor(settings, promoAt(promoNowServer()));
}

const isGift = (i: Pick<OrderItem, "unitPriceCents" | "variantLabel">) => i.unitPriceCents === 0 && i.variantLabel === "Brinde";

/**
 * Garante um link de pagamento que funciona para um pedido que ainda não foi pago, SEM criar pedido novo.
 * Idempotente: com o link ainda valendo devolve o mesmo (não chama a InfinitePay); sem link, ou com o link vencido, cria
 * outro com a mesma função de hoje (paymentLinkInput + createCheckoutLink) e guarda. Duas chamadas ao mesmo tempo acabam com
 * um link só gravado (o segundo "ganha" do primeiro e devolve o dele; o link a mais nunca é entregue a ninguém).
 * Nunca lança: o erro volta no resultado.
 */
export async function ensurePaymentLink(orderId: number, baseUrl: string): Promise<EnsureLinkResult> {
  try {
    await vencerPressa(orderId, 0); // desconto com pressa fora do prazo: o link novo já sai pelo preço normal
    const order = await getOrderWithItems(orderId);
    if (!order) return { ok: false, code: "not_found", error: "Pedido não encontrado." };
    if (order.paymentStatus === "paid") return { ok: false, code: "paid", error: "Este pedido já foi pago." };
    if (order.status === "canceled" || order.status === "refunded" || order.paymentStatus === "canceled" || order.paymentStatus === "refunded")
      return { ok: false, code: "canceled", error: "Este pedido foi cancelado." };

    const settings = await getSettingsFresh();
    if (order.paymentProvider === "teste" || !isInfinitePayConfigured(settings))
      return { ok: false, code: "not_configured", error: "Pagamentos ainda não estão configurados nesta loja." };
    const config = getInfinitePayConfig(settings);
    const hasExpiry = Boolean(config.apiKey);

    const state = linkState(order, await linkCreatedAt(order.id, order.createdAt), hasExpiry);
    if (state === "fresh" && order.checkoutUrl) return { ok: true, url: order.checkoutUrl, created: false };

    const paidLines = order.items.filter((i) => !isGift(i));
    const comPressa = pressaNoPedido(order);
    const promoLabel = comPressa ? PRESSA.label : order.promo ? (promoById(order.promo)?.label ?? null) : null;
    const input = paymentLinkInput({
      order,
      lines: paidLines,
      gift: order.items.some(isGift),
      promoLabel,
      pixPercent: await pixPercentOf(order.id, settings),
      installmentsNoInterest: assuredInstallments(order.totalCents, settings),
      baseUrl,
      pressa: comPressa,
      pressaUntil: order.pressaUntil,
    });
    let url: string;
    try {
      url = (await createCheckoutLink(config, input)).url;
    } catch (err) {
      console.error(`[link] pedido #${order.number}: InfinitePay não criou o link:`, (err as Error).message?.slice(0, 200));
      await addEvent(order.id, "checkout_error", `Falha ao criar o link de pagamento de novo: ${(err as Error).message}`);
      await alertPaymentLinkFailure(order, (err as Error).message ?? "", baseUrl);
      return { ok: false, code: "failed", error: "Não conseguimos abrir o pagamento agora." };
    }

    // Só grava se o link do pedido ainda é o que líamos (e o pedido não foi pago no meio do caminho).
    const saved = await db
      .update(orders)
      .set({ checkoutUrl: url, updatedAt: new Date() })
      .where(
        and(
          eq(orders.id, order.id),
          ne(orders.paymentStatus, "paid"),
          order.checkoutUrl ? eq(orders.checkoutUrl, order.checkoutUrl) : isNull(orders.checkoutUrl),
        ),
      )
      .returning({ id: orders.id });
    if (saved.length === 0) {
      // Alguém chegou antes: vale o link dele (ou o pedido já foi pago).
      const again = await getOrderWithItems(order.id);
      if (again?.paymentStatus === "paid") return { ok: false, code: "paid", error: "Este pedido já foi pago." };
      if (again?.checkoutUrl) return { ok: true, url: again.checkoutUrl, created: false };
    }
    await addEvent(order.id, "checkout", state === "none" ? "Link de pagamento InfinitePay criado (o pedido ainda não tinha um)." : "Link de pagamento InfinitePay criado de novo (o anterior já tinha vencido).");
    return { ok: true, url, created: true };
  } catch (err) {
    console.error(`[link] pedido ${orderId}:`, (err as Error).message?.slice(0, 200));
    return { ok: false, code: "failed", error: "Não conseguimos abrir o pagamento agora." };
  }
}
