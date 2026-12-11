import { cn } from "@/lib/format";

/** "Dúvida sobre tamanho ou entrega? Chama no WhatsApp": link discreto (página do produto e checkout). */
export function WhatsAppHelp({ href, className }: { href: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn("group inline-flex items-center gap-2 text-[12.5px] leading-snug text-neutral-600 transition-colors hover:text-black", className)}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden>
        <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
      </svg>
      <span>
        Dúvida sobre tamanho ou entrega? <span className="font-semibold text-black underline underline-offset-4 group-hover:no-underline">Chama no WhatsApp</span>
      </span>
    </a>
  );
}
