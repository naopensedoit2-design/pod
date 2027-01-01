"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HoraDoAparelho } from "@/components/store/hora-do-aparelho";
import { Picole } from "@/components/store/picole";
import { copyText } from "@/lib/copy-text";
import { cn } from "@/lib/format";
import type { PixView } from "@/lib/pix-view";
import { PayMessages } from "./pay-button";
import { usePay } from "./use-pay";

const MIN = 60_000;
/** De quanto em quanto tempo a página pergunta "já caiu?": quem acabou de chegar, ou de voltar do banco, espera menos. */
const askEvery = (sinceMs: number, generating: boolean) => (generating ? 1_500 : sinceMs < MIN ? 3_000 : sinceMs < 10 * MIN ? 5_000 : 15_000);

/**
 * Pergunta a situação do Pix (/api/pedido/<token>/pix) e, quando ela muda, atualiza a página. Com a tela escondida (a pessoa
 * está no app do banco) não pergunta nada; na volta, confere na hora.
 */
function useWatchPix(token: string, state: PixView["state"]) {
  const router = useRouter();
  useEffect(() => {
    let since = Date.now();
    let timer = 0;
    let done = false;
    async function ask() {
      window.clearTimeout(timer);
      if (document.visibilityState === "visible") {
        try {
          const res = await fetch(`/api/pedido/${token}/pix`, { cache: "no-store" });
          const now = res.ok ? ((await res.json()) as { state?: string }).state : state;
          if (done) return;
          if (now && now !== state) router.refresh();
        } catch {
          // sem rede agora: pergunta de novo na próxima
        }
      }
      if (done) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(ask, askEvery(Date.now() - since, state === "generating"));
    }
    const onBack = () => {
      if (document.visibilityState !== "visible") return;
      since = Date.now();
      void ask();
    };
    timer = window.setTimeout(ask, askEvery(0, state === "generating"));
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("pageshow", onBack);
    return () => {
      done = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("pageshow", onBack);
    };
  }, [token, state, router]);
}

/**
 * O Pix do pedido, na própria loja: copiar o código (é o que se usa no celular), o QR code para quem paga de outro aparelho,
 * e a página que se atualiza sozinha quando o pagamento cai. O cartão continua a um toque.
 */
export function PixPanel({
  token,
  pix,
  amount,
  offNote,
  validUntil,
  card,
  whatsappHref,
  pressa,
  derreteu,
}: {
  token: string;
  pix: Pick<PixView, "state" | "code" | "qr">;
  /** "R$ 134,95" */
  amount: string;
  /** "10% OFF no Pix", quando o Pix tem desconto. */
  offNote: string | null;
  /** "27/12 às 17:32" */
  validUntil: string | null;
  /** Valor no cartão. */
  card: string;
  whatsappHref: string | null;
  /** Desconto com pressa no pedido: "R$ 18" e até quando (ms). */
  pressa?: { valor: string; ate: number } | null;
  /** "R$ 18" que já derreteram: o valor desta tela é maior que o do e-mail, e a pessoa precisa saber por quê. */
  derreteu?: string | null;
}) {
  const { code, qr, state } = pix;
  const [copy, setCopy] = useState<"idle" | "copied" | "blocked">("idle");
  const { pay, busy, note, error } = usePay(token);
  useWatchPix(token, state);

  async function onCopy() {
    if (code) setCopy((await copyText(code)) ? "copied" : "blocked");
  }

  return (
    <section aria-label="Pagamento com Pix" className="mt-5 md:grid md:grid-cols-[1fr_240px] md:items-start md:gap-10">
      <div className="max-w-md">
        {pressa && (
          <div className="mb-2 flex items-center gap-3 bg-[#d9f0ff] py-1.5 pr-4 pl-3 text-black">
            <Picole p={0.7} gelo className="h-[74px] w-[52px] shrink-0" />
            <p className="text-[14px] leading-snug">
              <strong className="font-display block text-[19px] leading-tight font-black tracking-tight">Congelou! {pressa.valor} garantidos.</strong>
              Pague até <HoraDoAparelho t={pressa.ate} />. Depois, o preço volta ao normal.
            </p>
          </div>
        )}
        {derreteu && <p className="mb-2 text-[14px] leading-snug text-neutral-700">O desconto de {derreteu} derreteu, e o pedido segue pelo preço normal.</p>}
        <p className="flex items-baseline justify-between gap-3 border-2 border-emerald-600 bg-emerald-50 px-4 py-2.5 text-emerald-950">
          <span className="text-[15px] font-semibold">
            Total no Pix
            {offNote && <span className="block text-[13px] font-normal">{offNote}</span>}
          </span>
          <strong className="text-[26px] leading-tight font-extrabold tabular-nums">{amount}</strong>
        </p>

        {code ? (
          <>
            <button
              type="button"
              onClick={() => void onCopy()}
              className={cn(
                "font-wide mt-3 flex min-h-14 w-full items-center justify-center px-3 text-[15px] font-bold tracking-[0.1em] uppercase transition-colors",
                copy === "copied" ? "bg-emerald-700 text-white" : "bg-btn text-btn-ink",
              )}
            >
              {copy === "copied" ? "Código copiado ✓" : "Copiar código Pix"}
            </button>
            {/* O código à vista: prova do que foi copiado e saída para quem o navegador não deixa copiar. */}
            <p
              className={cn(
                "mt-2 border border-neutral-300 bg-neutral-50 px-3 py-2 font-mono text-[13px] text-neutral-700 select-all",
                copy === "blocked" ? "break-all" : "truncate",
              )}
            >
              {code}
            </p>
            <p role="status" className={cn("text-[15px] leading-snug", copy === "idle" ? "sr-only" : "mt-2 font-semibold")}>
              {copy === "copied" ? "Agora é só abrir o app do seu banco e colar." : copy === "blocked" ? "Seu navegador não deixou copiar: toque e segure no código acima e escolha “Copiar”." : ""}
            </p>
            <ol className="mt-4 space-y-2 text-[15px] leading-snug">
              {["Copie o código acima.", "No app do seu banco, abra o Pix e escolha “Copia e cola”.", "Cole o código e confirme."].map((t, i) => (
                <li key={t} className="flex items-start gap-2.5">
                  <span
                    aria-hidden
                    className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white", i === 0 && copy === "copied" ? "bg-emerald-700" : "bg-black")}
                  >
                    {i === 0 && copy === "copied" ? "✓" : i + 1}
                  </span>
                  <span className="pt-0.5">{t}</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p role="status" className="mt-4 flex items-center gap-2.5 text-[15px]">
            <Waiting /> Gerando o seu código Pix…
          </p>
        )}

        {code && (
          <div className="mt-4 flex items-start gap-2.5 border-t border-neutral-200 pt-4 text-[15px] leading-snug">
            <span className="mt-1.5">
              <Waiting />
            </span>
            <p>
              <strong>Aguardando o pagamento.</strong> Pode voltar para cá depois de pagar: a confirmação aparece sozinha, em segundos.
              {validUntil && <span className="block text-[14px] text-neutral-600">O código vale até {validUntil}.</span>}
            </p>
          </div>
        )}
      </div>

      {code && qr && (
        <figure className="mx-auto mt-6 w-full max-w-[240px] text-center md:mt-0">
          <svg viewBox={`-3 -3 ${qr.size + 6} ${qr.size + 6}`} role="img" aria-label="QR code do Pix" shapeRendering="crispEdges" className="w-full border border-neutral-300 bg-white">
            <path d={qr.d} fill="#000" />
          </svg>
          <figcaption className="mt-2 text-[14px] leading-snug text-neutral-600">Vai pagar de outro celular? Aponte a câmera do app do banco para o QR code.</figcaption>
        </figure>
      )}

      <div className="mt-5 max-w-md md:col-span-2">
        <button
          type="button"
          onClick={() => void pay("card")}
          disabled={busy != null}
          className="flex min-h-12 w-full items-center justify-center border border-neutral-400 bg-white px-3 text-[15px] font-semibold text-neutral-900 disabled:opacity-60"
        >
          {busy === "card" ? "Abrindo pagamento…" : `Prefiro cartão ou Apple Pay · ${card}`}
        </button>
        <PayMessages note={note} error={error} whatsappHref={whatsappHref} />
      </div>
    </section>
  );
}

function Waiting() {
  return (
    <span aria-hidden className="relative flex h-2.5 w-2.5">
      <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" />
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-600" />
    </span>
  );
}
