import { revalidateTag } from "next/cache";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { applyDueLaunches } from "@/lib/programacao";
import { promoAt } from "@/lib/promo";
import { promoNowServer } from "@/lib/promo-server";

/**
 * Virada de fase das promoções (Vercel Cron, 03:01 UTC = 00:01 em Brasília): invalida a tag "promo" para o HTML
 * da vitrine sair já com a fase nova (faixa, banner, Pix). O navegador já troca sozinho na hora certa; isto garante
 * que o HTML gerado no servidor também acompanhe, sem depender de deploy.
 * Também põe no ar os lançamentos do dia (produto, preço e banner), pelas datas de src/lib/lancamentos.ts.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "não autorizado" }, { status: 401 });
  }
  revalidateTag("promo", { expire: 0 });
  revalidateTag("products", { expire: 0 }); // rede de segurança: se um lançamento entrou e a vitrine não soube, acerta aqui
  const promo = promoAt(promoNowServer());
  const launches = await applyDueLaunches();

  // Sexta 11/12: o popup "Entre pro clube" liga junto com o Leve 2 (aprovado pelo dono em 09/12). Uma vez só:
  // se alguém desligar no painel depois, continua desligado.
  let clubPopup = false;
  if (promo?.id === "leve2") {
    const first = await db.execute(sql`insert into data_patches (id) values ('club:popup-leve2') on conflict do nothing returning id`);
    if (first.length) {
      await db.execute(sql`
        update settings
        set data = jsonb_set(data, '{club}', coalesce(data->'club', '{}'::jsonb) || '{"popupEnabled": true}'::jsonb), updated_at = now()
        where id = 'store'`);
      revalidateTag("settings", { expire: 0 });
      clubPopup = true;
    }
  }
  return Response.json({ ok: true, promo: promo?.id ?? null, clubPopup, launches });
}
