"use server";

import bcrypt from "bcryptjs";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminUsers } from "@/db/schema";
import { createSession, destroySession, hashPassword, requireAdmin } from "@/lib/auth";
import { avisarSeguranca } from "@/lib/aviso-seguranca";
import { confirmarAparelho } from "@/lib/codigo-acesso";
import { dentroDoLimite } from "@/lib/limites";

type Result = { ok: boolean; message: string } | null;

export async function changePasswordAction(_prev: Result, fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  if (next.length < 10) return { ok: false, message: "A nova senha precisa ter pelo menos 10 caracteres." };
  if (next.length > 72) return { ok: false, message: "Senha longa demais (até 72 caracteres)." };
  if (!(await dentroDoLimite("loginPar", `senha|${admin.id}`))) return { ok: false, message: "Muitas tentativas. Aguarde 10 minutos." };
  const user = await db.query.adminUsers.findFirst({ where: eq(adminUsers.id, admin.id) });
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) return { ok: false, message: "Senha atual incorreta." };
  if (next === current) return { ok: false, message: "Escolha uma senha diferente da atual." };
  await db.update(adminUsers).set({ passwordHash: await hashPassword(next), sessionsAfter: new Date() }).where(eq(adminUsers.id, admin.id));
  // Os outros aparelhos saem na hora; este continua
  await createSession(admin);
  await confirmarAparelho(admin.id);
  after(() => avisarSeguranca("Senha do painel trocada", ["A senha foi trocada em Minha conta, e todos os outros aparelhos saíram.", "Se não foi você, responda este e-mail agora."]));
  return { ok: true, message: "Senha alterada. Os outros aparelhos saíram." };
}

/** Derruba todas as sessões e aparelhos liberados desta conta, inclusive este. */
export async function signOutEverywhereAction(): Promise<void> {
  const admin = await requireAdmin();
  await db.update(adminUsers).set({ sessionsAfter: new Date(Date.now() + 1000) }).where(eq(adminUsers.id, admin.id));
  await destroySession();
  redirect("/admin/login");
}

export async function addAdminAction(_prev: Result, fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const parsed = z
    .object({ email: z.string().trim().toLowerCase().email(), name: z.string().trim().default(""), password: z.string().min(10).max(72) })
    .safeParse({ email: fd.get("email"), name: fd.get("name") ?? "", password: fd.get("password") });
  if (!parsed.success) return { ok: false, message: "Informe e-mail válido e senha com 10 caracteres ou mais." };
  const exists = await db.query.adminUsers.findFirst({ where: eq(sql`lower(${adminUsers.email})`, parsed.data.email) });
  if (exists) return { ok: false, message: "Já existe um administrador com esse e-mail." };
  await db.insert(adminUsers).values({ email: parsed.data.email, name: parsed.data.name, passwordHash: await hashPassword(parsed.data.password) });
  after(() => avisarSeguranca("Novo administrador no painel", [`${admin.email} deu acesso ao painel para ${parsed.data.email}.`, "Se não foi você, remova o acesso em Minha conta e troque a senha."]));
  refresh();
  return { ok: true, message: "Administrador criado." };
}

export async function removeAdminAction(id: number) {
  const admin = await requireAdmin();
  if (id === admin.id) return { ok: false, message: "Você não pode remover a si mesmo." };
  await db.delete(adminUsers).where(eq(adminUsers.id, id));
  refresh();
  return { ok: true, message: "Removido." };
}
