import { Bell, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Pill, STATUS_TONE } from "@/components/admin/ui";
import { corDaPessoa, iniciais, tipoDeRemetente, type Pessoa } from "@/lib/caixa-email-texto";
import { cn, ORDER_STATUS_LABEL } from "@/lib/format";

/** Tons claros com letra escura (contraste acima de 4,5:1): gente aparece em cor, robô e aviso ficam neutros. */
const CORES = [
  "bg-rose-100 text-rose-800",
  "bg-amber-100 text-amber-900",
  "bg-emerald-100 text-emerald-900",
  "bg-sky-100 text-sky-900",
  "bg-violet-100 text-violet-800",
  "bg-orange-100 text-orange-900",
  "bg-teal-100 text-teal-900",
  "bg-fuchsia-100 text-fuchsia-800",
];

export function Avatar({ pessoa, pequeno }: { pessoa: Pessoa; pequeno?: boolean }) {
  const tipo = tipoDeRemetente(pessoa.email);
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-semibold select-none",
        pequeno ? "size-8 text-[11px]" : "size-10 text-[13px]",
        tipo === "loja" ? "bg-neutral-900 text-cream" : tipo === "automatico" ? "bg-neutral-100 text-neutral-500" : CORES[corDaPessoa(pessoa.email, CORES.length)],
      )}
    >
      {tipo === "automatico" ? <Bell size={pequeno ? 14 : 16} strokeWidth={2} /> : tipo === "loja" ? <span className="font-wide font-extrabold">L</span> : iniciais(pessoa)}
    </span>
  );
}

export function SeloPedido({ numero, status }: { numero: number; status: string }) {
  return (
    <Pill tone={STATUS_TONE[status] ?? "gray"}>
      #{numero} · {ORDER_STATUS_LABEL[status] ?? status}
    </Pill>
  );
}

/** Botão só com ícone (o nome vai no título e para leitores de tela); com `texto`, o nome aparece ao lado. */
export function BotaoIcone({ icone: Icone, nome, texto, className, ...resto }: { icone: LucideIcon; nome: string; texto?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      title={nome}
      aria-label={nome}
      className={cn(
        "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg text-sm text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900 disabled:opacity-40",
        texto ? "px-3 font-medium" : "w-10",
        className,
      )}
      {...resto}
    >
      <Icone size={18} strokeWidth={1.8} />
      {texto && nome}
    </button>
  );
}

export function Vazio({ icone: Icone, titulo, children }: { icone: LucideIcon; titulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-surface text-neutral-700">
        <Icone size={26} strokeWidth={1.5} />
      </span>
      <p className="mt-4 font-medium text-neutral-900">{titulo}</p>
      {children && <div className="mt-1 max-w-xs text-sm text-neutral-500">{children}</div>}
    </div>
  );
}

const LARGURAS = ["w-32", "w-24", "w-40", "w-28", "w-36", "w-24", "w-32"];

export function LinhasCarregando({ n = 7 }: { n?: number }) {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Carregando conversas">
      {LARGURAS.slice(0, n).map((w, i) => (
        <div key={i} className="flex gap-3 px-4 py-3.5">
          <div className="size-10 shrink-0 rounded-full bg-neutral-100" />
          <div className="flex-1 space-y-2 pt-1">
            <div className={cn("h-3.5 rounded bg-neutral-200/80", w)} />
            <div className="h-3 w-4/5 rounded bg-neutral-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PaginaCarregando() {
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3.5">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">E-mails</h1>
        <div className="h-10 sm:hidden" />
        <div className="h-[60px] w-full animate-pulse rounded-2xl bg-neutral-200/60 sm:w-[430px]" />
      </div>
      <div className="mb-3 h-[90px] xl:hidden" />
      <div className="-mx-4 border-y border-neutral-200 bg-white py-3 sm:mx-0 sm:rounded-2xl sm:border xl:h-[calc(100dvh-9.5rem)]">
        <div className="xl:max-w-[392px]">
          <LinhasCarregando />
        </div>
      </div>
    </div>
  );
}
