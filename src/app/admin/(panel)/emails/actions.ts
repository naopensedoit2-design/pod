"use server";

import { requireAdmin } from "@/lib/auth";
import { ehId, encaminhar, enderecoDaCaixa, enviarNova, falha, mudarConversa, responder, salvarAjustesDaCaixa, type AnexoEnvio } from "@/lib/caixa-email";
import { ehPasta, lerDestinatarios, LIMITE_ANEXOS, limparAssunto, MAXIMO_DE_ANEXOS } from "@/lib/caixa-email-texto";
import type { Falha, ResultadoEnvio } from "@/lib/caixa-email-tipos";

type Resultado = { ok: true } | Falha;

/** Arquivar, mandar para o spam ou a lixeira, e trazer de volta. Nada é apagado na hora: a lixeira da Resend guarda 30 dias. */
export async function moverConversaAction(apelido: string, conversaId: string, pasta: string): Promise<Resultado> {
  await requireAdmin();
  const caixa = enderecoDaCaixa(apelido);
  if (!caixa || !ehId(conversaId) || !ehPasta(pasta) || pasta === "sent") return falha("nao-encontrada");
  return mudarConversa(caixa, conversaId, { folder: pasta });
}

export async function marcarLidaAction(apelido: string, conversaId: string, lida: boolean): Promise<Resultado> {
  await requireAdmin();
  const caixa = enderecoDaCaixa(apelido);
  if (!caixa || !ehId(conversaId)) return falha("nao-encontrada");
  return mudarConversa(caixa, conversaId, { read: Boolean(lida) });
}

/** Nome que o cliente vê e assinatura da caixa. */
export async function salvarAjustesAction(apelido: string, nome: string, assinatura: string): Promise<Resultado> {
  await requireAdmin();
  const caixa = enderecoDaCaixa(apelido);
  if (!caixa) return falha("nao-encontrada");
  return salvarAjustesDaCaixa(caixa, String(nome ?? ""), String(assinatura ?? ""));
}

const campo = (fd: FormData, nome: string) => {
  const v = fd.get(nome);
  return typeof v === "string" ? v : "";
};

async function lerAnexos(fd: FormData): Promise<{ ok: true; anexos: AnexoEnvio[] } | Falha> {
  const arquivos = fd.getAll("anexos").filter((f): f is File => f instanceof File && f.size > 0);
  if (arquivos.length > MAXIMO_DE_ANEXOS) return falha("recusada", `No máximo ${MAXIMO_DE_ANEXOS} arquivos por mensagem.`);
  if (arquivos.reduce((s, f) => s + f.size, 0) > LIMITE_ANEXOS) return falha("recusada", "Os arquivos passam de 4 MB juntos. Mande menos ou use um link.");
  const anexos = await Promise.all(
    arquivos.map(async (f) => ({
      filename: f.name.replace(/[\u0000-\u001f\u007f/\\]+/g, "-").slice(0, 180) || "arquivo",
      content: Buffer.from(await f.arrayBuffer()).toString("base64"),
      content_type: /^[\w.+-]+\/[\w.+-]+$/.test(f.type) ? f.type : "application/octet-stream",
    })),
  );
  return { ok: true, anexos };
}

/**
 * Envia de verdade: resposta, mensagem nova ou encaminhamento. `idem` é a chave da tentativa (feita no navegador): se a internet
 * cair no meio e a pessoa tocar de novo, a Resend reconhece e não manda duas vezes.
 */
export async function enviarAction(fd: FormData): Promise<ResultadoEnvio> {
  await requireAdmin();
  const caixa = enderecoDaCaixa(campo(fd, "caixa"));
  const idem = campo(fd, "idem");
  const texto = campo(fd, "texto").slice(0, 100_000);
  const modo = campo(fd, "modo");
  if (!caixa || !ehId(idem)) return falha("nao-encontrada");
  if (!texto.trim() && modo !== "encaminhar") return falha("recusada", "Escreva a mensagem antes de enviar.");
  const a = await lerAnexos(fd);
  if (!a.ok) return a;

  if (modo === "responder") {
    const conversaId = campo(fd, "conversa");
    const mensagemId = campo(fd, "mensagem");
    if (!ehId(conversaId) || !ehId(mensagemId)) return falha("nao-encontrada");
    const r = await responder({ caixa, conversaId, mensagemId, texto, paraTodos: campo(fd, "todos") === "1", anexos: a.anexos, idem });
    return r.ok ? { ok: true, texto: "Resposta enviada." } : r;
  }

  const { certos: para, errados } = lerDestinatarios(campo(fd, "para"));
  if (errados.length) return falha("recusada", `Confira o endereço: ${errados[0].slice(0, 80)}`);
  if (!para.length) return falha("recusada", "Diga para quem vai a mensagem.");
  if (para.length > 10) return falha("recusada", "No máximo 10 pessoas por mensagem.");

  if (modo === "encaminhar") {
    const conversaId = campo(fd, "conversa");
    const mensagemId = campo(fd, "mensagem");
    if (!ehId(conversaId) || !ehId(mensagemId)) return falha("nao-encontrada");
    const r = await encaminhar({ caixa, conversaId, mensagemId, para, texto, anexos: a.anexos, idem });
    return r.ok ? { ok: true, texto: "Mensagem encaminhada." } : r;
  }

  const assunto = limparAssunto(campo(fd, "assunto"));
  if (!assunto) return falha("recusada", "Escreva o assunto.");
  const r = await enviarNova({ caixa, para, assunto, texto, anexos: a.anexos, idem });
  return r.ok ? { ok: true, texto: "Mensagem enviada." } : r;
}
