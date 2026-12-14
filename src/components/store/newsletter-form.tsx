"use client";

import { useActionState } from "react";
import { subscribeAction } from "@/app/(store)/actions";
import { cn } from "@/lib/format";
import { track } from "./tracking";

export function NewsletterForm({
  source = "newsletter",
  dark = false,
  cta = "Entrar",
  stack = false,
  onDone,
}: {
  /** Abaixo de 480px, campo e botão empilhados (largura total cada). */
  stack?: boolean;
  source?: string;
  dark?: boolean;
  cta?: string;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState(async (prev: unknown, fd: FormData) => {
    const res = await subscribeAction(prev, fd);
    if (res.ok) {
      track("Lead");
      onDone?.();
    }
    return res;
  }, null);

  if (state?.ok) {
    return (
      <div className={cn("animate-fade-in border-2 px-5 py-4 text-sm", dark ? "border-cream text-cream" : "border-black")}>
        <p>Bem-vindo ao clube!{state.coupon ? " Seu cupom de primeira compra:" : ""}</p>
        {state.coupon && (
          <p className={cn("font-wide mt-3 inline-block border-2 border-dashed px-4 py-2 text-lg font-extrabold tracking-[0.2em]", dark ? "border-cream" : "border-brand text-brand")}>
            {state.coupon}
          </p>
        )}
        {state.coupon && <p className={cn("mt-2 text-xs", dark ? "text-cream/70" : "text-neutral-500")}>Também mandamos por e-mail.</p>}
      </div>
    );
  }
  return (
    <form action={action} className="w-full">
      <input type="hidden" name="source" value={source} />
      <div className={cn("flex border-2", stack && "flex-col min-[480px]:flex-row", dark ? "border-cream" : "border-black")}>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          enterKeyHint="send"
          placeholder="seu@email.com"
          aria-label="Seu e-mail"
          className={cn(
            // text-base (16 px): abaixo disso o iPhone dá zoom ao tocar. w-0 + flex-1: o campo encolhe com a linha em vez de
            // empurrar a página para além da tela em celulares de 360 a 375 px (no empilhado, abaixo de 480 px, ele ocupa a linha).
            "min-w-0 flex-1 bg-transparent px-4 py-3 text-base outline-none",
            stack ? "w-full min-[480px]:w-0" : "w-0",
            dark ? "text-cream placeholder:text-cream/60" : "placeholder:text-neutral-400",
          )}
        />
        <button
          type="submit"
          disabled={pending}
          className={cn(
            stack && "py-3.5 min-[480px]:py-0",
            "font-wide shrink-0 px-5 text-[11px] font-bold tracking-[0.2em] uppercase transition disabled:opacity-60",
            dark ? "bg-cream text-black" : "bg-black text-white",
          )}
        >
          {pending ? "..." : cta}
        </button>
      </div>
      <label className={cn("mt-3 flex items-start gap-2 text-xs", dark ? "text-cream/80" : "text-neutral-600")}>
        <input type="checkbox" name="consent" required defaultChecked className="mt-0.5 accent-current" />
        Quero receber novidades da LENTO
      </label>
      {state && !state.ok && <p className="mt-2 text-xs text-red-500">{state.message}</p>}
    </form>
  );
}
