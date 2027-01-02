"use client";

import { usePay } from "./use-pay";

const FALHA = "Não conseguimos abrir o pagamento agora. Tente de novo em instantes ou fale com a gente.";

/**
 * Botões de pagar da página do pedido que ainda não foi pago. Com o Pix na loja (`pix`): "Pagar com Pix" (o código aparece
 * aqui mesmo) e "Pagar com cartão". Sem ele: "Finalizar pagamento", para o pedido sem link da InfinitePay ou com o link
 * vencido (o servidor refaz na hora, sem criar pedido novo). Se falhar, diz o que houve e deixa tentar de novo.
 */
export function PagarPedido({
  token,
  pix,
  card,
  whatsappHref,
  falhou = false,
  voltou = false,
}: {
  token: string;
  /** Valor no Pix ("R$ 134,95"), quando o Pix é pago na loja. */
  pix?: string;
  /** Valor no cartão; só com `pix`. */
  card?: string;
  whatsappHref: string | null;
  falhou?: boolean;
  /** Voltou da página de pagamento sem pagar: o botão do cartão diz "de novo". */
  voltou?: boolean;
}) {
  const { pay, busy, note, error } = usePay(token, falhou ? FALHA : "");
  return (
    <div className="max-w-md">
      {pix ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => void pay("pix")}
            disabled={busy != null}
            className="font-wide flex min-h-14 w-full items-center justify-center bg-btn px-3 text-[14px] font-bold tracking-[0.08em] text-btn-ink uppercase disabled:opacity-60"
          >
            {busy === "pix" ? "Gerando o código Pix…" : `Pagar com Pix · ${pix}`}
          </button>
          <button
            type="button"
            onClick={() => void pay("card")}
            disabled={busy != null}
            className="flex min-h-14 w-full items-center justify-center border-2 border-neutral-900 bg-white px-3 text-[15px] font-semibold text-neutral-900 disabled:opacity-60"
          >
            {busy === "card" ? "Abrindo pagamento…" : `${voltou ? "Tentar o cartão de novo" : "Cartão ou Apple Pay"} · ${card}`}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void pay("card")}
          disabled={busy != null}
          className="font-wide inline-flex h-12 items-center bg-btn px-8 text-xs font-bold tracking-[0.2em] text-btn-ink uppercase disabled:opacity-60"
        >
          {busy ? "Abrindo pagamento…" : error || voltou ? "Tentar de novo" : "Finalizar pagamento"}
        </button>
      )}
      <PayMessages note={note} error={error} whatsappHref={whatsappHref} />
    </div>
  );
}

/** Aviso de troca para a InfinitePay e falha ao abrir o pagamento, com o WhatsApp da loja. */
export function PayMessages({ note, error, whatsappHref }: { note: string; error: string; whatsappHref: string | null }) {
  return (
    <>
      {note && (
        <p role="status" className="mt-3 border-l-4 border-sky-700 bg-sky-50 px-3 py-3 text-[15px] leading-snug text-sky-950">
          {note}
        </p>
      )}
      {error && (
        <div role="alert" className="mt-3 border-l-4 border-red-700 bg-red-50 px-3 py-3 text-[15px] leading-snug text-red-900">
          <p>{error}</p>
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex h-11 items-center border border-neutral-900 bg-white px-4 text-[15px] font-semibold text-neutral-900"
            >
              Chamar no WhatsApp
            </a>
          )}
        </div>
      )}
    </>
  );
}
