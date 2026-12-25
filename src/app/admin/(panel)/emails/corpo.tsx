"use client";

import { ImageOff } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { nomeDe, pedacosComLinks, separarCitacao } from "@/lib/caixa-email-texto";
import type { Mensagem } from "@/lib/caixa-email-tipos";
import { prepararHtml } from "./limpar-html";

const nunca = () => () => {};
/** Falso no servidor e na primeira pintura; verdadeiro depois: a limpeza do HTML só existe no navegador. */
const useNoNavegador = () =>
  useSyncExternalStore(
    nunca,
    () => true,
    () => false,
  );

export function Corpo({ mensagem }: { mensagem: Mensagem }) {
  const noNavegador = useNoNavegador();
  const [comImagens, setComImagens] = useState(false);
  const { html, texto } = mensagem;
  const pronto = useMemo(() => (noNavegador && html ? prepararHtml(html, comImagens) : null), [noNavegador, html, comImagens]);

  if (html && !noNavegador) return <div className="h-24 animate-pulse rounded-lg bg-neutral-50" aria-hidden />;
  return (
    <>
      {pronto?.imagensEscondidas && (
        <p className="mb-3 flex items-start gap-2.5 rounded-lg bg-neutral-100 px-3 py-2 text-xs leading-5 text-neutral-600">
          <ImageOff size={15} className="mt-0.5 shrink-0" />
          <span>
            Imagens escondidas: elas avisam ao remetente que você abriu.{" "}
            <button type="button" onClick={() => setComImagens(true)} className="font-semibold whitespace-nowrap text-neutral-900 underline underline-offset-2">
              Mostrar imagens
            </button>
          </span>
        </p>
      )}
      {pronto?.temConteudo ? (
        <Quadro documento={pronto.documento} titulo={`Mensagem de ${nomeDe(mensagem.de)}`} />
      ) : texto?.trim() ? (
        <Texto texto={texto} />
      ) : (
        <p className="text-sm text-neutral-500 italic">Mensagem sem texto.</p>
      )}
    </>
  );
}

/** E-mail em texto puro: links clicáveis e a conversa antiga recolhida. */
function Texto({ texto }: { texto: string }) {
  const { novo, citado } = separarCitacao(texto);
  return (
    <div className="text-[15px] leading-relaxed break-words whitespace-pre-wrap text-neutral-800">
      <ComLinks texto={novo} />
      {citado && (
        <details className="mt-3 text-neutral-500">
          <summary className="inline-block cursor-pointer list-none rounded-full bg-neutral-100 px-3 pb-0.5 text-xs font-bold tracking-wider text-neutral-600 select-none [&::-webkit-details-marker]:hidden" title="Mostrar a conversa anterior">
            •••
          </summary>
          <div className="mt-2 border-l-2 border-neutral-200 pl-3 text-sm">
            <ComLinks texto={citado.replace(/^>\s?/gm, "")} />
          </div>
        </details>
      )}
    </div>
  );
}

function ComLinks({ texto }: { texto: string }) {
  return pedacosComLinks(texto).map((p, i) =>
    p.href ? (
      <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand-2 underline underline-offset-2">
        {p.texto}
      </a>
    ) : (
      <span key={i}>{p.texto}</span>
    ),
  );
}

const MENOR_ZOOM = 0.55;
const MAIOR_ALTURA = 30_000;

/**
 * Quadro isolado: desenha o e-mail sem deixar que ele rode código nem alcance o painel (`sandbox` sem allow-scripts). O
 * allow-same-origin serve só para o painel medir a altura; sem script, o e-mail não ganha nada com ele. Links abrem em outra aba.
 */
function Quadro({ documento, titulo }: { documento: string; titulo: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const quadro = ref.current;
    if (!quadro) return;
    let observador: ResizeObserver | null = null;
    let larguraMedida = 0;
    const medir = () => {
      const d = quadro.contentDocument;
      if (!d?.body) return;
      const largura = d.documentElement.clientWidth;
      if (largura && largura !== larguraMedida) {
        larguraMedida = largura;
        // e-mail feito para computador (tabela de 600 px ou mais) encolhe até caber no celular
        d.body.style.zoom = "";
        const cheia = d.documentElement.scrollWidth;
        if (cheia > largura + 1) d.body.style.zoom = String(Math.max(MENOR_ZOOM, largura / cheia));
      }
      const sobra = d.documentElement.scrollWidth > largura + 1 ? 16 : 0;
      quadro.style.height = `${Math.min(MAIOR_ALTURA, Math.ceil(d.documentElement.getBoundingClientRect().height) + sobra + 1)}px`;
    };
    const ligar = () => {
      const d = quadro.contentDocument;
      if (!d?.body) return;
      observador?.disconnect();
      larguraMedida = 0;
      observador = new ResizeObserver(medir);
      observador.observe(d.body);
      observador.observe(quadro);
      medir();
    };
    quadro.addEventListener("load", ligar);
    if (quadro.contentDocument?.readyState === "complete") ligar();
    return () => {
      quadro.removeEventListener("load", ligar);
      observador?.disconnect();
    };
  }, [documento]);
  return (
    <iframe
      ref={ref}
      title={titulo}
      srcDoc={documento}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      className="block h-24 w-full border-0"
    />
  );
}
