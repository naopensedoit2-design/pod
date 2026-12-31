"use client";

import { useState } from "react";
import { CopyButton } from "@/components/admin/action-button";
import { buttonClass, inputClass } from "@/components/admin/ui";

/** Texto do boletim: dá para mudar antes de copiar. Na impressão (ou PDF) sai só ele, inteiro. */
export function TextoDoBoletim({ inicial }: { inicial: string }) {
  const [texto, setTexto] = useState(inicial);
  return (
    <>
      <style>{`@media print { body * { visibility: hidden } #registro, #registro * { visibility: visible } #registro { position: absolute; inset: 0 auto auto 0; width: 100% } }`}</style>
      <div className="mb-3 flex flex-wrap gap-2">
        <CopyButton text={texto} label="Copiar texto" />
        <button type="button" onClick={() => window.print()} className={buttonClass("secondary", "sm")}>
          Imprimir ou salvar em PDF
        </button>
      </div>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={22} aria-label="Texto do boletim" className={`${inputClass} text-sm leading-relaxed print:hidden`} />
      <div id="registro" className="hidden text-sm leading-relaxed break-words whitespace-pre-wrap print:block">
        {texto}
      </div>
    </>
  );
}
