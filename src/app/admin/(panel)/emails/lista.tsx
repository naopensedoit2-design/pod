"use client";

import { CornerUpLeft, Paperclip } from "lucide-react";
import { contraparte, grupoDaData, nomeDe, quando, type Pasta } from "@/lib/caixa-email-texto";
import type { Conversa, SeloPedido as DadosDoSelo } from "@/lib/caixa-email-tipos";
import { cn } from "@/lib/format";
import { chaveRascunho } from "./dados";
import { Avatar, SeloPedido } from "./partes";

type Props = {
  conversas: readonly Conversa[];
  pedidos: Readonly<Record<string, DadosDoSelo>>;
  apelido: string;
  caixaEmail: string;
  pasta: Pasta;
  aberta: string | null;
  rascunhos: ReadonlySet<string>;
  agora: Date;
  enderecoDe: (id: string) => string;
  aoAbrir: (c: Conversa) => void;
};

/** Conversas agrupadas por dia: quem é, sobre o quê, quando, e se tem pedido na loja. */
export function Lista({ conversas, agora, ...resto }: Props) {
  const grupos: { titulo: string; itens: Conversa[] }[] = [];
  for (const c of conversas) {
    const titulo = grupoDaData(c.em, agora);
    const ultimo = grupos.at(-1);
    if (ultimo?.titulo === titulo) ultimo.itens.push(c);
    else grupos.push({ titulo, itens: [c] });
  }
  return grupos.map((g, i) => (
    <section key={`${g.titulo}-${i}`} aria-label={g.titulo}>
      <h2 className="sticky top-14 z-10 border-b border-neutral-100 bg-white/95 px-4 pt-3 pb-1.5 text-[11px] font-semibold tracking-wide text-neutral-500 uppercase backdrop-blur lg:top-0">{g.titulo}</h2>
      <ul>
        {g.itens.map((c) => (
          <Linha key={c.id} conversa={c} agora={agora} {...resto} />
        ))}
      </ul>
    </section>
  ));
}

function Linha({ conversa: c, pedidos, apelido, caixaEmail, pasta, aberta, rascunhos, agora, enderecoDe, aoAbrir }: Omit<Props, "conversas"> & { conversa: Conversa }) {
  const { com, respondida } = contraparte(c, caixaEmail);
  const pedido = Object.hasOwn(pedidos, com.email) ? pedidos[com.email] : null;
  const pessoa = com.nome || !pedido ? com : { ...com, nome: pedido.nome };
  const rascunho = rascunhos.has(chaveRascunho(apelido, c.id));
  const ativa = c.id === aberta;
  return (
    <li>
      <a
        href={enderecoDe(c.id)}
        aria-current={ativa || undefined}
        onClick={(e) => {
          // abrir em outra aba continua funcionando
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          aoAbrir(c);
        }}
        className={cn("flex gap-3 px-4 py-3.5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900", ativa ? "bg-surface" : "hover:bg-neutral-50 active:bg-neutral-100")}
      >
        <span className="relative self-start">
          {!c.lida && <span aria-hidden className="absolute top-1/2 -left-3 size-2 -translate-y-1/2 rounded-full bg-brand" />}
          <Avatar pessoa={pessoa} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-1.5">
            {!c.lida && <span className="sr-only">Não lida.</span>}
            <span className={cn("truncate text-[15px] leading-5", c.lida ? "font-medium text-neutral-700" : "font-semibold text-neutral-900")}>
              {pasta === "sent" && <span className="font-normal text-neutral-500">para </span>}
              {nomeDe(pessoa)}
            </span>
            {c.mensagens > 1 && <span className="shrink-0 text-xs text-neutral-500 tabular-nums">{c.mensagens}</span>}
            <span className={cn("ml-auto shrink-0 pl-2 text-xs tabular-nums", c.lida ? "text-neutral-500" : "font-semibold text-brand")}>{quando(c.em, agora)}</span>
          </span>
          <span className="mt-0.5 flex items-center gap-1.5">
            {respondida && pasta !== "sent" && <CornerUpLeft size={13} aria-label="Você respondeu" className="shrink-0 text-neutral-400" />}
            <span className={cn("truncate text-sm leading-5", c.lida ? "text-neutral-500" : "font-medium text-neutral-800")}>{c.assunto}</span>
            {c.anexo && <Paperclip size={14} aria-label="Tem anexo" className="ml-auto shrink-0 text-neutral-500" />}
          </span>
          {(pedido || rascunho) && (
            <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {pedido && <SeloPedido numero={pedido.numero} status={pedido.status} />}
              {rascunho && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-brand">Rascunho</span>}
            </span>
          )}
        </span>
      </a>
    </li>
  );
}
