"use server";

import { refresh, updateTag } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reviews } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { deleteStoredMedia } from "@/lib/media";
import { issueReviewCoupon } from "@/lib/review-reward";
import { getBaseUrl } from "@/lib/site-url";

type Result = { ok: boolean; message: string } | null;

function done(message: string) {
  updateTag("reviews");
  refresh();
  return { ok: true, message };
}

export async function setReviewStatusAction(id: string, status: "approved" | "rejected" | "pending") {
  await requireAdmin();
  const [r] = await db.select({ videoUrl: reviews.videoUrl }).from(reviews).where(eq(reviews.id, id)).limit(1);
  // aprovar vale para o vídeo junto; rejeitar apaga o vídeo para não ocupar espaço
  const video = !r?.videoUrl ? {} : status === "approved" ? { hasVideo: true } : status === "rejected" ? { videoUrl: null, hasVideo: false } : {};
  await db.update(reviews).set({ status, ...video }).where(eq(reviews.id, id));
  if (status === "rejected") await deleteStoredMedia(r?.videoUrl);
  if (status === "approved") {
    // avaliação feita pela página do pedido: o cupom de agradecimento nasce agora e vai por e-mail ao cliente
    const c = await issueReviewCoupon(id, await getBaseUrl());
    if (c.status === "subiu") return done(`Avaliação aprovada. Cupom ${c.code} subiu e o cliente foi avisado.`);
    if (c.status === "criado") return done(`Avaliação aprovada. Cupom ${c.code} enviado ao cliente.`);
  }
  return done(status === "approved" ? "Avaliação aprovada." : status === "rejected" ? "Avaliação rejeitada." : "Voltou para pendente.");
}

/** Aprova o vídeo (enviado pelo site depois da avaliação, ou recebido pelo WhatsApp): marca na avaliação e, se já aprovada, sobe o cupom para 20% (e avisa o cliente). */
export async function markReviewVideoAction(id: string) {
  await requireAdmin();
  await db.update(reviews).set({ hasVideo: true }).where(eq(reviews.id, id));
  const c = await issueReviewCoupon(id, await getBaseUrl());
  if (c.status === "subiu") return done(`Vídeo marcado. Cupom ${c.code} subiu para 20% e o cliente foi avisado.`);
  if (c.status === "criado") return done(`Vídeo marcado. Cupom ${c.code} (20%) enviado ao cliente.`);
  return done("Vídeo marcado. O cupom de 20% sai quando a avaliação for aprovada.");
}

/** Recusa só o vídeo: apaga do banco e mantém o resto da avaliação. */
export async function rejectReviewVideoAction(id: string) {
  await requireAdmin();
  const [r] = await db.select({ videoUrl: reviews.videoUrl }).from(reviews).where(eq(reviews.id, id)).limit(1);
  await db.update(reviews).set({ videoUrl: null, hasVideo: false }).where(eq(reviews.id, id));
  await deleteStoredMedia(r?.videoUrl);
  return done("Vídeo recusado e apagado.");
}

export async function deleteReviewAction(id: string) {
  await requireAdmin();
  const [r] = await db.delete(reviews).where(eq(reviews.id, id)).returning({ photoUrl: reviews.photoUrl, videoUrl: reviews.videoUrl });
  await deleteStoredMedia(r?.photoUrl);
  await deleteStoredMedia(r?.videoUrl);
  return done("Avaliação excluída.");
}

const manualSchema = z.object({
  productId: z.string(),
  name: z.string().trim().min(2, "Informe o nome do cliente.").max(60),
  city: z.string().trim().max(60),
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(2, "Escreva o texto da avaliação.").max(2000),
  date: z.string().trim(),
});

/** Avaliação de cliente que comprou pelo WhatsApp: entra já aprovada. */
export async function addWhatsappReviewAction(_prev: Result, fd: FormData): Promise<Result> {
  await requireAdmin();
  const parsed = manualSchema.safeParse({
    productId: String(fd.get("productId") ?? ""),
    name: String(fd.get("name") ?? ""),
    city: String(fd.get("city") ?? ""),
    rating: fd.get("rating"),
    body: String(fd.get("body") ?? ""),
    date: String(fd.get("date") ?? ""),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira os campos." };
  const v = parsed.data;
  const productId = v.productId ? Number(v.productId) || null : null;
  const createdAt = /^\d{4}-\d{2}-\d{2}$/.test(v.date) ? new Date(`${v.date}T12:00:00-03:00`) : new Date();
  await db.insert(reviews).values({
    productId,
    name: v.name,
    city: v.city || null,
    rating: v.rating,
    body: v.body,
    source: "whatsapp",
    status: "approved",
    createdAt,
  });
  return done("Avaliação adicionada e publicada.");
}
