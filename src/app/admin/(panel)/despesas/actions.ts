"use server";

import { refresh, updateTag } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { expenses, settings } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { lerPremissas, PREMISSAS_PADRAO, type Premissas } from "@/lib/breakeven";
import { parseBRL } from "@/lib/format";

type Result = { ok: boolean; message: string } | null;
const CATS = ["anuncios", "ferramentas", "dominio", "amostras", "frete", "impostos", "outros"];
const RECS = ["unica", "mensal", "anual"];

export async function saveExpenseAction(_prev: Result, fd: FormData): Promise<Result> {
  await requireAdmin();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const id = Number(fd.get("id")) || null;
  const amountCents = parseBRL(s("amount"));
  if (amountCents <= 0) return { ok: false, message: "Informe o valor." };
  const day = s("date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { ok: false, message: "Informe a data." };
  const values = {
    date: new Date(`${day}T12:00:00-03:00`),
    category: CATS.includes(s("category")) ? s("category") : "outros",
    description: s("description").slice(0, 200),
    amountCents,
    recurrence: RECS.includes(s("recurrence")) ? s("recurrence") : "unica",
  };
  if (id) await db.update(expenses).set(values).where(eq(expenses.id, id));
  else await db.insert(expenses).values(values);
  refresh();
  return { ok: true, message: id ? "Despesa atualizada." : "Despesa registrada." };
}

export async function deleteExpenseAction(id: number) {
  await requireAdmin();
  await db.delete(expenses).where(eq(expenses.id, id));
  refresh();
  return { ok: true, message: "Despesa excluída." };
}

/** Grava as premissas do resultado (Configurações → finance) sem mexer no resto das configurações. */
async function gravarPremissas(p: Premissas) {
  const finance = JSON.stringify({ impostoPct: p.impostoPct, margemCents: p.margemCents });
  await db
    .update(settings)
    .set({ data: sql`jsonb_set(coalesce(${settings.data}, '{}'::jsonb), '{finance}', (${finance})::jsonb)`, updatedAt: new Date() })
    .where(eq(settings.id, "store"));
  updateTag("settings");
  refresh();
}

/** "Salvar" do bloco Resultado: imposto e taxa estimados (%) e sobra média por pedido (R$). */
export async function savePremissasAction(_prev: Result, fd: FormData): Promise<Result> {
  await requireAdmin();
  const r = lerPremissas(String(fd.get("impostoPct") ?? ""), String(fd.get("margem") ?? ""));
  if (!r.ok) return { ok: false, message: r.erro };
  await gravarPremissas(r.premissas);
  return { ok: true, message: "Salvo. A conta já foi refeita." };
}

/** "Restaurar padrão": 1% e R$ 70 (src/lib/breakeven.ts). */
export async function resetPremissasAction() {
  await requireAdmin();
  await gravarPremissas(PREMISSAS_PADRAO);
  return { ok: true, message: "Padrão restaurado (1% e R$ 70)." };
}
