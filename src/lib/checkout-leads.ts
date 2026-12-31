import "server-only";
import { randomBytes } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { checkoutLeads, variants, type CheckoutLead, type CheckoutLeadItem } from "@/db/schema";
import type { CartLine } from "@/components/store/cart-store";
import { compradorBloqueado, emailLiberado } from "./bloqueio";
import { validateCoupon } from "@/lib/coupons";
import { isEmailConfigured, redactEmails, sendEmail } from "@/lib/email";
import { checkoutReminderEmail, type CheckoutReminderOffer } from "@/lib/email-templates";
import { formatBRL, variantLabel } from "@/lib/format";
import { pixPercentFor } from "@/lib/infinitepay";
import { bundleRuleText, promoAt } from "@/lib/promo";
import { promoNowServer } from "@/lib/promo-server";
import { getSettingsFresh } from "@/lib/settings";

/**
 * Checkout abandonado. O checkout grava o lead quando a pessoa sai do campo de e-mail (POST /api/carrinho/lead);
 * o cron /api/cron/carrinho (diário) e as visitas da loja (de carona, como o lembrete de pagamento) mandam no máximo
 * 2 e-mails por lead: cerca de 1 h depois (sem cupom) e cerca de 24 h depois (com CUPOM_LEMBRETE). Nada sai se um
 * pedido com o e-mail foi criado depois do lead (nem nas 48 h antes, que o lembrete de pagamento já cuida), se o
 * endereço pediu para parar ou se ele já recebeu um lembrete de outro lead nos últimos 7 dias.
 * Nada de dados pessoais no log: só ids e contagens.
 */

/** Cupom do 2º lembrete (o mesmo da recompra; o dono confirmou que vale 10%). Sem o cupom valendo, o 2º sai sem ele. */
export const CUPOM_LEMBRETE = "VOLTA10";

const HOUR = 3600_000;
/** 1º lembrete: de 1 h a 23 h depois da última atividade no checkout. */
const R1_FROM = 1 * HOUR;
const R1_UNTIL = 23 * HOUR;
/** 2º lembrete: de 24 h a 72 h depois, com pelo menos 12 h de distância do 1º. */
const R2_FROM = 24 * HOUR;
const R2_UNTIL = 72 * HOUR;
const R2_GAP = 12 * HOUR;
/** Um lead continua "aberto" para receber as mudanças do mesmo navegador ou e-mail por 7 dias. */
const OPEN_FOR = 7 * 24 * HOUR;

// ----------------------------------------------------------------------------- peças

type VariantRow = Awaited<ReturnType<typeof loadVariants>>[number];

/** Variações à venda (ativas, de produto ativo ou oculto) com o produto e as fotos, como no checkout. */
async function loadVariants(ids: number[]) {
  if (!ids.length) return [];
  const rows = await db.query.variants.findMany({
    where: and(inArray(variants.id, ids), eq(variants.isActive, true)),
    with: { product: { with: { images: { columns: { url: true, color: true }, orderBy: (i, { asc }) => [asc(i.sortOrder), asc(i.id)] } } } },
  });
  return rows.filter((v) => v.product.status === "active" || v.product.status === "unlisted");
}

/** Mesma foto do carrinho e do pedido: a da cor da variação (capa = costas) ou a 1ª do produto. */
const imageOf = (v: VariantRow) => v.product.images.find((i) => i.color && i.color === v.option1)?.url ?? v.product.images[0]?.url ?? null;
const available = (v: VariantRow) => v.stock === null || v.stock > 0;

/** Peças do carrinho, conferidas no banco (o que não está mais à venda fica de fora). */
async function snapshotItems(items: { variantId: number; quantity: number }[]): Promise<CheckoutLeadItem[]> {
  const merged = new Map<number, number>();
  for (const it of items) merged.set(it.variantId, Math.min(20, (merged.get(it.variantId) ?? 0) + it.quantity));
  const rows = await loadVariants([...merged.keys()]);
  return [...merged].flatMap(([variantId, quantity]) => {
    const v = rows.find((r) => r.id === variantId);
    if (!v || !available(v)) return [];
    return [{ variantId, productId: v.productId, quantity, title: v.product.title, variantLabel: variantLabel(v.option1, v.option2), imageUrl: imageOf(v) }];
  });
}

/** Linhas do carrinho com o preço e a disponibilidade de agora (link "Finalizar compra"). */
async function currentCartLines(items: CheckoutLeadItem[]): Promise<CartLine[]> {
  const rows = await loadVariants(items.map((i) => i.variantId));
  return items.flatMap((it) => {
    const v = rows.find((r) => r.id === it.variantId);
    if (!v || !available(v)) return [];
    return [
      {
        variantId: v.id,
        productId: v.productId,
        slug: v.product.slug,
        title: v.product.title,
        variantLabel: variantLabel(v.option1, v.option2),
        image: imageOf(v),
        unitPriceCents: v.priceCents ?? v.product.priceCents,
        quantity: v.stock === null ? it.quantity : Math.min(it.quantity, v.stock),
        maxQuantity: v.stock,
      },
    ];
  });
}

// ----------------------------------------------------------------------------- gravar o lead

/** "joão" → "João"; só letras, hífen e apóstrofo (o nome vai no e-mail). */
function cleanFirstName(name: string | undefined): string {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  const clean = first.replace(/[^\p{L}'-]/gu, "").slice(0, 40);
  return clean ? clean.charAt(0).toLocaleUpperCase("pt-BR") + clean.slice(1).toLocaleLowerCase("pt-BR") : "";
}

/** Nenhum pedido com o e-mail do lead desde `desde` (SQL sobre a linha de checkout_leads da consulta). */
const noOrderSince = (desde: ReturnType<typeof sql>) =>
  sql`not exists (select 1 from orders o where lower(o.email) = ${checkoutLeads.email} and o.created_at >= ${desde})`;

/**
 * Grava (ou atualiza) o lead do checkout. Atualiza o lead aberto do mesmo navegador (a pessoa corrigiu o e-mail) ou do
 * mesmo e-mail (outro aparelho): aberto = dos últimos 7 dias, sem pedido depois, sem pedido para parar e sem o 2º lembrete.
 */
export async function saveCheckoutLead(input: {
  clientId: string;
  email: string;
  name?: string;
  items: { variantId: number; quantity: number }[];
}): Promise<"saved" | "ignored"> {
  const items = await snapshotItems(input.items);
  if (!items.length) return "ignored";
  const email = input.email.trim().toLowerCase();
  if (await compradorBloqueado({ email })) return "ignored";
  const firstName = cleanFirstName(input.name);
  return db.transaction(async (tx): Promise<"saved"> => {
    // duas gravações do mesmo navegador ao mesmo tempo (sair do campo + fechar a aba) não criam dois leads
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`checkout-lead:${input.clientId}`}))`);
    const [open] = await tx
      .select()
      .from(checkoutLeads)
      .where(
        and(
          or(eq(checkoutLeads.clientId, input.clientId), eq(checkoutLeads.email, email)),
          isNull(checkoutLeads.stoppedAt),
          isNull(checkoutLeads.reminder2At),
          gt(checkoutLeads.createdAt, new Date(Date.now() - OPEN_FOR)),
          noOrderSince(sql`${checkoutLeads.createdAt}`),
        ),
      )
      .orderBy(desc(sql`coalesce(${checkoutLeads.clientId} = ${input.clientId}::uuid, false)`), desc(checkoutLeads.updatedAt))
      .limit(1);
    // o e-mail só troca enquanto nenhum lembrete saiu (correção de digitação); depois disso, endereço novo = lead novo
    if (open && (open.email === email || !open.reminder1At)) {
      await tx
        .update(checkoutLeads)
        .set({ email, firstName: firstName || open.firstName, items, clientId: input.clientId, updatedAt: new Date() })
        .where(eq(checkoutLeads.id, open.id));
      return "saved";
    }
    await tx.insert(checkoutLeads).values({ token: randomBytes(18).toString("base64url"), clientId: input.clientId, email, firstName, items });
    return "saved";
  });
}

// ----------------------------------------------------------------------------- refazer o carrinho e parar

/** Carrinho do link "Finalizar compra" (peças que ainda estão à venda, preço de agora) e o e-mail para o checkout. */
export async function leadCart(token: string): Promise<{ email: string; lines: CartLine[] } | null> {
  if (!token || token.length > 64) return null;
  const lead = await db.query.checkoutLeads.findFirst({ where: eq(checkoutLeads.token, token) });
  if (!lead) return null;
  return { email: lead.email, lines: await currentCartLines(lead.items) };
}

/** Link "Parar os lembretes": marca o lead (o envio respeita o pedido para o endereço inteiro). */
export async function stopCheckoutLead(token: string): Promise<boolean> {
  if (!token || token.length > 64) return false;
  const [lead] = await db
    .update(checkoutLeads)
    .set({ stoppedAt: sql`coalesce(${checkoutLeads.stoppedAt}, now())` })
    .where(eq(checkoutLeads.token, token))
    .returning({ id: checkoutLeads.id });
  return Boolean(lead);
}

// ----------------------------------------------------------------------------- lembretes

/** Regras que valem para os dois lembretes (ver o comentário do topo). */
function sendable(now: number) {
  return and(
    isNull(checkoutLeads.stoppedAt),
    emailLiberado(checkoutLeads.email),
    noOrderSince(sql`${checkoutLeads.createdAt} - interval '48 hours'`),
    sql`not exists (select 1 from checkout_leads s where s.email = ${checkoutLeads.email} and s.stopped_at is not null)`,
    sql`not exists (select 1 from checkout_leads r where r.email = ${checkoutLeads.email} and r.id <> ${checkoutLeads.id}
                    and greatest(r.reminder1_at, r.reminder2_at) > ${new Date(now - OPEN_FOR).toISOString()}::timestamptz)`,
  );
}

async function candidates(stage: 1 | 2, now: number, limit: number): Promise<number[]> {
  const at = (ms: number) => new Date(now - ms);
  const timing =
    stage === 1
      ? and(isNull(checkoutLeads.reminder1At), isNull(checkoutLeads.reminder2At), lte(checkoutLeads.updatedAt, at(R1_FROM)), gt(checkoutLeads.updatedAt, at(R1_UNTIL)))
      : and(
          isNull(checkoutLeads.reminder2At),
          lte(checkoutLeads.updatedAt, at(R2_FROM)),
          gt(checkoutLeads.updatedAt, at(R2_UNTIL)),
          or(isNull(checkoutLeads.reminder1At), lte(checkoutLeads.reminder1At, at(R2_GAP))),
        );
  const rows = await db
    .select({ id: checkoutLeads.id })
    .from(checkoutLeads)
    .where(and(timing, sendable(now)))
    .orderBy(checkoutLeads.updatedAt)
    .limit(limit);
  return rows.map((r) => r.id);
}

type Context = { settings: Awaited<ReturnType<typeof getSettingsFresh>>; baseUrl: string; coupon: CheckoutReminderOffer["coupon"] | undefined };

/** Frete grátis, Pix e regra da promoção de agora (Leve 2, progressivo), como no checkout (src/lib/shipping.ts, src/lib/promo.ts). */
async function offerFor(ctx: Context, lines: CartLine[], stage: 1 | 2): Promise<CheckoutReminderOffer> {
  const { settings } = ctx;
  const promo = promoAt(promoNowServer());
  const subtotal = lines.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
  const threshold = settings.sales.freeShippingThresholdCents;
  let coupon: CheckoutReminderOffer["coupon"] = null;
  if (stage === 2) {
    if (ctx.coupon === undefined) {
      const c = await validateCoupon(CUPOM_LEMBRETE, 0);
      ctx.coupon = c.ok && c.coupon.type === "percent" && c.coupon.minSubtotalCents === 0 ? { code: c.coupon.code.toUpperCase(), percent: c.coupon.value } : null;
      if (!ctx.coupon) console.warn(`[carrinho] cupom ${CUPOM_LEMBRETE} não está valendo: o 2º lembrete sai sem cupom.`);
    }
    coupon = ctx.coupon;
  }
  return {
    freeShipping: threshold > 0 ? (subtotal >= threshold ? "Frete grátis para todo o Brasil" : `Frete grátis acima de ${formatBRL(threshold)}`) : null,
    pixPercent: pixPercentFor(settings, promo),
    bundle: promo?.bundle ? { label: promo.label, text: bundleRuleText(promo.bundle) } : null,
    coupon,
  };
}

async function sendOne(lead: CheckoutLead, stage: 1 | 2, lines: CartLine[], ctx: Context): Promise<boolean> {
  const { settings, baseUrl } = ctx;
  // só as peças que ainda estão à venda, com a foto e o nome de agora (os mesmos que o link "Finalizar compra" põe no carrinho)
  const items: CheckoutLeadItem[] = lines.map((l) => ({
    variantId: l.variantId,
    productId: l.productId,
    quantity: l.quantity,
    title: l.title,
    variantLabel: l.variantLabel,
    imageUrl: l.image,
  }));
  const restoreUrl = `${baseUrl}/carrinho/${lead.token}?utm_source=email&utm_medium=carrinho&utm_campaign=lembrete-${stage}`;
  const stopUrl = `${baseUrl}/api/carrinho/parar?t=${lead.token}`;
  const mail = checkoutReminderEmail(settings, baseUrl, { stage, firstName: lead.firstName, items, restoreUrl, stopUrl, offer: await offerFor(ctx, lines, stage) });
  const r = await sendEmail({
    to: lead.email,
    ...mail,
    replyTo: settings.company.email || undefined,
    // "cancelar inscrição" do Gmail e de outros leitores: POST de 1 clique no mesmo link do rodapé
    headers: { "List-Unsubscribe": `<${stopUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  });
  if (!r.ok) console.error(`[carrinho] lembrete ${stage} do lead #${lead.id} falhou: ${redactEmails(r.error ?? "erro")}`);
  return r.ok;
}

/** Manda os lembretes que venceram. Marca antes de enviar: duas execuções ao mesmo tempo não mandam o mesmo e-mail duas vezes. */
export async function sendCheckoutLeadReminders(baseUrl: string, limit = 5): Promise<{ sent: number; failed: number; skipped: number }> {
  const res = { sent: 0, failed: 0, skipped: 0 };
  // sem provedor, em produção não marca nada (o e-mail sairia só no log); em desenvolvimento o log é o "envio"
  if (!isEmailConfigured() && process.env.NODE_ENV === "production") return res;
  const now = Date.now();
  let ctx: Context | null = null;
  for (const stage of [2, 1] as const) {
    for (const id of await candidates(stage, now, limit)) {
      const lead = await db.query.checkoutLeads.findFirst({ where: eq(checkoutLeads.id, id) });
      if (!lead) continue;
      const lines = await currentCartLines(lead.items);
      if (!lines.length) {
        res.skipped++; // nada do carrinho está à venda: sem e-mail (o lead sai da janela sozinho)
        continue;
      }
      const col = stage === 1 ? checkoutLeads.reminder1At : checkoutLeads.reminder2At;
      const [claimed] = await db
        .update(checkoutLeads)
        .set(stage === 1 ? { reminder1At: new Date() } : { reminder2At: new Date() })
        .where(and(eq(checkoutLeads.id, id), isNull(col)))
        .returning({ id: checkoutLeads.id });
      if (!claimed) continue;
      ctx ??= { settings: await getSettingsFresh(), baseUrl, coupon: undefined };
      if (await sendOne(lead, stage, lines, ctx)) res.sent++;
      else res.failed++;
    }
  }
  return res;
}

let lastRun = 0;

/** "De carona" nas visitas da loja (o cron do plano Hobby roda 1x por dia): no máximo a cada 10 minutos por instância. */
export async function maybeSendCheckoutLeadReminders(baseUrl: string): Promise<void> {
  if (Date.now() - lastRun < 10 * 60_000) return;
  lastRun = Date.now();
  try {
    const r = await sendCheckoutLeadReminders(baseUrl);
    if (r.sent || r.failed) console.info(`[carrinho] lembretes enviados ${r.sent}, falhas ${r.failed}`);
  } catch (e) {
    // a mensagem do Drizzle repete os parâmetros da consulta: sai sem e-mails e curta
    const err = e as { name?: string; message?: string; cause?: { code?: string } };
    console.error("[carrinho] lembretes falharam:", err.cause?.code ?? err.name ?? "erro", redactEmails(String(err.message ?? e)).slice(0, 300));
  }
}
