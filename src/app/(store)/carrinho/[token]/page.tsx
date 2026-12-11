import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { leadCart } from "@/lib/checkout-leads";
import { RestoreCart } from "./restore-cart";

export const metadata: Metadata = { title: "Sua seleção", robots: { index: false } };

function Waiting() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="font-wide text-sm font-bold tracking-[0.16em] uppercase">Separando sua seleção…</p>
    </div>
  );
}

/** Link do e-mail de checkout abandonado (src/lib/checkout-leads.ts): refaz o carrinho com o preço de agora e abre o checkout. */
async function RestoreContent({ params }: { params: PageProps<"/carrinho/[token]">["params"] }) {
  const { token } = await params;
  const cart = await leadCart(token);
  if (!cart?.lines.length) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="font-wide text-xl font-extrabold tracking-[0.12em] uppercase">{cart ? "Essas peças saíram da loja" : "Link expirado"}</h1>
        <p className="mt-3 text-sm text-neutral-600">
          {cart ? "As peças da sua seleção não estão mais à venda. Dá uma olhada no que chegou." : "Não encontramos essa seleção, mas a loja continua aqui."}
        </p>
        <Link href="/produtos" className="font-wide mt-6 inline-flex h-12 items-center bg-btn px-8 text-xs font-bold tracking-[0.2em] text-btn-ink uppercase">
          Ver produtos
        </Link>
      </div>
    );
  }
  return <RestoreCart lines={cart.lines} email={cart.email} />;
}

export default function RestoreCartPage(props: PageProps<"/carrinho/[token]">) {
  return (
    <Suspense fallback={<Waiting />}>
      <RestoreContent params={props.params} />
    </Suspense>
  );
}
