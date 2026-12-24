"use server";

import { requireAdmin } from "@/lib/auth";
import { createReportKey } from "@/lib/report-key";

/** "Gerar chave do gerente": devolve a chave uma única vez (no banco fica só o hash). Gerar outra cancela a anterior. */
export async function gerarChaveAction(): Promise<{ chave: string }> {
  await requireAdmin();
  return { chave: await createReportKey() };
}
