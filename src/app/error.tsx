"use client";

import { Recuperar } from "@/components/recuperar";

/** Fora da loja (painel e páginas soltas). */
export default function Erro({ retry }: { error: unknown; retry: () => void }) {
  return <Recuperar retry={retry} inicio="/" nomeInicio="Ir para a loja" />;
}
