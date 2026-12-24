import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";

/**
 * Chave do relatório de anúncios (/api/relatorio/anuncios), para o gerente consultar saldo e gasto sem o painel aberto.
 * O dono gera no cartão "Anúncios agora" do /admin e guarda como segredo de rede do ambiente (cabeçalho X-Lento-Key).
 * A chave aparece uma vez só: no banco fica apenas o hash, numa linha própria da tabela `settings` (não é a linha "store",
 * então salvar as Configurações não mexe nela). Gerar outra cancela a anterior na hora.
 */
export const REPORT_KEY_HEADER = "x-lento-key";
const ROW = "report-key";

const sha256 = (v: string) => createHash("sha256").update(v).digest();

/** Compara em tempo constante a chave recebida com o hash guardado. Vazio, curto demais ou hash inválido = não. */
export function keyMatches(given: string | null | undefined, hashHex: string | null | undefined): boolean {
  const key = given?.trim() ?? "";
  if (key.length < 32 || !hashHex || !/^[0-9a-f]{64}$/.test(hashHex)) return false;
  return timingSafeEqual(sha256(key), Buffer.from(hashHex, "hex"));
}

export const newReportKey = () => {
  const key = randomBytes(32).toString("base64url");
  return { key, hash: sha256(key).toString("hex") };
};

async function readRow() {
  const row = await db.query.settings.findFirst({ where: eq(settings.id, ROW) });
  const hash = row?.data?.hash;
  return row && typeof hash === "string" ? { hash, createdAt: row.updatedAt } : null;
}

/** Cria (ou troca) a chave e devolve o valor, que não é guardado em lugar nenhum. Só chame depois de requireAdmin(). */
export async function createReportKey(): Promise<string> {
  const { key, hash } = newReportKey();
  const data = { hash };
  const updatedAt = new Date();
  await db.insert(settings).values({ id: ROW, data, updatedAt }).onConflictDoUpdate({ target: settings.id, set: { data, updatedAt } });
  return key;
}

/** Quando a chave atual foi criada (null = ainda não existe). */
export async function reportKeyCreatedAt(): Promise<Date | null> {
  return (await readRow())?.createdAt ?? null;
}

export async function checkReportKey(given: string | null): Promise<boolean> {
  if (!given?.trim()) return false; // sem cabeçalho: nem consulta o banco
  return keyMatches(given, (await readRow())?.hash);
}
