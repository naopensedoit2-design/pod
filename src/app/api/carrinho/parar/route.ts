import type { NextRequest } from "next/server";
import { stopCheckoutLead } from "@/lib/checkout-leads";

/**
 * "Parar os lembretes" do e-mail de checkout abandonado (src/lib/checkout-leads.ts): marca o lead e responde uma página
 * curta. Antivírus e pré-visualização de e-mail abrem links sozinhos: para eles a página pede a confirmação num botão
 * (POST) e nada é marcado. O POST também atende o "cancelar inscrição" de 1 clique do Gmail (List-Unsubscribe-Post).
 */

const ROBO_UA = /(^|[^u])bot|crawl|spider|slurp|preview|scan|headless|lighthouse|facebookexternalhit|python|curl|wget|axios|node-fetch|go-http|java\//i;

function ehRobo(req: NextRequest) {
  const ua = req.headers.get("user-agent") ?? "";
  const proposito = ["sec-purpose", "purpose", "x-purpose", "x-moz"].map((h) => req.headers.get(h) ?? "").join(" ");
  return !ua || ROBO_UA.test(ua) || /prefetch|preview/i.test(proposito);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · LENTO</title>
<style>body{margin:0;background:#F4EFE6;color:#111;font-family:Helvetica,Arial,sans-serif}main{max-width:460px;margin:0 auto;padding:56px 24px;text-align:center}
img{height:46px;width:auto}h1{font-size:21px;margin:28px 0 10px}p{font-size:15px;line-height:1.55;color:#444;margin:0 0 22px}
a.btn,button{display:inline-block;background:#111;color:#fff;border:0;text-decoration:none;padding:14px 26px;font-weight:bold;letter-spacing:.12em;text-transform:uppercase;font-size:13px;cursor:pointer}</style></head>
<body><main><a href="/"><img src="/brand/lento-logo.svg" alt="LENTO"></a>${body}</main></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

const done = (ok: boolean) =>
  ok
    ? page("Lembretes desligados", `<h1>Pronto, lembretes desligados.</h1><p>Você não vai mais receber e-mails sobre esta compra. Se mudar de ideia, sua seleção continua na loja.</p><a class="btn" href="/produtos">Ver a loja</a>`)
    : page("Link inválido", `<h1>Não encontramos este link.</h1><p>Ele pode ter sido copiado pela metade. Se quiser, responda o e-mail que a gente desliga para você.</p><a class="btn" href="/">Ir para a loja</a>`, 404);

const tokenFrom = (req: NextRequest) => (req.nextUrl.searchParams.get("t") ?? "").trim();

export async function GET(req: NextRequest) {
  const t = tokenFrom(req);
  if (ehRobo(req)) {
    return page(
      "Parar os lembretes",
      `<h1>Parar os lembretes?</h1><p>Você não vai mais receber e-mails sobre esta compra.</p><form method="post" action="/api/carrinho/parar?t=${encodeURIComponent(t)}"><button type="submit">Parar os lembretes</button></form>`,
    );
  }
  return done(await stopCheckoutLead(t));
}

export async function POST(req: NextRequest) {
  return done(await stopCheckoutLead(tokenFrom(req)));
}

/** HEAD (antivírus conferindo o link) não marca nada. Sem isto, o Next responderia o HEAD com o GET. */
export function HEAD() {
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}
