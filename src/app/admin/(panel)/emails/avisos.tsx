"use client";

import { ExternalLink, KeyRound, LogIn, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/admin/ui";
import type { Falha } from "@/lib/caixa-email-tipos";

/** Falha de leitura no lugar da lista ou da conversa. Sem `falha` = a internet deste aparelho caiu. */
export function ErroDeLeitura({ falha, aoTentar }: { falha?: Falha; aoTentar: () => void }) {
  if (falha?.motivo === "sessao")
    return (
      <Caixinha titulo="Sua sessão acabou" texto="Entre de novo para ver os e-mails. O que você estava escrevendo ficou guardado.">
        <a href="/admin/login" className={buttonClass("primary", "sm")}>
          <LogIn size={14} /> Entrar
        </a>
      </Caixinha>
    );
  return (
    <Caixinha titulo="Não deu para ler agora" texto={falha?.texto ?? "Parece que a internet caiu. A lista volta sozinha quando a conexão voltar."}>
      <button type="button" onClick={aoTentar} className={buttonClass("secondary", "sm")}>
        <RefreshCw size={14} /> Tentar de novo
      </button>
    </Caixinha>
  );
}

function Caixinha({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white px-5 py-6 text-center">
      <p className="font-medium text-neutral-900">{titulo}</p>
      <p className="mx-auto mt-1 mb-4 max-w-sm text-sm text-neutral-500">{texto}</p>
      {children}
    </div>
  );
}

/** A chave que a loja usa só envia (ou falta, ou foi trocada): o dono resolve em um minuto, no site da Resend. */
export const pedeChave = (f: Falha) => f.motivo === "so-envio" || f.motivo === "sem-chave" || f.motivo === "chave-invalida";

export function FaltaUmPasso({ falha, conferindo, aoConferir }: { falha: Falha; conferindo: boolean; aoConferir: () => void }) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
      <span className="grid size-12 place-items-center rounded-full bg-surface text-neutral-800">
        <KeyRound size={22} strokeWidth={1.7} />
      </span>
      {falha.motivo === "so-envio" ? (
        <>
          <h2 className="mt-4 text-lg font-semibold">Falta 1 passo para abrir as caixas</h2>
          <p className="mt-1 text-sm text-neutral-600">A chave da Resend que a loja usa só tem permissão para enviar. Libere a leitura nela, uma vez só:</p>
          <ol className="mt-5 space-y-4 text-sm text-neutral-800">
            <Passo n={1}>
              Abra as chaves da Resend.
              <a href="https://resend.com/api-keys" target="_blank" rel="noopener noreferrer" className="mt-2 flex w-fit items-center gap-1.5 font-semibold underline underline-offset-2">
                resend.com/api-keys <ExternalLink size={13} />
              </a>
            </Passo>
            <Passo n={2}>
              Na linha da chave <strong>loja</strong>, toque nos três pontinhos e em <strong>Edit API key</strong>.
            </Passo>
            <Passo n={3}>
              Em <strong>Permission</strong>, troque para <strong>Full access</strong> e salve. Não precisa mexer na Vercel.
            </Passo>
          </ol>
        </>
      ) : (
        <>
          <h2 className="mt-4 text-lg font-semibold">A loja está sem a chave da Resend</h2>
          <p className="mt-1 text-sm text-neutral-600">{falha.texto}</p>
          <ol className="mt-5 space-y-4 text-sm text-neutral-800">
            <Passo n={1}>
              Crie uma chave com <strong>Full access</strong> em{" "}
              <a href="https://resend.com/api-keys" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
                resend.com/api-keys
              </a>
              .
            </Passo>
            <Passo n={2}>
              Na Vercel, projeto <strong>lento-social-club</strong>, abra Settings e Environment Variables. Cole a chave em <strong>RESEND_INBOX_KEY</strong> (Production).
            </Passo>
            <Passo n={3}>Faça um Redeploy e volte aqui.</Passo>
          </ol>
        </>
      )}
      <button type="button" onClick={aoConferir} disabled={conferindo} className={`${buttonClass("primary")} mt-6 w-full sm:w-auto`}>
        <RefreshCw size={15} className={conferindo ? "animate-spin" : undefined} /> {conferindo ? "Conferindo…" : "Já fiz, conferir"}
      </button>
    </div>
  );
}

function Passo({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-neutral-900 text-xs font-semibold text-white">{n}</span>
      <div className="min-w-0 pt-0.5">{children}</div>
    </li>
  );
}
