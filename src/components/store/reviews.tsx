"use client";

import { useActionState, useState } from "react";
import { Star } from "lucide-react";
import { submitReviewAction } from "@/app/(store)/review-actions";
import { cn } from "@/lib/format";
import type { ProductReviews } from "@/lib/reviews";

export function Stars({ value, size = 14, className }: { value: number; size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${value.toFixed(1).replace(".", ",")} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} strokeWidth={1.5} className={i <= Math.round(value) ? "fill-black text-black" : "text-neutral-300"} />
      ))}
    </span>
  );
}

/** Média + contagem perto do preço (só quando há avaliação aprovada). */
export function RatingSummary({ average, count }: { average: number; count: number }) {
  if (!count) return null;
  return (
    <a href="#avaliacoes" className="mt-3 inline-flex items-center gap-2 text-[13px] text-neutral-700 hover:underline">
      <Stars value={average} />
      <span>
        {average.toFixed(1).replace(".", ",")} · {count} {count === 1 ? "avaliação" : "avaliações"}
      </span>
    </a>
  );
}

const dateFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "short", year: "numeric" });

function ReviewForm({ productId }: { productId: number }) {
  const [state, action, pending] = useActionState(submitReviewAction, null);
  const [rating, setRating] = useState(0);
  const [startedAt] = useState(() => Date.now());
  if (state?.ok) return <p className="mt-4 border p-4 text-[14px]">{state.message}</p>;
  const input = "h-11 w-full border border-neutral-300 px-3 text-[15px] outline-none focus:border-black";
  return (
    <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="t" value={startedAt} />
      <input type="hidden" name="rating" value={rating || ""} />
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label>
          Site <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div>
        <p className="text-[13px] text-neutral-700">Sua nota</p>
        <div className="mt-1 flex gap-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i} estrela${i > 1 ? "s" : ""}`} className="p-1">
              <Star size={26} strokeWidth={1.5} className={i <= rating ? "fill-black text-black" : "text-neutral-300"} />
            </button>
          ))}
        </div>
      </div>
      <input name="name" required maxLength={60} placeholder="Seu nome" className={input} />
      <input name="city" maxLength={60} placeholder="Cidade (opcional)" className={input} />
      <textarea name="body" required minLength={10} maxLength={1000} rows={4} placeholder="O que achou da peça?" className="w-full border border-neutral-300 p-3 text-[15px] outline-none focus:border-black" />
      {state && !state.ok && <p className="text-[13px] text-red-600">{state.message}</p>}
      <button
        disabled={pending || !rating}
        className="font-wide h-[48px] w-full bg-btn text-[14px] tracking-[0.16em] text-btn-ink uppercase transition hover:opacity-90 disabled:opacity-40 sm:w-auto sm:px-10"
      >
        {pending ? "Enviando…" : "Enviar avaliação"}
      </button>
    </form>
  );
}

export function ReviewsSection({ productId, data }: { productId: number; data: ProductReviews }) {
  const [open, setOpen] = useState(false);
  return (
    <section id="avaliacoes" className="mx-auto mt-14 max-w-[900px] scroll-mt-24 px-4 lg:px-0">
      <h2 className="font-wide text-lg font-extrabold tracking-[0.12em] uppercase">Avaliações</h2>
      {data.count > 0 ? (
        <div className="mt-2 flex items-center gap-2 text-[14px]">
          <Stars value={data.average} size={16} />
          <span>
            {data.average.toFixed(1).replace(".", ",")} de 5 · {data.count} {data.count === 1 ? "avaliação" : "avaliações"}
          </span>
        </div>
      ) : (
        <p className="mt-2 text-[14px] text-neutral-600">Ainda sem avaliações. Comprou esta peça? Conte o que achou.</p>
      )}

      {data.items.length > 0 && (
        <ul className="mt-6 divide-y border-y">
          {data.items.map((r) => (
            <li key={r.id} className="py-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Stars value={r.rating} />
                <span className="text-[12px] text-neutral-500">{dateFmt.format(new Date(r.createdAt))}</span>
              </div>
              <p className="mt-2 text-[14px] font-semibold">
                {r.name}
                {r.city && <span className="font-normal text-neutral-500"> · {r.city}</span>}
              </p>
              {r.source === "whatsapp" && <p className="mt-1 text-[12px] text-emerald-700">Compra verificada · WhatsApp</p>}
              {r.source === "pedido" && (
                <p className="mt-1 text-[12px] text-emerald-700">Compra verificada{r.rewarded ? " · ganhou cupom de agradecimento" : ""}</p>
              )}
              <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-line text-neutral-800">{r.body}</p>
              {r.videoUrl && (
                <video
                  src={r.videoUrl}
                  controls
                  muted
                  playsInline
                  preload={r.photoUrl ? "none" : "metadata"}
                  poster={r.photoUrl ?? undefined}
                  aria-label={`Vídeo de ${r.name} vestindo a peça`}
                  className="mt-3 h-64 w-auto max-w-full rounded bg-neutral-100"
                />
              )}
              {r.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.photoUrl} alt={`Foto de ${r.name} vestindo a peça`} loading="lazy" className="mt-3 h-40 w-auto max-w-full rounded object-cover" />
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6">
        {open ? (
          <>
            <h3 className="font-wide text-[13px] font-bold tracking-[0.14em] uppercase">Avaliar este produto</h3>
            <ReviewForm productId={productId} />
          </>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="font-wide h-[48px] w-full border border-black text-[13px] tracking-[0.16em] uppercase transition hover:bg-black hover:text-white sm:w-auto sm:px-10"
          >
            Avaliar este produto
          </button>
        )}
      </div>
    </section>
  );
}
