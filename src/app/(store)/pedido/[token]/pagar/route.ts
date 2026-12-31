import { eq } from "drizzle-orm";
import { after, NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { compradorBloqueado } from "@/lib/bloqueio";
import { isPixInStore } from "@/lib/infinitepay";
import { ensurePaymentLink } from "@/lib/payment-link";
import { alertPixFailure, ensurePixCharge, lastPixCharge } from "@/lib/pix-charges";
import { getSettingsFresh } from "@/lib/settings";
import { getBaseUrlFromRequest } from "@/lib/site-url";

/**
 * Botão "Finalizar pagamento" dos e-mails ("falta só o pagamento" e o lembrete de 1 a 48 h). O e-mail não leva direto ao link
 * da InfinitePay (que vence em 48 h e pode nem existir, se a criação falhou): leva aqui, e a loja manda para o link que vale,
 * refazendo-o na hora quando preciso (src/lib/payment-link.ts). Pedido pago ou cancelado, e qualquer falha, caem na página do pedido.
 *
 * Com o Pix na loja (Mercado Pago), o destino é a página do pedido: quem tinha escolhido o Pix encontra o código que vale na
 * tela (o antigo, ou um novo se ele venceu); quem foi pelo cartão escolhe de novo, Pix ou cartão. Só se o código não sair é
 * que segue para a InfinitePay.
 */

// Antivírus e pré-visualização de e-mail abrem links sozinhos: eles só veem a página do pedido, sem gerar link na InfinitePay.
const ROBO_UA = /(^|[^u])bot|crawl|spider|slurp|preview|scan|headless|lighthouse|facebookexternalhit|python|curl|wget|axios|node-fetch|go-http|java\//i;

function ehRobo(req: NextRequest) {
  const ua = req.headers.get("user-agent") ?? "";
  const proposito = ["sec-purpose", "purpose", "x-purpose", "x-moz"].map((h) => req.headers.get(h) ?? "").join(" ");
  return !ua || ROBO_UA.test(ua) || /prefetch|preview/i.test(proposito);
}

function go(to: URL | string) {
  const res = NextResponse.redirect(to, 303);
  res.headers.set("Cache-Control", "no-store"); // o destino muda (link novo): nunca guardar o redirecionamento
  return res;
}

export async function GET(req: NextRequest, ctx: RouteContext<"/pedido/[token]/pagar">) {
  const base = getBaseUrlFromRequest(req);
  const { token } = await ctx.params;
  const order = token && token.length <= 64 ? await db.query.orders.findFirst({ where: eq(orders.token, token), columns: { id: true, number: true, token: true, totalCents: true, document: true, email: true } }) : null;
  if (!order) return go(new URL("/", base));
  const pagina = new URL(`/pedido/${order.token}`, base);
  if (ehRobo(req)) return go(pagina);
  if (await compradorBloqueado(order, { contar: true })) return go(pagina);
  if (isPixInStore(await getSettingsFresh())) {
    const pix = await lastPixCharge(order.id);
    if (!pix || pix.status === "failed") return go(pagina);
    const p = await ensurePixCharge(order.id, base);
    if (p.ok || p.code !== "failed") return go(pagina);
    after(() => alertPixFailure(order, p.reason ?? p.error, base));
  }
  const r = await ensurePaymentLink(order.id, base);
  if (r.ok) return go(r.url);
  if (r.code === "failed") pagina.searchParams.set("pagamento", "falhou");
  return go(pagina);
}
