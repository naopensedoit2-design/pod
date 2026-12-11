import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { orderEvents, orders } from "@/db/schema";
import { addEventOnce } from "@/lib/fulfillment";
import { EVENTO_PESQUISA, recompensaPesquisa, rotuloPesquisa } from "@/lib/pos-venda";
import { getSettingsFresh } from "@/lib/settings";
import { getBaseUrlFromRequest } from "@/lib/site-url";

/**
 * Bilhete do e-mail "a caminho": o toque grava como a pessoa ficou sabendo da LENTO (só a 1ª resposta de cada pedido),
 * destrava a recompensa de src/lib/pos-venda.ts e leva à página do pedido com a faixa do cupom. Nada de dados pessoais no log.
 */

// Antivírus e pré-visualização de e-mail abrem links sozinhos: robô e pré-carregamento não contam como resposta.
const ROBO_UA = /(^|[^u])bot|crawl|spider|slurp|preview|scan|headless|lighthouse|facebookexternalhit|python|curl|wget|axios|node-fetch|go-http|java\//i;

function ehRobo(req: NextRequest) {
  const ua = req.headers.get("user-agent") ?? "";
  const proposito = ["sec-purpose", "purpose", "x-purpose", "x-moz"].map((h) => req.headers.get(h) ?? "").join(" ");
  return !ua || ROBO_UA.test(ua) || /prefetch|preview/i.test(proposito);
}

export async function GET(req: NextRequest, ctx: RouteContext<"/api/pesquisa/[token]">) {
  const base = getBaseUrlFromRequest(req);
  const { token } = await ctx.params;
  const order =
    token && token.length <= 64 ? await db.query.orders.findFirst({ where: eq(orders.token, token), columns: { id: true, token: true, email: true } }) : null;
  if (!order) return NextResponse.redirect(new URL("/", base), 303);
  const pagina = new URL(`/pedido/${order.token}`, base);

  const resposta = req.nextUrl.searchParams.get("r");
  const rotulo = rotuloPesquisa(resposta);
  if (!rotulo || ehRobo(req)) return NextResponse.redirect(pagina, 303);

  try {
    const [ja] = await db
      .select({ id: orderEvents.id })
      .from(orderEvents)
      .where(and(eq(orderEvents.orderId, order.id), eq(orderEvents.type, EVENTO_PESQUISA)))
      .limit(1);
    if (!ja) {
      const recompensa = await recompensaPesquisa(order, await getSettingsFresh());
      await addEventOnce(order.id, EVENTO_PESQUISA, `Como conheceu: ${rotulo}`, { resposta, recompensa });
    }
    pagina.searchParams.set("pesquisa", "1");
  } catch (err) {
    console.error("[pesquisa] resposta não gravada:", (err as Error).message);
  }
  return NextResponse.redirect(pagina, 303);
}

/** HEAD (antivírus conferindo o link) não grava resposta. Sem isto, o Next responderia o HEAD com o GET. */
export function HEAD(req: NextRequest) {
  return NextResponse.redirect(new URL("/", getBaseUrlFromRequest(req)), 303);
}
