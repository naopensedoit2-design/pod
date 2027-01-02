"use client";

import { pressaComprada } from "@/components/store/pressa-client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCart } from "@/components/store/cart-store";
import { track } from "@/components/store/tracking";
import { safeLocal } from "@/lib/safe-storage";
import { esquecerPedido, voltouDoPagamento } from "@/lib/volta-do-pagamento";

/** O evento de compra só sai nas primeiras 6 h depois do pagamento (quem abre o link do pedido depois não conta de novo). */
const PURCHASE_WINDOW_MS = 6 * 3600_000;

/** Limpa o carrinho do pedido pago, dispara o evento de compra e atualiza a página enquanto o pagamento não chega. */
export function OrderClientEffects({
  token,
  orderNumber,
  open,
  paid,
  paidAtMs,
  totalCents,
  contentIds,
  refresh,
}: {
  token: string;
  /** Número do pedido: o evento de compra usa "pedido-<número>", o mesmo id do servidor. */
  orderNumber: number | null;
  /** Ainda dá para pagar (nem pago, nem cancelado). */
  open: boolean;
  paid: boolean;
  /** Quando o pagamento foi aprovado (ms desde 1970); null = sem data. */
  paidAtMs: number | null;
  totalCents: number;
  contentIds: string[];
  /** Atualiza a página sozinha enquanto não paga (false com o Pix na tela: o painel dele já confere, src/…/pix-panel.tsx). */
  refresh: boolean;
}) {
  const router = useRouter();
  const clear = useCart((s) => s.clear);

  // Já está na página do pedido: a próxima ida ao checkout é normal. Voltou da página de pagamento e o navegador mostrou esta como
  // estava: atualiza na hora, sem esperar os 8 segundos.
  useEffect(() => {
    voltouDoPagamento();
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) router.refresh();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [router]);

  useEffect(() => {
    if (!open) esquecerPedido(token);
  }, [open, token]);

  // Só com o pedido pago: quem ainda não pagou pode voltar ao checkout e trocar de ideia (outra peça, cartão no lugar do Pix).
  useEffect(() => {
    if (!paid) return;
    try {
      if (safeLocal.getItem("loja-ultimo-pedido") === token) {
        void useCart.persist.rehydrate();
        clear();
        safeLocal.removeItem("loja-ultimo-pedido");
        pressaComprada();
      }
    } catch {
      // ignore
    }
  }, [paid, token, clear]);

  // Purchase uma vez por pedido: só se o pagamento é de menos de 6 h (o link do pedido também abre em outro aparelho ou
  // navegador, dias depois, e cada abertura virava uma compra a mais no pixel) e uma vez por navegador (localStorage).
  useEffect(() => {
    if (!paid || paidAtMs == null || Date.now() - paidAtMs > PURCHASE_WINDOW_MS) return;
    try {
      const key = `loja-compra-${token}`;
      if (!safeLocal.getItem(key)) {
        track("Purchase", { value: totalCents, contentIds, contentType: "product_group", eventId: `pedido-${orderNumber ?? token}` });
        safeLocal.setItem(key, "1");
      }
    } catch {
      // ignore
    }
  }, [paid, paidAtMs, token, orderNumber, totalCents, contentIds]);

  useEffect(() => {
    if (!refresh) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 8000);
    return () => window.clearInterval(id);
  }, [refresh, router]);

  return null;
}
