"use client";

import { Archive, Inbox, LoaderCircle, Mail, MailOpen, Search, SearchX, Send, ShieldAlert, SlidersHorizontal, SquarePen, Trash2, X, type LucideIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import useSWR, { useSWRConfig } from "swr";
import useSWRInfinite from "swr/infinite";
import { buttonClass } from "@/components/admin/ui";
import { apelidoDaCaixa, CHAVE_CAIXAS, chaveConversa, chaveConversas, enderecoDaTela, estadoDoEndereco, type Escrever, type EstadoDaTela, type Filtro } from "@/lib/caixa-email-chaves";
import { ASSINATURA_PADRAO, DOMINIO_LOJA, PASTAS, rotuloCaixa, type Pasta } from "@/lib/caixa-email-texto";
import type { Caixa, Conversa, RespostaCaixas, RespostaConversa, RespostaConversas } from "@/lib/caixa-email-tipos";
import { cn } from "@/lib/format";
import { marcarLidaAction, moverConversaAction } from "./actions";
import { Ajustes } from "./ajustes";
import { ErroDeLeitura, FaltaUmPasso, pedeChave } from "./avisos";
import { Compor } from "./compor";
import { ConversaAberta, type Alvo } from "./conversa";
import { ler, RASCUNHO_NOVA, tentar, useAgora, useRascunho, useRascunhos } from "./dados";
import { Lista } from "./lista";
import { BotaoIcone, LinhasCarregando, Vazio } from "./partes";

const ICONE: Record<Pasta, LucideIcon> = { inbox: Inbox, sent: Send, archive: Archive, spam: ShieldAlert, trash: Trash2 };
const MOVIDA: Record<Pasta, string> = { inbox: "Voltou para a Entrada.", archive: "Conversa arquivada.", spam: "Marcada como spam.", trash: "Foi para a lixeira.", sent: "Conversa devolvida." };
/** A partir daqui vale avisar: o plano grátis para em 100 por dia, somando os e-mails de pedido. */
const USO_ALTO = 70;

type Aviso = { texto: string; erro?: boolean; desfazer?: () => void };
/** O que acabou de mudar aqui e a Resend ainda pode não mostrar. Só vale enquanto não chega mensagem nova na conversa (`em`). */
type Mudanca = { em: string; lida?: boolean; pasta?: Pasta };
/** Quantos passos atrás ficaram a lista e a conversa: o "voltar" do celular fecha uma camada por vez, e os botões de fechar também. */
type Passos = { lista?: number; conversa?: number };
const passos = (): Passos => (window.history.state as Passos | null) ?? {};
/** O navegador volta um instante depois. A ação do servidor espera: disparada antes, o Next a descartaria no meio do caminho. */
const voltar = (n: number) =>
  new Promise<void>((pronto) => {
    window.addEventListener("popstate", () => pronto(), { once: true });
    window.setTimeout(pronto, 400);
    window.history.go(-n);
  });

export function Tela() {
  const sp = useSearchParams();
  const pedido = estadoDoEndereco((n) => sp.get(n));
  const { pasta, conversa: aberta } = pedido;
  const agora = useAgora();
  const rascunhos = useRascunhos();
  const temRascunhoNovo = useRascunho(RASCUNHO_NOVA) !== null;

  const caixas = useSWR<RespostaCaixas>(CHAVE_CAIXAS, ler, { refreshInterval: 60_000 });
  const todas = caixas.data?.ok ? caixas.data.caixas : [];
  const apelido = todas.length && !todas.some((c) => apelidoDaCaixa(c.email) === pedido.caixa) ? apelidoDaCaixa(todas[0].email) : pedido.caixa;
  const caixa = todas.find((c) => apelidoDaCaixa(c.email) === apelido) ?? caixaProvisoria(apelido);

  const [digitado, setDigitado] = useState("");
  const [busca, setBusca] = useState("");
  const [soNaoLidas, setSoNaoLidas] = useState(false);
  const filtro: Filtro = { caixa: apelido, pasta, busca, soNaoLidas };
  const lista = useSWRInfinite<RespostaConversas>(
    (i, anterior: RespostaConversas | null) => {
      if (i === 0) return chaveConversas(filtro);
      return anterior?.ok && anterior.mais ? chaveConversas(filtro, anterior.conversas.at(-1)?.id) : null;
    },
    ler,
    // a Resend limita as buscas do dia: o resultado de uma busca não se atualiza sozinho
    busca ? { refreshInterval: 0, revalidateIfStale: false, revalidateOnFocus: false, revalidateOnReconnect: false } : { refreshInterval: 60_000 },
  );

  const { mutate: mudarGuardado } = useSWRConfig();
  const [mudancas, setMudancas] = useState<Record<string, Mudanca>>({});
  const [aviso, setAviso] = useState<Aviso | null>(null);
  /** Por qual caixa sai a mensagem nova (padrão: a que está aberta). */
  const [remetente, setRemetente] = useState<string | null>(null);
  const [ajustando, setAjustando] = useState<string | null>(null);
  const [, iniciar] = useTransition();
  const relogios = useRef({ aviso: 0, busca: 0, sincronia: 0 });

  // O endereço da tela muda um instante depois do toque; abrir já no toque é o que faz o iPhone subir o teclado
  const [abrindo, setAbrindo] = useState<Escrever | null>(null);
  if (abrindo && pedido.escrever) setAbrindo(null);
  const escrevendo = pedido.escrever ?? abrindo;

  // Conversa (ou mensagem nova) ocupa a tela toda no celular: a página atrás não rola junto
  const telaCheia = aberta ? "(max-width: 1279px)" : escrevendo ? "(max-width: 639px)" : null;
  useLayoutEffect(() => {
    if (!telaCheia || !window.matchMedia(telaCheia).matches) return;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [telaCheia]);

  // ---------------------------------------------------------------------------------------------- dados da lista
  const paginas = lista.data ?? [];
  const primeira = paginas[0];
  const ultima = paginas.at(-1);
  const vistas = new Set<string>();
  const conversas = paginas
    .flatMap((p) => (p.ok ? p.conversas : []))
    .filter((c) => !vistas.has(c.id) && vistas.add(c.id))
    .map((c) => {
      const m = mudancas[c.id];
      return m?.em === c.em ? { ...c, lida: m.lida ?? c.lida, pasta: m.pasta ?? c.pasta, saiu: m.pasta !== undefined && m.pasta !== pasta } : { ...c, saiu: false };
    })
    .filter((c) => !c.saiu);
  const pedidos = Object.assign({}, ...paginas.map((p) => (p.ok ? p.pedidos : {})));
  const carregandoMais = lista.size > paginas.length && lista.isValidating;

  // ---------------------------------------------------------------------------------------------- navegação
  const endereco = (e: Partial<EstadoDaTela>) => enderecoDaTela({ caixa: apelido, pasta, ...e });
  const irPara = (e: Pick<Partial<EstadoDaTela>, "caixa" | "pasta">) => window.history.replaceState(null, "", endereco({ pasta: "inbox", ...e }));

  function abrir(c: Conversa) {
    // de conversa em conversa (computador) não empilha
    if (aberta) window.history.replaceState({ lista: passos().lista }, "", endereco({ conversa: c.id }));
    else window.history.pushState({ lista: 1 }, "", endereco({ conversa: c.id }));
  }
  async function fechar() {
    const { lista: n } = passos();
    if (n) return voltar(n);
    window.history.replaceState(null, "", endereco({}));
  }

  function escrever(e: Escrever) {
    if (escrevendo) return;
    const { lista: n } = passos();
    setAbrindo(e);
    window.history.pushState({ lista: n || !aberta ? (n ?? 0) + 1 : undefined, conversa: aberta ? 1 : undefined }, "", endereco({ conversa: aberta, escrever: e }));
  }
  function pararDeEscrever() {
    const p = passos();
    const n = aberta ? p.conversa : p.lista;
    if (n) void voltar(n);
    else window.history.replaceState({ lista: p.lista }, "", endereco({ conversa: aberta }));
  }

  function buscar(texto: string, ja = false) {
    setDigitado(texto);
    window.clearTimeout(relogios.current.busca);
    const termo = texto.trim();
    if (!termo || ja) return setBusca(termo);
    if (termo.length >= 3) relogios.current.busca = window.setTimeout(() => setBusca(termo), 600);
  }

  // ---------------------------------------------------------------------------------------------- ações
  function avisar(a: Aviso) {
    window.clearTimeout(relogios.current.aviso);
    setAviso(a);
    relogios.current.aviso = window.setTimeout(() => setAviso(null), a.desfazer || a.erro ? 7_000 : 3_500);
  }

  /** Confere com a Resend um instante depois (ela pode levar um segundo para refletir a mudança). */
  function sincronizar() {
    window.clearTimeout(relogios.current.sincronia);
    relogios.current.sincronia = window.setTimeout(() => {
      void caixas.mutate();
      if (!busca) void lista.mutate();
    }, 1_800);
  }

  function anotar(c: Alvo, m: Omit<Mudanca, "em">) {
    setMudancas((a) => ({ ...a, [c.id]: { ...(a[c.id]?.em === c.em ? a[c.id] : {}), ...m, em: c.em } }));
    // a conversa guardada também muda de pasta: reaberta logo em seguida, já mostra os botões certos
    if (m.pasta) void mudarGuardado<RespostaConversa>(chaveConversa(apelido, c.id), (r) => (r?.ok ? { ...r, pasta: m.pasta! } : r), { revalidate: false });
  }

  const contar = (n: number) =>
    void caixas.mutate(
      (r) => (r?.ok ? { ...r, caixas: r.caixas.map((x) => (apelidoDaCaixa(x.email) === apelido ? { ...x, naoLidas: Math.max(0, x.naoLidas + n) } : x)) } : r),
      { revalidate: false },
    );

  function marcar(c: Alvo, lida: boolean) {
    const mudou = c.lida !== lida && (mudancas[c.id]?.em !== c.em || mudancas[c.id]?.lida !== lida);
    anotar(c, { lida });
    if (mudou && c.pasta === "inbox") contar(lida ? -1 : 1);
    const fechou = lida ? null : fechar();
    if (!lida) avisar({ texto: "Marcada como não lida." });
    iniciar(async () => {
      await fechou;
      const r = await tentar(() => marcarLidaAction(apelido, c.id, lida));
      if (r.ok) return sincronizar();
      anotar(c, { lida: c.lida });
      sincronizar();
      if (!lida) avisar({ texto: r.texto, erro: true });
    });
  }

  function mover(c: Alvo, para: Pasta, desfazendo = false) {
    const de = c.pasta;
    anotar(c, { pasta: para });
    const fechou = !desfazendo && aberta === c.id ? fechar() : null;
    avisar({ texto: MOVIDA[para], desfazer: desfazendo ? undefined : () => mover({ ...c, pasta: para }, de, true) });
    iniciar(async () => {
      await fechou;
      // "Enviados" é a Resend que decide: devolver para lá é devolver para a entrada
      const r = await tentar(() => moverConversaAction(apelido, c.id, para === "sent" ? "inbox" : para));
      if (r.ok) return sincronizar();
      anotar(c, { pasta: de });
      avisar({ texto: r.texto, erro: true });
    });
  }

  // ---------------------------------------------------------------------------------------------- tela
  const semChave = [caixas.data, primeira].find((r) => r && !r.ok && pedeChave(r));
  if (semChave && !semChave.ok)
    return (
      <>
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">E-mails</h1>
        <FaltaUmPasso
          falha={semChave}
          conferindo={caixas.isValidating || lista.isValidating}
          aoConferir={() => {
            void caixas.mutate();
            void lista.mutate();
          }}
        />
      </>
    );

  const infoPasta = PASTAS.find((p) => p.id === pasta)!;
  const uso = caixas.data?.ok ? caixas.data.usoHoje : null;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3.5">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">E-mails</h1>
        <div className="ml-auto flex items-center gap-2 sm:order-last">
          <BotaoIcone icone={SlidersHorizontal} nome="Ajustes das caixas" disabled={!todas.length} onClick={() => setAjustando(apelido)} />
          <button type="button" onClick={() => escrever("nova")} className={cn(buttonClass("primary"), "max-sm:hidden")}>
            <SquarePen size={16} /> {temRascunhoNovo ? "Rascunho" : "Escrever"}
          </button>
        </div>
        <Caixas caixas={todas} apelido={apelido} aoTrocar={(c) => irPara({ caixa: c })} />
      </div>

      <div className="xl:flex xl:h-[calc(100dvh-9.5rem)] xl:min-h-[560px] xl:overflow-hidden xl:rounded-2xl xl:border xl:border-neutral-200 xl:bg-white">
        <div className="xl:flex xl:w-[392px] xl:shrink-0 xl:flex-col xl:border-r xl:border-neutral-200">
          <div className="xl:border-b xl:border-neutral-200 xl:p-3">
            <div className="flex gap-2">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Buscar nos e-mails de {caixa.rotulo}</span>
                <Search size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-neutral-500" />
                <input
                  type="search"
                  enterKeyHint="search"
                  value={digitado}
                  onChange={(e) => buscar(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    buscar(digitado, true);
                    e.currentTarget.blur();
                  }}
                  placeholder="Buscar nos e-mails"
                  className="h-11 w-full rounded-xl border border-neutral-200 bg-white pr-10 pl-10 text-base outline-none placeholder:text-neutral-500 focus:border-neutral-900 sm:text-sm xl:h-10 [&::-webkit-search-cancel-button]:hidden"
                />
                {digitado && (
                  <button type="button" aria-label="Limpar a busca" onClick={() => buscar("")} className="absolute top-0 right-0 grid h-full w-10 place-items-center text-neutral-500">
                    <X size={16} />
                  </button>
                )}
              </label>
              <button
                type="button"
                aria-pressed={soNaoLidas}
                onClick={() => setSoNaoLidas((v) => !v)}
                className={cn(
                  "h-11 shrink-0 rounded-xl border px-3.5 text-sm font-medium transition xl:h-10",
                  soNaoLidas ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400",
                )}
              >
                Não lidas
              </button>
            </div>
            <nav aria-label="Pastas" className="no-scrollbar -mx-4 mt-2.5 flex gap-0.5 overflow-x-auto px-3 sm:mx-0 sm:px-0">
              {PASTAS.map((p) => {
                const ativa = p.id === pasta;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-current={ativa ? "page" : undefined}
                    onClick={() => {
                      buscar("");
                      irPara({ pasta: p.id });
                    }}
                    className={cn(
                      "h-9 shrink-0 grow rounded-full px-2 text-[13px] font-medium transition min-[380px]:px-2.5 sm:grow-0 sm:px-3.5 xl:grow xl:px-2.5",
                      ativa ? "bg-neutral-900 text-white" : "text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-900",
                    )}
                  >
                    {p.rotulo}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="-mx-4 mt-3 overflow-clip border-y border-neutral-200 bg-white pb-2 max-sm:mb-20 sm:mx-0 sm:rounded-2xl sm:border xl:m-0 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:rounded-none xl:border-0">
            {busca && primeira?.ok && conversas.length > 0 && (
              <p className="border-b border-neutral-100 px-4 py-2.5 text-xs text-neutral-500">
                Resultado para “{busca}”{pasta === "spam" || pasta === "trash" ? ` em ${infoPasta.rotulo}` : " na Entrada, nos Enviados e nos Arquivados"}
              </p>
            )}
            {primeira && !primeira.ok ? (
              <div className="p-4">
                <ErroDeLeitura falha={primeira} aoTentar={() => void lista.mutate()} />
              </div>
            ) : lista.error && !primeira ? (
              <div className="p-4">
                <ErroDeLeitura aoTentar={() => void lista.mutate()} />
              </div>
            ) : !primeira ? (
              <LinhasCarregando />
            ) : conversas.length === 0 ? (
              busca ? (
                <Vazio icone={SearchX} titulo="Nada encontrado">
                  Nenhum e-mail de {caixa.rotulo} fala de “{busca}”.
                </Vazio>
              ) : (
                <Vazio icone={soNaoLidas ? MailOpen : ICONE[pasta]} titulo={soNaoLidas ? "Nenhuma não lida" : infoPasta.vazio}>
                  {pasta === "inbox" && !soNaoLidas && <>Quando alguém escrever para {caixa.email}, aparece aqui.</>}
                </Vazio>
              )
            ) : (
              <Lista
                conversas={conversas}
                pedidos={pedidos}
                apelido={apelido}
                caixaEmail={caixa.email}
                pasta={pasta}
                aberta={aberta}
                rascunhos={rascunhos}
                agora={agora}
                enderecoDe={(id) => enderecoDaTela({ caixa: apelido, pasta, conversa: id })}
                aoAbrir={abrir}
              />
            )}
            {ultima?.ok && ultima.mais && (
              <button
                type="button"
                disabled={carregandoMais}
                onClick={() => void lista.setSize((n) => n + 1)}
                className="mx-auto my-3 flex h-10 items-center gap-2 rounded-full border border-neutral-300 px-5 text-sm font-medium hover:bg-neutral-50 disabled:opacity-60"
              >
                {carregandoMais && <LoaderCircle size={15} className="animate-spin" />} Mostrar mais antigas
              </button>
            )}
            {primeira?.ok && ultima && !ultima.ok && (
              <div className="p-4">
                <ErroDeLeitura falha={ultima} aoTentar={() => void lista.mutate()} />
              </div>
            )}
            {uso !== null && uso >= USO_ALTO && <p className="px-4 py-3 text-center text-xs text-neutral-500">Hoje já foram {uso} dos 100 e-mails do plano grátis, contando os de pedido.</p>}
          </div>
        </div>

        {aberta ? (
          <ConversaAberta
            key={`${apelido}:${aberta}`}
            apelido={apelido}
            caixa={caixa}
            id={aberta}
            previa={conversas.find((c) => c.id === aberta) ?? null}
            escrevendo={escrevendo}
            aoEscrever={escrever}
            aoPararDeEscrever={pararDeEscrever}
            aoFechar={() => void fechar()}
            aoMover={mover}
            aoMarcar={marcar}
            aoAjustar={() => setAjustando(apelido)}
            aoEnviar={(texto) => {
              avisar({ texto });
              sincronizar();
            }}
          />
        ) : (
          <div className="hidden flex-1 place-items-center bg-neutral-50/60 xl:grid">
            <Vazio icone={Mail} titulo="Escolha uma conversa">
              {caixa.naoLidas > 0 ? `${caixa.naoLidas} ${caixa.naoLidas === 1 ? "não lida" : "não lidas"} em ${caixa.rotulo}.` : `Nada novo em ${caixa.rotulo}.`}
            </Vazio>
          </div>
        )}
      </div>

      {!aberta && !escrevendo && (
        <button
          type="button"
          onClick={() => escrever("nova")}
          className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 flex h-14 items-center gap-2.5 rounded-full bg-neutral-900 px-6 text-[15px] font-semibold text-white shadow-xl active:bg-neutral-700 sm:hidden"
        >
          <SquarePen size={19} /> {temRascunhoNovo ? "Rascunho" : "Escrever"}
        </button>
      )}

      {escrevendo === "nova" && (
        <Compor
          modo={{ tipo: "nova" }}
          caixa={todas.find((c) => apelidoDaCaixa(c.email) === remetente) ?? caixa}
          caixas={todas}
          aoTrocarCaixa={setRemetente}
          chave={RASCUNHO_NOVA}
          aoFechar={pararDeEscrever}
          aoAjustar={() => setAjustando(remetente ?? apelido)}
          aoEnviar={(texto) => {
            pararDeEscrever();
            setRemetente(null);
            avisar({ texto });
            sincronizar();
          }}
        />
      )}
      {ajustando && todas.length > 0 && (
        <Ajustes
          caixas={todas}
          apelido={ajustando}
          aoFechar={() => setAjustando(null)}
          aoSalvar={() => {
            setAjustando(null);
            avisar({ texto: "Ajustes salvos." });
            void caixas.mutate();
          }}
        />
      )}
      {aviso && (
        <div
          role="status"
          className={cn(
            "fixed inset-x-4 bottom-24 z-50 mx-auto flex min-h-12 w-fit max-w-[calc(100vw-2rem)] items-center gap-4 rounded-2xl px-5 py-2.5 text-sm text-white shadow-xl xl:bottom-28",
            aviso.erro ? "bg-red-700" : "bg-neutral-900",
          )}
        >
          <span>{aviso.texto}</span>
          {aviso.desfazer && (
            <button type="button" onClick={aviso.desfazer} className="shrink-0 font-semibold text-cream underline underline-offset-2">
              Desfazer
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** Enquanto as caixas não chegam (ou se a leitura delas falhar), a conversa e a resposta já sabem de onde são. */
function caixaProvisoria(apelido: string): Caixa {
  const email = `${apelido}@${DOMINIO_LOJA}`;
  return { id: apelido, email, rotulo: rotuloCaixa(email), nome: null, naoLidas: 0, assinatura: ASSINATURA_PADRAO };
}

/** As caixas de entrada, lado a lado: nome, endereço e quantas não lidas. */
function Caixas({ caixas, apelido, aoTrocar }: { caixas: readonly Caixa[]; apelido: string; aoTrocar: (apelido: string) => void }) {
  if (!caixas.length) return <div className="h-[60px] w-full animate-pulse rounded-2xl bg-neutral-200/60 sm:w-[430px]" aria-hidden />;
  return (
    <div role="group" aria-label="Caixas de entrada" className="flex w-full gap-1 rounded-2xl bg-neutral-200/60 p-1 sm:w-auto">
      {caixas.map((c) => {
        const id = apelidoDaCaixa(c.email);
        const ativa = id === apelido;
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={ativa}
            onClick={() => aoTrocar(id)}
            className={cn("min-w-0 flex-1 rounded-xl px-3 py-2 text-left transition sm:w-[210px] sm:px-4", ativa ? "bg-white shadow-sm" : "hover:bg-white/50")}
          >
            <span className="flex items-center gap-2">
              <span className={cn("text-[15px] leading-5 font-semibold", ativa ? "text-neutral-900" : "text-neutral-600")}>{c.rotulo}</span>
              {c.naoLidas > 0 && (
                <span aria-label={`${c.naoLidas} não lidas`} className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-white tabular-nums">
                  {c.naoLidas > 99 ? "99+" : c.naoLidas}
                </span>
              )}
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-neutral-500 sm:text-xs">{c.email}</span>
          </button>
        );
      })}
    </div>
  );
}
