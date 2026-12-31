import { compradorLiberado } from "@/lib/bloqueio";
import { atualizarEnvio } from "@/lib/envio-avisos";
import { and, desc, eq, gt, isNotNull, isNull, lt, notInArray, or } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { submitOrderToYouDraw } from "@/lib/fulfillment";
import { getSettingsFresh } from "@/lib/settings";
import { getBaseUrlFromRequest } from "@/lib/site-url";
import { isYouDrawConfigured } from "@/lib/youdraw";
import { importarGastos } from "@/lib/meta-spend";
import { sendPaymentReminders } from "@/lib/payment-reminder";
import { checkPendingPix } from "@/lib/pix-charges";

/**
 * Reconciliação periódica (Vercel Cron): atualiza status/rastreio dos pedidos na YouDraw
 * e reenvia pedidos pagos que falharam ao ir para a produção.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "não autorizado" }, { status: 401 });
  }
  // gasto de anúncio da Meta vira despesa (painel → Despesas); não lança, então falha aqui não impede o resto
  const metaSpend = await importarGastos("cron");
  const baseUrl = getBaseUrlFromRequest(req);
  // Pix da loja pago sem ninguém com a página aberta e sem o aviso do Mercado Pago: confirma antes dos lembretes
  const pix = await checkPendingPix(baseUrl, 30).catch((e: Error) => ({ checked: 0, paid: 0, error: e.message }));
  // lembrete de pedido não pago (também roda "de carona" nas visitas, ver /api/interesse)
  const reminders = await sendPaymentReminders(baseUrl, 20).catch((e: Error) => ({ sent: 0, failed: 0, error: e.message }));
  // Pedido que nunca foi pago não chega ao envio para a Meta, que é quem apaga IP e navegador: apaga aqui, com 30 dias. O de comprador bloqueado fica.
  await db
    .update(orders)
    .set({ clientIp: null, clientUserAgent: null })
    .where(and(lt(orders.createdAt, new Date(Date.now() - 30 * 24 * 3600_000)), or(isNotNull(orders.clientIp), isNotNull(orders.clientUserAgent)), compradorLiberado(orders.document, orders.email)))
    .catch((e: Error) => console.error("[sync] não deu para apagar IP e navegador antigos:", String(e?.message ?? e).slice(0, 200)));
  if (!isYouDrawConfigured()) return Response.json({ ok: true, metaSpend, pix, reminders, skipped: "YouDraw não configurada" });

  const since = new Date(Date.now() - 45 * 24 * 3600_000);
  const settings = await getSettingsFresh();

  const result = { synced: 0, submitted: 0, errors: [] as string[] };

  if (settings.integrations.youdrawAutoSubmit) {
    const pending = await db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.paymentStatus, "paid"), isNull(orders.ydOrderId), isNotNull(orders.ydError), gt(orders.createdAt, since)))
      .limit(10);
    for (const o of pending) {
      const r = await submitOrderToYouDraw(o.id, baseUrl);
      if (r.ok) result.submitted++;
      else result.errors.push(`#${o.id}: ${r.error}`);
    }
  }

  const open = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        isNotNull(orders.ydOrderId),
        notInArray(orders.status, ["delivered", "canceled", "refunded"]),
        gt(orders.createdAt, since),
      ),
    )
    .orderBy(desc(orders.createdAt))
    .limit(60);
  for (const o of open) {
    const r = await atualizarEnvio(o.id, baseUrl);
    if (r.ok) result.synced++;
    else if (r.error) result.errors.push(`#${o.id}: ${r.error}`);
  }
  return Response.json({ ok: true, metaSpend, pix, reminders, ...result });
}
