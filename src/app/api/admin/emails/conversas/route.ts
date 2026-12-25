import type { NextRequest } from "next/server";
import { conversasComPedidos } from "@/lib/caixa-email-leituras";
import { leituraDoPainel } from "@/lib/caixa-email-rota";
import { ehPasta } from "@/lib/caixa-email-texto";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const pasta = q.get("pasta");
  return leituraDoPainel(() =>
    conversasComPedidos(
      { caixa: q.get("caixa") ?? "", pasta: ehPasta(pasta) ? pasta : "inbox", busca: q.get("busca") ?? "", soNaoLidas: q.get("naoLidas") === "1" },
      q.get("depois"),
    ),
  );
}
