"use server";

import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { orderItems, orders, subscribers, variants } from "@/db/schema";
import { cleanFbCookie, FBCLID_MAX } from "@/lib/click-id";
import { compradorBloqueado } from "@/lib/bloqueio";
import { validateCoupon } from "@/lib/coupons";
import { isFirstOrderCode, isMemberCode, validateFirstOrderCoupon, validateMemberCoupon } from "@/lib/first-order";
import { sendEmail } from "@/lib/email";
import { welcomeEmail } from "@/lib/email-templates";
import { assuredInstallments } from "@/lib/pricing-server";
import { formatBRL, isValidCpf, onlyDigits, pixPrice, variantLabel } from "@/lib/format";
import { addEvent, markOrderPaid, processPaidOrder } from "@/lib/fulfillment";
import { alertPaymentLinkFailure } from "@/lib/link-alert";
import {
  createCheckoutLink,
  getInfinitePayConfig,
  isInfinitePayConfigured,
  isPaymentTestMode,
  isPixInStore,
  pixPercentFor,
} from "@/lib/infinitepay";
import { GIFT, giftUnits, promoAt, quoteCart, resolveGift, type QuoteCoupon } from "@/lib/promo";
import { queryGiftOptions } from "@/lib/catalog";
import { sendOrderPendingEmail } from "@/lib/order-created-email";
import { ensurePaymentLink, paymentLinkInput, pixPercentOf } from "@/lib/payment-link";
import { alertPixFailure, ensurePixCharge, pixAmountOf } from "@/lib/pix-charges";
import { promoNowServer } from "@/lib/promo-server";
import { horaCurta, PRESSA, pressaAt, type PressaState } from "@/lib/pressa";
import { ligarPedidoNaPressa, pressaDaCompra } from "@/lib/pressa-server";
import { dentroDoLimite, ipDentroDoLimite, MUITAS_TENTATIVAS } from "@/lib/limites";
import { mesmaCompra, type CompraNova } from "@/lib/mesmo-pedido";
import { AJUSTES_NO_AR } from "@/lib/volta-do-pagamento";
import { getSettingsFresh } from "@/lib/settings";
import { quoteShipping } from "@/lib/shipping";
import { getBaseUrl } from "@/lib/site-url";

// ----------------------------------------------------------------------------- cupom

export async function checkCouponAction(code: string, subtotalCents: number, email = "", document = "") {
  if (!(await ipDentroDoLimite("cupom"))) return { ok: false as const, error: MUITAS_TENTATIVAS, serverNow: promoNowServer() };
  const settings = await getSettingsFresh();
  if (isMemberCode(code)) {
    const m = await validateMemberCoupon({ email, document }, promoNowServer());
    if (!m.ok) return { ok: false as const, error: m.error, serverNow: promoNowServer() };
    return { ok: true as const, code: m.code, label: m.label, discountCents: 0, freeShipping: false, stack: m.stack, serverNow: promoNowServer() };
  }
  if (isFirstOrderCode(settings, code)) {
    const f = await validateFirstOrderCoupon(settings, Math.max(0, Math.round(subtotalCents)), { email, document }, promoAt(promoNowServer()));
    if (!f.ok) return { ok: false as const, error: f.error, serverNow: promoNowServer() };
    return { ok: true as const, code: f.code, label: f.label, discountCents: f.discountCents, freeShipping: false, serverNow: promoNowServer() };
  }
  const res = await validateCoupon(code, Math.max(0, Math.round(subtotalCents)));
  if (!res.ok) return { ok: false as const, error: res.error, serverNow: promoNowServer() };
  return {
    ok: true as const,
    code: res.coupon.code,
    label: res.label,
    discountCents: res.discountCents,
    freeShipping: res.freeShipping,
    serverNow: promoNowServer(),
  };
}

// ----------------------------------------------------------------------------- checkout

/** Nome e endereço de gente não têm código nem link; o tamanho também tem teto. */
const texto = (max: number) => z.string().trim().max(max, "Texto muito longo.").refine((v) => !/[<>{}\\]|https?:|www\./i.test(v), "Tire os símbolos ou links deste campo.");

const checkoutSchema = z.object({
  email: z.string().trim().toLowerCase().max(200, "E-mail inválido.").email("E-mail inválido."),
  name: texto(120)
    .refine((v) => v.length >= 5, "Informe nome e sobrenome.")
    .refine((v) => v.split(/\s+/).length >= 2, "Informe nome e sobrenome."),
  phone: z
    .string()
    .transform(onlyDigits)
    .refine((v) => v.length >= 10 && v.length <= 13, "Telefone inválido."),
  document: z.string().transform(onlyDigits).refine(isValidCpf, "O CPF não parece certo. Confira os 11 números."),
  cep: z
    .string()
    .transform(onlyDigits)
    .refine((v) => v.length === 8, "CEP inválido."),
  street: texto(200).refine((v) => v.length >= 2, "Informe a rua."),
  number: texto(20).refine((v) => v.length >= 1, "Informe o número."),
  complement: texto(120).default(""),
  neighborhood: texto(120).refine((v) => v.length >= 2, "Informe o bairro."),
  city: texto(120).refine((v) => v.length >= 2, "Informe a cidade."),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => /^[A-Z]{2}$/.test(v), "UF inválida."),
  couponCode: z.string().trim().max(40).default(""),
  /** Chave de reserva do desconto com pressa, para quem bloqueia cookies (src/lib/pressa-server.ts). */
  pressaChave: z.string().max(60).optional().catch(undefined),
  /** Código do último pedido feito neste navegador: a mesma compra, refeita, segue nele (src/lib/mesmo-pedido.ts). */
  anterior: z.string().trim().max(64).optional().catch(undefined),
  items: z
    .array(z.object({ variantId: z.number().int().positive(), quantity: z.number().int().min(1).max(20) }))
    .min(1, "Seu carrinho está vazio.")
    .max(30),
  // Corta em vez de recusar: a origem da visita nunca pode impedir uma compra (o navegador já limita cada campo).
  utm: z.record(z.string(), z.string().transform((v) => v.slice(0, FBCLID_MAX))).optional(),
  /** Ecobag escolhida como brinde (variação); o servidor confere com resolveGift. */
  giftVariantId: z.number().int().positive().nullable().optional(),
  /** Como a pessoa escolheu pagar; sem a escolha (Pix fora da loja), o link da InfinitePay oferece os dois. */
  payment: z.enum(["pix", "card"]).optional().catch(undefined),
  /** O que o cliente viu no resumo: se não bater com o cálculo do servidor, o pedido não é criado (a tela atualiza). */
  expected: z
    .object({
      itemsCents: z.number().int().min(0),
      pixPercent: z.number().min(0).max(100),
      shippingCents: z.number().int().min(0).nullable().default(null),
    })
    .optional(),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutResult =
  | {
      ok: true;
      redirectUrl: string;
      external: boolean;
      token: string;
      /** A pessoa escolheu o Pix da loja e o código não saiu: segue pela InfinitePay, com o mesmo desconto. */
      pixFailed?: boolean;
    }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string>;
      /** Valores do servidor para a tela se atualizar (hora para a promoção e preço atual de cada variação). */
      refresh?: { serverNow: number; prices: Record<number, number>; pressa: PressaState | null; pressaNow: number };
      /** O CPF já comprou com o desconto com pressa: a mensagem explica o valor novo. */
      pressaUsada?: boolean;
      /** "link": o pedido foi criado, mas a InfinitePay não devolveu o link de pagamento (a tela oferece "Tentar de novo"). */
      kind?: "link";
      /** Com kind "link": o pedido já existe; o "Tentar de novo" paga esse mesmo pedido (startPaymentAction), sem criar outro. */
      token?: string;
    };

/** Comprador bloqueado: sem dizer o motivo, mas com um caminho para quem foi bloqueado por engano. */
const COMPRA_NAO_LIBERADA = "Não conseguimos concluir este pedido. Se precisar de ajuda, escreva para pedidos@lentoclub.com.br.";

export async function createOrderAction(input: CheckoutInput): Promise<CheckoutResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, error: "Confira os dados destacados.", fieldErrors };
  }
  const data = parsed.data;
  if (!(await ipDentroDoLimite("pedido")) || !(await dentroDoLimite("pedidoEmail", data.email))) return { ok: false, error: MUITAS_TENTATIVAS };
  if (await compradorBloqueado(data, { contar: true })) return { ok: false, error: COMPRA_NAO_LIBERADA };
  const settings = await getSettingsFresh();

  // Itens: preço e disponibilidade sempre vêm do banco.
  const merged = new Map<number, number>();
  for (const it of data.items) merged.set(it.variantId, (merged.get(it.variantId) ?? 0) + it.quantity);
  const ids = [...merged.keys()];
  const rows = await db.query.variants.findMany({
    where: and(inArray(variants.id, ids), eq(variants.isActive, true)),
    with: { product: { with: { images: { columns: { url: true, color: true }, orderBy: (i, { asc }) => [asc(i.sortOrder), asc(i.id)] } } } },
  });

  const lines: (typeof orderItems.$inferInsert)[] = [];
  // Endereço de cada variação: a peça SALE (src/lib/sale.ts) fica fora da regra da fase e do brinde
  const slugOf = new Map<number, string>();
  let subtotal = 0;
  for (const [variantId, quantity] of merged) {
    const v = rows.find((r) => r.id === variantId);
    if (!v || (v.product.status !== "active" && v.product.status !== "unlisted")) return { ok: false, error: "Um dos produtos do carrinho não está mais disponível. Atualize o carrinho." };
    if (v.stock !== null && v.stock < quantity)
      return { ok: false, error: `Só temos ${v.stock} unidade(s) de ${v.product.title} (${variantLabel(v.option1, v.option2)}).` };
    const unit = v.priceCents ?? v.product.priceCents;
    const image = v.product.images.find((i) => i.color && i.color === v.option1)?.url ?? v.product.images[0]?.url ?? null;
    subtotal += unit * quantity;
    slugOf.set(v.id, v.product.slug);
    lines.push({
      orderId: 0,
      productId: v.productId,
      variantId: v.id,
      title: v.product.title,
      variantLabel: variantLabel(v.option1, v.option2),
      sku: v.sku,
      ydSku: v.ydSku,
      imageUrl: image,
      unitPriceCents: unit,
      quantity,
      totalCents: unit * quantity,
    });
  }

  // Promoção em vigor (src/lib/promo.ts), decidida aqui pela hora do servidor: é o que vai para o pedido e para o link.
  const now = promoNowServer();
  const promo = promoAt(now);
  const pixPercent = pixPercentFor(settings, promo);
  let coupon: QuoteCoupon | null = null;
  if (data.couponCode && isMemberCode(data.couponCode)) {
    const m = await validateMemberCoupon({ email: data.email, document: data.document }, now);
    if (!m.ok) return { ok: false, error: m.error, fieldErrors: { couponCode: m.error } };
    coupon = { code: m.code, label: m.label, discountCents: 0, freeShipping: false, stack: m.stack };
  } else if (data.couponCode && isFirstOrderCode(settings, data.couponCode)) {
    // 1ª compra: conferido aqui, no servidor, pelo e-mail e CPF do pedido
    const f = await validateFirstOrderCoupon(settings, subtotal, { email: data.email, document: data.document }, promo);
    if (!f.ok) return { ok: false, error: f.error, fieldErrors: { couponCode: f.error } };
    coupon = { code: f.code, label: f.label, discountCents: f.discountCents, freeShipping: false };
  } else if (data.couponCode) {
    const c = await validateCoupon(data.couponCode, subtotal);
    if (!c.ok) return { ok: false, error: c.error, fieldErrors: { couponCode: c.error } };
    coupon = { code: c.coupon.code, label: c.label, discountCents: c.discountCents, freeShipping: c.freeShipping };
  }
  // Desconto com pressa (src/lib/pressa.ts): quanto vale agora, pela hora do servidor.
  const e = data.expected;
  // Se só esta parte falhar, a compra segue pelo preço normal (a tela mostra o valor novo antes de cobrar).
  const pr = await pressaDaCompra({ document: data.document, email: data.email, chave: data.pressaChave }).catch((err) => {
    console.error("[pressa] desconto não lido:", (err as Error).name);
    return null;
  });
  const minha = pr && "state" in pr ? pr : null;
  const conta = (pressaUnitCents: number) =>
    quoteCart({
      lines: lines.map((l) => ({ key: l.variantId ?? 0, unitPriceCents: l.unitPriceCents, quantity: l.quantity, title: l.title, slug: slugOf.get(l.variantId ?? 0) })),
      promo,
      coupon,
      pixPercent,
      pressaUnitCents,
    });
  let q = conta(minha ? pressaAt(minha.state, Date.now()).unitCents : 0);
  if (minha && e && e.itemsCents !== q.itemsCents) {
    // o valor virou entre a tela e o clique (um passo só, de R$ 1): vale o que a pessoa viu
    const antes = conta(pressaAt(minha.state, Date.now() - PRESSA.stepMs).unitCents);
    if (antes.itemsCents === e.itemsCents) q = antes;
  }
  const discount = q.discountCents;
  const couponCode = q.coupon?.code ?? null;
  const promoId = q.bundleCents > 0 && promo ? promo.id : null;
  const pressaUntil = q.pressaCents > 0 ? new Date(Date.now() + PRESSA.payMs) : null;

  const ship = await quoteShipping({ cep: data.cep, items: [...merged].map(([variantId, quantity]) => ({ variantId, quantity })), subtotalCents: subtotal, settings });
  if (!ship.ok) return { ok: false, error: ship.error, fieldErrors: { cep: ship.error } };
  const shipping = q.freeShippingCoupon ? 0 : ship.quote.priceCents;
  const total = q.itemsCents + shipping;
  if (total < 100) return { ok: false, error: "O valor mínimo do pedido é R$ 1,00." };

  // O total do pedido e o link precisam bater com o que o cliente viu: se a promoção virou (ou um preço mudou)
  // entre a tela e o clique, nada é criado e a tela se atualiza com os valores do servidor.
  if (e && (e.itemsCents !== q.itemsCents || e.pixPercent !== pixPercent || (e.shippingCents != null && e.shippingCents !== shipping))) {
    return {
      ok: false,
      error:
        pr && "usada" in pr
          ? `Este CPF já comprou com o ${PRESSA.label}, que vale uma vez por pessoa. O valor foi atualizado: confira e toque no botão de pagar de novo.`
          : "Os valores do seu pedido foram atualizados (a promoção ou um preço mudou). Confira o resumo e toque no botão de pagar de novo.",
      pressaUsada: Boolean(pr && "usada" in pr),
      refresh: { serverNow: now, pressa: minha?.state ?? null, pressaNow: Date.now(), prices: Object.fromEntries(lines.map((l) => [l.variantId ?? 0, l.unitPriceCents])) },
    };
  }

  const testMode = isPaymentTestMode(settings);
  if (!isInfinitePayConfigured(settings) && !testMode) {
    return { ok: false, error: "Pagamentos ainda não estão configurados nesta loja. Fale com a gente pelo WhatsApp." };
  }

  // Brinde (src/lib/promo.ts): a partir de N camisetas, a ecobag vai junto, de graça, no mesmo pedido da YouDraw (costuma sair em outro pacote).
  // Fica fora das contas: não entra na regra da fase (Leve 2, progressivo), no cupom, no Pix nem no link de pagamento.
  // 24/12: a pessoa escolhe qual ecobag (resolveGift): só ecobag ativa, fora da SALE, com SKU da YouDraw; só com direito;
  // uma só; escolha inválida ou sem escolha → a padrão.
  const giftLines: (typeof orderItems.$inferInsert)[] = [];
  let giftNote = "";
  const linhasBrinde = lines.map((l) => ({ title: l.title, quantity: l.quantity, slug: slugOf.get(l.variantId ?? 0) }));
  if (GIFT && giftUnits(linhasBrinde) >= GIFT.minUnits) {
    const brinde = resolveGift(linhasBrinde, await queryGiftOptions(), data.giftVariantId ?? null);
    const g = brinde ? await db.query.variants.findFirst({ where: and(eq(variants.id, brinde.variantId), eq(variants.isActive, true)) }) : null;
    if (brinde && g?.ydSku) {
      if (data.giftVariantId && data.giftVariantId !== brinde.variantId) giftNote = "brinde escolhido indisponível, foi a ecobag padrão";
      giftLines.push({
        orderId: 0,
        productId: g.productId,
        variantId: g.id,
        title: `${brinde.title} (brinde)`,
        variantLabel: "Brinde",
        sku: g.sku,
        ydSku: g.ydSku,
        imageUrl: brinde.image ?? GIFT.image,
        unitPriceCents: 0,
        quantity: 1,
        totalCents: 0,
      });
    }
  }
  // A mesma compra de antes, ainda não paga (voltou do cartão, recarregou a página): segue no pedido que já existe.
  const antes = AJUSTES_NO_AR && data.anterior && !testMode ? await db.query.orders.findFirst({ where: eq(orders.token, data.anterior), with: { items: true } }) : null;
  const igual = antes && mesmaCompra(antes, { ...data, streetNumber: data.number, items: [...lines, ...giftLines] as CompraNova["items"], totalCents: total });
  // No Pix também: o pedido antigo guarda o desconto do dia dele, e ninguém paga mais do que a tela mostrou.
  if (antes && igual && pixAmountOf(antes, await pixPercentOf(antes.id, settings)) <= q.pixItemsCents + shipping) {
    const r = await startPaymentAction(antes.token, data.payment ?? "card");
    if (r.ok || r.paid) {
      await addEvent(antes.id, "refez_a_compra", `Refez a mesma compra${data.payment === "pix" ? ", agora no Pix" : data.payment === "card" ? ", agora no cartão" : ""}: segue neste pedido, sem criar outro.`);
      return { ok: true, redirectUrl: r.ok ? r.url : `/pedido/${antes.token}`, external: r.ok && r.external, token: antes.token, pixFailed: r.ok && r.pixFailed };
    }
    if (!r.gone) return { ok: false, kind: "link", token: antes.token, error: r.error };
  }

  const token = randomBytes(18).toString("base64url");
  const [h, c] = await Promise.all([headers(), cookies()]);
  const [order] = await db
    .insert(orders)
    .values({
      token,
      email: data.email,
      name: data.name,
      phone: data.phone,
      document: data.document,
      cep: data.cep,
      street: data.street,
      streetNumber: data.number,
      complement: data.complement,
      neighborhood: data.neighborhood,
      city: data.city,
      state: data.state,
      subtotalCents: subtotal,
      discountCents: discount,
      shippingCents: shipping,
      totalCents: total,
      couponCode,
      promo: promoId ?? (q.pressaCents > 0 ? PRESSA.id : null),
      pressaCents: q.pressaCents,
      pressaUntil,
      shippingService: ship.quote.name,
      shippingDays: ship.quote.days,
      paymentProvider: testMode ? "teste" : "infinitepay",
      utm: data.utm && Object.keys(data.utm).length ? data.utm : null,
      // Só para a compra enviada à Meta pelo servidor; IP e navegador são apagados depois do envio (fulfillment.ts)
      clientUserAgent: h.get("user-agent")?.slice(0, 512) || null,
      clientIp: (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim().slice(0, 64) || null,
      fbp: cleanFbCookie(c.get("_fbp")?.value),
      fbc: cleanFbCookie(c.get("_fbc")?.value),
    })
    .returning();
  await db.insert(orderItems).values([...lines, ...giftLines].map((l) => ({ ...l, orderId: order.id })));
  if (minha) await ligarPedidoNaPressa(minha.id, order.id).catch((err) => console.error("[pressa] pedido não ligado:", (err as Error).name));
  const notes = [
    pressaUntil ? `${PRESSA.label} −${formatBRL(q.pressaCents)} (vale até ${horaCurta(pressaUntil)})` : "",
    promoId && promo ? `${promo.label} −${formatBRL(q.bundleCents)}` : "",
    couponCode ? `cupom ${couponCode} −${formatBRL(q.couponCents)}` : "",
    q.couponDropped ? "cupom não acumula com a promoção (valeu o maior desconto)" : "",
    pixPercent > 0 ? `Pix ${pixPercent}%: ${formatBRL(q.pixItemsCents + shipping)}` : "",
    giftLines.length ? `brinde: ${giftLines[0].title}` : "",
    giftNote,
  ].filter(Boolean);
  await addEvent(
    order.id,
    "created",
    `Pedido criado — total ${formatBRL(total)} (${lines.length} item(ns))${notes.length ? `. ${notes.join(" · ")}` : ""}.`,
    { promo: promo?.id ?? null, bundleCents: q.bundleCents, couponCents: q.couponCents, pixPercent, payment: data.payment ?? null },
  );

  const baseUrl = await getBaseUrl();
  // E-mail "falta só o pagamento": sai depois da resposta (after) e só com o pedido já pronto para pagar. Uma falha dele
  // nunca impede nem atrasa o pedido (sendOrderPendingEmail não lança). O Pix é o mesmo que a tela mostrou.
  const queuePendingEmail = () => {
    try {
      after(() => sendOrderPendingEmail(order.id, baseUrl, pixPercent > 0 ? { percent: pixPercent, totalCents: q.pixItemsCents + shipping } : null));
    } catch (e) {
      console.error("[pedido-pendente] não deu para agendar o e-mail:", e); // o pedido segue normalmente
    }
  };
  if (testMode) {
    queuePendingEmail();
    return { ok: true, redirectUrl: `/pedido/${token}?teste=1`, external: false, token };
  }

  // Pix na própria loja (Mercado Pago): o código aparece na página do pedido. Se ele não sair, o pedido segue pela
  // InfinitePay logo abaixo, com o mesmo desconto, e o dono é avisado: ninguém fica sem conseguir pagar.
  let pixFailed = false;
  if (data.payment === "pix" && isPixInStore(settings)) {
    const pix = await ensurePixCharge(order.id, baseUrl);
    if (pix.ok) {
      queuePendingEmail();
      return { ok: true, redirectUrl: `/pedido/${token}`, external: false, token };
    }
    pixFailed = true;
    after(() => alertPixFailure({ id: order.id, number: order.number, totalCents: total }, pix.reason ?? pix.error, baseUrl));
  }

  try {
    const config = getInfinitePayConfig(settings);
    // Mesma montagem usada para refazer o link de um pedido (src/lib/payment-link.ts): nome curto da peça, promoção, brinde, Pix.
    const link = await createCheckoutLink(
      config,
      paymentLinkInput({
        order: {
          number: order.number,
          token,
          name: data.name,
          email: data.email,
          phone: data.phone,
          cep: data.cep,
          street: data.street,
          streetNumber: data.number,
          complement: data.complement,
          neighborhood: data.neighborhood,
          city: data.city,
          state: data.state,
          totalCents: total,
          shippingCents: shipping,
          discountCents: discount,
        },
        lines,
        gift: giftLines.length > 0,
        promoLabel: promoId && promo ? promo.label : q.pressaCents > 0 ? PRESSA.label : null,
        pressa: q.pressaCents > 0,
        pixPercent,
        installmentsNoInterest: assuredInstallments(total, settings),
        baseUrl,
      }),
    );
    await db.update(orders).set({ checkoutUrl: link.url }).where(eq(orders.id, order.id));
    await addEvent(order.id, "checkout", "Link de pagamento InfinitePay criado.");
    queuePendingEmail();
    return { ok: true, redirectUrl: link.url, external: true, token, pixFailed };
  } catch (err) {
    console.error("[checkout] InfinitePay", err);
    await addEvent(order.id, "checkout_error", `Falha ao criar link de pagamento: ${(err as Error).message}`);
    const reason = (err as Error).message ?? "";
    after(() => alertPaymentLinkFailure({ id: order.id, number: order.number, totalCents: total }, reason, baseUrl));
    return { ok: false, kind: "link", token, error: "Não conseguimos abrir o pagamento agora. Tente novamente em instantes." };
  }
}

// ----------------------------------------------------------------------------- pagar um pedido que já existe

export type StartPaymentResult =
  | { ok: true; url: string; external: boolean; pixFailed?: boolean }
  /** `gone`: o pedido não existe mais ou foi cancelado (o checkout cria outro na hora). */
  | { ok: false; error: string; paid?: boolean; gone?: boolean };

/**
 * Paga um pedido que já existe, do jeito escolhido agora, sem criar pedido novo (botões da página do pedido, "Tentar de
 * novo" e a volta ao checkout):
 * - "pix", com o Pix na loja: garante um código que vale e devolve a página do pedido. Se o código não sair, devolve o link;
 * - "card" (ou Pix fora da loja): o link da InfinitePay, refeito na hora se faltava ou venceu (src/lib/payment-link.ts).
 */
export async function startPaymentAction(token: string, payment: "pix" | "card"): Promise<StartPaymentResult> {
  const t = typeof token === "string" ? token.slice(0, 64) : "";
  const order = t ? await db.query.orders.findFirst({ where: eq(orders.token, t), columns: { id: true, number: true, token: true, totalCents: true, document: true, email: true } }) : null;
  if (!order) return { ok: false, gone: true, error: "Pedido não encontrado." };
  if (!(await ipDentroDoLimite("pagar"))) return { ok: false, error: MUITAS_TENTATIVAS };
  if (await compradorBloqueado(order, { contar: true })) return { ok: false, error: COMPRA_NAO_LIBERADA };
  const baseUrl = await getBaseUrl();
  let pixFailed = false;
  if (payment === "pix" && isPixInStore(await getSettingsFresh())) {
    const pix = await ensurePixCharge(order.id, baseUrl);
    if (pix.ok) return { ok: true, url: `/pedido/${order.token}`, external: false };
    if (pix.code !== "failed") return { ok: false, paid: pix.code === "paid", gone: pix.code === "canceled" || pix.code === "not_found", error: pix.error };
    pixFailed = true;
    after(() => alertPixFailure(order, pix.reason ?? pix.error, baseUrl));
  }
  const r = await ensurePaymentLink(order.id, baseUrl);
  if (r.ok) return { ok: true, url: r.url, external: true, pixFailed };
  return {
    ok: false,
    paid: r.code === "paid",
    gone: r.code === "canceled" || r.code === "not_found",
    error:
      r.code === "failed"
        ? "Não conseguimos abrir o pagamento agora. Tente de novo em instantes ou fale com a gente."
        : r.code === "not_configured"
          ? "O pagamento ainda não está disponível. Fale com a gente pelo WhatsApp."
          : r.error,
  };
}

// ----------------------------------------------------------------------------- pagamento simulado (modo teste)

export async function simulatePaymentAction(token: string, method: "pix" | "credit_card"): Promise<void> {
  const settings = await getSettingsFresh();
  if (!isPaymentTestMode(settings)) return;
  const order = await db.query.orders.findFirst({ where: eq(orders.token, token) });
  if (!order) return;
  // Pix da promoção em vigor (o pagamento simulado vem logo depois do pedido); o desconto do Pix nunca pega o frete.
  const pix = pixPercentFor(settings, promoAt(promoNowServer()));
  const paid = method === "pix" ? pixPrice(order.totalCents - order.shippingCents, pix) + order.shippingCents : order.totalCents;
  const first = await markOrderPaid(order.id, {
    captureMethod: method,
    installments: method === "pix" ? 1 : Math.min(3, settings.sales.installmentsNoInterest),
    paidAmountCents: paid,
    transactionNsu: `TESTE-${order.number}`,
    source: "modo de teste",
  });
  if (first) {
    const baseUrl = await getBaseUrl();
    after(async () => {
      try {
        await processPaidOrder(order.id, baseUrl);
      } catch (err) {
        console.error("[teste] pós-pagamento falhou", err);
      }
    });
  }
  redirect(`/pedido/${token}`);
}

// ----------------------------------------------------------------------------- rastreio

export async function trackOrderAction(_prev: unknown, formData: FormData) {
  const number = Number.parseInt(String(formData.get("number") ?? "").replace(/\D/g, ""), 10);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!number || !email) return { error: "Informe o número do pedido e o e-mail." };
  if (!(await ipDentroDoLimite("rastreio"))) return { error: MUITAS_TENTATIVAS };
  const order = await db.query.orders.findFirst({
    where: and(eq(orders.number, number), eq(sql`lower(${orders.email})`, email)),
    columns: { token: true },
  });
  if (!order) return { error: "Não encontramos um pedido com esses dados." };
  redirect(`/pedido/${order.token}`);
}

// ----------------------------------------------------------------------------- newsletter

export async function subscribeAction(_prev: unknown, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const ok = z.string().email().safeParse(email).success;
  if (!ok) return { ok: false, message: "Digite um e-mail válido." };
  if (formData.get("consent") !== "on") return { ok: false, message: "Marque a caixa para receber as novidades." };
  if (!(await ipDentroDoLimite("clube"))) return { ok: false, message: MUITAS_TENTATIVAS };
  if (await compradorBloqueado({ email })) return { ok: false, message: "Não foi possível entrar na lista com este e-mail." };
  const settings = await getSettingsFresh();
  const inserted = await db
    .insert(subscribers)
    .values({ email, source: String(formData.get("source") ?? "newsletter").slice(0, 30) })
    .onConflictDoNothing()
    .returning({ id: subscribers.id });
  if (inserted.length > 0) {
    const baseUrl = await getBaseUrl();
    after(() => sendEmail({ to: email, ...welcomeEmail(settings, baseUrl) }));
  }
  const coupon = settings.club.popupEnabled ? settings.club.couponCode : settings.sales.welcomeCouponCode;
  return {
    ok: true,
    message: coupon ? `Bem-vindo ao clube! Use o cupom ${coupon} na sua primeira compra.` : "Bem-vindo ao clube!",
    coupon,
  };
}
