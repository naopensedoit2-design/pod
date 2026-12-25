import { NextResponse, type NextRequest } from "next/server";
import { readSessionToken, SESSION_COOKIE } from "@/lib/session-token";

/**
 * Porta do painel: só passa sessão assinada pela loja e dentro da validade. Cada página e ação (`requireAdmin`) e cada rota (`getAdmin`)
 * confere de novo, também no banco. As duas checagens são necessárias.
 */
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/admin/login")) return NextResponse.next();
  // Ação confere a própria sessão e leva ao login; desviada aqui, a tela mostraria um erro qualquer
  if (request.method === "POST" && request.headers.has("next-action")) return NextResponse.next();
  const cookie = request.cookies.get(SESSION_COOKIE)?.value;
  // Sem o segredo da assinatura aqui, a porta não tem como conferir: deixa passar quem traz um cookie, e a página decide
  if (cookie && (!process.env.AUTH_SECRET || (await readSessionToken(cookie)))) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin/:path*"],
};
