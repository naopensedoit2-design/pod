"use client";

import { unstable_rethrow } from "next/navigation";
import { useSyncExternalStore } from "react";
import type { Falha } from "@/lib/caixa-email-tipos";
import { createSafeStorage } from "@/lib/safe-storage";

/** Leitura das rotas /api/admin/emails/*. A falha da Resend vem no corpo (`ok: false`); só rede ou servidor fora do ar lança. */
export async function ler<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store", credentials: "same-origin" });
  return (await r.json()) as T;
}

const SEM_REDE: Falha = { ok: false, motivo: "fora-do-ar", texto: "Sem conexão agora. Nada se perdeu: tente de novo em instantes." };

/** Chama uma ação do painel sem deixar a queda da internet virar tela de erro. Sessão vencida segue para o login. */
export async function tentar<T>(acao: () => Promise<T>): Promise<T | Falha> {
  try {
    return await acao();
  } catch (e) {
    unstable_rethrow(e);
    return SEM_REDE;
  }
}

// ------------------------------------------------------------------------------------------------ rascunhos

/** O que foi escrito e ainda não saiu fica neste aparelho até enviar ou descartar (a internet pode cair, a aba pode fechar). */
export type Rascunho = { texto: string; para: string; assunto: string };
type Guardado = Rascunho & { em: number };

const LUGAR = "lento-email-rascunhos";
const MAXIMO = 30;
const NENHUM: ReadonlySet<string> = new Set();
const cofre = createSafeStorage(() => (typeof window === "undefined" ? null : window.localStorage));
const ouvintes = new Set<() => void>();
let todos: Record<string, Guardado> | null = null;
let comTexto: ReadonlySet<string> = NENHUM;

function abrir(): Record<string, Guardado> {
  if (todos) return todos;
  try {
    const v = JSON.parse(cofre.getItem(LUGAR) ?? "{}") as unknown;
    todos = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, Guardado>) : {};
  } catch {
    todos = {};
  }
  comTexto = new Set(Object.keys(todos));
  return todos;
}

/** Guarda ou, com tudo vazio, apaga. */
export function guardarRascunho(chave: string, r: Rascunho | null) {
  const atual = { ...abrir() };
  if (r && (r.texto.trim() || r.para.trim() || r.assunto.trim())) atual[chave] = { ...r, em: Date.now() };
  else delete atual[chave];
  todos = Object.fromEntries(
    Object.entries(atual)
      .sort((a, b) => b[1].em - a[1].em)
      .slice(0, MAXIMO),
  );
  cofre.setItem(LUGAR, JSON.stringify(todos));
  const chaves = Object.keys(todos);
  // o conjunto só troca quando uma chave entra ou sai: digitar não redesenha a lista inteira
  if (chaves.length !== comTexto.size || chaves.some((c) => !comTexto.has(c))) comTexto = new Set(chaves);
  ouvintes.forEach((o) => o());
}

const assinar = (cb: () => void) => {
  ouvintes.add(cb);
  return () => {
    ouvintes.delete(cb);
  };
};

// Arquivo não cabe no localStorage: o anexo fica só na memória. Volta se a pessoa fechar e reabrir a resposta; some se recarregar a página.
const anexos = new Map<string, File[]>();
const SEM_ANEXOS: File[] = [];

export function guardarAnexos(chave: string, lista: File[]) {
  if (lista.length) anexos.set(chave, lista);
  else anexos.delete(chave);
  ouvintes.forEach((o) => o());
}

export const useAnexos = (chave: string): File[] =>
  useSyncExternalStore(
    assinar,
    () => anexos.get(chave) ?? SEM_ANEXOS,
    () => SEM_ANEXOS,
  );

/** Enviou ou desistiu: some o texto e somem os anexos. */
export function descartarRascunho(chave: string) {
  guardarAnexos(chave, []);
  guardarRascunho(chave, null);
}

/** Conversas com resposta começada, para o selo "rascunho" da lista. */
export const useRascunhos = () =>
  useSyncExternalStore(
    assinar,
    () => {
      abrir();
      return comTexto;
    },
    () => NENHUM,
  );

/** O rascunho de uma conversa (ou da mensagem nova), sempre atual: quem escreve e quem cola um link mexem no mesmo lugar. */
export const useRascunho = (chave: string): Rascunho | null =>
  useSyncExternalStore(
    assinar,
    () => abrir()[chave] ?? null,
    () => null,
  );

export const SEM_RASCUNHO: Rascunho = { texto: "", para: "", assunto: "" };
export const chaveRascunho = (caixa: string, conversaId: string) => `${caixa}:${conversaId}`;
export const RASCUNHO_NOVA = "nova";

// ------------------------------------------------------------------------------------------------ relógio

const cadaMinuto = (cb: () => void) => {
  const t = window.setInterval(cb, 60_000);
  return () => window.clearInterval(t);
};
const minuto = () => Math.floor(Date.now() / 60_000);

/** Agora, de minuto em minuto: "14:32" vira "ontem" sozinho com a tela aberta. */
export const useAgora = () => new Date(useSyncExternalStore(cadaMinuto, minuto, minuto) * 60_000);
