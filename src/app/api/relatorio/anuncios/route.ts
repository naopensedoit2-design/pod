import { getAdsReport } from "@/lib/ads-report";
import { getAdmin } from "@/lib/auth";
import { checkReportKey, REPORT_KEY_HEADER } from "@/lib/report-key";

/*
 * Saldo e gasto dos anúncios da LENTO na hora (src/lib/meta-ads-live.mjs), para o gerente e a rotina das 08:40 consultarem sem
 * o painel. Entra com a chave do gerente (cabeçalho X-Lento-Key) ou com a sessão do painel; sem isso, 401.
 * Só números somados: nada de nome, e-mail ou número de pedido. Só leitura e nunca em cache.
 */
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store, max-age=0" } });

export async function GET(req: Request) {
  const allowed = (await checkReportKey(req.headers.get(REPORT_KEY_HEADER))) || Boolean(await getAdmin());
  if (!allowed) return json({ error: "unauthorized" }, 401);
  try {
    return json(await getAdsReport());
  } catch (e) {
    console.error("[anuncios-agora] sem leitura:", String((e as Error)?.message ?? e).slice(0, 200));
    return json({ error: "sem leitura agora" }, 503);
  }
}
