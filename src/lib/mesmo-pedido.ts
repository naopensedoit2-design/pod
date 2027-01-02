import type { Order, OrderItem } from "@/db/schema";

/**
 * A pessoa refaz, no mesmo navegador, a compra que ela acabou de fazer e não pagou (voltou do cartão, recarregou a página, trocou para o
 * Pix). O checkout manda o código do último pedido dali, e, se é a mesma compra em tudo, o servidor segue nele em vez de criar outro: um
 * pedido só no painel e um lembrete só. Mudou qualquer coisa, é outro pedido, como sempre.
 */
const VALE_MS = 24 * 3600_000;

type Item = Pick<OrderItem, "variantId" | "quantity" | "unitPriceCents">;
const IGUAIS = ["document", "email", "name", "phone", "cep", "street", "streetNumber", "complement", "neighborhood", "city", "state"] as const;
export type CompraNova = Record<(typeof IGUAIS)[number], string> & { items: { variantId?: number | null; quantity: number; unitPriceCents: number }[]; totalCents: number };
export type PedidoAntigo = Pick<Order, (typeof IGUAIS)[number] | "status" | "paymentStatus" | "paymentProvider" | "archivedAt" | "createdAt" | "totalCents"> & { items: Item[] };

/** "12x1 40x1 brinde": as peças, com o brinde à parte, em qualquer ordem. */
const pecas = (itens: CompraNova["items"]) => itens.map((i) => `${i.variantId ?? "?"}x${i.quantity}${i.unitPriceCents === 0 ? "b" : ""}`).sort().join(" ");

export function mesmaCompra(o: PedidoAntigo, nova: CompraNova, agora: number = Date.now()): boolean {
  return (
    o.status === "pending_payment" &&
    o.paymentStatus === "pending" &&
    o.paymentProvider === "infinitepay" &&
    !o.archivedAt &&
    agora - o.createdAt.getTime() < VALE_MS &&
    IGUAIS.every((k) => (o[k] ?? "") === (nova[k] ?? "")) &&
    pecas(o.items) === pecas(nova.items) &&
    o.totalCents <= nova.totalCents // nunca cobra mais do que a tela mostrou; menos, só se o pedido guardado já saía por menos
  );
}
