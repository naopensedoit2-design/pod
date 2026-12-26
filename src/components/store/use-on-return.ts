"use client";

import { useEffect, useLayoutEffect } from "react";

/**
 * Roda `fn` para a pessoa que volta a uma tela guardada como estava, em vez de recarregada. Quem guarda é o navegador
 * (iPhone e o de dentro do Instagram: "pageshow" com persisted) ou o próprio Next, que só esconde a página na troca
 * (guia preserving-ui-state): a limpeza do efeito roda ao esconder. Serve para soltar um botão que ficou em "Abrindo…".
 * `fn` precisa ser estável (useCallback).
 */
export function useOnReturn(fn: () => void) {
  useLayoutEffect(() => () => fn(), [fn]);
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) fn();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [fn]);
}
