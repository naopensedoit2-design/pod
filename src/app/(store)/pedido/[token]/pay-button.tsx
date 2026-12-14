"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ensurePaymentLinkAction } from "../../actions";

const FALHA = "Não conseguimos abrir o pagamento agora. Tente de novo em instantes ou fale com a gente.";
const SEM_REDE = "Sem conexão agora. Seus dados continuam aqui: toque em “Tentar de novo” quando a internet voltar.";

/**
 * "Finalizar pagamento": para o pedido que ficou sem link da InfinitePay (a criação falhou) ou cujo link venceu. O toque pede
 * o link ao servidor (ele refaz na hora, sem criar pedido novo) e leva à InfinitePay. Se falhar, diz o que houve e deixa tentar de novo.
 */
export function FinalizarPagamento({ token, whatsappHref, falhou = false }: { token: string; whatsappHref: string | null; falhou?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [saindo, setSaindo] = useState(false);
  const [erro, setErro] = useState(falhou ? FALHA : "");
  const busy = pending || saindo;

  function abrir() {
    setErro("");
    start(async () => {
      try {
        const r = await ensurePaymentLinkAction(token);
        if (r.ok) {
          setSaindo(true); // a página está saindo: nada de segundo toque
          window.location.href = r.url;
          return;
        }
        setErro(r.error);
        if (r.paid) router.refresh(); // já foi pago: a página mostra o pedido pago
      } catch {
        setErro(SEM_REDE);
      }
    });
  }

  return (
    <div>
      <button
        type="button"
        onClick={abrir}
        disabled={busy}
        className="font-wide inline-flex h-12 items-center bg-btn px-8 text-xs font-bold tracking-[0.2em] text-btn-ink uppercase disabled:opacity-60"
      >
        {busy ? "Abrindo pagamento…" : erro ? "Tentar de novo" : "Finalizar pagamento"}
      </button>
      {erro && (
        <div role="alert" className="mt-3 border-l-4 border-red-700 bg-red-50 px-3 py-3 text-sm leading-snug text-red-900">
          <p>{erro}</p>
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex h-11 items-center border border-neutral-900 bg-white px-4 text-sm font-semibold text-neutral-900"
            >
              Chamar no WhatsApp
            </a>
          )}
        </div>
      )}
    </div>
  );
}
