"use client";

import useSWR from "swr";
import { CHAVE_CAIXAS } from "@/lib/caixa-email-chaves";
import type { RespostaCaixas } from "@/lib/caixa-email-tipos";
import { ler } from "./dados";

/** Quantos e-mails sem ler, ao lado de "E-mails" no menu. Se a leitura falhar, o menu fica como estava: sem selo e sem erro. */
export function EmailsNavBadge() {
  const { data } = useSWR<RespostaCaixas>(CHAVE_CAIXAS, ler, { refreshInterval: 120_000, shouldRetryOnError: false });
  const n = data?.ok ? data.caixas.reduce((s, c) => s + c.naoLidas, 0) : 0;
  if (!n) return null;
  return (
    <span aria-label={`${n} não lidos`} className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-white tabular-nums">
      {n > 99 ? "99+" : n}
    </span>
  );
}
