"use client";

import { useSyncExternalStore } from "react";
import { prazoCurto } from "@/lib/pressa";

const nada = () => () => {};

/**
 * Um prazo ("14h35", ou "03/01 às 07h05" se não é hoje) no relógio de quem está lendo: em Manaus ou Cuiabá, "até 14h35" de Brasília faria a pessoa achar que tem uma
 * hora a mais. No HTML do servidor sai a de Brasília, e o navegador troca ao carregar.
 */
export function HoraDoAparelho({ t }: { t: number }) {
  return useSyncExternalStore(nada, () => prazoCurto(t, null), () => prazoCurto(t));
}
