"use client";

import { useState } from "react";
import { copyText } from "@/lib/copy-text";

/** Botão "Copiar código" (rastreio): o site da transportadora pede o código digitado. */
export function CopyCode({ code, className }: { code: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (!(await copyText(code))) return; // o navegador não deixou: o código continua na tela para copiar à mão
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      }}
      className={className}
    >
      {copied ? "Copiado ✓" : "Copiar código"}
    </button>
  );
}
