"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CopyButton } from "@/components/admin/action-button";
import { buttonClass, inputClass } from "@/components/admin/ui";
import { gerarChaveAction } from "./anuncios-actions";

/** Lê a Meta de novo (no máximo uma leitura a cada 30 s, ver src/lib/ads-report.ts). */
export function AtualizarAnuncios() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className={buttonClass("secondary", "sm")} onClick={() => start(() => router.refresh())}>
      {pending ? "Lendo…" : "Atualizar"}
    </button>
  );
}

/** Gera a chave que deixa o gerente consultar saldo e gasto pelo chat. Ela aparece uma vez só, com o botão Copiar. */
export function ChaveDoGerente({ criadaEm }: { criadaEm: string | null }) {
  const [pending, start] = useTransition();
  const [chave, setChave] = useState<string | null>(null);
  const [erro, setErro] = useState(false);

  if (chave) {
    return (
      <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3">
        <p className="text-sm font-medium text-emerald-900">Chave criada. Copie agora: ela não aparece de novo.</p>
        <div className="mt-2 flex items-center gap-2">
          <input readOnly value={chave} aria-label="Chave do gerente" className={`${inputClass} min-w-0 font-mono`} onFocus={(e) => e.currentTarget.select()} />
          <CopyButton text={chave} />
        </div>
        <p className="mt-2 text-xs text-emerald-900">Não cole na conversa. Escreva “gerei” no chat e cole no formulário seguro que vai abrir.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="min-w-0 flex-1 basis-52 text-xs text-neutral-500">
        {criadaEm ? `Chave do gerente criada em ${criadaEm}. Com ela, ele lê este cartão pelo chat.` : "A chave deixa o gerente ler este cartão pelo chat. Ela só lê: não muda anúncio nem pedido."}
      </p>
      <button
        type="button"
        disabled={pending}
        className={buttonClass(criadaEm ? "secondary" : "primary", criadaEm ? "sm" : "md")}
        onClick={() => {
          if (criadaEm && !window.confirm("A chave atual para de funcionar na hora. Gerar outra?")) return;
          setErro(false);
          start(async () => {
            try {
              const r = await gerarChaveAction();
              setChave(r.chave);
            } catch {
              setErro(true);
            }
          });
        }}
      >
        {pending ? "Gerando…" : criadaEm ? "Gerar outra" : "Gerar chave do gerente"}
      </button>
      {erro && (
        <p role="alert" className="basis-full text-xs text-red-600">
          Não deu para gerar agora. Atualize a página e tente de novo.
        </p>
      )}
    </div>
  );
}
