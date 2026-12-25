import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { checkoutLeads, orders } from "@/db/schema";
import { isTestOrder } from "./order-alerts";
import { canonicalTrackingUrl } from "./tracking-url";
import type { Cliente, PedidoCliente, SeloPedido } from "./caixa-email-tipos";

/**
 * Quem escreveu já é cliente? Liga o e-mail da caixa de entrada aos pedidos e ao carrinho parado no checkout, para responder
 * sabendo do que se trata e com o link certo à mão (pagar, rastrear ou voltar ao carrinho).
 */

const fonte = (utm: Record<string, string> | null) => utm?.utm_source;

/** Pedido mais recente de cada endereço (sem os de teste). */
export async function pedidosPorEmail(emails: readonly string[]): Promise<Record<string, SeloPedido>> {
  const alvo = [...new Set(emails.map((e) => e.toLowerCase()))].slice(0, 100);
  if (!alvo.length) return {};
  const linhas = await db
    .select({ id: orders.id, number: orders.number, status: orders.status, name: orders.name, email: orders.email, paymentProvider: orders.paymentProvider, utm: orders.utm })
    .from(orders)
    .where(inArray(sql`lower(${orders.email})`, alvo))
    .orderBy(desc(orders.createdAt))
    .limit(300);
  const achados: Record<string, SeloPedido> = {};
  for (const o of linhas) {
    const email = o.email.toLowerCase();
    if (Object.hasOwn(achados, email) || isTestOrder({ paymentProvider: o.paymentProvider, utmSource: fonte(o.utm) })) continue;
    achados[email] = { id: o.id, numero: o.number, status: o.status, nome: o.name };
  }
  return achados;
}

const pecas = (itens: readonly { title: string; variantLabel: string; quantity: number }[]) =>
  itens.map((i) => `${i.quantity > 1 ? `${i.quantity}x ` : ""}${i.title.split(" — ")[0]}${i.variantLabel ? ` (${i.variantLabel})` : ""}`).join(", ");

/** O link que mais ajuda agora: falta pagar → pagamento; já saiu → rastreio; o resto → página do pedido. */
function linkDoPedido(o: typeof orders.$inferSelect, baseUrl: string): PedidoCliente["colar"] {
  const pagina = `${baseUrl}/pedido/${o.token}`;
  if (o.status === "canceled" || o.status === "refunded") return null;
  if (o.paymentStatus !== "paid") return { rotulo: "Link de pagamento", texto: `Para finalizar o pedido #${o.number}: ${pagina}/pagar` };
  if (o.trackingCode && o.status !== "delivered") {
    const link = canonicalTrackingUrl(o.trackingUrl) ?? pagina;
    return { rotulo: "Rastreio", texto: `Rastreio do pedido #${o.number}: ${o.trackingCode}\n${link}` };
  }
  return { rotulo: "Página do pedido", texto: `Acompanhe o pedido #${o.number}: ${pagina}` };
}

export async function clientePorEmail(emailBruto: string, baseUrl: string): Promise<Cliente | null> {
  const email = emailBruto.trim().toLowerCase();
  if (!email) return null;
  const [linhas, lead] = await Promise.all([
    db.query.orders.findMany({ where: eq(sql`lower(${orders.email})`, email), with: { items: true }, orderBy: [desc(orders.createdAt)], limit: 12 }),
    db.query.checkoutLeads.findFirst({ where: and(eq(checkoutLeads.email, email), isNull(checkoutLeads.stoppedAt)), orderBy: [desc(checkoutLeads.updatedAt)] }),
  ]);
  const reais = linhas.filter((o) => !isTestOrder({ paymentProvider: o.paymentProvider, utmSource: fonte(o.utm) }));
  // carrinho parado só interessa se nenhum pedido veio depois dele
  const parado = lead && !linhas.some((o) => o.createdAt >= lead.createdAt) ? lead : null;
  if (!reais.length && !parado) return null;
  return {
    nome: reais[0]?.name ?? parado?.firstName ?? "",
    email,
    pedidos: reais.slice(0, 5).map((o) => ({
      id: o.id,
      numero: o.number,
      status: o.status,
      pago: o.paymentStatus === "paid",
      valorCents: o.paidAmountCents ?? o.totalCents,
      em: o.createdAt.toISOString(),
      itens: pecas(o.items),
      colar: linkDoPedido(o, baseUrl),
    })),
    carrinho: parado
      ? {
          itens: pecas(parado.items),
          em: parado.updatedAt.toISOString(),
          colar: {
            rotulo: "Link do carrinho",
            texto: `Seu carrinho está guardado aqui: ${baseUrl}/carrinho/${parado.token}?utm_source=email&utm_medium=atendimento`,
          },
        }
      : null,
  };
}
