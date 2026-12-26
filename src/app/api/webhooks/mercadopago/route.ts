import { after } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pixCharges } from "@/db/schema";
import { processPaidOrder } from "@/lib/fulfillment";
import { isMercadoPagoConfigured, mercadoPagoWebhookSecret } from "@/lib/mercadopago";
import { isNoticeSignatureValid, orderIdFromNotice } from "@/lib/mercadopago-order";
import { syncPixCharge } from "@/lib/pix-charges";
import { getBaseUrlFromRequest } from "@/lib/site-url";

/**
 * Aviso do Mercado Pago (painel deles → Webhooks → evento "Order"). O aviso nunca aprova nada sozinho: ele só diz qual
 * cobrança conferir, e a loja lê essa cobrança na API antes de confirmar o pedido (src/lib/pix-charges.ts). Por isso
 * funciona também sem a assinatura; com MERCADOPAGO_WEBHOOK_SECRET na Vercel, aviso sem a assinatura certa é recusado.
 *
 * Respostas: 200 = recebido (inclusive o que não é desta loja: reenviar não muda nada); 500 = a API não respondeu, e eles
 * tentam de novo em 15 minutos.
 */
const MAX_BYTES = 64 * 1024;

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return Response.json({ error: "grande demais" }, { status: 413 });
  const text = await req.text();
  if (text.length > MAX_BYTES) return Response.json({ error: "grande demais" }, { status: 413 });
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    // corpo que não é JSON: o id ainda pode vir no endereço
  }
  const url = new URL(req.url);
  const id = orderIdFromNotice(url, body);
  if (!id || !isMercadoPagoConfigured()) return Response.json({ ok: true, ignored: true });

  const secret = mercadoPagoWebhookSecret();
  if (secret && !isNoticeSignatureValid({ signature: req.headers.get("x-signature"), requestId: req.headers.get("x-request-id"), dataId: url.searchParams.get("data.id"), secret })) {
    console.warn("[mercadopago] aviso recusado: assinatura não confere (MERCADOPAGO_WEBHOOK_SECRET).");
    return Response.json({ error: "assinatura inválida" }, { status: 401 });
  }

  const charge = await db.query.pixCharges.findFirst({ where: eq(pixCharges.mpOrderId, id), columns: { id: true } });
  if (!charge) return Response.json({ ok: true, ignored: true }); // cobrança de fora da loja: nada a conferir

  const baseUrl = getBaseUrlFromRequest(req);
  try {
    const r = await syncPixCharge(charge.id, baseUrl);
    if (r.paidNow && r.charge) {
      const orderId = r.charge.orderId;
      after(async () => {
        try {
          await processPaidOrder(orderId, baseUrl);
        } catch (err) {
          console.error("[mercadopago] pós-pagamento falhou:", (err as Error).message?.slice(0, 200));
        }
      });
    }
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[mercadopago] aviso não conferido:", (err as Error).message?.slice(0, 200));
    return Response.json({ error: "tente de novo" }, { status: 500 });
  }
}
