import { comecarPressa, congelarPressa } from "@/lib/pressa-server";

/**
 * Desconto com pressa (src/lib/pressa.ts): "comecar" quando a camiseta entra no carrinho, "congelar" em "Finalizar compra".
 * Formato: "acao:chave:visto". O valor e a hora saem do banco; `chave` serve a quem bloqueia cookies, e `visto` é o valor que
 * estava na tela, que só vale se era mesmo o de segundos atrás. Responde o estado e a hora do servidor, para a tela desenhar igual.
 */
export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new Response(null, { status: 403 });
  const [acao, chave, visto] = (await req.text()).slice(0, 80).split(":");
  if (acao !== "comecar" && acao !== "congelar") return new Response(null, { status: 400 });
  try {
    const r = acao === "comecar" ? await comecarPressa(chave) : await congelarPressa(chave, visto ? Number(visto) : undefined);
    return Response.json({ ...r, now: Date.now() }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[pressa] não respondeu:", (err as Error).name);
    return new Response(null, { status: 503 });
  }
}
