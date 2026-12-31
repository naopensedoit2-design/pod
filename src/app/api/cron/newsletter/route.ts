import { sql } from "drizzle-orm";
import { db } from "@/db";
import { LAST_CALL, lastCallContent } from "@/lib/clube-email";
import { isEmailConfigured, redactEmails, sendEmail } from "@/lib/email";
import { clubLastCallEmail } from "@/lib/email-templates";
import { unsubUrl } from "@/lib/newsletter";
import { promoNowServer } from "@/lib/promo-server";
import { getSettingsFresh } from "@/lib/settings";
import { getBaseUrl } from "@/lib/site-url";

/**
 * Envio ÚNICO do e-mail do clube na noite de 29/12/2026 (ok do dono): reta final do desconto progressivo, que acaba na quinta. Só sai
 * na janela do LAST_CALL (noite de 29/12 ou, se falhar, manhã de 30/12), com a promoção e as contas conferidas, uma vez (marca em data_patches antes de enviar), para a lista inteira menos quem saiu dela.
 * Quem dispara é o cron do vercel.json: sem as linhas de lá, nada sai (duas na noite e uma de reserva na manhã; quem chega depois da 1ª não repete). `?dry=1` confere e conta, sem enviar.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "não autorizado" }, { status: 401 });
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const now = promoNowServer();
  if (!dry && (now < LAST_CALL.from || now >= LAST_CALL.until)) return Response.json({ ok: false, skipped: "fora da hora do envio" });

  const settings = await getSettingsFresh();
  const mail = await lastCallContent(settings, now);
  if (!mail.ok) {
    console.error(`[newsletter] e-mail do clube não saiu: ${mail.reason}`);
    return Response.json({ ok: false, skipped: mail.reason });
  }
  const rows = (await db.execute(sql`
    select s.email, exists (select 1 from data_patches d where d.id = 'newsletter-unsub:' || lower(trim(s.email)))
                    or exists (select 1 from buyer_blocks b where b.key = 'email:' || lower(trim(s.email))) as saiu
    from subscribers s order by s.id`)) as unknown as { email: string; saiu: boolean }[];
  const to = [...new Set(rows.filter((r) => !r.saiu).map((r) => r.email.trim().toLowerCase()))];
  if (dry) return Response.json({ ok: true, dry: true, lista: rows.length, enviaria: to.length, pecas: mail.content.products.length, email: isEmailConfigured() });
  if (!isEmailConfigured()) return Response.json({ ok: false, skipped: "e-mail não configurado" });

  const first = await db.execute(sql`insert into data_patches (id) values (${LAST_CALL.patch}) on conflict do nothing returning id`);
  if (!first.length) return Response.json({ ok: true, skipped: "já enviado" });

  const baseUrl = await getBaseUrl();
  let sent = 0;
  let failed = 0;
  for (const email of to) {
    const u = unsubUrl(baseUrl, email);
    const r = await sendEmail({
      to: email,
      ...clubLastCallEmail(settings, baseUrl, { ...mail.content, unsubUrl: u }),
      replyTo: settings.company.email || undefined,
      headers: { "List-Unsubscribe": `<${u}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
    if (r.ok) sent++;
    else {
      failed++;
      console.error(`[newsletter] falhou: ${redactEmails(r.error ?? "erro")}`);
    }
    await new Promise((ok) => setTimeout(ok, 600)); // a Resend limita os envios por segundo
  }
  console.info(`[newsletter] pressa do ano 29/12: ${sent} enviados, ${failed} falhas, ${rows.length - to.length} pulados`);
  return Response.json({ ok: true, sent, failed, skipped: rows.length - to.length });
}
