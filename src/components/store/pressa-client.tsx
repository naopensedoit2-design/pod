"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { amanha, contaNaPressa, horaCurta, PRESSA_FIM_MS, pressaAberta, pressaAt, pressaProximaVirada, pressaRenova, temOutroAmanha, type PressaNow, type PressaState } from "@/lib/pressa";
import { safeLocal } from "@/lib/safe-storage";
import { useCart } from "./cart-store";
import { clientNow } from "./promo-client";

/**
 * Desconto com pressa no navegador: guarda o que o servidor respondeu e redesenha quando o valor vira (sem relógio de segundos).
 * O que fica no aparelho é só para a tela: na hora de criar o pedido, o servidor faz a conta com a hora dele.
 */
const CHAVE = "loja-pressa";
type Guardado = { state: PressaState | null; usada: boolean; offset: number; chave: string };

/** `ate`: até que horas fica congelado, no relógio do aparelho ("14h35"); só com phase "congelado". `outro`: o de hoje derreteu, e amanhã tem outro. */
export type PressaView = PressaNow & { usada: boolean; ate: string; outro: boolean };

let guardado: Guardado = { state: null, usada: false, offset: 0, chave: "" };
/** O servidor já confirmou o valor congelado desta pessoa. */
let firme = false;
/** O servidor disse que não há desconto para dar agora: nesta visita a loja não oferece mais. */
let negado = false;
let view: PressaView | null = null;
let lido = false;
let timer = 0;
const ouvintes = new Set<() => void>();

const agora = () => Date.now() + guardado.offset;

function recalcular() {
  window.clearTimeout(timer);
  // Derreteu ontem, ou antes: hoje tem outro. A oferta volta, e o servidor confirma quando a camiseta entrar no carrinho.
  if (guardado.state && pressaRenova(guardado.state, agora())) {
    guardado = { ...guardado, state: null };
    firme = false;
  }
  const s = guardado.state;
  let nova: PressaView | null = s
    ? { ...pressaAt(s, agora()), usada: guardado.usada, ate: "", outro: false }
    : guardado.usada
      ? { unitCents: 0, phase: "fim", frozenUntil: null, canFreeze: false, nextAt: null, endedAt: null, usada: true, ate: "", outro: false }
      : null;
  if (nova?.frozenUntil) nova.ate = horaCurta(nova.frozenUntil - guardado.offset, null);
  if (nova?.phase === "fim" && !nova.usada) nova.outro = temOutroAmanha(clientNow());
  // "Derreteu tudo" sai do carrinho depois de um tempo
  if (nova?.phase === "fim" && nova.endedAt != null && agora() - nova.endedAt > PRESSA_FIM_MS) nova = { ...nova, endedAt: null };
  if (JSON.stringify(nova) !== JSON.stringify(view)) view = nova;
  ouvintes.forEach((f) => f());
  // a próxima virada do valor; com ele já derretido, a meia-noite, quando vem outro
  const proxima = nova?.nextAt ?? (nova?.outro ? amanha(agora()) : null);
  if (ouvintes.size && proxima) timer = window.setTimeout(recalcular, Math.max(0, proxima - agora()) + 30);
}

function ler() {
  lido = true;
  try {
    const g = JSON.parse(safeLocal.getItem(CHAVE) ?? "null") as Guardado | null;
    if (g && typeof g === "object") guardado = { state: g.state ?? null, usada: Boolean(g.usada), offset: Number(g.offset) || 0, chave: typeof g.chave === "string" ? g.chave : "" };
  } catch {
    // dado quebrado: o servidor responde de novo quando o carrinho abrir
  }
}

function guardar(g: Partial<Guardado>) {
  guardado = { ...guardado, ...g };
  safeLocal.setItem(CHAVE, JSON.stringify(guardado));
  recalcular();
}

function assinar(cb: () => void) {
  ouvintes.add(cb);
  if (!lido) ler();
  recalcular();
  const volta = () => document.visibilityState === "visible" && recalcular();
  const outraAba = (e: StorageEvent) => {
    if (e.key !== CHAVE) return;
    ler();
    recalcular();
  };
  document.addEventListener("visibilitychange", volta);
  window.addEventListener("pageshow", volta);
  window.addEventListener("storage", outraAba);
  return () => {
    ouvintes.delete(cb);
    document.removeEventListener("visibilitychange", volta);
    window.removeEventListener("pageshow", volta);
    window.removeEventListener("storage", outraAba);
    if (!ouvintes.size) window.clearTimeout(timer);
  };
}

async function pedir(acao: "comecar" | "congelar"): Promise<boolean> {
  const visto = acao === "congelar" && !firme ? (guardado.state?.frozenCents ?? "") : "";
  try {
    const res = await fetch("/api/pressa", { method: "POST", body: `${acao}:${guardado.chave}:${visto}`, keepalive: true });
    if (!res.ok) return false;
    const r = (await res.json()) as { state: PressaState | null; usada: boolean; chave: string; now: number };
    firme = r.state?.frozenAt != null;
    negado = !r.state;
    guardar({ state: r.state, usada: r.usada, offset: r.now - Date.now(), chave: r.chave });
    return true;
  } catch {
    return false;
  }
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

let pedindo = false;
/** A camiseta entrou no carrinho: aparece na hora e o servidor confirma. Sem resposta, o desconto some da tela (ele não valeria). */
export async function comecarPressa() {
  if (!lido) ler();
  if (pedindo || negado || guardado.state || guardado.usada) return;
  pedindo = true;
  guardar({ state: { startedAt: agora(), frozenAt: null, frozenCents: null } });
  const ok = (await pedir("comecar")) || (await espera(1200).then(() => pedir("comecar")));
  if (!ok) guardar({ state: null });
  pedindo = false;
}

/** "Finalizar compra": congela já na tela e confirma no servidor. Com a internet falhando, tenta mais duas vezes sozinho. */
export function congelarPressa() {
  if (!lido) ler();
  const s = guardado.state;
  const v = s ? pressaAt(s, agora()) : null;
  if (s && v?.canFreeze) guardar({ state: { ...s, frozenAt: agora(), frozenCents: v.unitCents } });
  void (async () => {
    for (const ms of [0, 1500, 4000]) {
      if (ms) await espera(ms);
      if (firme || (await pedir("congelar"))) return;
    }
  })();
}

/** Antes de criar o pedido: se o congelamento ainda não chegou ao servidor, tenta de novo (no máximo 4 s) para o valor bater. */
export async function firmarPressa(): Promise<string> {
  if (guardado.state?.frozenAt != null && !firme) await Promise.race([pedir("congelar"), espera(4000)]);
  return guardado.chave;
}

/** O servidor corrigiu (resposta do pedido) ou a compra foi paga. */
export function acertarPressa(state: PressaState | null, now: number, usada = false) {
  if (!lido) ler();
  guardar({ state, usada: usada || guardado.usada, offset: now - Date.now() });
}

/** Compra paga neste aparelho: se ela levou o desconto, ele já foi usado. Quem comprou sem ele não perde nada. */
export function pressaComprada() {
  if (!lido) ler();
  if (guardado.state && pressaAt(guardado.state, agora()).phase !== "fim") guardar({ state: null, usada: true });
}

const Aberta = createContext(false);
export function PressaProvider({ aberta, children }: { aberta: boolean; children: ReactNode }) {
  // Quem está na loja à meia-noite do começo (ou do fim) vê a oferta entrar (ou sair) sem recarregar.
  useEffect(() => {
    const falta = (pressaProximaVirada(clientNow()) ?? Infinity) - clientNow();
    if (falta > 86_400_000) return;
    const t = window.setTimeout(recalcular, falta + 200);
    return () => window.clearTimeout(t);
  }, []);
  return <Aberta.Provider value={aberta}>{children}</Aberta.Provider>;
}

const avisar = (cb: () => void) => {
  ouvintes.add(cb);
  return () => void ouvintes.delete(cb);
};
/** A campanha aceita gente nova agora? No HTML do servidor, a resposta dele; depois, a da hora atual e a do servidor. */
export function usePressaAberta(): boolean {
  const inicial = useContext(Aberta);
  return useSyncExternalStore(avisar, () => !negado && pressaAberta(clientNow()), () => inicial);
}

/** O desconto desta pessoa agora; null = não tem. No servidor e na hidratação é sempre null. */
export function usePressa(): PressaView | null {
  return useSyncExternalStore(assinar, () => view, () => null);
}

/** Com a gaveta aberta e uma camiseta dentro, o desconto começa (também para quem já tinha peças guardadas). */
export function usePressaNoCarrinho(aberto: boolean) {
  const campanha = usePressaAberta();
  const temCamiseta = useCart((s) => s.hydrated && s.lines.some(contaNaPressa));
  useEffect(() => {
    if (aberto && campanha && temCamiseta) void comecarPressa();
  }, [aberto, campanha, temCamiseta]);
}
