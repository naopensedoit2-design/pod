import { cn, formatBRL } from "@/lib/format";

const icon = { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", className: "shrink-0", "aria-hidden": true } as const;

/** Selos curtos sob o botão de compra (carrinho e checkout). */
export function TrustSeals({ freeShipping, freeShippingFromCents, className }: { freeShipping: boolean; freeShippingFromCents: number; className?: string }) {
  const shipLabel = freeShipping || freeShippingFromCents <= 100 ? "Frete grátis" : `Frete grátis acima de ${formatBRL(freeShippingFromCents)}`;
  return (
    <ul className={cn("flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] leading-tight font-medium text-neutral-700", className)}>
      <li className="flex items-center gap-1">
        <svg {...icon}>
          <rect x="4.5" y="10.5" width="15" height="10" rx="1.5" />
          <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
        </svg>
        Pagamento seguro
      </li>
      <li className="flex items-center gap-1">
        <svg {...icon}>
          <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5" />
          <path d="M20 4v4.5h-4.5" />
          <path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5" />
          <path d="M4 20v-4.5h4.5" />
        </svg>
        Troca de tamanho grátis
      </li>
      <li className="flex items-center gap-1">
        <svg {...icon}>
          <path d="M2.5 6.5h11v10h-11z" />
          <path d="M13.5 10h4l3 3v3.5h-7" />
          <circle cx="6.5" cy="17.5" r="1.8" />
          <circle cx="17" cy="17.5" r="1.8" />
        </svg>
        {shipLabel}
      </li>
    </ul>
  );
}

/** Preço no Pix em destaque, logo acima do botão. */
export function PixHighlight({ pixCents, savingsCents, percent, className }: { pixCents: number; savingsCents: number; percent: number; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-900", className)}>
      <span className="text-[12px] leading-tight">
        <strong className="font-wide block text-[11px] font-extrabold tracking-[0.14em] uppercase">No Pix · {percent}% off</strong>
        {savingsCents > 0 && <span>Você economiza {formatBRL(savingsCents)}</span>}
      </span>
      <strong className="text-xl font-extrabold whitespace-nowrap tabular-nums">{formatBRL(pixCents)}</strong>
    </div>
  );
}
