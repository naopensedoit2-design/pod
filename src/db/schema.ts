import type { Pacote } from "@/lib/envio";
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgSequence,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

/** Configurações da loja (marca, cores, barras, vendas, integrações...). Uma linha com id "store". */
export const settings = pgTable("settings", {
  id: text("id").primaryKey(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  updatedAt: updatedAt(),
});

export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  /** Sessões e aparelhos liberados antes disto não valem mais (senha trocada ou "Sair de todos os aparelhos"). */
  sessionsAfter: timestamp("sessions_after", { withTimezone: true }),
});

/** Código de 6 números pedido no primeiro acesso de um aparelho (src/lib/codigo-acesso.ts). Só o hash; some depois do uso. */
export const adminLoginCodes = pgTable("admin_login_codes", {
  id: text("id").primaryKey(),
  adminId: integer("admin_id").notNull().references(() => adminUsers.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/** Compradores bloqueados (src/lib/bloqueio.ts): `key` é "cpf:<números>" ou "email:<endereço>"; `orderNumber`, o pedido que deu origem. */
export const buyerBlocks = pgTable("buyer_blocks", {
  key: text("key").primaryKey(),
  orderNumber: integer("order_number"),
  attempts: integer("attempts").notNull().default(0),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** Imagens enviadas pelo painel, guardadas no próprio banco e servidas em /media/{id}. */
export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
  width: integer("width"),
  height: integer("height"),
  size: integer("size").notNull(),
  name: text("name"),
  createdAt: createdAt(),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  imageUrl: text("image_url"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
});

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    /** draft | active | archived */
    status: text("status").notNull().default("draft"),
    priceCents: integer("price_cents").notNull().default(0),
    compareAtCents: integer("compare_at_cents"),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    isNew: boolean("is_new").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    option1Name: text("option1_name").notNull().default("Cor"),
    option2Name: text("option2_name").notNull().default("Tamanho"),
    sizeChart: text("size_chart").notNull().default(""),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    ydProductId: text("yd_product_id"),
    ydSyncedAt: timestamp("yd_synced_at", { withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
    salesCount: integer("sales_count").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("products_status_idx").on(t.status), index("products_category_idx").on(t.categoryId)],
);

export const productImages = pgTable(
  "product_images",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    alt: text("alt").notNull().default(""),
    /** Valor da opção 1 (ex.: cor) a que a foto pertence; vazio = todas. */
    color: text("color").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("product_images_product_idx").on(t.productId)],
);

export const variants = pgTable(
  "variants",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    option1: text("option1").notNull().default(""),
    option1Hex: text("option1_hex"),
    option2: text("option2").notNull().default(""),
    sku: text("sku").notNull().default(""),
    /** Preço próprio da variação; nulo = usa o preço do produto. */
    priceCents: integer("price_cents"),
    /** Estoque; nulo = ilimitado (sob demanda). */
    stock: integer("stock"),
    ydSku: text("yd_sku"),
    productionCostCents: integer("production_cost_cents"),
    weightGrams: integer("weight_grams"),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("variants_product_idx").on(t.productId)],
);

export const coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  /** percent | fixed | free_shipping */
  type: text("type").notNull().default("percent"),
  /** Percentual (ex.: 10) ou valor em centavos. */
  value: integer("value").notNull().default(0),
  minSubtotalCents: integer("min_subtotal_cents").notNull().default(0),
  maxUses: integer("max_uses"),
  usedCount: integer("used_count").notNull().default(0),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  description: text("description").notNull().default(""),
  createdAt: createdAt(),
});

export const banners = pgTable("banners", {
  id: serial("id").primaryKey(),
  eyebrow: text("eyebrow").notNull().default(""),
  title: text("title").notNull().default(""),
  subtitle: text("subtitle").notNull().default(""),
  ctaLabel: text("cta_label").notNull().default(""),
  href: text("href").notNull().default(""),
  imageDesktop: text("image_desktop"),
  imageMobile: text("image_mobile"),
  bgColor: text("bg_color").notNull().default("#C4252F"),
  textColor: text("text_color").notNull().default("#FFFFFF"),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export const pages = pgTable("pages", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  isPublished: boolean("is_published").notNull().default(true),
  showInFooter: boolean("show_in_footer").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: updatedAt(),
});

export const orderNumberSeq = pgSequence("order_number_seq", { startWith: 1001 });

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    number: integer("number")
      .notNull()
      .unique()
      .default(sql`nextval('order_number_seq')`),
    token: text("token").notNull().unique(),
    /** pending_payment | paid | in_production | shipped | delivered | canceled | refunded */
    status: text("status").notNull().default("pending_payment"),
    /** pending | paid | refunded | canceled */
    paymentStatus: text("payment_status").notNull().default("pending"),

    email: text("email").notNull(),
    name: text("name").notNull(),
    phone: text("phone").notNull().default(""),
    document: text("document").notNull().default(""),

    cep: text("cep").notNull(),
    street: text("street").notNull(),
    streetNumber: text("street_number").notNull(),
    complement: text("complement").notNull().default(""),
    neighborhood: text("neighborhood").notNull(),
    city: text("city").notNull(),
    state: text("state").notNull(),

    subtotalCents: integer("subtotal_cents").notNull(),
    discountCents: integer("discount_cents").notNull().default(0),
    shippingCents: integer("shipping_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull(),
    couponCode: text("coupon_code"),
    /** Promoção que deu o desconto do pedido (src/lib/promo.ts, ex.: "leve2"); o valor fica em discountCents. */
    promo: text("promo"),
    /** Desconto com pressa (src/lib/pressa.ts): quanto entrou em discountCents, até quando vale e quando o pedido voltou ao preço normal. */
    pressaCents: integer("pressa_cents").notNull().default(0),
    pressaUntil: timestamp("pressa_until", { withTimezone: true }),
    pressaExpiredAt: timestamp("pressa_expired_at", { withTimezone: true }),
    shippingService: text("shipping_service").notNull().default(""),
    shippingDays: integer("shipping_days"),

    paymentProvider: text("payment_provider").notNull().default("infinitepay"),
    checkoutUrl: text("checkout_url"),
    invoiceSlug: text("invoice_slug"),
    transactionNsu: text("transaction_nsu"),
    captureMethod: text("capture_method"),
    installments: integer("installments"),
    paidAmountCents: integer("paid_amount_cents"),
    receiptUrl: text("receipt_url"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** Quando o lembrete "seu pedido está te esperando" foi enviado (pedido criado e não pago). Um por pedido. */
    paymentReminderAt: timestamp("payment_reminder_at", { withTimezone: true }),
    /** 2º lembrete de pagamento (~24 h depois do pedido, src/lib/payment-reminder.ts): marcado antes de enviar, 1 por pedido. */
    paymentReminder2At: timestamp("payment_reminder2_at", { withTimezone: true }),
    /** E-mail "Chegou" com o convite de avaliação (4 dias depois da entrega) e o lembrete único (10 dias depois dele). */
    reviewInviteAt: timestamp("review_invite_at", { withTimezone: true }),
    reviewReminderAt: timestamp("review_reminder_at", { withTimezone: true }),

    ydOrderId: text("yd_order_id"),
    ydPublicCode: text("yd_public_code"),
    ydStatus: text("yd_status"),
    ydIdempotencyKey: text("yd_idempotency_key"),
    ydError: text("yd_error"),
    ydSubmittedAt: timestamp("yd_submitted_at", { withTimezone: true }),
    ydCostCents: integer("yd_cost_cents"),
    ydPaymentId: text("yd_payment_id"),
    ydPaymentKey: text("yd_payment_key"),
    ydPixCopyPaste: text("yd_pix_copy_paste"),
    ydPixQrUrl: text("yd_pix_qr_url"),
    ydPixExpiresAt: timestamp("yd_pix_expires_at", { withTimezone: true }),
    ydSyncedAt: timestamp("yd_synced_at", { withTimezone: true }),

    trackingCode: text("tracking_code"),
    trackingUrl: text("tracking_url"),
    carrier: text("carrier"),
    /** Todos os pacotes, com peças e leituras (src/lib/envio.ts). trackingCode é o do primeiro. shipmentsAt: última busca na YouDraw. */
    shipments: jsonb("shipments").$type<Pacote[]>(),
    shipmentsAt: timestamp("shipments_at", { withTimezone: true }),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    /** Fora da lista principal do painel (não cancela nem muda o pedido). Pagamento aprovado desarquiva sozinho. */
    archivedAt: timestamp("archived_at", { withTimezone: true }),

    customerNote: text("customer_note").notNull().default(""),
    adminNote: text("admin_note").notNull().default(""),
    utm: jsonb("utm").$type<Record<string, string>>(),
    /** Para a compra enviada à Meta pelo servidor (src/lib/meta-capi.ts). IP e navegador são apagados depois do envio. */
    clientUserAgent: text("client_user_agent"),
    clientIp: text("client_ip"),
    fbp: text("fbp"),
    fbc: text("fbc"),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("orders_status_idx").on(t.status),
    index("orders_email_idx").on(t.email),
    index("orders_created_idx").on(t.createdAt),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
    variantId: integer("variant_id").references(() => variants.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    variantLabel: text("variant_label").notNull().default(""),
    sku: text("sku").notNull().default(""),
    ydSku: text("yd_sku"),
    imageUrl: text("image_url"),
    unitPriceCents: integer("unit_price_cents").notNull(),
    quantity: integer("quantity").notNull(),
    totalCents: integer("total_cents").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    message: text("message").notNull(),
    data: jsonb("data"),
    createdAt: createdAt(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

/**
 * Cobranças Pix do Mercado Pago, mostradas na própria loja (src/lib/pix-charges.ts). Um pedido pode ter mais de uma (o código
 * venceu e a pessoa pediu outro): vale a mais nova, e as antigas ficam para reconhecer um pagamento que chegue nelas.
 */
export const pixCharges = pgTable(
  "pix_charges",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    /** Chave de repetição segura: criar de novo com a mesma chave não gera outra cobrança. */
    key: text("key").notNull().unique(),
    /** Id da cobrança no Mercado Pago (ORD…); null enquanto a criação não respondeu. */
    mpOrderId: text("mp_order_id").unique(),
    mpPaymentId: text("mp_payment_id"),
    amountCents: integer("amount_cents").notNull(),
    /** Pix copia e cola. */
    code: text("code"),
    /** creating | pending | paid | expired | canceled | failed | refunded */
    status: text("status").notNull().default("creating"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    /** Última pergunta ao Mercado Pago: limita as consultas da página do pedido. */
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("pix_charges_order_idx").on(t.orderId), index("pix_charges_status_idx").on(t.status, t.createdAt)],
);

/** Entregas de webhook já processadas (evita processar a mesma duas vezes). */
export const webhookEvents = pgTable("webhook_events", {
  id: text("id").primaryKey(),
  source: text("source").notNull(),
  createdAt: createdAt(),
});

export const subscribers = pgTable("subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  source: text("source").notNull().default("newsletter"),
  createdAt: createdAt(),
});

/** Ajustes de conteúdo aplicados uma única vez (ex.: fotos de produto em src/data/product-photos.json). */
export const dataPatches = pgTable("data_patches", {
  id: text("id").primaryKey(),
  appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Avaliações de produto (productId nulo = avaliação da loja em geral). Só aparecem na loja depois de aprovadas. */
export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    city: text("city"),
    rating: integer("rating").notNull(),
    body: text("body").notNull(),
    /** "site" | "whatsapp" | "legado" (clientes de antes do site) */
    source: text("source").notNull().default("site"),
    /** "pending" | "approved" | "rejected" */
    status: text("status").notNull().default("pending"),
    /** Avaliação feita pela página do pedido (compra verificada): o pedido de origem. */
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    /** Foto vestindo (URL em /media) enviada com a avaliação. */
    photoUrl: text("photo_url"),
    /** Vídeo vestindo enviado pela página do pedido (URL em /media). Só vale 20% e só aparece na loja com hasVideo. */
    videoUrl: text("video_url"),
    /** O cliente autorizou mostrar a foto e o vídeo na loja. Sem isso, a loja mostra só o texto. */
    mediaConsent: boolean("media_consent").notNull().default(false),
    /** Vídeo aprovado pelo dono (enviado pelo site ou recebido pelo WhatsApp). */
    hasVideo: boolean("has_video").notNull().default(false),
    /** Cupom de agradecimento gerado na aprovação (10% texto, 15% foto, 20% vídeo). */
    couponCode: text("coupon_code"),
    createdAt: createdAt(),
  },
  (t) => [index("reviews_product_idx").on(t.productId), index("reviews_status_idx").on(t.status), index("reviews_order_idx").on(t.orderId)],
);

export type Review = typeof reviews.$inferSelect;

/**
 * Interesse por produto (rastreio próprio, sem dados pessoais). sessionId é um uuid aleatório do navegador
 * (localStorage "loja-sid"); nas compras, um uuid novo por pedido, sem ligação com o cliente.
 */
export const productEvents = pgTable(
  "product_events",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    variantId: integer("variant_id").references(() => variants.id, { onDelete: "set null" }),
    /** view | add_to_cart | checkout | purchase */
    type: text("type").notNull(),
    sessionId: uuid("session_id").notNull(),
    utmSource: text("utm_source"),
    utmCampaign: text("utm_campaign"),
    utmContent: text("utm_content"),
    createdAt: createdAt(),
  },
  (t) => [index("product_events_created_idx").on(t.createdAt), index("product_events_product_idx").on(t.productId, t.createdAt)],
);

/** Peça do carrinho guardada no lead de checkout: o e-mail mostra foto e nome; o link "Finalizar compra" refaz o carrinho com o preço atual. */
export type CheckoutLeadItem = {
  variantId: number;
  productId: number;
  quantity: number;
  title: string;
  variantLabel: string;
  imageUrl: string | null;
};

/**
 * Checkout abandonado (src/lib/checkout-leads.ts): a pessoa preencheu um e-mail válido no checkout e não enviou o pedido.
 * No máximo 2 lembretes por lead (cerca de 1 h e 24 h depois), só se nenhum pedido com o e-mail for criado depois dele.
 * O token vai nos links do e-mail (refazer o carrinho e parar os lembretes).
 */
export const checkoutLeads = pgTable(
  "checkout_leads",
  {
    id: serial("id").primaryKey(),
    token: text("token").notNull().unique(),
    /** Id aleatório do navegador (localStorage "loja-lead"), só para atualizar o mesmo lead; sem ligação com o rastreio de interesse. */
    clientId: uuid("client_id"),
    /** Sempre em minúsculas. */
    email: text("email").notNull(),
    firstName: text("first_name").notNull().default(""),
    items: jsonb("items").$type<CheckoutLeadItem[]>().notNull(),
    createdAt: createdAt(),
    /** Última vez que a pessoa mexeu no checkout: os lembretes contam a partir daqui. */
    updatedAt: updatedAt(),
    reminder1At: timestamp("reminder1_at", { withTimezone: true }),
    reminder2At: timestamp("reminder2_at", { withTimezone: true }),
    /** Pediu para parar os lembretes (link do e-mail): vale para o endereço, não só para este lead. */
    stoppedAt: timestamp("stopped_at", { withTimezone: true }),
  },
  (t) => [
    index("checkout_leads_email_idx").on(t.email),
    index("checkout_leads_client_idx").on(t.clientId),
    index("checkout_leads_updated_idx").on(t.updatedAt),
  ],
);

export type CheckoutLead = typeof checkoutLeads.$inferSelect;

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  images: many(productImages),
  variants: many(variants),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));

export const variantsRelations = relations(variants, ({ one }) => ({
  product: one(products, { fields: [variants.productId], references: [products.id] }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
  events: many(orderEvents),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));

export const orderEventsRelations = relations(orderEvents, ({ one }) => ({
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
}));

export type Product = typeof products.$inferSelect;
export type Variant = typeof variants.$inferSelect;
export type ProductImage = typeof productImages.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderEvent = typeof orderEvents.$inferSelect;
export type PixCharge = typeof pixCharges.$inferSelect;
export type Coupon = typeof coupons.$inferSelect;
export type Banner = typeof banners.$inferSelect;
export type Page = typeof pages.$inferSelect;

/** Despesas do negócio (anúncio, domínio, ferramentas, amostras…). Fonte "meta" = gasto diário de anúncio importado sozinho. */
export const expenses = pgTable(
  "expenses",
  {
    id: serial("id").primaryKey(),
    /** Dia da despesa (meio-dia de Brasília, para não pular de dia). */
    date: timestamp("date", { withTimezone: true }).notNull(),
    /** anuncios | ferramentas | dominio | amostras | frete | impostos | outros */
    category: text("category").notNull().default("outros"),
    description: text("description").notNull().default(""),
    amountCents: integer("amount_cents").notNull(),
    /** unica | mensal | anual — só informativo (a despesa entra no mês da data). */
    recurrence: text("recurrence").notNull().default("unica"),
    /** manual | meta */
    source: text("source").notNull().default("manual"),
    /** Chave de importação (ex.: meta:3765004703782009:2026-12-02) para não duplicar. */
    externalRef: text("external_ref").unique(),
    createdAt: createdAt(),
  },
  (t) => [index("expenses_date_idx").on(t.date)],
);

export type Expense = typeof expenses.$inferSelect;

/** Desconto com pressa: uma linha por pessoa (cookie). Guarda quando começou e com quanto congelou; nenhum dado pessoal. */
export const pressa = pgTable(
  "pressa",
  {
    id: serial("id").primaryKey(),
    token: text("token").notNull().unique(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    frozenAt: timestamp("frozen_at", { withTimezone: true }),
    frozenCents: integer("frozen_cents"),
    /** Último pedido feito com ela. */
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    /** Não vale mais (o CPF já comprou com este desconto). */
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [index("pressa_started_idx").on(t.startedAt)],
);

/** Contagem de tentativas por ação (src/lib/limites.ts). A chave é um código, nunca o IP ou o e-mail. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  hits: integer("hits").notNull().default(0),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});
