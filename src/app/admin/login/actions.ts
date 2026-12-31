"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, destroySession, verifyLogin } from "@/lib/auth";
import { dentroDoLimite, ipDe } from "@/lib/limites";

export async function loginAction(_prev: unknown, formData: FormData) {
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
  await createSession(admin);
  redirect("/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}
