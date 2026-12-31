"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adminUsers } from "@/db/schema";
import { createSession, destroySession, verifyLogin, type AdminSession } from "@/lib/auth";
import { avisarSeguranca, deOnde } from "@/lib/aviso-seguranca";
import { aparelhoConfirmado, codigoDesligado, conferirCodigo, confirmarAparelho, mandarCodigo } from "@/lib/codigo-acesso";
import { dentroDoLimite, ipDe } from "@/lib/limites";

/** `destino`: o código foi enviado (e-mails mascarados) e a tela pede os 6 números. */
export type LoginState = { error?: string; destino?: string } | null;

async function entrar(admin: AdminSession) {
  await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, admin.id));
  await createSession(admin);
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").slice(0, 200);
  const password = String(formData.get("password") ?? "").slice(0, 200);
  const ip = ipDe(await headers());
  // Por pessoa e conta, por pessoa, e um teto alto por conta (quem ataca de muitos lugares não tranca o dono fora à toa).
  const ok = (await dentroDoLimite("loginPar", `${ip}|${email}`)) && (await dentroDoLimite("loginIp", ip)) && (await dentroDoLimite("loginConta", email));
  if (!ok) return { error: "Muitas tentativas. Aguarde 15 minutos." };

  const admin = await verifyLogin(email, password);
  if (!admin) {
    console.warn("[seguranca] login recusado no painel");
    return { error: "E-mail ou senha incorretos." };
  }
  if (!codigoDesligado() && !(await aparelhoConfirmado(admin.id))) {
    const destino = await mandarCodigo(admin.id);
    return destino ? { destino } : { error: "Não conseguimos enviar o código de acesso agora. Tente de novo em instantes." };
  }
  await entrar(admin);
  redirect("/admin");
}

export async function confirmCodeAction(prev: LoginState, formData: FormData): Promise<LoginState> {
  const h = await headers();
  if (!(await dentroDoLimite("loginIp", ipDe(h)))) return { error: "Muitas tentativas. Aguarde 15 minutos." };
  const r = await conferirCodigo(String(formData.get("code") ?? "").slice(0, 20));
  if ("erro" in r) return r.acabou ? { error: r.erro } : { error: r.erro, destino: prev?.destino ?? "seu e-mail" };
  const admin = await db.query.adminUsers.findFirst({ where: eq(adminUsers.id, r.adminId), columns: { id: true, email: true, name: true } });
  if (!admin) return { error: "Entre com a senha de novo." };
  await confirmarAparelho(admin.id);
  await entrar(admin);
  const onde = deOnde(h);
  after(() => avisarSeguranca("Novo aparelho entrou no painel", [`Entrou com a senha e o código: ${onde}.`, "Foi você? Não precisa fazer nada. Se não foi, toque em “Sair de todos os aparelhos” e troque a senha."]));
  redirect("/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}
