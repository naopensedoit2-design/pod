import { whatsappHref } from "@/lib/format";

/** Botão flutuante "Ajuda" (WhatsApp), como na referência. */
export function HelpButton({ whatsapp, storeName }: { whatsapp: string; storeName: string }) {
  const href = whatsappHref(whatsapp, `Olá! Vim pelo site da ${storeName} e preciso de ajuda.`);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="fixed right-4 bottom-4 z-50 flex max-lg:[body[data-sticky-buy=on]_&]:hidden items-center gap-2 rounded-full bg-white px-5 py-3 text-[15px] font-bold shadow-[0_4px_20px_rgba(0,0,0,0.18)] transition-all hover:scale-105"
    >
      Ajuda
    </a>
  );
}
