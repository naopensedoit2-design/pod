import type { NextRequest } from "next/server";
import { getAdmin } from "@/lib/auth";
import { ehId, falha, linkDoAnexo } from "@/lib/caixa-email";
import type { Falha } from "@/lib/caixa-email-tipos";

/**
 * Abre ou baixa um anexo. A loja só confere a sessão e manda o navegador para o endereço temporário da Resend: o arquivo nunca
 * é servido pelo domínio da loja, então um anexo malicioso (HTML, SVG) não roda com o painel logado.
 * O arquivo abre em outra aba: o que der errado aparece ali como uma frase, e não como código.
 */
const recado = (f: Falha, status: number) =>
  new Response(f.texto, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });

export async function GET(req: NextRequest) {
  if (!(await getAdmin())) return recado(falha("sessao"), 401);
  const q = req.nextUrl.searchParams;
  const mensagem = q.get("mensagem");
  const anexo = q.get("anexo");
  const r = ehId(mensagem) && ehId(anexo) ? await linkDoAnexo(mensagem, anexo, q.get("minha") === "1") : falha("nao-encontrada");
  if (!r.ok) return r.motivo === "nao-encontrada" ? recado(falha("nao-encontrada", "Este arquivo não está mais na Resend."), 404) : recado(r, 502);
  return new Response(null, { status: 302, headers: { Location: r.url, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
