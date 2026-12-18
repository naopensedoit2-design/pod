"use client";

import { useSyncExternalStore } from "react";
import { arrivalText } from "@/lib/arrival";

const noop = () => () => {};
/** Hora atual arredondada à hora cheia (estável entre renderizações); null no servidor e na hidratação. */
const hourNow = () => Math.floor(Date.now() / 3600_000) * 3600_000;

/**
 * "Pedidos de hoje chegam no início de janeiro", calculado no navegador (a data muda a cada dia; a página vem do cache).
 * Antes de hidratar devolve null e a tela mostra o prazo de sempre ("até 12 dias úteis").
 */
export function useArrivalText(maxDays: number | null | undefined): string | null {
  const now = useSyncExternalStore(noop, hourNow, () => null);
  return now == null ? null : arrivalText(now, maxDays);
}
