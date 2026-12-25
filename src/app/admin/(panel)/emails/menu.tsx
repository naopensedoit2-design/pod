"use client";

import { Ellipsis, type LucideIcon } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { cn } from "@/lib/format";
import { BotaoIcone } from "./partes";

export type ItemMenu = { nome: string; icone: LucideIcon; perigo?: boolean; aoEscolher: () => void };

/** Menu "•••" da conversa: as ações menos usadas. */
export function Menu({ itens }: { itens: ItemMenu[] }) {
  const [aberto, setAberto] = useState(false);
  // o painel guarda a tela ao trocar de página: na volta o menu não pode estar aberto
  useLayoutEffect(() => () => setAberto(false), []);
  if (!itens.length) return null;
  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && setAberto(false)}>
      <BotaoIcone icone={Ellipsis} nome="Mais ações" aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto((v) => !v)} />
      {aberto && (
        <>
          <button type="button" tabIndex={-1} aria-hidden className="fixed inset-0 z-10 cursor-default" onClick={() => setAberto(false)} />
          <div role="menu" className="absolute top-full right-0 z-20 mt-1 w-56 overflow-hidden rounded-xl border border-neutral-200 bg-white py-1 shadow-xl">
            {itens.map(({ nome, icone: Icone, perigo, aoEscolher }) => (
              <button
                key={nome}
                type="button"
                role="menuitem"
                onClick={() => {
                  setAberto(false);
                  aoEscolher();
                }}
                className={cn("flex h-11 w-full items-center gap-3 px-4 text-left text-sm hover:bg-neutral-50", perigo ? "text-red-700" : "text-neutral-800")}
              >
                <Icone size={17} strokeWidth={1.8} /> {nome}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
