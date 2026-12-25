import type { NextRequest } from "next/server";
import { conversaComCliente } from "@/lib/caixa-email-leituras";
import { leituraDoPainel } from "@/lib/caixa-email-rota";
import { getBaseUrlFromRequest } from "@/lib/site-url";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  return leituraDoPainel(() => conversaComCliente(q.get("caixa"), q.get("id"), getBaseUrlFromRequest(req)));
}
