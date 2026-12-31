"use client";

import { useActionState, useState } from "react";
import { buttonClass, inputClass } from "@/components/admin/ui";
import { confirmCodeAction, loginAction, type LoginState } from "./actions";

/** Senha e, no primeiro acesso de cada aparelho, o código de 6 números que chega no e-mail do dono. */
export function LoginForm() {
  const [state, action, pending] = useActionState(
    async (prev: LoginState, fd: FormData): Promise<LoginState> => (fd.has("code") ? confirmCodeAction(prev, fd) : loginAction(prev, fd)),
    null,
  );
  const [email, setEmail] = useState("");

  if (state?.destino) {
    return (
      <form action={action} key="codigo" className="mt-5 space-y-4">
        <p className="text-sm text-neutral-700">
          Aparelho novo. Mandamos um código de 6 números para <strong className="break-all">{state.destino}</strong>.
        </p>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-neutral-700">Código</span>
          <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus className={`${inputClass} text-center text-xl tracking-[0.3em]`} />
        </label>
        {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        <button disabled={pending} className={buttonClass("primary") + " w-full"}>
          {pending ? "Conferindo…" : "Confirmar e entrar"}
        </button>
        <p className="text-xs text-neutral-500">Vale por 10 minutos. Olhe também em Spam e Promoções. Este aparelho fica liberado por 90 dias.</p>
      </form>
    );
  }
  return (
    <form action={action} key="senha" className="mt-5 space-y-4">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-neutral-700">E-mail</span>
        <input name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-neutral-700">Senha</span>
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </label>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      <button disabled={pending} className={buttonClass("primary") + " w-full"}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
