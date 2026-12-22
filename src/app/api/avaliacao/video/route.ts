import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { orders, reviews } from "@/db/schema";
import { adminNotifyEmail, sendEmail } from "@/lib/email";
import { adminAlertEmail } from "@/lib/email-templates";
import { addEvent } from "@/lib/fulfillment";
import { MAX_VIDEO_BYTES, deleteStoredMedia, storeVideo } from "@/lib/media";
import { canReviewOrder, reviewsForOrder } from "@/lib/review-reward";
import { getSettingsFresh } from "@/lib/settings";
import { getBaseUrlFromRequest } from "@/lib/site-url";

const fail = (error: string, status: number) => Response.json({ error }, { status });

/**
 * Vídeo vestindo da avaliação (até 15 s, já comprimido no navegador), depois que o texto foi enviado. Vai fora da server
 * action para não somar com a foto no limite de corpo da Vercel. Um por peça do pedido; só aparece na loja se o dono aprovar.
 */
export async function POST(req: Request) {
  const token = req.headers.get("x-pedido") ?? "";
  if (token.length < 10 || token.length > 100) return fail("Pedido não encontrado.", 404);
  if (Number(req.headers.get("content-length")) > MAX_VIDEO_BYTES) return fail("O vídeo ficou grande demais.", 413);

  const order = await db.query.orders.findFirst({ where: eq(orders.token, token) });
  if (!order || !canReviewOrder(order)) return fail("Pedido não encontrado.", 404);
  const productId = Number(req.headers.get("x-peca"));
  const review = (await reviewsForOrder(order.id)).find((r) => r.productId === productId);
  if (!review || review.status === "rejected") return fail("Envie a avaliação antes do vídeo.", 409);
  if (review.videoUrl || review.hasVideo) return fail("Já recebemos o seu vídeo.", 409);

  let url: string;
  try {
    url = await storeVideo(Buffer.from(await req.arrayBuffer()), `avaliacao-video-pedido-${order.number}`);
  } catch (err) {
    console.error("[avaliacao] vídeo recusado:", (err as Error).name);
    return fail("Não foi possível receber esse vídeo.", 400);
  }
  const consent = req.headers.get("x-autoriza") === "1";
  const saved = await db
    .update(reviews)
    .set({ videoUrl: url, ...(consent ? { mediaConsent: true } : {}) })
    .where(and(eq(reviews.id, review.id), isNull(reviews.videoUrl), ne(reviews.status, "rejected")))
    .returning({ id: reviews.id });
  if (!saved.length) {
    await deleteStoredMedia(url);
    return fail("Já recebemos o seu vídeo.", 409);
  }

  try {
    await addEvent(order.id, "review", "Cliente enviou o vídeo vestindo. Aguardando aprovação no painel.");
    const settings = await getSettingsFresh();
    const admin = adminNotifyEmail(settings);
    if (admin) {
      await sendEmail({
        to: admin,
        ...adminAlertEmail(settings, getBaseUrlFromRequest(req), order, "Vídeo de avaliação para aprovar", "O cliente enviou o vídeo vestindo. Aprove em Avaliações para o cupom valer 20%."),
      });
    }
  } catch {
    // o aviso ao dono nunca derruba o envio
  }
  return Response.json({ ok: true });
}
