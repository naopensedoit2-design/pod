"use client";

import { useActionState, useRef, useState } from "react";
import { buttonClass } from "@/components/admin/ui";
import { archiveOrdersAction, type ActionResult } from "./actions";

/** Envolve a tabela de pedidos: marca vários (caixas "ids") e arquiva ou desarquiva de uma vez. */
export function OrderSelection({ restore, children }: { restore: boolean; children: React.ReactNode }) {
  const form = useRef<HTMLFormElement>(null);
  const [count, setCount] = useState(0);
  const boxes = () => [...(form.current?.querySelectorAll<HTMLInputElement>('input[name="ids"]:not(:disabled)') ?? [])];
  const recount = () => setCount(boxes().filter((b) => b.checked).length);
  const [result, action, pending] = useActionState<ActionResult, FormData>(async (prev, fd) => {
    const r = await archiveOrdersAction(prev, fd);
    setCount(0); // o formulário é limpo depois do envio
    return r;
  }, null);
  const verb = restore ? "Desarquivar" : "Arquivar";

  return (
    <form ref={form} action={action} onChange={recount}>
      <input type="hidden" name="modo" value={restore ? "desarquivar" : "arquivar"} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={buttonClass("secondary", "sm")}
          onClick={() => {
            const all = boxes();
            const mark = all.some((b) => !b.checked);
            all.forEach((b) => (b.checked = mark));
            recount();
          }}
        >
          Marcar todos
        </button>
        <button type="submit" disabled={pending || count === 0} className={buttonClass("primary", "sm")}>
          {pending ? "Aguarde…" : count ? `${verb} ${count}` : verb}
        </button>
        <span role="status" className={`text-xs ${result ? (result.ok ? "text-emerald-700" : "text-red-600") : "text-neutral-500"}`}>
          {result && !count ? result.message : restore ? "Marque os pedidos que quer de volta na lista." : "Marque os pedidos para tirar da lista, sem cancelar."}
        </span>
      </div>
      {children}
    </form>
  );
}
