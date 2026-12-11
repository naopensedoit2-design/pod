import { sendCheckoutLeadReminders } from "@/lib/checkout-leads";
import { getBaseUrlFromRequest } from "@/lib/site-url";

/**
 * Lembretes de checkout abandonado (src/lib/checkout-leads.ts), pelo Vercel Cron, com o mesmo segredo dos outros crons.
 * O plano Hobby só aceita cron diário: o lembrete de 1 h sai "de carona" nas visitas da loja (/api/interesse) e este
 * cron garante o envio mesmo num dia sem visitas. Resposta só com contagens.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "não autorizado" }, { status: 401 });
  }
  try {
    const reminders = await sendCheckoutLeadReminders(getBaseUrlFromRequest(req), 30);
    return Response.json({ ok: true, ...reminders });
  } catch (err) {
    // só o código: a mensagem do Drizzle repete a consulta com os parâmetros
    const e = err as { name?: string; cause?: { code?: string } };
    console.error("[carrinho] cron falhou:", e.cause?.code ?? e.name ?? "erro");
    return Response.json({ ok: false, error: "falha nos lembretes" }, { status: 500 });
  }
}
