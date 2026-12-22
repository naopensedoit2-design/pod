"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { orders, products, reviews } from "@/db/schema";
import { adminNotifyEmail, sendEmail } from "@/lib/email";
import { adminAlertEmail } from "@/lib/email-templates";
import { addEvent } from "@/lib/fulfillment";
import { storeImage } from "@/lib/media";
import { canReviewOrder, reviewForOrder, reviewProductFor } from "@/lib/review-reward";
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
  rating: z.coerce.number().int().min(1, "Escolha de 1 a 5 estrelas.").max(5, "Escolha de 1 a 5 estrelas."),
  body: z.string().trim().min(10, "Conte um pouco mais (mínimo 10 caracteres).").max(1000, "Comentário muito longo (máximo 1000 caracteres)."),
});

/**
 * Avaliação pela página do pedido entregue (compra verificada, src/lib/review-reward.ts): uma por pedido, entra pendente,
 * com foto opcional. O cupom (10% texto, 15% foto) nasce quando o dono aprova no painel.
 */
export async function submitOrderReviewAction(_prev: ReviewFormState, fd: FormData): Promise<ReviewFormState> {
  const parsed = orderSchema.safeParse({ token: String(fd.get("token") ?? ""), rating: fd.get("rating"), body: String(fd.get("body") ?? "") });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira os campos." };
  const v = parsed.data;
  if (/https?:\/\/|www\./i.test(v.body)) return { ok: false, message: "Não use links no comentário." };

  const order = await db.query.orders.findFirst({ where: eq(orders.token, v.token) });
  if (!order || !canReviewOrder(order)) return { ok: false, message: "A avaliação abre quando o pedido é entregue." };
  if (await reviewForOrder(order.id)) return { ok: true, message: "Você já avaliou este pedido. Valeu!" };
  const prod = await reviewProductFor(order.id);

  let photoUrl: string | null = null;
  const file = fd.get("photo");
  if (file instanceof File && file.size > 0) {
    try {
      photoUrl = await storeImage(Buffer.from(await file.arrayBuffer()), file.type || "application/octet-stream", `avaliacao-pedido-${order.number}`);
    } catch (err) {
      return { ok: false, message: (err as Error).message || "Não foi possível enviar a foto." };
    }
  }

  await db.insert(reviews).values({
    productId: prod?.id ?? null,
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
  await addEvent(order.id, "review", `Cliente avaliou: ${v.rating} estrela${v.rating > 1 ? "s" : ""}${photoUrl ? ", com foto" : ""}. Aguardando aprovação no painel.`);
  try {
    const settings = await getSettingsFresh();
    const admin = adminNotifyEmail(settings);
    if (admin) {
      await sendEmail({
        to: admin,
        ...adminAlertEmail(settings, await getBaseUrl(), order, "Nova avaliação para aprovar", `${v.rating} estrela(s)${photoUrl ? " com foto" : ""}: "${v.body.slice(0, 200)}". Aprove em Avaliações para gerar o cupom do cliente.`),
      });
    }
  } catch {
    // o aviso ao dono nunca derruba a avaliação
  }
  return { ok: true, message: "Valeu! Sua avaliação foi enviada. O cupom chega no seu e-mail assim que a gente aprovar." };
}
