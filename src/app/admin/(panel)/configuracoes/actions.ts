"use server";

import { refresh, updateTag } from "next/cache";
import { after } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { adminNotifyEmail, isEmailConfigured, sendEmail } from "@/lib/email";
import { infinitePayHandleFromEnv } from "@/lib/infinitepay";
import { getSettingsFresh, saveSettings } from "@/lib/settings";
import { notifySettingsChanged } from "@/lib/settings-alert";
import { settingsSchema, type StoreSettings } from "@/lib/settings-schema";
import { isYouDrawConfigured, youdraw, YouDrawError } from "@/lib/youdraw";

export async function saveSettingsAction(data: StoreSettings): Promise<{ ok: boolean; message: string }> {
  const admin = await requireAdmin();
  const parsed = settingsSchema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: `Campo inválido (${issue.path.join(" › ")}): ${issue.message}` };
  }
  const before = await getSettingsFresh();
  const next = parsed.data;
  // Conta de recebimento travada pela env: o painel não troca a InfiniteTag.
  let blocked = "";
  if (infinitePayHandleFromEnv() && next.integrations.infinitepayHandle !== before.integrations.infinitepayHandle) {
    next.integrations.infinitepayHandle = before.integrations.infinitepayHandle;
    blocked = "Tentativa de trocar a InfiniteTag pelo painel foi ignorada (definida na Vercel).";
  }
  await saveSettings(next);
  updateTag("settings");
  refresh();
  after(() => notifySettingsChanged(before, next, admin.email, blocked).catch((err) => console.error("[settings] falha no alerta", err)));
  return {
    ok: true,
    message: blocked
      ? "Configurações salvas, exceto a InfiniteTag: ela é definida na Vercel por segurança."
      : "Configurações salvas. A loja já está atualizada.",
  };
}

export async function testYouDrawAction(): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  if (!isYouDrawConfigured()) return { ok: false, message: "YOUDRAW_API_KEY não definida." };
  try {
    const acc = await youdraw.account();
    return { ok: true, message: `Conectado: ${acc.name} (${acc.environment === "live" ? "produção" : "sandbox"}).` };
  } catch (err) {
    return { ok: false, message: err instanceof YouDrawError ? err.describe() : (err as Error).message };
  }
}

export async function testEmailAction(): Promise<{ ok: boolean; message: string }> {
  const admin = await requireAdmin();
  const settings = await getSettingsFresh();
  const to = adminNotifyEmail(settings) ?? admin.email;
  const r = await sendEmail({
    to,
    subject: `Teste de e-mail — ${settings.brand.name}`,
    html: `<p>Se você recebeu esta mensagem, os e-mails da loja estão funcionando. ✦</p>`,
  });
  if (!isEmailConfigured())
    return { ok: false, message: "Nenhum provedor configurado (SMTP_USER + SMTP_PASS do Gmail, ou RESEND_API_KEY): o e-mail só foi registrado no log." };
  return r.ok ? { ok: true, message: `E-mail de teste enviado para ${to}.` } : { ok: false, message: r.error ?? "Falha no envio." };
}
