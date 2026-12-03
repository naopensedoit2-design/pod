"use server";

import { refresh } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { expenses } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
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
