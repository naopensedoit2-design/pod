import type { NextRequest } from "next/server";
import { unsubTokenOk, unsubscribe } from "@/lib/newsletter";

/**
 * "Sair da lista" da newsletter. Robôs de antivírus e pré-visualização abrem links sozinhos: o GET só mostra um botão
 * (POST), e nada é marcado. O POST também atende o "cancelar inscrição" de 1 clique do Gmail (List-Unsubscribe-Post).
 */
const ROBO_UA = /(^|[^u])bot|crawl|spider|slurp|preview|scan|headless|lighthouse|facebookexternalhit|python|curl|wget|axios|node-fetch|go-http|java\//i;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · LENTO</title>
<style>body{margin:0;background:#F4EFE6;color:#111;font-family:Helvetica,Arial,sans-serif}main{max-width:460px;margin:0 auto;padding:56px 24px;text-align:center}
img{height:46px;width:auto}h1{font-size:21px;margin:28px 0 10px}p{font-size:15px;line-height:1.55;color:#444;margin:0 0 22px}
a.btn,button{display:inline-block;background:#111;color:#fff;border:0;text-decoration:none;padding:14px 26px;font-weight:bold;letter-spacing:.12em;text-transform:uppercase;font-size:13px;cursor:pointer}</style></head>
<body><main><a href="/"><img src="/brand/lento-logo.svg" alt="LENTO"></a>${body}</main></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

const params = (req: NextRequest) => ({ e: (req.nextUrl.searchParams.get("e") ?? "").trim().toLowerCase(), t: (req.nextUrl.searchParams.get("t") ?? "").trim() });

async function run(e: string, t: string) {
  if (!unsubTokenOk(e, t)) return page("Link inválido", `<h1>Não encontramos este link.</h1><p>Se quiser sair da lista, responda o e-mail que a gente tira você.</p><a class="btn" href="/">Ir para a loja</a>`, 404);
  await unsubscribe(e);
  return page("Você saiu da lista", `<h1>Pronto, você saiu da lista.</h1><p>Você não vai mais receber a newsletter da LENTO.</p><a class="btn" href="/produtos">Ver a loja</a>`);
}

export async function GET(req: NextRequest) {
  const { e, t } = params(req);
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || ROBO_UA.test(ua)) {
    return page("Sair da lista", `<h1>Sair da lista?</h1><p>Você não vai mais receber a newsletter da LENTO.</p><form method="post" action="/api/newsletter/sair?e=${encodeURIComponent(e)}&t=${encodeURIComponent(t)}"><button type="submit">Sair da lista</button></form>`);
  }
  return page("Sair da lista", `<h1>Sair da lista?</h1><p>Você não vai mais receber a newsletter da LENTO.</p><form method="post" action="/api/newsletter/sair?e=${encodeURIComponent(e)}&t=${encodeURIComponent(t)}"><button type="submit">Sair da lista</button></form>`);
}

export async function POST(req: NextRequest) {
  const { e, t } = params(req);
  return run(e, t);
}

export function HEAD() {
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}
