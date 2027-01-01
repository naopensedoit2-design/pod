"use client";

import { Recuperar } from "@/components/recuperar";

/** Página da loja que não abriu: o cabeçalho, o rodapé e o carrinho continuam no lugar. */
export default function ErroDaLoja({ retry }: { error: unknown; retry: () => void }) {
  return <Recuperar retry={retry} />;
}
