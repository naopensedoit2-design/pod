"use client";

import { useEffect } from "react";
import { safeSession } from "@/lib/safe-storage";
import { useCart } from "./cart-store";

/**
 * Aba esquecida: o celular guarda a página como estava por dias, ou a reabre do que tinha salvo, sem perguntar à loja. Quem volta depois de
 * uma hora recebe a loja de agora: preço, banner, promoção e a versão nova do site. Não mexe em quem está comprando, e só recarrega com a
 * loja respondendo: sem internet, fica a página que já estava lá.
 */
const VELHA_MS = 60 * 60_000;
/** Só liga com o ok do dono; fora de produção, NEXT_PUBLIC_PORDIA=1 no build. */
const APROVADA: boolean = false;
const NO_AR = APROVADA || process.env.NEXT_PUBLIC_PORDIA === "1";
const CHAVE = "loja-aberta-em";

const comprando = () =>
  /^\/(checkout|pedido|carrinho)(\/|$)/.test(location.pathname) || useCart.getState().open || Boolean(document.activeElement?.matches("input, textarea, select"));

async function renovar() {
  if (comprando()) return;
  try {
    const r = await fetch(location.pathname + location.search, { cache: "reload", signal: AbortSignal.timeout(6_000) });
    if (r.ok && !comprando()) location.reload();
  } catch {
    // sem internet agora: a próxima volta tenta de novo
  }
}

export function AbaRenovada() {
  useEffect(() => {
    if (!NO_AR) return;
    // Reaberta do que o aparelho tinha salvo: nada veio da rede, e esta aba não foi aberta de verdade na última hora.
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const salva = nav != null && nav.type !== "reload" && nav.transferSize === 0 && nav.encodedBodySize > 0;
    const antes = Number(safeSession.getItem(CHAVE)) || 0;
    safeSession.setItem(CHAVE, String(salva && antes ? antes : Date.now()));
    if (salva && Date.now() - antes > VELHA_MS) void renovar();

    const volta = () => {
      if (document.visibilityState === "visible" && Date.now() - performance.timeOrigin > VELHA_MS) void renovar();
    };
    const guardada = (e: PageTransitionEvent) => e.persisted && volta();
    document.addEventListener("visibilitychange", volta);
    window.addEventListener("pageshow", guardada);
    return () => {
      document.removeEventListener("visibilitychange", volta);
      window.removeEventListener("pageshow", guardada);
    };
  }, []);
  return null;
}
