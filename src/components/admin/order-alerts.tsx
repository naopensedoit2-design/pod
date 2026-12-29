"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  arrivals,
  initialState,
  markAllSeen,
  markSeen,
  nextDelayMs,
  parseState,
  pendingAlerts,
  type RecentOrder,
  type SeenState,
} from "@/lib/order-alerts";
import { tocarPedido } from "@/lib/order-sound";
import { cn, formatBRL } from "@/lib/format";

/*
 * Aviso de pedido novo no painel (pedido do dono, 23/12). Sem custo e sem serviço de push: com o painel ABERTO e a aba
 * visível, consulta /api/admin/pedidos/novos a cada 60 s (consulta na hora quando a aba volta, e espera mais a cada erro).
 * Com a aba escondida, para; com o som ligado, continua, para o som chamar mesmo atrás de outra janela. Pedido PAGO novo: faixa verde pulsando e o título da aba alternando. Pedido criado aguardando pagamento:
 * faixa amarela discreta. Na primeira resposta depois de abrir nada toca: o que já esperava aparece só em faixa e selo.
 * O "visto" fica neste navegador (localStorage; sem ele, vale até fechar a aba). Painel fechado: o aviso é o e-mail.
 */

const KEY_STATE = "lento-admin-avisos";
const KEY_SOM = "lento-admin-som";
const TITULO_PAGO = "💰 Pedido pago!";

const store = {
  get(k: string): string | null {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      // armazenamento bloqueado: segue só na memória
    }
  },
};

/** Preferência de som deste navegador (desligado por padrão), lida sem efeito: o servidor sempre vê "desligado". */
const somOuvintes = new Set<() => void>();
const assinarSom = (cb: () => void) => {
  somOuvintes.add(cb);
  return () => {
    somOuvintes.delete(cb);
  };
};
/** Escolha feita nesta aba (vale mesmo com o armazenamento bloqueado). */
let somNaAba: boolean | null = null;
const lerSom = () => somNaAba ?? store.get(KEY_SOM) === "1";

/** Toca o som do pedido; se o navegador suspendeu o áudio, acorda antes. */
async function tocar(ctx: AudioContext | null, pago: boolean) {
  if (!ctx) return;
  try {
    if (ctx.state !== "running") await ctx.resume();
    tocarPedido(ctx, pago);
  } catch {
    // áudio indisponível: segue sem som
  }
}

/** Com a aba escondida só vale consultar se o som estiver ligado. */
const deveConsultar = () => document.visibilityState === "visible" || lerSom();

type Ctx = {
  pagos: RecentOrder[];
  criados: RecentOrder[];
  /** Pedido → aviso pendente ("pago" ou "criado"), para o selo NOVO da lista. */
  novos: Map<number, "pago" | "criado">;
  som: boolean;
  alternarSom: () => void;
  /** Falso até o primeiro toque na página: o navegador só libera áudio depois de um gesto. */
  audioPronto: boolean;
  ouvirSom: () => void;
  dispensar: (o: RecentOrder) => void;
  marcarTodos: () => void;
};

const AlertsContext = createContext<Ctx | null>(null);

export function OrderAlertsProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pedidos, setPedidos] = useState<RecentOrder[]>([]);
  const [estado, setEstado] = useState<SeenState | null>(null);
  const som = useSyncExternalStore(assinarSom, lerSom, () => false);
  const agoraRef = useRef<string | null>(null);
  const estadoRef = useRef<SeenState | null>(null);
  const chavesRef = useRef<Set<string> | null>(null);
  const errosRef = useRef(0);
  const audioRef = useRef<AudioContext | null>(null);
  const pathRef = useRef(pathname);
  const [pagoChegou, setPagoChegou] = useState(0);
  const [audioPronto, setAudioPronto] = useState(false);

  /** Só dentro de um toque ou tecla. */
  const liberarAudio = useCallback(() => {
    try {
      audioRef.current ??= new AudioContext();
      void audioRef.current.resume().then(
        () => setAudioPronto(true),
        () => {},
      );
    } catch {
      audioRef.current = null;
    }
  }, []);

  // Som já ligado e página recarregada: o primeiro toque em qualquer lugar libera o áudio (sem isto, ficava mudo)
  useEffect(() => {
    if (!som || audioPronto) return;
    window.addEventListener("click", liberarAudio);
    window.addEventListener("keydown", liberarAudio);
    return () => {
      window.removeEventListener("click", liberarAudio);
      window.removeEventListener("keydown", liberarAudio);
    };
  }, [som, audioPronto, liberarAudio]);

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const salvar = useCallback((s: SeenState) => {
    estadoRef.current = s;
    setEstado(s);
    store.set(KEY_STATE, JSON.stringify(s));
  }, []);

  // Consulta a cada 60 s só com a aba visível; para quando some; consulta na hora quando volta
  useEffect(() => {
    let timer: number | undefined;
    let vivo = true;
    let emAndamento = false;

    const consultar = async () => {
      if (!vivo || emAndamento || !deveConsultar()) return;
      emAndamento = true;
      try {
        const r = await fetch("/api/admin/pedidos/novos", { cache: "no-store", credentials: "same-origin" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = (await r.json()) as { agora: string; pedidos: RecentOrder[] };
        if (!vivo) return;
        errosRef.current = 0;
        agoraRef.current = data.agora;
        let s = estadoRef.current;
        if (!s) {
          // estado guardado neste navegador; na primeira vez, começa agora (nada antigo vira aviso)
          const guardado = parseState(store.get(KEY_STATE));
          s = guardado ?? initialState(data.agora);
          if (guardado) {
            estadoRef.current = guardado;
            setEstado(guardado);
          } else salvar(s);
        }
        const alerts = pendingAlerts(data.pedidos, s);
        const chegou = arrivals(chavesRef.current, alerts);
        chavesRef.current = chegou.keys;
        setPedidos(data.pedidos);
        if (chegou.pagos || chegou.criados) {
          if (lerSom()) void tocar(audioRef.current, chegou.pagos > 0);
          if (chegou.pagos) setPagoChegou((n) => n + 1);
          if (pathRef.current === "/admin/pedidos") router.refresh();
        }
      } catch {
        errosRef.current += 1;
      } finally {
        emAndamento = false;
        agendar();
      }
    };
    const agendar = () => {
      window.clearTimeout(timer);
      if (!vivo || !deveConsultar()) return;
      timer = window.setTimeout(consultar, nextDelayMs(errosRef.current));
    };
    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "visible") {
        window.clearTimeout(timer);
        void consultar();
      } else agendar();
    };

    void consultar();
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () => {
      vivo = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    };
  }, [router, salvar]);

  const alerts = useMemo(() => (estado ? pendingAlerts(pedidos, estado) : { pagos: [], criados: [] }), [pedidos, estado]);

  // Abriu o pedido: fica visto no estado em que está
  useEffect(() => {
    const m = /^\/admin\/pedidos\/(\d+)$/.exec(pathname);
    if (!m || !estadoRef.current) return;
    const o = pedidos.find((p) => p.id === Number(m[1]));
    if (!o) return;
    const visto = estadoRef.current.vistos[String(o.id)];
    if (visto === (o.pago ? "pago" : "criado")) return;
    salvar(markSeen(estadoRef.current, o));
  }, [pathname, pedidos, salvar]);

  // Título da aba alternando enquanto houver pedido pago novo que chegou com o painel aberto
  const temPagoNovo = alerts.pagos.length > 0 && pagoChegou > 0;
  useEffect(() => {
    if (!temPagoNovo) return;
    let base = document.title.startsWith(TITULO_PAGO) ? "Painel" : document.title;
    let liga = true;
    const t = window.setInterval(() => {
      if (!document.title.startsWith(TITULO_PAGO)) base = document.title;
      document.title = liga ? TITULO_PAGO : base;
      liga = !liga;
    }, 1200);
    return () => {
      window.clearInterval(t);
      if (document.title.startsWith(TITULO_PAGO)) document.title = base;
    };
  }, [temPagoNovo]);

  const ctx = useMemo<Ctx>(() => {
    const novos = new Map<number, "pago" | "criado">();
    for (const o of alerts.criados) novos.set(o.id, "criado");
    for (const o of alerts.pagos) novos.set(o.id, "pago");
    return {
      ...alerts,
      novos,
      som,
      alternarSom: () => {
        const v = !lerSom();
        somNaAba = v;
        store.set(KEY_SOM, v ? "1" : "0");
        somOuvintes.forEach((cb) => cb());
        if (v) {
          liberarAudio();
          void tocar(audioRef.current, true);
        }
      },
      audioPronto,
      ouvirSom: () => {
        liberarAudio();
        void tocar(audioRef.current, true);
      },
      dispensar: (o) => {
        if (estadoRef.current) salvar(markSeen(estadoRef.current, o));
      },
      marcarTodos: () => {
        salvar(markAllSeen(agoraRef.current ?? new Date().toISOString()));
        setPagoChegou(0);
      },
    };
  }, [alerts, som, audioPronto, liberarAudio, salvar]);

  return <AlertsContext.Provider value={ctx}>{children}</AlertsContext.Provider>;
}

function useAlerts(): Ctx | null {
  return useContext(AlertsContext);
}

/** Faixas do topo: verde grande para pago (pulsando), amarela discreta para aguardando pagamento. */
export function OrderAlertBanners() {
  const a = useAlerts();
  if (!a || (!a.pagos.length && !a.criados.length)) return null;
  const pagos = a.pagos.slice(0, 3);
  const criados = a.criados.slice(0, 2);
  return (
    <div className="sticky top-14 z-20 -mx-4 mb-4 space-y-2 px-4 pt-2 lg:top-0 lg:-mx-8 lg:px-8" role="status" aria-live="polite">
      {pagos.map((o) => (
        <div
          key={`p${o.id}`}
          className="flex flex-col gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-white shadow-lg ring-4 ring-emerald-300 motion-safe:animate-pulse sm:flex-row sm:items-center sm:gap-4"
        >
          <p className="min-w-0 flex-1 text-lg leading-snug font-bold">
            💰 Pedido #{o.numero} pago — <span className="whitespace-nowrap">{formatBRL(o.valorCents)}</span>
          </p>
          <div className="flex gap-2">
            <Link href={`/admin/pedidos/${o.id}`} className="inline-flex h-11 items-center rounded-md bg-white px-4 text-sm font-semibold text-emerald-800">
              Ver pedido
            </Link>
            <button type="button" onClick={() => a.dispensar(o)} className="h-11 rounded-md border border-white/70 px-3 text-sm font-medium">
              Dispensar
            </button>
          </div>
        </div>
      ))}
      {a.pagos.length > pagos.length && <p className="text-sm font-semibold text-emerald-800">+ {a.pagos.length - pagos.length} pedido(s) pago(s)</p>}
      {criados.map((o) => (
        <div key={`c${o.id}`} className="flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-amber-950 sm:flex-row sm:items-center sm:gap-4">
          <p className="flex min-w-0 flex-1 items-center gap-2 text-sm leading-snug font-medium">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500 motion-safe:animate-pulse" aria-hidden />
            🛒 Novo pedido #{o.numero} aguardando pagamento
          </p>
          <div className="flex gap-2">
            <Link href={`/admin/pedidos/${o.id}`} className="inline-flex h-10 items-center rounded-md bg-amber-900 px-3 text-sm font-medium text-white">
              Ver pedido
            </Link>
            <button type="button" onClick={() => a.dispensar(o)} className="h-10 rounded-md border border-amber-400 px-3 text-sm">
              Dispensar
            </button>
          </div>
        </div>
      ))}
      {a.criados.length > criados.length && <p className="text-sm text-amber-900">+ {a.criados.length - criados.length} aguardando pagamento</p>}
    </div>
  );
}

/** Balão do item "Pedidos" no menu: verde com pagos não vistos, senão amarelo com os que aguardam. */
export function OrdersNavBadge() {
  const a = useAlerts();
  if (!a) return null;
  const n = a.pagos.length || a.criados.length;
  if (!n) return null;
  const pago = a.pagos.length > 0;
  return (
    <span
      className={cn(
        "ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums",
        pago ? "bg-emerald-600 text-white" : "bg-amber-400 text-amber-950",
      )}
      aria-label={pago ? `${n} pedido(s) pago(s) novo(s)` : `${n} pedido(s) novo(s) aguardando pagamento`}
    >
      {n}
    </span>
  );
}

/** Selo NOVO na linha da lista de pedidos (piscando até abrir o pedido ou marcar como vistos). */
export function NewOrderMark({ id }: { id: number }) {
  const a = useAlerts();
  const tipo = a?.novos.get(id);
  if (!tipo) return null;
  return (
    <span
      className={cn(
        "ml-1.5 inline-flex items-center rounded px-1.5 py-0.5 align-middle text-[10px] font-extrabold tracking-wide motion-safe:animate-pulse",
        tipo === "pago" ? "bg-emerald-600 text-white" : "bg-amber-400 text-amber-950",
      )}
    >
      NOVO
    </span>
  );
}

/** Barra da tela de Pedidos: marcar como vistos, som e o aviso honesto de como funciona. */
export function OrderAlertsToolbar() {
  const a = useAlerts();
  if (!a) return null;
  const pendentes = a.pagos.length + a.criados.length;
  return (
    <div className="mb-4 rounded-lg border border-neutral-200 bg-white px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {pendentes > 0 && (
          <button type="button" onClick={a.marcarTodos} className="h-10 rounded-md bg-neutral-900 px-3 text-sm font-medium text-white">
            Marcar como vistos ({pendentes})
          </button>
        )}
        <button type="button" onClick={a.alternarSom} aria-pressed={a.som} className="h-10 rounded-md border border-neutral-300 px-3 text-sm">
          {a.som ? "Desligar som" : "Ligar som"}
        </button>
        {a.som && (
          <button type="button" onClick={a.ouvirSom} className="h-10 rounded-md border border-neutral-300 px-3 text-sm">
            Ouvir som
          </button>
        )}
      </div>
      {a.som && !a.audioPronto && <p className="mt-2 text-sm font-medium text-amber-900">Clique em qualquer lugar da página para o som funcionar.</p>}
      <p className="mt-2 text-xs leading-snug text-neutral-500">Toca em pedido novo e em pedido pago. Atualiza sozinho a cada 1 min com o painel aberto. Fechado, o aviso é o e-mail “Pedido pago”.</p>
    </div>
  );
}
