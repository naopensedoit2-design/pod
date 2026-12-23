"use client";

import { cn } from "@/lib/format";
import { useNow } from "./promo-client";

/** Fim do aviso: 05/01/2027 à 0h de Brasília. */
const RECESS_END = Date.parse("2027-01-05T00:00:00-03:00");

/**
 * Aviso da pausa de fim de ano, embaixo do prazo de entrega (produto, sacola e checkout). Quem decide é a hora no
 * navegador, então some sozinho na virada mesmo com a página em cache ou aberta.
 */
export function RecessNote({ className }: { className?: string }) {
  const now = useNow();
  if (!now || now >= RECESS_END) return null;
  return (
    <p data-recess-note className={cn("text-neutral-600", className)}>
      Pausa de fim de ano de 24/12 a 04/01. Pode comprar normalmente: o prazo de entrega conta a partir de 05/01.
    </p>
  );
}
