"use client";

import { useSyncExternalStore } from "react";
import { horaCurta } from "@/lib/pressa";

const nada = () => () => {};

/**
 * Uma hora ("14h35") no relógio de quem está lendo: em Manaus ou Cuiabá, "até 14h35" de Brasília faria a pessoa achar que tem uma
 * hora a mais. No HTML do servidor sai a de Brasília, e o navegador troca ao carregar.
 */
export function HoraDoAparelho({ t }: { t: number }) {
  return useSyncExternalStore(nada, () => horaCurta(t, null), () => horaCurta(t));
}
