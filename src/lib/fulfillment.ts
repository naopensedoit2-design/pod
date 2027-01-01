import "server-only";
import { canonicalTrackingUrl } from "@/lib/tracking-url";
import { AVISOS_DE_ENTREGA, dividirPecas, pacotesDaYouDraw } from "@/lib/envio";
import { randomUUID } from "node:crypto";
import { and, eq, ne, sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { db } from "@/db";
import { coupons, orderEvents, orderItems, orders, pressa, productEvents, products, variants, type Order } from "@/db/schema";
import { getSettingsFresh } from "./settings";
import { adminNotifyEmail, sendEmail } from "./email";
import * as tpl from "./email-templates";
import { isYouDrawConfigured, youdraw, YouDrawError, type YdOrder, type YdOrderInput } from "./youdraw";
import { getInfinitePayConfig, paymentCheck } from "./infinitepay";
import { formatBRL, onlyDigits, YD_STATUS_LABEL, ORDER_STATUS_LABEL } from "./format";
import { A_CAMINHO_STATUS, EVENTO_A_CAMINHO, posVendaConfig } from "./pos-venda";
import { sendPurchaseToMeta } from "./meta-capi";
import { closeOpenPix } from "./pix-close";
import { joinClubFromOrder } from "./clube";
import { cobreOPedido } from "./pagamento-valor";
import { totalAceito } from "./pressa";

/** Prefixo da referência externa enviada à YouDraw (ex.: LENTO-1001). */
const REF_PREFIX = (process.env.ORDER_REF_PREFIX ?? "LENTO").toUpperCase();

export async function addEvent(orderId: number, type: string, message: string, data?: unknown) {
  await db.insert(orderEvents).values({ orderId, type, message, data: (data ?? null) as never });
}

/**
 * Grava o evento só se o pedido ainda não tiver um do mesmo tipo. A linha do pedido fica travada durante a checagem:
 * duas chamadas ao mesmo tempo (webhook e cron, dois toques no link) não gravam duas vezes. true = gravou agora.
 */
export async function addEventOnce(orderId: number, type: string, message: string, data?: unknown): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.select({ id: orders.id }).from(orders).where(eq(orders.id, orderId)).for("update");
    const [ja] = await tx
      .select({ id: orderEvents.id })
      .from(orderEvents)
      .where(and(eq(orderEvents.orderId, orderId), eq(orderEvents.type, type)))
      .limit(1);
    if (ja) return false;
    await tx.insert(orderEvents).values({ orderId, type, message, data: (data ?? null) as never });
    return true;
  });
}

export async function getOrderWithItems(orderId: number) {
  return db.query.orders.findFirst({ where: eq(orders.id, orderId), with: { items: true } });
}

function safeRevalidate(tag: string) {
  try {
    revalidateTag(tag, "max");
  } catch {
    // fora de um contexto de requisição (scripts) não há cache para invalidar
  }
}

/** Página do produto comprado, na seção de avaliações (para o e-mail "Chegou!"). Sem produto, null. */
export async function reviewUrlFor(orderId: number, baseUrl: string): Promise<string | null> {
  const [row] = await db
    .select({ slug: products.slug })
    .from(orderItems)
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(and(eq(orderItems.orderId, orderId), sql`${orderItems.unitPriceCents} > 0`))
    .limit(1);
  return row ? `${baseUrl}/produto/${row.slug}#avaliacoes` : null;
}

// ----------------------------------------------------------------------------- pagamento

export type PaymentInfo = {
  transactionNsu?: string | null;
  invoiceSlug?: string | null;
  captureMethod?: string | null;
  installments?: number | null;
  paidAmountCents?: number | null;
  receiptUrl?: string | null;
  /** Quem recebeu o dinheiro ("infinitepay", "mercadopago"): é onde o estorno é feito. */
  provider?: "infinitepay" | "mercadopago";
  source: string;
};

/** Marca o pedido como pago (idempotente). Retorna true só na primeira vez. */
/** `precoDaPressa`: pagou o valor com o desconto com pressa, num pedido que já tinha voltado ao preço normal (src/lib/pressa.ts). */
export async function markOrderPaid(orderId: number, info: PaymentInfo, opts: { precoDaPressa?: boolean } = {}): Promise<boolean> {
  const now = new Date();
  const updated = await db
    .update(orders)
    .set({
      paymentStatus: "paid",
      status: sql`case when ${orders.status} = 'pending_payment' then 'paid' else ${orders.status} end`,
      paidAt: now,
      archivedAt: null, // pedido arquivado que foi pago volta para a lista do painel
      paymentProvider: info.provider ?? undefined,
      transactionNsu: info.transactionNsu ?? undefined,
      invoiceSlug: info.invoiceSlug ?? undefined,
      captureMethod: info.captureMethod ?? undefined,
      installments: info.installments ?? undefined,
      paidAmountCents: info.paidAmountCents ?? undefined,
      receiptUrl: info.receiptUrl ?? undefined,
      updatedAt: now,
    })
    .where(and(eq(orders.id, orderId), ne(orders.paymentStatus, "paid")))
    .returning({ id: orders.id, couponCode: orders.couponCode, utm: orders.utm, provider: orders.paymentProvider });
  if (updated.length === 0) return false;
  if (opts.precoDaPressa) await (await import("./pressa-server")).devolverPressa(orderId);
  // Comprou com o desconto com pressa: ele vale uma vez por pessoa.
  await db.update(pressa).set({ closedAt: now }).where(eq(pressa.orderId, orderId)).catch((err) => console.error("[pressa] linha não fechada:", err instanceof Error ? err.name : "erro"));

  if (updated[0].couponCode) {
    await db
      .update(coupons)
      .set({ usedCount: sql`${coupons.usedCount} + 1` })
      .where(eq(sql`upper(${coupons.code})`, updated[0].couponCode.toUpperCase()));
  }
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const it of items) {
    if (it.variantId) {
      await db
        .update(variants)
        .set({ stock: sql`case when ${variants.stock} is null then null else greatest(${variants.stock} - ${it.quantity}, 0) end` })
        .where(eq(variants.id, it.variantId));
    }
    if (it.productId) {
      await db
        .update(products)
        .set({ salesCount: sql`${products.salesCount} + ${it.quantity}` })
        .where(eq(products.id, it.productId));
    }
  }
  // Interesse por produto: uma compra por produto do pedido, com um uuid novo (sem ligação com o cliente). Pedido de teste não conta.
  const bought = new Map<number, number | null>();
  for (const it of items) if (it.productId && !bought.has(it.productId)) bought.set(it.productId, it.variantId);
  if (bought.size && updated[0].provider !== "teste") {
    const utm = updated[0].utm ?? {};
    const sessionId = randomUUID();
    await db
      .insert(productEvents)
      .values(
        [...bought].map(([productId, variantId]) => ({
          productId,
          variantId,
          type: "purchase",
          sessionId,
          utmSource: utm.utm_source || null,
          utmCampaign: utm.utm_campaign || null,
          utmContent: utm.utm_content || null,
        })),
      )
      .catch((err) => console.error("[interesse] compra não registrada:", err));
  }
  const method = info.captureMethod === "pix" ? "Pix" : info.captureMethod === "credit_card" ? "cartão" : info.captureMethod ?? "—";
  await addEvent(
    orderId,
    "paid",
    `Pagamento aprovado via ${info.source} (${method}${info.installments && info.installments > 1 ? `, ${info.installments}x` : ""}${info.paidAmountCents ? `, ${formatBRL(info.paidAmountCents)}` : ""}).`,
    info,
  );
  // Quem compra entra na lista do clube. Nunca pode atrapalhar a confirmação do pagamento.
  await joinClubFromOrder(orderId).catch((err) => console.error("[clube] comprador não entrou na lista:", err instanceof Error ? err.name : "erro"));
  safeRevalidate("products");
  return true;
}

/**
 * Entrou dinheiro num pedido que já estava pago por outra transação (Pix na loja e, depois, o link da InfinitePay; ou o
 * contrário): fica no histórico e o dono recebe um e-mail para devolver um dos dois. Uma vez por pedido.
 * `by`: "pela InfinitePay", "pelo Pix da loja (Mercado Pago)".
 */
export async function noteDuplicatePayment(orderId: number, by: string, amountCents: number | null, baseUrl: string) {
  const msg = `Este pedido já estava pago e entrou outro pagamento${amountCents ? ` de ${formatBRL(amountCents)}` : ""} ${by}. Devolva um dos dois ao cliente.`;
  if (await addEventOnce(orderId, "pagamento_em_dobro", msg)) await notifyAdmin(orderId, baseUrl, "Pagamento em dobro", msg);
}

/** Confirma um pagamento da InfinitePay consultando /payment_check (o webhook não é assinado). */
export async function confirmInfinitePayPayment(input: {
  orderNsu: string;
  transactionNsu: string;
  slug: string;
  receiptUrl?: string | null;
  captureMethod?: string | null;
  baseUrl: string;
}): Promise<{ ok: boolean; first: boolean; orderId?: number; reason?: string }> {
  const number = Number.parseInt(input.orderNsu, 10);
  if (!Number.isFinite(number)) return { ok: false, first: false, reason: "order_nsu inválido" };
  const order = await db.query.orders.findFirst({ where: eq(orders.number, number) });
  if (!order) return { ok: false, first: false, reason: "pedido não encontrado" };
  const check = async () =>
    paymentCheck(getInfinitePayConfig(await getSettingsFresh()), { orderNsu: input.orderNsu, transactionNsu: input.transactionNsu, slug: input.slug });
  if (order.paymentStatus === "paid") {
    // Aviso repetido da mesma transação é normal; de outra, com o pagamento confirmado, é dinheiro em dobro.
    if (order.transactionNsu && order.transactionNsu !== input.transactionNsu) {
      const again = await check();
      if (again.success && again.paid) await noteDuplicatePayment(order.id, "pela InfinitePay", again.paid_amount ?? again.amount ?? null, input.baseUrl);
    }
    return { ok: true, first: false, orderId: order.id };
  }
  const result = await check();
  if (!result.success || !result.paid) return { ok: false, first: false, orderId: order.id, reason: "pagamento não confirmado" };
  // Desconto com pressa: quem abriu o pagamento no prazo paga o valor que viu, mesmo que o aviso chegue depois.
  const precoDaPressa = !cobreOPedido(result, order.totalCents) && cobreOPedido(result, totalAceito(order)) && order.pressaExpiredAt != null;
  if (!precoDaPressa && !cobreOPedido(result, order.totalCents)) {
    const recebido = result.amount ?? result.paid_amount;
    const msg = `Entrou um pagamento pela InfinitePay ${recebido ? `de ${formatBRL(recebido)}` : "sem valor informado"}, e o pedido é de ${formatBRL(order.totalCents)}. O pedido NÃO foi aprovado nem enviado. Confira no app da InfinitePay.`;
    if (await addEventOnce(order.id, "pagamento_valor", msg)) await notifyAdmin(order.id, input.baseUrl, "Pagamento com valor diferente", msg);
    return { ok: false, first: false, orderId: order.id, reason: "valor não cobre o pedido" };
  }

  const first = await markOrderPaid(order.id, {
    transactionNsu: input.transactionNsu,
    invoiceSlug: input.slug,
    captureMethod: result.capture_method ?? input.captureMethod ?? null,
    installments: result.installments ?? null,
    paidAmountCents: result.paid_amount ?? result.amount ?? null,
    receiptUrl: input.receiptUrl ?? null,
    provider: "infinitepay",
    source: "InfinitePay",
  }, { precoDaPressa });
  const combinado = precoDaPressa ? totalAceito(order) : order.totalCents;
  if (first && result.amount && Math.abs(result.amount - combinado) > 1) {
    await addEvent(
      order.id,
      "warning",
      `Atenção: valor do link (${formatBRL(result.amount)}) diferente do total do pedido (${formatBRL(combinado)}). Confira antes de produzir.`,
    );
  }
  return { ok: true, first, orderId: order.id };
}

/** Tudo que acontece depois do pagamento: e-mails e envio para produção. Roda fora do caminho crítico (after()). */
export async function processPaidOrder(orderId: number, baseUrl: string) {
  const settings = await getSettingsFresh();
  const order = await getOrderWithItems(orderId);
  if (!order) return;

  const mail = tpl.orderPaidEmail(settings, baseUrl, order, order.items);
  const sent = await sendEmail({ to: order.email, ...mail, replyTo: settings.company.email || undefined });
  await addEvent(orderId, "email", sent.ok ? `E-mail de confirmação enviado (${sent.provider}).` : `Falha no e-mail de confirmação: ${sent.error}`);

  let extra = "";
  if (order.paymentProvider === "teste") {
    // Pagamento simulado: não cria pedido real na YouDraw automaticamente (dá para enviar manualmente pelo painel).
    extra = `<p>Pedido de teste: não foi enviado automaticamente para a YouDraw.</p>`;
  } else if (settings.integrations.youdrawAutoSubmit && isYouDrawConfigured()) {
    const res = await submitOrderToYouDraw(orderId, baseUrl, { notify: false });
    extra = res.ok
      ? `<p>Produção: pedido criado na YouDraw (<strong>${res.publicCode}</strong>). ${settings.integrations.youdrawAutoPix ? "O Pix da produção foi gerado no painel." : "Lembre de pagar a produção."}</p>`
      : `<p style="color:#c00">Produção: falha ao criar na YouDraw — ${res.error}. Reenvie pelo painel.</p>`;
  } else if (order.items.some((i) => i.ydSku)) {
    extra = `<p>Produção: envie o pedido para a YouDraw pelo painel.</p>`;
  }

  // Compra na Meta pelo servidor (API de Conversões): conta mesmo se a pessoa não voltar à página do pedido.
  const capi = await sendPurchaseToMeta(order, settings, baseUrl).catch(() => ({ ok: false, error: "falha inesperada" }) as const);
  await addEvent(
    orderId,
    "meta",
    capi.ok
      ? `Compra enviada à Meta (API de Conversões)${capi.note ? `: ${capi.note}` : ""}.`
      : "skipped" in capi
        ? `Compra não enviada à Meta: ${capi.skipped}.`
        : `Falha ao enviar a compra à Meta: ${capi.error}`,
  );
  // IP e navegador só serviam para esse envio (política de privacidade)
  await db.update(orders).set({ clientIp: null, clientUserAgent: null }).where(eq(orders.id, orderId));

  const admin = adminNotifyEmail(settings);
  if (admin) {
    const fresh = (await getOrderWithItems(orderId))!;
    const m = tpl.adminNewOrderEmail(settings, baseUrl, fresh, fresh.items, extra);
    await sendEmail({ to: admin, ...m });
  }

  // Pago (por qualquer caminho): os outros códigos Pix deste pedido deixam de valer.
  await closeOpenPix(orderId);
}

// ----------------------------------------------------------------------------- produção (YouDraw)

export async function submitOrderToYouDraw(
  orderId: number,
  baseUrl: string,
  opts: { notify?: boolean } = {},
): Promise<{ ok: true; publicCode: string | null } | { ok: false; error: string }> {
  const order = await getOrderWithItems(orderId);
  if (!order) return { ok: false, error: "Pedido não encontrado." };
  if (order.ydOrderId) return { ok: true, publicCode: order.ydPublicCode };
  if (order.paymentStatus !== "paid") return { ok: false, error: "O pedido ainda não foi pago pelo cliente." };
  if (!isYouDrawConfigured()) return { ok: false, error: "YouDraw não configurada (YOUDRAW_API_KEY)." };

  const skuQty = new Map<string, number>();
  for (const it of order.items) if (it.ydSku) skuQty.set(it.ydSku, (skuQty.get(it.ydSku) ?? 0) + it.quantity);
  if (skuQty.size === 0) {
    await addEvent(orderId, "youdraw", "Nenhum item tem SKU da YouDraw: produção/envio manual.");
    return { ok: false, error: "Nenhum item deste pedido está vinculado a um SKU da YouDraw." };
  }

  let key = order.ydIdempotencyKey;
  if (!key) {
    key = randomUUID();
    await db.update(orders).set({ ydIdempotencyKey: key }).where(eq(orders.id, orderId));
  }

  const phone = onlyDigits(order.phone);
  const input: YdOrderInput = {
    external_reference: `${REF_PREFIX}-${order.number}`,
    customer: {
      name: order.name,
      document: onlyDigits(order.document),
      email: order.email,
      phone: phone ? `+55${phone.replace(/^55(?=\d{10,11}$)/, "")}` : null,
      address: {
        postal_code: onlyDigits(order.cep),
        street: order.street,
        number: order.streetNumber,
        complement: order.complement || null,
        neighborhood: order.neighborhood,
        city: order.city,
        state: order.state,
      },
    },
    items: [...skuQty.entries()].map(([sku, quantity]) => ({ sku, quantity })),
    notes: `Pedido ${REF_PREFIX} #${order.number}`,
  };

  try {
    const yd = await youdraw.createOrder(input, key);
    await db
      .update(orders)
      .set({
        ydOrderId: yd.id,
        ydPublicCode: yd.public_code,
        ydStatus: yd.status,
        ydCostCents: yd.amounts?.total_cents ?? null,
        ydSubmittedAt: new Date(),
        ydSyncedAt: new Date(),
        ydError: null,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId));
    await addEvent(
      orderId,
      "youdraw",
      `Pedido criado na YouDraw (${yd.public_code}). Custo de produção + frete: ${formatBRL(yd.amounts?.total_cents)}. Status: ${YD_STATUS_LABEL[yd.status] ?? yd.status}.`,
    );
    const settings = await getSettingsFresh();
    if (settings.integrations.youdrawAutoPix) {
      await createProductionPix(orderId, baseUrl, { notify: true });
    }
    return { ok: true, publicCode: yd.public_code };
  } catch (err) {
    const msg = err instanceof YouDrawError ? err.describe() : (err as Error).message;
    await db.update(orders).set({ ydError: msg, updatedAt: new Date() }).where(eq(orders.id, orderId));
    await addEvent(orderId, "youdraw_error", `Falha ao criar pedido na YouDraw: ${msg}`);
    if (opts.notify) await notifyAdmin(orderId, baseUrl, "Falha ao enviar pedido para a YouDraw", msg);
    return { ok: false, error: msg };
  }
}

export async function createProductionPix(
  orderId: number,
  baseUrl: string,
  opts: { notify?: boolean } = {},
): Promise<{ ok: boolean; error?: string }> {
  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!order?.ydOrderId) return { ok: false, error: "Envie o pedido para a YouDraw primeiro." };
  let key = order.ydPaymentKey;
  if (!key) {
    key = randomUUID();
    await db.update(orders).set({ ydPaymentKey: key }).where(eq(orders.id, orderId));
  }
  try {
    const p = await youdraw.createPixPayment(order.ydOrderId, key);
    await db
      .update(orders)
      .set({
        ydPaymentId: p.id,
        ydPixCopyPaste: p.pix?.copy_paste ?? null,
        ydPixQrUrl: p.pix?.qr_code_url ?? null,
        ydPixExpiresAt: p.pix?.expires_at ? new Date(p.pix.expires_at) : null,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId));
    await addEvent(orderId, "youdraw_pix", `Pix da produção gerado (${formatBRL(p.amount_cents)}, status ${p.status}).`);
    if (opts.notify) {
      const settings = await getSettingsFresh();
      const admin = adminNotifyEmail(settings);
      const fresh = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
      if (admin && fresh) await sendEmail({ to: admin, ...tpl.adminProductionPixEmail(settings, baseUrl, fresh) });
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof YouDrawError ? err.describe() : (err as Error).message;
    await addEvent(orderId, "youdraw_error", `Falha ao gerar Pix da produção: ${msg}`);
    return { ok: false, error: msg };
  }
}

const RANK: Record<string, number> = { pending_payment: 0, paid: 1, in_production: 2, shipped: 3, delivered: 4 };

// ----------------------------------------------------------------------------- pós-venda ("a caminho" com o bilhete)

export type OnTheWayResult = { status: "enviado" | "falhou" | "ja_enviado" | "indisponivel"; error?: string };

/**
 * E-mail "a caminho" (rastreio + bilhete da pesquisa) para pedido pago, com rastreio e ainda não entregue.
 * Automático: uma vez por pedido. O evento a_caminho é gravado antes de enviar (se o envio falhar, a falha fica no
 * histórico e dá para reenviar pelo painel). reenviar: manda mesmo que já tenha ido (botão do painel).
 */
export async function sendOnTheWayEmail(orderId: number, baseUrl: string, opts: { origem: string; reenviar?: boolean }): Promise<OnTheWayResult> {
  const order = await getOrderWithItems(orderId);
  if (!order || order.paymentStatus !== "paid" || !order.trackingCode || !A_CAMINHO_STATUS.includes(order.status)) return { status: "indisponivel" };
  const primeiro = await addEventOnce(orderId, EVENTO_A_CAMINHO, `Pós-venda: "a caminho" com o bilhete da pesquisa (${opts.origem}).`, { origem: opts.origem, pacotes: Math.max(1, order.shipments?.length ?? 1) });
  if (!primeiro && !opts.reenviar) return { status: "ja_enviado" };
  const settings = await getSettingsFresh();
  const mail = tpl.orderOnTheWayEmail(
    settings,
    baseUrl,
    order,
    order.items,
    posVendaConfig(settings),
    AVISOS_DE_ENTREGA && order.shipments?.length ? { pacotes: order.shipments, ...dividirPecas(order.shipments, order.items) } : null,
  );
  const r = await sendEmail({ to: order.email, ...mail, replyTo: settings.company.email || undefined });
  await addEvent(
    orderId,
    "email",
    r.ok ? `E-mail "a caminho" (rastreio + bilhete da pesquisa) ${primeiro ? "enviado" : "reenviado"} ao cliente (${r.provider}).` : `Falha no e-mail "a caminho": ${r.error}`,
  );
  return r.ok ? { status: "enviado" } : { status: "falhou", error: r.error };
}

/** Aplica o estado de um pedido da YouDraw ao pedido da loja (status, rastreio, e-mails). */
export async function applyYouDrawOrder(order: Order, yd: YdOrder, baseUrl: string) {
  const now = new Date();
  // Um pedido pode sair em mais de um pacote. O código principal é o primeiro que apareceu e não muda quando chega outro
  // (antes, o segundo pacote tomava o lugar do primeiro, e o cliente perdia o código que tinha recebido por e-mail).
  const comCodigo = (yd.shipments ?? []).filter((s) => s.tracking_code && s.status !== "canceled");
  const shipment = comCodigo.find((s) => s.tracking_code === order.trackingCode) ?? comCodigo[0] ?? null;
  const conhecidos = [order.trackingCode, ...(order.shipments ?? []).map((p) => p.codigo)];
  // pedido de antes dos pacotes (shipments vazio): só registra o que já existia, sem contar como código novo
  const outrosNovos = order.trackingCode && !order.shipments ? [] : comCodigo.filter((s) => s !== shipment && !conhecidos.includes(s.tracking_code));
  const patch: Partial<Order> = {
    ydStatus: yd.status,
    ydSyncedAt: now,
    ydOrderId: order.ydOrderId ?? yd.id,
    ydPublicCode: yd.public_code ?? order.ydPublicCode,
    updatedAt: now,
  };
  if (yd.amounts?.total_cents) patch.ydCostCents = yd.amounts.total_cents;

  // O aviso (webhook) traz só os códigos; as peças e as leituras vêm no detalhe do pedido, que não pode ser trocado por menos
  if (yd.shipments?.some((s) => s.tracking_events)) {
    patch.shipments = pacotesDaYouDraw(yd.shipments);
    patch.shipmentsAt = now;
  }

  const trackingNew = Boolean(shipment && shipment.tracking_code !== order.trackingCode);
  if (shipment && trackingNew) {
    patch.trackingCode = shipment.tracking_code;
    patch.trackingUrl = canonicalTrackingUrl(shipment.tracking_url);
    patch.carrier = shipment.carrier;
  }

  const target =
    yd.status === "in_production" ? "in_production" : yd.status === "shipped" ? "shipped" : yd.status === "delivered" ? "delivered" : null;
  const terminal = order.status === "canceled" || order.status === "refunded";
  let becameShipped = false;
  let becameDelivered = false;
  if (target && !terminal && order.paymentStatus === "paid" && RANK[target] > (RANK[order.status] ?? 0)) {
    patch.status = target;
    if (target === "shipped" || target === "delivered") {
      if (!order.shippedAt) {
        patch.shippedAt = now;
        becameShipped = true;
      }
    }
    if (target === "delivered") {
      patch.deliveredAt = now;
      becameDelivered = true;
    }
  }

  await db.update(orders).set(patch).where(eq(orders.id, order.id));

  if (yd.status !== order.ydStatus) {
    await addEvent(
      order.id,
      "youdraw_status",
      `YouDraw: ${YD_STATUS_LABEL[order.ydStatus ?? ""] ?? order.ydStatus ?? "—"} → ${YD_STATUS_LABEL[yd.status] ?? yd.status}.`,
    );
  }
  for (const s of [...(trackingNew && shipment ? [shipment] : []), ...outrosNovos]) {
    await addEvent(order.id, "tracking", `Código de rastreio${s === shipment ? "" : " de outro pacote"}: ${s.tracking_code}${s.carrier ? ` (${s.carrier})` : ""}.`);
  }

  const settings = await getSettingsFresh();
  const fresh = (await db.query.orders.findFirst({ where: eq(orders.id, order.id) }))!;
  // Rastreio chegou (mesmo com o pedido ainda "em produção"; antes o aviso só saía em "enviado" e o cliente ficava sem
  // saber): "a caminho" com o bilhete, uma vez por pedido. Também quando um pedido que já tinha rastreio sem aviso vira
  // "enviado". Se o "a caminho" já foi, não manda outro aviso de envio.
  const comRastreio = order.paymentStatus === "paid" && Boolean(fresh.trackingCode) && A_CAMINHO_STATUS.includes(fresh.status);
  if (comRastreio && (trackingNew || becameShipped)) {
    await sendOnTheWayEmail(order.id, baseUrl, { origem: "rastreio da YouDraw" });
  } else if (becameShipped && !becameDelivered && !fresh.trackingCode) {
    // enviado ainda sem código: o aviso de envio de antes (o "a caminho" sai quando o código chegar)
    const r = await sendEmail({ to: fresh.email, ...tpl.orderShippedEmail(settings, baseUrl, fresh) });
    await addEvent(order.id, "email", r.ok ? "E-mail de envio (rastreio) enviado ao cliente." : `Falha no e-mail de envio: ${r.error}`);
  }
  if (becameDelivered) {
    // O "Chegou" com o convite de avaliação sai 4 dias depois da entrega (cron diário, src/lib/review-reward.ts).
    await addEvent(order.id, "email", "Entregue: o e-mail \"Chegou\" com convite de avaliação sai em 4 dias.");
  }
  if ((yd.status === "canceled" || yd.status === "returned") && yd.status !== order.ydStatus) {
    await notifyAdmin(order.id, baseUrl, `Pedido ${yd.status === "canceled" ? "cancelado" : "devolvido"} na YouDraw`, `O pedido ${yd.public_code} está como "${YD_STATUS_LABEL[yd.status]}" na YouDraw. Verifique o que aconteceu.`);
  }
}

export async function syncOrderFromYouDraw(orderId: number, baseUrl: string): Promise<{ ok: boolean; error?: string }> {
  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!order?.ydOrderId) return { ok: false, error: "Pedido não está na YouDraw." };
  try {
    const yd = await youdraw.getOrder(order.ydPublicCode ?? order.ydOrderId);
    await applyYouDrawOrder(order, yd, baseUrl);
    if (order.ydPaymentId && order.ydStatus === "pending_payment") {
      const p = await youdraw.getPayment(order.ydPaymentId).catch(() => null);
      if (p) {
        await db
          .update(orders)
          .set({ ydPixCopyPaste: p.pix?.copy_paste ?? order.ydPixCopyPaste, ydPixQrUrl: p.pix?.qr_code_url ?? order.ydPixQrUrl })
          .where(eq(orders.id, orderId));
      }
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof YouDrawError ? err.describe() : (err as Error).message;
    return { ok: false, error: msg };
  }
}

// ----------------------------------------------------------------------------- ações manuais

export async function setOrderShipped(
  orderId: number,
  data: { trackingCode: string; trackingUrl: string; carrier: string },
  baseUrl: string,
  notify: boolean,
) {
  const now = new Date();
  await db
    .update(orders)
    .set({
      status: "shipped",
      trackingCode: data.trackingCode || null,
      trackingUrl: canonicalTrackingUrl(data.trackingUrl),
      carrier: data.carrier || null,
      shippedAt: now,
      updatedAt: now,
    })
    .where(eq(orders.id, orderId));
  await addEvent(orderId, "status", `Marcado como enviado${data.trackingCode ? ` (rastreio ${data.trackingCode})` : ""}.`);
  if (notify) {
    // 1º aviso com código: "a caminho" com o bilhete (uma vez por pedido). Sem código, ou com o "a caminho" já enviado
    // (ex.: código corrigido), segue o e-mail de envio de antes.
    const aCaminho = await sendOnTheWayEmail(orderId, baseUrl, { origem: "envio manual" });
    if (aCaminho.status === "enviado" || aCaminho.status === "falhou") return;
    const settings = await getSettingsFresh();
    const order = (await db.query.orders.findFirst({ where: eq(orders.id, orderId) }))!;
    const r = await sendEmail({ to: order.email, ...tpl.orderShippedEmail(settings, baseUrl, order) });
    await addEvent(orderId, "email", r.ok ? "E-mail de envio enviado ao cliente." : `Falha no e-mail: ${r.error}`);
  }
}

export async function setOrderStatus(orderId: number, status: string, baseUrl: string, notify: boolean) {
  const now = new Date();
  const patch: Partial<Order> = { status, updatedAt: now };
  if (status === "delivered") patch.deliveredAt = now;
  if (status === "canceled") {
    patch.canceledAt = now;
  }
  if (status === "refunded") patch.paymentStatus = "refunded";
  await db.update(orders).set(patch).where(eq(orders.id, orderId));
  await addEvent(orderId, "status", `Status alterado para "${ORDER_STATUS_LABEL[status] ?? status}".`);
  // Pedido cancelado não pode ser pago depois por um código Pix guardado no app do banco.
  if (status === "canceled" || status === "refunded") await closeOpenPix(orderId);
  if (notify && status === "delivered") {
    // O "Chegou" com o convite de avaliação sai 4 dias depois da entrega (cron diário, src/lib/review-reward.ts).
    await addEvent(orderId, "email", "Entregue: o e-mail \"Chegou\" com convite de avaliação sai em 4 dias.");
  }
}

export async function notifyAdmin(orderId: number, baseUrl: string, title: string, message: string) {
  const settings = await getSettingsFresh();
  const admin = adminNotifyEmail(settings);
  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (admin && order) await sendEmail({ to: admin, ...tpl.adminAlertEmail(settings, baseUrl, order, title, message) });
}

/** Procura o pedido da loja a partir de um pedido da YouDraw. */
export async function findOrderForYouDraw(yd: Pick<YdOrder, "id" | "public_code" | "external_reference">) {
  const byId = await db.query.orders.findFirst({ where: eq(orders.ydOrderId, yd.id) });
  if (byId) return byId;
  if (yd.public_code) {
    const byCode = await db.query.orders.findFirst({ where: eq(orders.ydPublicCode, yd.public_code) });
    if (byCode) return byCode;
  }
  const m = yd.external_reference?.match(/-(\d+)$/);
  if (m) return (await db.query.orders.findFirst({ where: eq(orders.number, Number(m[1])) })) ?? null;
  return null;
}
