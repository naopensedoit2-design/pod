"use server";

import { refresh, updateTag } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reviews } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

type Result = { ok: boolean; message: string } | null;

function done(message: string) {
  updateTag("reviews");
  refresh();
  return { ok: true, message };
}

export async function setReviewStatusAction(id: string, status: "approved" | "rejected" | "pending") {
  await requireAdmin();
  await db.update(reviews).set({ status }).where(eq(reviews.id, id));
  return done(status === "approved" ? "Avaliação aprovada." : status === "rejected" ? "Avaliação rejeitada." : "Voltou para pendente.");
}

export async function deleteReviewAction(id: string) {
  await requireAdmin();
  await db.delete(reviews).where(eq(reviews.id, id));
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
