"use client";

import { useEffect, useState } from "react";
import { safeSession } from "@/lib/safe-storage";

const CHAVE = "loja-tela-falhou";
const JANELA_MS = 20_000;

/** Quantas vezes seguidas esta página falhou agora há pouco, contando com esta. */
function contarFalha(): number {
  const aqui = window.location.pathname;
  let n = 1;
  try {
    const v = JSON.parse(safeSession.getItem(CHAVE) ?? "null") as { aqui: string; n: number; em: number } | null;
    if (v && v.aqui === aqui && Date.now() - v.em < JANELA_MS) n = v.n + 1;
  } catch {
    // dado quebrado: conta como a primeira
  }
  safeSession.setItem(CHAVE, JSON.stringify({ aqui, n, em: Date.now() }));
  return n;
}

const recarregar = () => window.location.reload();

/**
 * Uma página que não terminou de abrir (a internet do celular piscou no meio, a loja foi atualizada com a aba aberta). Antes a
 * pessoa via a tela padrão do Next, em inglês. Agora a loja tenta de novo duas vezes sozinha e só então pede ajuda (true).
 * `primeira`: o que fazer na primeira falha; sem ela, recarrega a página.
 */
export function useRecuperacao(primeira: () => void = recarregar): boolean {
  const [pedeAjuda, setPedeAjuda] = useState(false);
  useEffect(() => {
    if (!navigator.onLine) {
      const t = window.setTimeout(() => setPedeAjuda(true), 0);
      window.addEventListener("online", recarregar, { once: true });
      return () => {
        window.clearTimeout(t);
        window.removeEventListener("online", recarregar);
      };
    }
    const n = contarFalha();
    const t = window.setTimeout(n === 1 ? primeira : n === 2 ? recarregar : () => setPedeAjuda(true), n === 1 ? 150 : 600);
    return () => window.clearTimeout(t);
  }, [primeira]);
  return pedeAjuda;
}

/** Aviso no lugar do conteúdo da página. */
export function Recuperar({ retry, inicio = "/produtos", nomeInicio = "Ver todos os produtos" }: { retry: () => void; inicio?: string; nomeInicio?: string }) {
  const pedeAjuda = useRecuperacao(retry);
  if (!pedeAjuda)
    return (
      <p role="status" className="px-6 py-40 text-center text-[15px] text-neutral-600">
        Abrindo…
      </p>
    );
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="font-wide text-lg font-extrabold tracking-[0.1em] uppercase">Esta página não abriu</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-neutral-700">Pode ter sido a internet. O que estava no seu carrinho continua guardado.</p>
      <button type="button" onClick={recarregar} className="font-wide mt-6 flex h-14 w-full items-center justify-center bg-btn text-sm font-bold tracking-[0.16em] text-btn-ink uppercase">
        Tentar de novo
      </button>
      {/* link comum, de propósito: recomeça a loja do zero */}
      <a href={inicio} className="mt-3 inline-flex h-11 items-center text-[15px] underline underline-offset-4">
        {nomeInicio}
      </a>
    </div>
  );
}
