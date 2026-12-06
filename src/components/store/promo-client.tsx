"use client";

import { createContext, useContext, useLayoutEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { nextPromoChange, promoAt, promoById, type PromoId, type PromoPhase } from "@/lib/promo";
import { resolvePricing, type PricingConfig } from "./pricing";

/**
 * Promoção no navegador. O HTML vem do servidor com a fase dele (`initial`); depois de carregar, a página decide pela
 * hora local e troca sozinha na virada (sem recarregar). Quando o servidor informa a hora dele (frete, checkout),
 * a diferença de relógio é corrigida, para o carrinho e o checkout baterem com o que o servidor cobra.
 */

let offset = 0;

/** Hora para as promoções no navegador (relógio local + correção pela hora do servidor). */
export function clientNow(): number {
  return Date.now() + offset;
}

const phaseListeners = new Set<() => void>();
let phaseTimer: number | undefined;

function notifyPhase() {
  phaseListeners.forEach((f) => f());
}

/** Agenda o próximo aviso para a virada de fase (no máximo 1 h por vez; o setTimeout não aceita prazos longos). */
function schedulePhase() {
  if (typeof window === "undefined") return;
  window.clearTimeout(phaseTimer);
  phaseTimer = undefined;
  if (!phaseListeners.size) return;
  const next = nextPromoChange(clientNow());
  if (next == null) return;
  const wait = Math.min(Math.max(0, next - clientNow()) + 50, 3_600_000);
  phaseTimer = window.setTimeout(() => {
    notifyPhase();
    schedulePhase();
  }, wait);
}

/** Corrige o relógio pela hora do servidor (ms). Chamado com a resposta do frete e do checkout. */
export function setServerNow(serverNow: unknown) {
  if (typeof serverNow !== "number" || !Number.isFinite(serverNow)) return;
  offset = serverNow - Date.now();
  notifyPhase();
  schedulePhase();
}

function onVisible() {
  if (document.visibilityState === "visible") {
    notifyPhase();
    schedulePhase();
  }
}

function subscribePhase(cb: () => void) {
  phaseListeners.add(cb);
  if (phaseListeners.size === 1) {
    document.addEventListener("visibilitychange", onVisible);
    schedulePhase();
  }
  return () => {
    phaseListeners.delete(cb);
    if (!phaseListeners.size) {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearTimeout(phaseTimer);
      phaseTimer = undefined;
    }
  };
}

function clientPhaseId(): PromoId | null {
  return promoAt(clientNow())?.id ?? null;
}

const PromoContext = createContext<PromoId | null>(null);

/**
 * `initial`: fase do HTML gerado no servidor. `simulatedNow`: só fora de produção (PROMO_NOW), faz o navegador
 * andar a partir daquele instante, igual ao servidor.
 */
export function PromoProvider({ initial, simulatedNow = null, children }: { initial: PromoId | null; simulatedNow?: number | null; children: ReactNode }) {
  useLayoutEffect(() => {
    if (simulatedNow != null) setServerNow(simulatedNow);
  }, [simulatedNow]);
  return <PromoContext.Provider value={initial}>{children}</PromoContext.Provider>;
}

/** Promoção em vigor (null = nenhuma). No servidor e na hidratação: a fase do HTML; depois, a da hora atual. */
export function usePromo(): PromoPhase | null {
  const initial = useContext(PromoContext);
  const id = useSyncExternalStore(subscribePhase, clientPhaseId, () => initial);
  return promoById(id);
}

/** Config de preço com o Pix da promoção em vigor (mesma regra do servidor). */
export function usePricing(cfg: PricingConfig): PricingConfig {
  const promo = usePromo();
  return useMemo(() => resolvePricing(cfg, promo), [cfg, promo]);
}

// ----------------------------------------------------------------------------- relógio de 1 s (contadores)

let tick = 0;
const tickListeners = new Set<() => void>();
let tickTimer: number | undefined;

function subscribeTick(cb: () => void) {
  tickListeners.add(cb);
  if (tickTimer === undefined) {
    tick = clientNow();
    tickTimer = window.setInterval(() => {
      tick = clientNow();
      tickListeners.forEach((f) => f());
    }, 1000);
  }
  return () => {
    tickListeners.delete(cb);
    if (!tickListeners.size && tickTimer !== undefined) {
      window.clearInterval(tickTimer);
      tickTimer = undefined;
    }
  };
}

/** Relógio compartilhado (1 s); 0 no servidor e na hidratação (nada que depende da hora renderiza: sem mismatch). */
export function useNow(): number {
  return useSyncExternalStore(subscribeTick, () => tick || clientNow(), () => 0);
}
