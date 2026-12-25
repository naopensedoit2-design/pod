import type { NextRequest } from "next/server";
import { conferirRemetente, ehId, falha } from "@/lib/caixa-email";
import { leituraDoPainel } from "@/lib/caixa-email-rota";

/** Se o e-mail recebido veio mesmo do domínio que aparece nele (aviso de golpe na conversa). */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  return leituraDoPainel(async () => (ehId(id) ? conferirRemetente(id) : falha("nao-encontrada")));
}
