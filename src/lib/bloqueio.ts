import "server-only";
import { inArray, sql, type SQLWrapper } from "drizzle-orm";
import { db } from "@/db";
import { buyerBlocks } from "@/db/schema";
import { onlyDigits } from "./format";

/**
 * Compradores bloqueados pelo dono (dono, 31/12/2026), pelo CPF e pelo e-mail de um pedido. O botão fica no pedido, no painel. Quem está
 * na lista não cria pedido, não gera pagamento e não recebe lembrete nem e-mail do clube. CPF e e-mail ficam só no banco: nunca no código.
 * Se o banco falhar aqui, deixa passar: a lista não pode impedir a compra dos outros.
 */
type Comprador = { document?: string | null; email?: string | null };

export function chavesDoComprador({ document, email }: Comprador): string[] {
  const cpf = onlyDigits(document ?? "");
  const mail = (email ?? "").trim().toLowerCase();
  return [cpf && `cpf:${cpf}`, mail && `email:${mail}`].filter(Boolean) as string[];
}

/** Está na lista? `contar`: soma uma tentativa barrada, que aparece no pedido, no painel. */
export async function compradorBloqueado(quem: Comprador, { contar = false } = {}): Promise<boolean> {
  const chaves = chavesDoComprador(quem);
  if (!chaves.length) return false;
  try {
    const achou = contar
      ? await db
          .update(buyerBlocks)
          .set({ attempts: sql`${buyerBlocks.attempts} + 1`, lastAttemptAt: new Date() })
          .where(inArray(buyerBlocks.key, chaves))
          .returning({ key: buyerBlocks.key })
      : await db.select({ key: buyerBlocks.key }).from(buyerBlocks).where(inArray(buyerBlocks.key, chaves));
    if (achou.length && contar) console.warn("[seguranca] tentativa de comprador bloqueado barrada");
    return achou.length > 0;
  } catch (err) {
    console.error("[seguranca] lista de bloqueio não lida:", (err as Error).name);
    return false;
  }
}

/** Para as consultas de envio: o e-mail desta coluna não está na lista. */
export const emailLiberado = (coluna: SQLWrapper) =>
  sql`not exists (select 1 from buyer_blocks b where b.key = 'email:' || lower(trim(${coluna})))`;

/** Limpeza de IP e navegador dos pedidos antigos: o do comprador bloqueado fica guardado, porque é prova. */
export const compradorLiberado = (cpf: SQLWrapper, email: SQLWrapper) =>
  sql`not exists (select 1 from buyer_blocks b where b.key in ('cpf:' || regexp_replace(${cpf}, '\\D', '', 'g'), 'email:' || lower(trim(${email}))))`;

/** Situação para o painel: null = liberado. */
export async function situacaoDoBloqueio(quem: Comprador): Promise<{ tentativas: number; ultima: Date | null } | null> {
  const chaves = chavesDoComprador(quem);
  if (!chaves.length) return null;
  const linhas = await db.select().from(buyerBlocks).where(inArray(buyerBlocks.key, chaves));
  if (!linhas.length) return null;
  const ultimas = linhas.map((l) => l.lastAttemptAt?.getTime() ?? 0);
  return { tentativas: Math.max(...linhas.map((l) => l.attempts)), ultima: Math.max(...ultimas) ? new Date(Math.max(...ultimas)) : null };
}

export async function bloquearComprador(quem: Comprador & { number: number }) {
  const chaves = chavesDoComprador(quem);
  if (chaves.length) await db.insert(buyerBlocks).values(chaves.map((key) => ({ key, orderNumber: quem.number }))).onConflictDoNothing();
}

export async function desbloquearComprador(quem: Comprador) {
  const chaves = chavesDoComprador(quem);
  if (chaves.length) await db.delete(buyerBlocks).where(inArray(buyerBlocks.key, chaves));
}
