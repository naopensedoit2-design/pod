"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { useOnReturn } from "@/components/store/use-on-return";
import { paginaDaVolta, VOLTA_NO_AR } from "@/lib/volta-do-pagamento";
import { startPaymentAction, type StartPaymentResult } from "../../actions";

const OFFLINE = "Sem conexão agora. Seu pedido está guardado: tente de novo quando a internet voltar.";
/** O código Pix não saiu: tempo para ler o aviso antes de abrir a InfinitePay no lugar. */
const DETOUR_MS = 2_200;

/** Paga um pedido que já existe, sem criar outro: o Pix da loja aparece na própria página; o cartão abre a InfinitePay. */
export function usePay(token: string, initialError = "") {
  const router = useRouter();
  const [busy, setBusy] = useState<"pix" | "card" | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState(initialError);
  const timers = useRef<number[]>([]);

  const release = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setBusy(null);
    setNote("");
  }, []);
  useOnReturn(release);

  async function pay(kind: "pix" | "card") {
    if (busy) return;
    setBusy(kind);
    setError("");
    let r: StartPaymentResult;
    try {
      r = await startPaymentAction(token, kind);
    } catch {
      release();
      setError(OFFLINE);
      return;
    }
    if (!r.ok) {
      release();
      setError(r.error);
      if (r.paid || r.gone) router.refresh(); // já foi pago ou cancelado: a página mostra a situação
      return;
    }
    const { url, external, pixFailed } = r;
    const sair = () => {
      if (VOLTA_NO_AR) window.history.replaceState(null, "", paginaDaVolta(token)); // quem voltar encontra esta página dizendo que o pedido está guardado
      window.location.href = url;
    };
    if (!external) router.refresh(); // o código está pronto: a própria página mostra
    else if (pixFailed) {
      setNote("O código Pix não saiu agora. Estamos abrindo o pagamento pela InfinitePay, com o mesmo desconto.");
      timers.current.push(window.setTimeout(sair, DETOUR_MS));
    } else sair();
    // a tela não trocou nesse tempo: solta os botões em vez de deixar a pessoa presa
    timers.current.push(window.setTimeout(release, external ? 20_000 : 10_000));
  }

  return { pay, busy, note, error };
}
