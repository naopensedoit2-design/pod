"use client";

import { useState } from "react";

/** Botão "Copiar código" (rastreio): o site da transportadora pede o código digitado. */
export function CopyCode({ code, className }: { code: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2500);
        } catch {
          // sem permissão de área de transferência: o código continua na tela para copiar à mão
        }
      }}
      className={className}
    >
      {copied ? "Copiado ✓" : "Copiar código"}
    </button>
  );
}
