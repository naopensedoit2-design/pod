"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { orders, products, reviews } from "@/db/schema";
import { adminNotifyEmail, sendEmail } from "@/lib/email";
import { adminAlertEmail } from "@/lib/email-templates";
import { addEvent } from "@/lib/fulfillment";
import { deleteStoredMedia, storeImage } from "@/lib/media";
import { canReviewOrder, reviewProductsFor, reviewsForOrder } from "@/lib/review-reward";
import { ipDentroDoLimite, MUITAS_TENTATIVAS } from "@/lib/limites";
import { getSettingsFresh } from "@/lib/settings";
import { getBaseUrl } from "@/lib/site-url";

export type ReviewFormState = { ok: boolean; message: string } | null;

const schema = z.object({
  productId: z.coerce.number().int().positive(),
  name: z.string().trim().min(2, "Informe seu nome.").max(60, "Nome muito longo."),
  city: z.string().trim().max(60, "Cidade muito longa."),
  rating: z.coerce.number().int().min(1, "Escolha de 1 a 5 estrelas.").max(5, "Escolha de 1 a 5 estrelas."),
  body: z.string().trim().min(10, "Conte um pouco mais (mínimo 10 caracteres).").max(1000, "Comentário muito longo (máximo 1000 caracteres)."),
});

/** Avaliação enviada pela página do produto: entra como pendente e só aparece depois de aprovada no painel. */
export async function submitReviewAction(_prev: ReviewFormState, fd: FormData): Promise<ReviewFormState> {
  const thanks = { ok: true, message: "Obrigado! Sua avaliação aparece depois de revisada." };
  // honeypot: robôs preenchem o campo escondido; fingimos sucesso e não gravamos nada
  if (String(fd.get("website") ?? "").trim()) return thanks;
  // envio rápido demais (menos de 3 s desde que o formulário abriu) também é robô
  const startedAt = Number(fd.get("t")) || 0;
  if (startedAt && Date.now() - startedAt < 3000) return thanks;

  const parsed = schema.safeParse({
    productId: fd.get("productId"),
    name: String(fd.get("name") ?? ""),
    city: String(fd.get("city") ?? ""),
    rating: fd.get("rating"),
    body: String(fd.get("body") ?? ""),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira os campos." };
  const v = parsed.data;
  if (/https?:\/\/|www\./i.test(v.body)) return { ok: false, message: "Não use links no comentário." };

  const [prod] = await db.select({ id: products.id }).from(products).where(eq(products.id, v.productId)).limit(1);
  if (!prod) return { ok: false, message: "Produto não encontrado." };

  if (!(await ipDentroDoLimite("avaliacao"))) return { ok: false, message: MUITAS_TENTATIVAS };
  await db.insert(reviews).values({
    productId: v.productId,
    name: v.name,
    city: v.city || null,
    rating: v.rating,
    body: v.body,
    source: "site",
    status: "pending",
  });
  return thanks;
}

const orderSchema = z.object({
  token: z.string().min(10).max(100),
  productId: z.coerce.number().int().positive("Escolha a peça."),
  rating: z.coerce.number().int().min(1, "Escolha de 1 a 5 estrelas.").max(5, "Escolha de 1 a 5 estrelas."),
  body: z.string().trim().min(10, "Conte um pouco mais (mínimo 10 caracteres).").max(1000, "Comentário muito longo (máximo 1000 caracteres)."),
});

/**
 * Avaliação pela página do pedido entregue (compra verificada, src/lib/review-reward.ts): uma por peça do pedido, entra
 * pendente, com foto opcional. O cupom é um por pedido (10% texto, 15% foto, 20% vídeo) e nasce quando o dono aprova no painel.
 */
export async function submitOrderReviewAction(_prev: ReviewFormState, fd: FormData): Promise<ReviewFormState> {
  const parsed = orderSchema.safeParse({ token: String(fd.get("token") ?? ""), productId: fd.get("productId"), rating: fd.get("rating"), body: String(fd.get("body") ?? "") });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira os campos." };
  const v = parsed.data;
  if (/https?:\/\/|www\./i.test(v.body)) return { ok: false, message: "Não use links no comentário." };

  const order = await db.query.orders.findFirst({ where: eq(orders.token, v.token) });
  if (!order || !canReviewOrder(order)) return { ok: false, message: "A avaliação abre quando o pedido é entregue." };
  const prod = (await reviewProductsFor(order.id)).find((x) => x.id === v.productId);
  if (!prod) return { ok: false, message: "Essa peça não é deste pedido." };
  const feitas = await reviewsForOrder(order.id);
  if (feitas.some((r) => r.productId === prod.id)) return { ok: true, message: "Você já avaliou esta peça. Valeu!" };

  let photoUrl: string | null = null;
  const file = fd.get("photo");
  if (file instanceof File && file.size > 0) {
    if (/svg|xml/i.test(file.type)) return { ok: false, message: "Envie a foto em JPG, PNG ou WebP." };
    try {
      photoUrl = await storeImage(Buffer.from(await file.arrayBuffer()), file.type || "application/octet-stream", `avaliacao-pedido-${order.number}`);
    } catch (err) {
      return { ok: false, message: (err as Error).message || "Não foi possível enviar a foto." };
    }
  }

  // pedido travado durante a checagem: dois toques no botão não gravam a mesma peça duas vezes
  const gravou = await db.transaction(async (tx) => {
    await tx.select({ id: orders.id }).from(orders).where(eq(orders.id, order.id)).for("update");
    const [ja] = await tx.select({ id: reviews.id }).from(reviews).where(and(eq(reviews.orderId, order.id), eq(reviews.productId, prod.id))).limit(1);
    if (ja) return false;
    await tx.insert(reviews).values({
      productId: prod.id,
      orderId: order.id,
      name: order.name,
      city: order.city ? `${order.city}/${order.state}` : null,
      rating: v.rating,
      body: v.body,
      photoUrl,
      mediaConsent: fd.get("consent") === "on",
      source: "pedido",
      status: "pending",
    });
    return true;
  });
  if (!gravou) {
    await deleteStoredMedia(photoUrl);
    return { ok: true, message: "Você já avaliou esta peça. Valeu!" };
  }
  await addEvent(order.id, "review", `Cliente avaliou ${prod.title}: ${v.rating} estrela${v.rating > 1 ? "s" : ""}${photoUrl ? ", com foto" : ""}. Aguardando aprovação no painel.`);
  try {
    const settings = await getSettingsFresh();
    const admin = adminNotifyEmail(settings);
    if (admin) {
      await sendEmail({
        to: admin,
        ...adminAlertEmail(settings, await getBaseUrl(), order, "Nova avaliação para aprovar", `${prod.title}, ${v.rating} estrela(s)${photoUrl ? " com foto" : ""}: "${v.body.slice(0, 200)}". Aprove em Avaliações. O cupom é um por pedido.`),
      });
    }
  } catch {
    // o aviso ao dono nunca derruba a avaliação
  }
  return { ok: true, message: feitas.length ? "Sua avaliação foi enviada e aparece na loja assim que a gente aprovar." : "Sua avaliação foi enviada. O cupom chega no seu e-mail assim que a gente aprovar." };
}
