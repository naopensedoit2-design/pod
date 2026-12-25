"use client";

import { X } from "lucide-react";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { buttonClass, Field, inputClass } from "@/components/admin/ui";
import { apelidoDaCaixa } from "@/lib/caixa-email-chaves";
import { remetenteSugerido } from "@/lib/caixa-email-texto";
import type { Caixa } from "@/lib/caixa-email-tipos";
import { cn } from "@/lib/format";
import { salvarAjustesAction } from "./actions";
import { tentar } from "./dados";
import { BotaoIcone } from "./partes";

/** Nome que o cliente vê e assinatura de cada caixa. */
export function Ajustes({ caixas, apelido, aoFechar, aoSalvar }: { caixas: readonly Caixa[]; apelido: string; aoFechar: () => void; aoSalvar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [aba, setAba] = useState(apelido);
  const caixa = caixas.find((c) => apelidoDaCaixa(c.email) === aba) ?? caixas[0];
  useLayoutEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Ajustes das caixas"
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) aoFechar();
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-white p-0 text-neutral-900 backdrop:bg-black/40 sm:m-auto sm:h-fit sm:max-h-[90dvh] sm:w-full sm:max-w-lg sm:rounded-2xl sm:shadow-2xl"
    >
      <div className="flex max-h-[inherit] flex-col">
        <div className="flex h-14 shrink-0 items-center border-b border-neutral-200 pr-2 pl-5">
          <h2 className="flex-1 text-base font-semibold">Ajustes das caixas</h2>
          <BotaoIcone icone={X} nome="Fechar" onClick={aoFechar} />
        </div>
        <div className="overflow-y-auto p-5">
          {caixas.length > 1 && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1">
              {caixas.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={c === caixa}
                  onClick={() => setAba(apelidoDaCaixa(c.email))}
                  className={cn("h-10 rounded-lg text-sm font-medium transition", c === caixa ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600")}
                >
                  {c.rotulo}
                </button>
              ))}
            </div>
          )}
          {caixa && <DaCaixa key={caixa.id} caixa={caixa} aoSalvar={aoSalvar} />}
        </div>
      </div>
    </dialog>
  );
}

function DaCaixa({ caixa, aoSalvar }: { caixa: Caixa; aoSalvar: () => void }) {
  const [nome, setNome] = useState(caixa.nome ?? "");
  const [assinatura, setAssinatura] = useState(caixa.assinatura);
  const [erro, setErro] = useState("");
  const [salvando, iniciar] = useTransition();
  const sugestao = remetenteSugerido(caixa.email);
  const [titulo, ...resto] = assinatura.trim().split("\n");
  const mudou = nome.trim() !== (caixa.nome ?? "") || assinatura.trim() !== caixa.assinatura.trim();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setErro("");
        iniciar(async () => {
          const r = await tentar(() => salvarAjustesAction(apelidoDaCaixa(caixa.email), nome, assinatura));
          if (r.ok) aoSalvar();
          else setErro(r.texto);
        });
      }}
      className="space-y-5"
    >
      <Field label="Nome que o cliente vê" hint={!nome.trim() ? "Sem nome, o cliente vê só o endereço." : undefined}>
        <input type="text" value={nome} maxLength={78} onChange={(e) => setNome(e.target.value)} placeholder={sugestao} className={inputClass} />
      </Field>
      {!nome.trim() && (
        <button type="button" onClick={() => setNome(sugestao)} className="-mt-3 block rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-medium hover:bg-neutral-50">
          Usar “{sugestao}”
        </button>
      )}
      <Field label="Assinatura" hint="Vai no fim de cada e-mail que você escrever. A primeira linha sai em destaque.">
        <textarea value={assinatura} rows={4} maxLength={600} onChange={(e) => setAssinatura(e.target.value)} className={cn(inputClass, "resize-none leading-relaxed")} />
      </Field>

      <div>
        <p className="mb-1.5 text-xs font-medium text-neutral-700">Como chega para o cliente</p>
        <div className="rounded-xl border border-neutral-200 p-4">
          <div className="flex items-center gap-3">
            <span className="font-wide grid size-9 shrink-0 place-items-center rounded-full bg-neutral-900 text-sm font-extrabold text-cream">{(nome.trim() || caixa.email)[0].toUpperCase()}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{nome.trim() || caixa.email}</p>
              <p className="truncate text-xs text-neutral-500">{nome.trim() ? caixa.email : "sem nome"}</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-neutral-700">Oi! Chegou sua mensagem, já te respondo.</p>
          {titulo && (
            <p className="mt-3 border-t border-neutral-200 pt-3 text-[13px] leading-relaxed break-words whitespace-pre-line text-neutral-500">
              <strong className="font-semibold text-neutral-700">{titulo}</strong>
              {resto.length > 0 && `\n${resto.join("\n")}`}
            </p>
          )}
        </div>
      </div>

      {erro && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {erro}
        </p>
      )}
      <button type="submit" disabled={salvando || !mudou} className={cn(buttonClass("primary"), "h-11 w-full")}>
        {salvando ? "Salvando…" : `Salvar a caixa ${caixa.rotulo}`}
      </button>
    </form>
  );
}
