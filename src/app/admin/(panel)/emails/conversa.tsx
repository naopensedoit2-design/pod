"use client";

import {
  Archive,
  ArrowLeft,
  ChevronRight,
  Download,
  FileArchive,
  FileText,
  Forward,
  Inbox,
  Mail,
  OctagonAlert,
  ReplyAll,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useEffectEvent, useState } from "react";
import useSWR from "swr";
import { chaveConversa, chaveRemetente, enderecoDoAnexo, type Escrever } from "@/lib/caixa-email-chaves";
import {
  clienteDaConversa,
  ehImagem,
  juntarTexto,
  nomeDe,
  PASTAS,
  quando,
  quandoCompleto,
  resumoDaMensagem,
  tamanhoLegivel,
  tipoDeRemetente,
  todosDaMensagem,
  type Pasta,
} from "@/lib/caixa-email-texto";
import type { Anexo, Caixa, Cliente, Conversa, Mensagem, PedidoCliente, RespostaConversa, RespostaRemetente } from "@/lib/caixa-email-tipos";
import { cn, formatBRL } from "@/lib/format";
import { Compor, type Atalho, type Modo } from "./compor";
import { Corpo } from "./corpo";
import { chaveRascunho, guardarRascunho, ler, SEM_RASCUNHO, useAgora, useRascunho } from "./dados";
import { Menu, type ItemMenu } from "./menu";
import { ErroDeLeitura } from "./avisos";
import { Avatar, BotaoIcone, SeloPedido } from "./partes";

/** O que basta saber de uma conversa para movê-la ou marcá-la. */
export type Alvo = Pick<Conversa, "id" | "em" | "pasta" | "lida">;

type Props = {
  apelido: string;
  caixa: Caixa;
  id: string;
  /** O que a lista já sabe: o assunto aparece na hora, antes das mensagens. */
  previa: Conversa | null;
  escrevendo: Escrever | null;
  aoEscrever: (e: Escrever) => void;
  aoPararDeEscrever: () => void;
  aoFechar: () => void;
  aoMover: (c: Alvo, para: Pasta) => void;
  aoMarcar: (c: Alvo, lida: boolean) => void;
  aoEnviar: (aviso: string) => void;
  aoAjustar: () => void;
};

export function ConversaAberta({ apelido, caixa, id, previa, escrevendo, aoEscrever, aoPararDeEscrever, aoFechar, aoMover, aoMarcar, aoEnviar, aoAjustar }: Props) {
  const { data, error, mutate } = useSWR<RespostaConversa>(chaveConversa(apelido, id), ler, { refreshInterval: 60_000 });
  const [recolhidas, setRecolhidas] = useState<ReadonlySet<string> | null>(null);
  const chave = chaveRascunho(apelido, id);
  const rascunho = useRascunho(chave);
  const agora = useAgora();

  const mensagens = data?.ok ? data.mensagens : [];
  // Abre a última e as não lidas; o que chegar depois também aparece aberto
  if (recolhidas === null && mensagens.length) setRecolhidas(new Set(mensagens.slice(0, -1).filter((m) => m.minha || m.lida).map((m) => m.id)));

  const ultima = mensagens.at(-1);
  const alvo: Alvo | null = data?.ok && ultima ? { id, em: ultima.em, pasta: data.pasta, lida: true } : previa;
  const temNova = mensagens.some((m) => !m.minha && !m.lida);
  const marcarLida = useEffectEvent(() => {
    if (alvo) aoMarcar({ ...alvo, lida: false }, true);
  });
  useEffect(() => {
    if (temNova) marcarLida();
  }, [temNova, mensagens.length]);

  // A resposta vai para quem escreveu por último; numa conversa só de enviadas, para o mesmo destinatário
  const recebida = [...mensagens].reverse().find((m) => !m.minha);
  const responderA = recebida ?? ultima;
  const pessoa = data?.ok ? clienteDaConversa(mensagens) : null;
  const pasta = data?.ok ? data.pasta : (previa?.pasta ?? "inbox");
  const fora = pasta === "spam" || pasta === "trash";
  const atalhos = data?.ok ? atalhosDoCliente(data.cliente) : [];
  const modo: Modo | null =
    !responderA || !escrevendo || escrevendo === "nova"
      ? null
      : escrevendo === "encaminhar"
        ? { tipo: "encaminhar", conversa: id, mensagem: responderA }
        : { tipo: "responder", conversa: id, mensagem: responderA, todos: escrevendo === "todos" };

  function responderCom(texto: string) {
    if (!responderA) return;
    guardarRascunho(chave, { ...(rascunho ?? SEM_RASCUNHO), texto: juntarTexto(rascunho?.texto ?? "", texto) });
    aoEscrever("responder");
  }

  return (
    <section aria-label="Conversa" className="fixed inset-0 z-40 flex min-w-0 flex-col bg-white lg:left-60 xl:static xl:z-auto xl:flex-1">
      <header className="flex h-14 shrink-0 items-center gap-0.5 border-b border-neutral-200 px-2 xl:h-[53px] xl:px-4">
        <BotaoIcone icone={ArrowLeft} nome="Voltar para a lista" onClick={aoFechar} className="xl:hidden" />
        <p className="min-w-0 flex-1 truncate px-1 text-[13px] text-neutral-500 xl:px-2">
          {caixa.rotulo} · {PASTAS.find((p) => p.id === pasta)?.rotulo}
        </p>
        {alvo && <Acoes alvo={alvo} pasta={pasta} aoMover={aoMover} aoMarcar={aoMarcar} />}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-3xl">
          <h2 className="px-4 pt-5 pb-4 text-xl leading-snug font-semibold tracking-tight break-words text-neutral-900 xl:px-6 xl:pt-6">
            {data?.ok ? data.assunto : (previa?.assunto ?? " ")}
          </h2>

          {data && !data.ok ? (
            <div className="px-4 pb-8 xl:px-6">
              <ErroDeLeitura falha={data} aoTentar={() => void mutate()} />
            </div>
          ) : error && !data ? (
            <div className="px-4 pb-8 xl:px-6">
              <ErroDeLeitura aoTentar={() => void mutate()} />
            </div>
          ) : !data ? (
            <CarregandoMensagem />
          ) : (
            <>
              {recebida && <AvisoDeGolpe mensagem={recebida} />}
              {data.cliente && <Ficha cliente={data.cliente} agora={agora} aoMandar={fora ? null : responderCom} />}
              {data.cortada && <p className="px-4 pb-3 text-xs text-neutral-500 xl:px-6">Conversa muito longa: aqui estão as 100 primeiras mensagens. As outras ficam em resend.com/inboxes.</p>}
              <ol className="divide-y divide-neutral-100 border-t border-neutral-100">
                {mensagens.map((m) => (
                  <li key={m.id}>
                    <Item
                      mensagem={m}
                      agora={agora}
                      recolhida={recolhidas?.has(m.id) ?? false}
                      aoAlternar={
                        mensagens.length > 1
                          ? () =>
                              setRecolhidas((r) => {
                                const n = new Set(r);
                                if (!n.delete(m.id)) n.add(m.id);
                                return n;
                              })
                          : null
                      }
                    />
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>

      {responderA &&
        !fora &&
        (modo ? (
          <Compor
            key={escrevendo}
            modo={modo}
            caixa={caixa}
            chave={modo.tipo === "encaminhar" ? `${chave}:encaminhar` : chave}
            atalhos={modo.tipo === "responder" ? atalhos : []}
            aoFechar={aoPararDeEscrever}
            aoAjustar={aoAjustar}
            aoEnviar={(aviso) => {
              aoPararDeEscrever();
              aoEnviar(aviso);
              void mutate();
              // a Resend pode levar um instante para listar a mensagem que acabou de sair
              window.setTimeout(() => void mutate(), 2_500);
            }}
          />
        ) : (
          <BarraDeResposta
            mensagem={responderA}
            paraQuem={recebida ? nomeDe(responderA.responderPara[0] ?? responderA.de) : pessoa ? nomeDe(pessoa) : ""}
            caixa={caixa}
            rascunho={rascunho?.texto.trim() ?? ""}
            aoResponder={(todos) => aoEscrever(todos ? "todos" : "responder")}
            aoEncaminhar={() => aoEscrever("encaminhar")}
          />
        ))}
    </section>
  );
}

function Acoes({ alvo, pasta, aoMover, aoMarcar }: { alvo: Alvo; pasta: Pasta; aoMover: Props["aoMover"]; aoMarcar: Props["aoMarcar"] }) {
  const mover = (para: Pasta) => aoMover({ ...alvo, pasta }, para);
  const menu: ItemMenu[] = [];
  if (pasta === "inbox" || pasta === "archive") {
    menu.push({ nome: "Marcar como não lida", icone: Mail, aoEscolher: () => aoMarcar({ ...alvo, pasta }, false) });
    menu.push({ nome: "É spam", icone: ShieldAlert, perigo: true, aoEscolher: () => mover("spam") });
  }
  return (
    <>
      {(pasta === "inbox" || pasta === "sent") && <BotaoIcone icone={Archive} nome="Arquivar" onClick={() => mover("archive")} />}
      {pasta === "archive" && <BotaoIcone icone={Inbox} nome="Voltar para a Entrada" onClick={() => mover("inbox")} />}
      {pasta === "spam" && <BotaoIcone icone={Inbox} nome="Não é spam" texto onClick={() => mover("inbox")} />}
      {pasta === "trash" ? <BotaoIcone icone={Inbox} nome="Tirar da lixeira" texto onClick={() => mover("inbox")} /> : <BotaoIcone icone={Trash2} nome="Mandar para a lixeira" onClick={() => mover("trash")} />}
      <Menu itens={menu} />
    </>
  );
}

/** Só pergunta à Resend sobre a última mensagem recebida; o resultado não muda, então nunca repete. */
function AvisoDeGolpe({ mensagem }: { mensagem: Mensagem }) {
  const { data } = useSWR<RespostaRemetente>(chaveRemetente(mensagem.id), ler, { revalidateIfStale: false, revalidateOnFocus: false, revalidateOnReconnect: false });
  if (!data?.ok || data.confianca !== "suspeito") return null;
  return (
    <div role="alert" className="mx-4 mb-4 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 xl:mx-6">
      <OctagonAlert size={20} className="mt-0.5 shrink-0 text-red-600" />
      <p>
        <strong className="font-semibold">Cuidado, parece golpe.</strong> Este e-mail não veio de verdade de {mensagem.de.email.split("@")[1] || "quem diz ser"}. Não toque nos links e não passe senha nem código.
      </p>
    </div>
  );
}

function atalhosDoCliente(c: Cliente | null): Atalho[] {
  if (!c) return [];
  const pedidos = c.pedidos.flatMap((p) => (p.colar ? [{ rotulo: `${p.colar.rotulo} #${p.numero}`, texto: p.colar.texto }] : []));
  return [...pedidos.slice(0, 3), ...(c.carrinho ? [c.carrinho.colar] : [])];
}

/** Quem escreveu, pelos olhos da loja: pedidos, carrinho parado e o link certo para mandar. */
function Ficha({ cliente, agora, aoMandar }: { cliente: Cliente; agora: Date; aoMandar: ((texto: string) => void) | null }) {
  const [primeiro, ...outros] = cliente.pedidos;
  return (
    <section aria-label="Pedidos de quem escreveu" className="mx-4 mb-5 overflow-hidden rounded-xl bg-surface xl:mx-6">
      {primeiro && <LinhaPedido pedido={primeiro} aoMandar={aoMandar} />}
      {cliente.carrinho && (
        <div className={cn("px-4 py-3", primeiro && "border-t border-black/5")}>
          <p className="flex items-start gap-2 text-sm text-neutral-800">
            <ShoppingCart size={16} className="mt-0.5 shrink-0 text-neutral-500" />
            <span className="min-w-0">
              <span className="font-medium">Carrinho parado</span> <span className="text-neutral-500">({quando(cliente.carrinho.em, agora)})</span>
              <span className="block truncate text-neutral-600">{cliente.carrinho.itens}</span>
            </span>
          </p>
          {aoMandar && <Mandar rotulo={cliente.carrinho.colar.rotulo} onClick={() => aoMandar(cliente.carrinho!.colar.texto)} />}
        </div>
      )}
      {outros.length > 0 && (
        <details className="border-t border-black/5">
          <summary className="cursor-pointer px-4 py-2.5 text-[13px] font-medium text-neutral-700">{outros.length === 1 ? "Mais 1 pedido" : `Mais ${outros.length} pedidos`}</summary>
          {outros.map((p) => (
            <LinhaPedido key={p.id} pedido={p} aoMandar={aoMandar} />
          ))}
        </details>
      )}
    </section>
  );
}

function LinhaPedido({ pedido: p, aoMandar }: { pedido: PedidoCliente; aoMandar: ((texto: string) => void) | null }) {
  return (
    <div className="px-4 py-3">
      <Link href={`/admin/pedidos/${p.id}`} className="group block">
        <span className="flex items-center gap-2">
          <ShoppingBag size={16} className="shrink-0 text-neutral-500" />
          <SeloPedido numero={p.numero} status={p.status} />
          <ChevronRight size={16} className="ml-auto shrink-0 text-neutral-400 transition group-hover:translate-x-0.5" />
        </span>
        <span className="mt-2 block truncate text-sm text-neutral-600">
          <span className="font-semibold text-neutral-900 tabular-nums">{formatBRL(p.valorCents)}</span> · {p.itens}
        </span>
      </Link>
      {p.colar && aoMandar && <Mandar rotulo={p.colar.rotulo} onClick={() => aoMandar(p.colar!.texto)} />}
    </div>
  );
}

function Mandar({ rotulo, onClick }: { rotulo: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-2.5 inline-flex h-9 items-center rounded-full bg-neutral-900 px-4 text-xs font-semibold text-white transition hover:bg-neutral-700">
      Mandar {rotulo.toLowerCase()}
    </button>
  );
}

function Item({ mensagem: m, agora, recolhida, aoAlternar }: { mensagem: Mensagem; agora: Date; recolhida: boolean; aoAlternar: (() => void) | null }) {
  const nome = m.minha ? "Você" : nomeDe(m.de);
  if (recolhida)
    return (
      <button type="button" onClick={aoAlternar ?? undefined} aria-expanded={false} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-neutral-50 xl:px-6">
        <Avatar pessoa={m.de} pequeno />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-sm font-medium text-neutral-800">{nome}</span>
            <span className="ml-auto shrink-0 text-xs text-neutral-500">{quando(m.em, agora)}</span>
          </span>
          <span className="block truncate text-sm text-neutral-500">{resumoDaMensagem(m) || (m.anexos.length ? "Anexo" : "Mensagem sem texto")}</span>
        </span>
      </button>
    );

  const cabeca = (
    <>
      <Avatar pessoa={m.de} pequeno />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-sm font-semibold text-neutral-900">{nome}</span>
          <span className="ml-auto shrink-0 text-xs text-neutral-500">{quandoCompleto(m.em, agora)}</span>
        </span>
        <span className="block truncate text-xs text-neutral-500">{m.minha ? `para ${m.para.map((p) => p.nome || p.email).join(", ")}` : m.de.email}</span>
      </span>
    </>
  );
  return (
    <article className="px-4 py-4 xl:px-6 xl:py-5">
      {aoAlternar ? (
        <button type="button" onClick={aoAlternar} aria-expanded className="mb-3.5 flex w-full items-center gap-3 text-left">
          {cabeca}
        </button>
      ) : (
        <div className="mb-3.5 flex items-center gap-3">{cabeca}</div>
      )}
      {m.cc.length > 0 && <p className="-mt-2 mb-3 truncate text-xs text-neutral-500">Com cópia para {m.cc.map((p) => p.nome || p.email).join(", ")}</p>}
      <Corpo mensagem={m} />
      {m.fotoGrande && <p className="mt-3 text-xs text-neutral-500">Uma foto do texto é grande demais para aparecer aqui. Ela está nos anexos.</p>}
      {m.anexos.length > 0 && (
        <ul aria-label="Anexos" className="mt-4 flex flex-wrap gap-2.5">
          {m.anexos.map((a) => (
            <li key={a.id} className="max-w-full">
              <Arquivo anexo={a} endereco={enderecoDoAnexo(m.id, a.id, m.minha)} />
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

const PREVIA_ATE = 6_000_000;

function Arquivo({ anexo: a, endereco }: { anexo: Anexo; endereco: string }) {
  const [semFoto, setSemFoto] = useState(!ehImagem(a.nome) || (a.tamanho ?? 0) > PREVIA_ATE);
  const Icone = /\.(zip|rar|7z)$/i.test(a.nome) ? FileArchive : FileText;
  if (!semFoto)
    return (
      <a href={endereco} target="_blank" rel="noopener noreferrer" title={`Abrir ${a.nome}`} className="block overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
        {/* eslint-disable-next-line @next/next/no-img-element -- anexo do cliente, em endereço temporário da Resend */}
        <img src={endereco} alt={a.nome} loading="lazy" referrerPolicy="no-referrer" onError={() => setSemFoto(true)} className="h-40 w-32 object-cover transition hover:opacity-90" />
      </a>
    );
  return (
    <a
      href={endereco}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-14 max-w-full items-center gap-3 rounded-xl border border-neutral-200 pr-4 pl-3 text-sm transition hover:border-neutral-300 hover:bg-neutral-50"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-600">
        <Icone size={18} strokeWidth={1.8} />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium text-neutral-900">{a.nome}</span>
        <span className="block text-xs text-neutral-500">{tamanhoLegivel(a.tamanho) || "Arquivo"}</span>
      </span>
      <Download size={16} className="ml-1 shrink-0 text-neutral-500" />
    </a>
  );
}

function BarraDeResposta({
  mensagem,
  paraQuem,
  caixa,
  rascunho,
  aoResponder,
  aoEncaminhar,
}: {
  mensagem: Mensagem;
  paraQuem: string;
  caixa: Caixa;
  rascunho: string;
  aoResponder: (todos: boolean) => void;
  aoEncaminhar: () => void;
}) {
  // robô e aviso da própria loja: responder não chega a ninguém
  const ninguemLe = !mensagem.minha && mensagem.responderPara.every((p) => tipoDeRemetente(p.email) === "automatico" || p.email.endsWith("@lentoclub.com.br"));
  const varios = todosDaMensagem(mensagem, caixa.email).length > mensagem.responderPara.length;
  return (
    <div className="flex shrink-0 items-center gap-2 border-t border-neutral-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] xl:px-6">
      {ninguemLe && !rascunho ? (
        <p className="min-w-0 flex-1 text-[13px] leading-snug text-neutral-500">Aviso automático: ninguém lê as respostas.</p>
      ) : (
        <button
          type="button"
          onClick={() => aoResponder(false)}
          className="h-12 min-w-0 flex-1 truncate rounded-full border border-neutral-300 px-5 text-left text-[15px] text-neutral-500 transition hover:border-neutral-900 hover:text-neutral-900 xl:h-11"
        >
          {rascunho ? (
            <>
              <span className="font-medium text-brand">Rascunho:</span> {rascunho}
            </>
          ) : (
            `Responder a ${paraQuem || "esta conversa"}…`
          )}
        </button>
      )}
      {varios && !ninguemLe && <BotaoIcone icone={ReplyAll} nome="Responder a todos" onClick={() => aoResponder(true)} className="size-12! rounded-full! border border-neutral-300 xl:size-11!" />}
      <BotaoIcone icone={Forward} nome="Encaminhar" onClick={aoEncaminhar} className="size-12! rounded-full! border border-neutral-300 xl:size-11!" />
    </div>
  );
}

function CarregandoMensagem() {
  return (
    <div className="animate-pulse px-4 xl:px-6" aria-busy="true" aria-label="Abrindo a conversa">
      <div className="flex items-center gap-3">
        <div className="size-8 rounded-full bg-neutral-100" />
        <div className="h-3.5 w-36 rounded bg-neutral-200/80" />
      </div>
      <div className="mt-6 space-y-3">
        <div className="h-3 w-full rounded bg-neutral-100" />
        <div className="h-3 w-11/12 rounded bg-neutral-100" />
        <div className="h-3 w-3/4 rounded bg-neutral-100" />
      </div>
    </div>
  );
}
