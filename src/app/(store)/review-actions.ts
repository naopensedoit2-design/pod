"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { products, reviews } from "@/db/schema";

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
