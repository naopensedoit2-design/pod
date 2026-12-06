import { revalidateTag } from "next/cache";
import { promoAt } from "@/lib/promo";
import { promoNowServer } from "@/lib/promo-server";

/**
 * Virada de fase das promoções (Vercel Cron, 03:01 UTC = 00:01 em Brasília): invalida a tag "promo" para o HTML
 * da vitrine sair já com a fase nova (faixa, banner, Pix). O navegador já troca sozinho na hora certa; isto garante
 * que o HTML gerado no servidor também acompanhe, sem depender de deploy.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "não autorizado" }, { status: 401 });
  }
  revalidateTag("promo", { expire: 0 });
  return Response.json({ ok: true, promo: promoAt(promoNowServer())?.id ?? null });
}
