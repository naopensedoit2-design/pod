import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: { default: "Painel", template: "%s · Painel" }, robots: { index: false, follow: false } };

// O painel depende da sessão (cookie) em toda página: pode bloquear no servidor.
export const instant = false;

// Celular (dono, 22/12): o zoom de pinça e o zoom automático do iPhone ao tocar num campo deixavam o painel torto, sem
// voltar ao normal. No painel o zoom fica travado em 100%; a loja continua com zoom livre (acessibilidade do cliente).
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false };

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <div className="min-h-dvh overflow-x-clip bg-neutral-50 text-neutral-900">{children}</div>;
}
