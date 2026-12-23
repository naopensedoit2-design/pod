"use client";

import { cn } from "@/lib/format";
import { RECESS_END, RECESS_TEXT_ORDER, RECESS_TEXT_STORE } from "@/lib/recess";
import { useNow } from "./promo-client";

/**
 * Aviso da pausa de fim de ano, embaixo do prazo de entrega (produto, sacola, checkout e, com `order`, página do pedido).
 * Quem decide é a hora no navegador, então some sozinho na virada mesmo com a página em cache ou aberta.
 */
export function RecessNote({ className, order = false }: { className?: string; order?: boolean }) {
  const now = useNow();
  if (!now || now >= RECESS_END) return null;
  return (
    <p data-recess-note className={cn("text-neutral-600", className)}>
      {order ? RECESS_TEXT_ORDER : RECESS_TEXT_STORE}
    </p>
  );
}
