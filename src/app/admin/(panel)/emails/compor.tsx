"use client";

import { LoaderCircle, Paperclip, Plus, SendHorizontal, Trash2, X } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { apelidoDaCaixa } from "@/lib/caixa-email-chaves";
import {
  juntarTexto,
  lerDestinatarios,
  LIMITE_ANEXOS,
  MAXIMO_DE_ANEXOS,
  nomeDe,
  resumoDaMensagem,
  separarCitacao,
  tamanhoLegivel,
  todosDaMensagem,
} from "@/lib/caixa-email-texto";
import type { Caixa, Mensagem } from "@/lib/caixa-email-tipos";
import { cn } from "@/lib/format";
import { enviarAction } from "./actions";
import { descartarRascunho, guardarAnexos, guardarRascunho, SEM_RASCUNHO, tentar, useAnexos, useRascunho, type Rascunho } from "./dados";
import { BotaoIcone } from "./partes";

export type Atalho = { rotulo: string; texto: string };
export type Modo =
  | { tipo: "nova" }
  | { tipo: "responder"; conversa: string; mensagem: Mensagem; todos: boolean }
  | { tipo: "encaminhar"; conversa: string; mensagem: Mensagem };

const TITULO = { nova: "Nova mensagem", responder: "Responder", encaminhar: "Encaminhar" } as const;

type Props = {
  modo: Modo;
  caixa: Caixa;
  /** Mensagem nova: por qual caixa ela sai. */
  caixas?: readonly Caixa[];
  aoTrocarCaixa?: (apelido: string) => void;
  /** Onde o rascunho desta mensagem fica guardado. */
  chave: string;
  atalhos?: readonly Atalho[];
  aoFechar: () => void;
  aoEnviar: (aviso: string) => void;
  aoAjustar: () => void;
};

/** Escrever, responder e encaminhar. No celular ocupa a tela toda, com o Enviar no alto (o teclado nunca o esconde). */
export function Compor({ modo, caixa, caixas, aoTrocarCaixa, chave, atalhos = [], aoFechar, aoEnviar, aoAjustar }: Props) {
  const id = useId();
  const folha = useAlturaVisivel();
  const r = useRascunho(chave) ?? SEM_RASCUNHO;
  const [todos, setTodos] = useState(modo.tipo === "responder" && modo.todos);
  const anexos = useAnexos(chave);
  const setAnexos = (lista: File[]) => guardarAnexos(chave, lista);
  const [erro, setErro] = useState("");
  const [enviando, iniciar] = useTransition();
  const tentativa = useRef<{ idem: string; marca: string } | null>(null);
  const nova = modo.tipo === "nova";

  const mudar = (m: Partial<Rascunho>) => {
    guardarRascunho(chave, { ...r, ...m });
    if (erro) setErro("");
  };

  function enviar() {
    if (enviando) return;
    const { certos, errados } = lerDestinatarios(r.para);
    if (modo.tipo !== "responder" && errados.length) return setErro(`Confira o endereço: ${errados[0]}`);
    if (modo.tipo !== "responder" && !certos.length) return setErro("Diga para quem vai a mensagem.");
    if (nova && !r.assunto.trim()) return setErro("Escreva o assunto.");
    if (modo.tipo !== "encaminhar" && !r.texto.trim()) return setErro("Escreva a mensagem antes de enviar.");

    const fd = new FormData();
    fd.set("modo", modo.tipo);
    fd.set("caixa", apelidoDaCaixa(caixa.email));
    fd.set("texto", r.texto);
    if (modo.tipo !== "responder") fd.set("para", r.para);
    if (nova) fd.set("assunto", r.assunto);
    if (modo.tipo !== "nova") {
      fd.set("conversa", modo.conversa);
      fd.set("mensagem", modo.mensagem.id);
    }
    if (todos) fd.set("todos", "1");
    // A chave da tentativa só se repete quando a anterior ficou sem resposta e nada mudou: aí a Resend não manda duas vezes
    const marca = JSON.stringify([...fd.entries(), ...anexos.map((a) => [a.name, a.size, a.lastModified])]);
    const idem = tentativa.current?.marca === marca ? tentativa.current.idem : crypto.randomUUID();
    tentativa.current = { idem, marca };
    fd.set("idem", idem);
    for (const a of anexos) fd.append("anexos", a);

    setErro("");
    iniciar(async () => {
      const res = await tentar(() => enviarAction(fd));
      if (res.ok) {
        tentativa.current = null;
        descartarRascunho(chave);
        aoEnviar(res.texto);
        return;
      }
      if (res.motivo !== "fora-do-ar") tentativa.current = null;
      setErro(res.texto);
    });
  }

  const quem = modo.tipo === "responder" ? (modo.mensagem.responderPara[0] ?? modo.mensagem.de) : null;
  const escreveu = Boolean(r.texto.trim() || anexos.length || (nova && (r.para.trim() || r.assunto.trim())));

  return (
    <div
      ref={folha}
      role={nova ? "dialog" : "form"}
      aria-label={TITULO[modo.tipo]}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          enviar();
        }
        if (e.key === "Escape") aoFechar();
      }}
      className={cn(
        "flex flex-col bg-white max-sm:fixed max-sm:inset-x-0 max-sm:top-(--topo,0px) max-sm:z-50 max-sm:h-(--altura,100dvh)",
        nova
          ? "sm:fixed sm:right-6 sm:bottom-0 sm:z-40 sm:h-[600px] sm:max-h-[86dvh] sm:w-[540px] sm:overflow-hidden sm:rounded-t-2xl sm:border sm:border-neutral-200 sm:shadow-2xl"
          : "sm:h-[min(62%,460px)] sm:shrink-0 sm:border-t sm:border-neutral-200 sm:shadow-[0_-8px_24px_-18px_rgb(0_0_0/0.35)]",
      )}
    >
      <div className={cn("flex h-14 shrink-0 items-center gap-1 border-b border-neutral-200 px-2 sm:h-12 sm:border-neutral-100 sm:pl-4", nova && "sm:bg-neutral-900 sm:text-white")}>
        <BotaoIcone icone={X} nome="Fechar" onClick={aoFechar} className="sm:hidden" />
        <p className="min-w-0 flex-1 truncate text-[15px] font-semibold sm:text-sm">
          {TITULO[modo.tipo]}
          {quem && <span className="font-normal text-neutral-500"> a {nomeDe(quem)}</span>}
        </p>
        <BotaoEnviar className="mr-1.5 sm:hidden" enviando={enviando} onClick={enviar} />
        <BotaoIcone icone={X} nome="Fechar" onClick={aoFechar} className={cn("max-sm:hidden", nova && "text-white/80 hover:bg-white/15 hover:text-white")} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        <Linha rotulo="De">
          {nova && caixas && caixas.length > 1 && aoTrocarCaixa ? (
            <select
              value={apelidoDaCaixa(caixa.email)}
              onChange={(e) => aoTrocarCaixa(e.target.value)}
              aria-label="Enviar pela caixa"
              className="-ml-1 min-w-0 flex-1 truncate bg-transparent py-0.5 text-base text-neutral-900 outline-none sm:text-sm"
            >
              {caixas.map((c) => (
                <option key={c.id} value={apelidoDaCaixa(c.email)}>
                  {c.email}
                </option>
              ))}
            </select>
          ) : (
            <span className="min-w-0 flex-1 truncate">
              {caixa.nome && <span className="font-medium text-neutral-900">{caixa.nome} </span>}
              <span className="text-neutral-500">{caixa.email}</span>
            </span>
          )}
          {!caixa.nome && (
            <button type="button" onClick={aoAjustar} className="shrink-0 text-xs font-medium text-brand underline underline-offset-2">
              Pôr nome
            </button>
          )}
        </Linha>

        {modo.tipo === "responder" ? (
          <ParaQuemResponde mensagem={modo.mensagem} caixa={caixa} todos={todos} aoMudar={setTodos} />
        ) : (
          <Linha rotulo="Para" id={`${id}-para`}>
            <input
              id={`${id}-para`}
              type="text"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="off"
              autoFocus={!r.para}
              value={r.para}
              onChange={(e) => mudar({ para: e.target.value })}
              placeholder="nome@exemplo.com"
              className={campo}
            />
          </Linha>
        )}
        {nova && (
          <Linha rotulo="Assunto" id={`${id}-assunto`}>
            <input id={`${id}-assunto`} type="text" value={r.assunto} maxLength={300} onChange={(e) => mudar({ assunto: e.target.value })} className={cn(campo, "font-medium")} />
          </Linha>
        )}

        <textarea
          aria-label="Mensagem"
          autoFocus={modo.tipo === "responder"}
          value={r.texto}
          onChange={(e) => mudar({ texto: e.target.value })}
          onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
          placeholder={quem ? `Escreva para ${nomeDe(quem).split(" ")[0]}…` : modo.tipo === "encaminhar" ? "Quer dizer algo antes? (opcional)" : "Escreva sua mensagem…"}
          className="field-sizing-content min-h-36 w-full shrink-0 grow resize-none px-4 py-3.5 text-base leading-relaxed text-neutral-900 outline-none placeholder:text-neutral-400 sm:min-h-24 sm:text-[15px]"
        />

        {anexos.length > 0 && (
          <ul className="flex flex-wrap gap-2 px-4 pb-3">
            {anexos.map((a, i) => (
              <li key={`${a.name}-${i}`} className="inline-flex max-w-full items-center gap-2 rounded-lg bg-neutral-100 py-1.5 pr-1 pl-3 text-xs">
                <span className="truncate font-medium">{a.name}</span>
                <span className="shrink-0 text-neutral-500">{tamanhoLegivel(a.size)}</span>
                <button type="button" aria-label={`Tirar ${a.name}`} onClick={() => setAnexos(anexos.filter((_, n) => n !== i))} className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-neutral-200">
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <Assinatura texto={caixa.assinatura} aoAjustar={aoAjustar} />
        {modo.tipo !== "nova" && <Original mensagem={modo.mensagem} encaminhando={modo.tipo === "encaminhar"} />}
      </div>

      {erro && (
        <p role="alert" className="shrink-0 border-t border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {erro}
        </p>
      )}

      <div className="flex shrink-0 items-center gap-1 border-t border-neutral-100 px-2 py-2">
        <BotaoEnviar className="max-sm:hidden sm:mr-1 sm:ml-2" enviando={enviando} onClick={enviar} />
        <Anexar anexos={anexos} aoMudar={setAnexos} aoErrar={setErro} />
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          {atalhos.map((a) => (
            <button
              key={a.rotulo}
              type="button"
              onClick={() => mudar({ texto: juntarTexto(r.texto, a.texto) })}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-neutral-200 px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <Plus size={13} /> {a.rotulo}
            </button>
          ))}
        </div>
        {escreveu && (
          <BotaoIcone
            icone={Trash2}
            nome="Descartar o que escrevi"
            onClick={() => {
              if (!window.confirm("Descartar o que você escreveu?")) return;
              descartarRascunho(chave);
              aoFechar();
            }}
          />
        )}
      </div>
    </div>
  );
}

const campo = "min-w-0 flex-1 bg-transparent py-0.5 text-base text-neutral-900 outline-none placeholder:text-neutral-400 sm:text-sm";

function Linha({ rotulo, id, children }: { rotulo: string; id?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-11 shrink-0 items-center gap-2 border-b border-neutral-100 px-4 py-1.5 text-sm sm:min-h-10">
      <label htmlFor={id} className="w-14 shrink-0 text-neutral-500">
        {rotulo}
      </label>
      {children}
    </div>
  );
}

function BotaoEnviar({ enviando, onClick, className }: { enviando: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={enviando}
      title="Ctrl + Enter"
      className={cn("inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-60 sm:h-9", className)}
    >
      {enviando ? <LoaderCircle size={16} className="animate-spin" /> : <SendHorizontal size={16} />}
      {enviando ? "Enviando…" : "Enviar"}
    </button>
  );
}

function ParaQuemResponde({ mensagem, caixa, todos, aoMudar }: { mensagem: Mensagem; caixa: Caixa; todos: boolean; aoMudar: (v: boolean) => void }) {
  const geral = todosDaMensagem(mensagem, caixa.email);
  const lista = todos ? geral : mensagem.responderPara;
  return (
    <Linha rotulo="Para">
      <span className="min-w-0 flex-1 truncate">
        {lista.map((p, i) => (
          <span key={p.email}>
            {i > 0 && ", "}
            {p.nome && <span className="font-medium text-neutral-900">{p.nome} </span>}
            <span className="text-neutral-500">{p.email}</span>
          </span>
        ))}
      </span>
      {geral.length > mensagem.responderPara.length && (
        <button type="button" aria-pressed={todos} onClick={() => aoMudar(!todos)} className="shrink-0 text-xs font-medium text-neutral-900 underline underline-offset-2">
          {todos ? "Só quem escreveu" : `Responder a todos (${geral.length})`}
        </button>
      )}
    </Linha>
  );
}

function Assinatura({ texto, aoAjustar }: { texto: string; aoAjustar: () => void }) {
  const [nome, ...resto] = texto.trim().split("\n");
  return (
    <div className="mx-4 mb-4 flex shrink-0 items-end justify-between gap-3 border-t border-neutral-200 pt-3 text-[13px] leading-relaxed text-neutral-500">
      <p className="min-w-0 whitespace-pre-line">
        {nome ? <strong className="font-semibold text-neutral-700">{nome}</strong> : "Sem assinatura"}
        {resto.length > 0 && `\n${resto.join("\n")}`}
      </p>
      <button type="button" onClick={aoAjustar} className="shrink-0 text-xs underline underline-offset-2 hover:text-neutral-900">
        Mudar assinatura
      </button>
    </div>
  );
}

/** O que a pessoa escreveu, à mão na hora de responder (no celular a conversa fica coberta pela tela de resposta). */
function Original({ mensagem, encaminhando }: { mensagem: Mensagem; encaminhando: boolean }) {
  const texto = mensagem.texto?.trim() ? separarCitacao(mensagem.texto).novo : resumoDaMensagem(mensagem, 2_000);
  return (
    <details open={encaminhando} className="mx-4 mb-4 shrink-0 rounded-xl bg-neutral-50 px-4 py-3 text-sm text-neutral-600">
      <summary className="cursor-pointer text-[13px] font-medium text-neutral-700">{encaminhando ? "Vai junto a mensagem original, com os anexos dela" : `O que ${nomeDe(mensagem.de).split(" ")[0]} escreveu`}</summary>
      <p className="mt-2 max-h-60 overflow-y-auto break-words whitespace-pre-wrap">{texto.slice(0, 2_000) || "Mensagem sem texto."}</p>
    </details>
  );
}

function Anexar({ anexos, aoMudar, aoErrar }: { anexos: File[]; aoMudar: (l: File[]) => void; aoErrar: (t: string) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [lendo, setLendo] = useState(false);
  return (
    <>
      <BotaoIcone icone={lendo ? LoaderCircle : Paperclip} nome="Anexar arquivo" disabled={lendo} onClick={() => entrada.current?.click()} className={lendo ? "[&_svg]:animate-spin" : undefined} />
      <input
        ref={entrada}
        type="file"
        multiple
        hidden
        aria-label="Escolher arquivos"
        onChange={async (e) => {
          const novos = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!novos.length) return;
          setLendo(true);
          const lista = [...anexos, ...(await Promise.all(novos.map(encolherFoto)))];
          setLendo(false);
          if (lista.length > MAXIMO_DE_ANEXOS) return aoErrar(`No máximo ${MAXIMO_DE_ANEXOS} arquivos por mensagem.`);
          const total = lista.reduce((s, f) => s + f.size, 0);
          if (total > LIMITE_ANEXOS) return aoErrar(`Os arquivos somam ${tamanhoLegivel(total)} e o limite é 4 MB. Mande menos ou use um link.`);
          aoErrar("");
          aoMudar(lista);
        }}
      />
    </>
  );
}

/** Foto de celular tem 3 a 8 MB: vai em JPEG de até 1800 px, que qualquer programa de e-mail abre. O resto vai como está. */
async function encolherFoto(f: File): Promise<File> {
  const heic = /hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);
  if (!heic && (!/^image\/(jpeg|png|webp|bmp)$/i.test(f.type) || f.size <= 900_000)) return f;
  try {
    const foto = await createImageBitmap(f);
    const escala = Math.min(1, 1800 / Math.max(foto.width, foto.height));
    const tela = document.createElement("canvas");
    tela.width = Math.round(foto.width * escala);
    tela.height = Math.round(foto.height * escala);
    const c = tela.getContext("2d")!;
    c.fillStyle = "#fff";
    c.fillRect(0, 0, tela.width, tela.height);
    c.drawImage(foto, 0, 0, tela.width, tela.height);
    const jpeg = await new Promise<Blob | null>((pronto) => tela.toBlob(pronto, "image/jpeg", 0.86));
    if (!jpeg || (!heic && jpeg.size >= f.size)) return f;
    return new File([jpeg], `${f.name.replace(/\.\w+$/, "")}.jpg`, { type: "image/jpeg", lastModified: f.lastModified });
  } catch {
    return f;
  }
}

/** No iPhone o teclado cobre a página em vez de encolhê-la: a folha acompanha a parte visível, e o Enviar nunca some. */
function useAlturaVisivel() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const vista = window.visualViewport;
    const el = ref.current;
    if (!vista || !el) return;
    const ajustar = () => {
      el.style.setProperty("--altura", `${vista.height}px`);
      el.style.setProperty("--topo", `${vista.offsetTop}px`);
    };
    ajustar();
    vista.addEventListener("resize", ajustar);
    vista.addEventListener("scroll", ajustar);
    return () => {
      vista.removeEventListener("resize", ajustar);
      vista.removeEventListener("scroll", ajustar);
    };
  }, []);
  return ref;
}
