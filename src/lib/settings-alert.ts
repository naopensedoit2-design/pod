import "server-only";
import { sendEmail } from "./email";
import type { StoreSettings } from "./settings-schema";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Lista os campos (ex.: "integrations.infinitepayHandle") que mudaram entre duas versões das configurações. */
export function changedSettingsFields(before: unknown, after: unknown, prefix = ""): string[] {
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  if (isObj(before) && isObj(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].flatMap((k) => changedSettingsFields(before[k], after[k], prefix ? `${prefix}.${k}` : k));
  }
  return JSON.stringify(before) === JSON.stringify(after) ? [] : [prefix || "(raiz)"];
}

const deliverable = (e: string | null | undefined): e is string =>
  Boolean(e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !/\.(local|test|example)$/i.test(e));

/**
 * Alerta de segurança: qualquer mudança nas configurações pelo painel gera log e e-mail ao admin
 * (ADMIN_NOTIFY_EMAIL / ADMIN_EMAIL da env, o e-mail da empresa ANTES da mudança e quem alterou).
 * Só nomes dos campos — nunca valores.
 */
export async function notifySettingsChanged(before: StoreSettings, after: StoreSettings, actorEmail: string, extraNote = "") {
  const fields = changedSettingsFields(before, after);
  if (!fields.length && !extraNote) return;
  const when = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  console.warn(`[settings] alteradas por ${actorEmail} em ${when}: ${fields.join(", ") || "(nenhum campo)"}${extraNote ? ` | ${extraNote}` : ""}`);

  const to = [...new Set([...(process.env.ADMIN_NOTIFY_EMAIL ?? "").split(/[,;\s]+/), process.env.ADMIN_EMAIL, before.company.email, actorEmail].map((e) => e?.trim().toLowerCase()))].filter(deliverable);
  if (!to.length) {
    console.warn("[settings] alerta sem destinatário válido (defina ADMIN_NOTIFY_EMAIL na Vercel).");
    return;
  }
  const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">
<h1 style="font-size:18px">Configurações da loja alteradas</h1>
<p>Por <strong>${esc(actorEmail)}</strong> em ${esc(when)} (horário de Brasília).</p>
${fields.length ? `<p>Campos alterados:</p><ul>${fields.map((f) => `<li><code>${esc(f)}</code></li>`).join("")}</ul>` : ""}
${extraNote ? `<p><strong>${esc(extraNote)}</strong></p>` : ""}
<p style="color:#555;font-size:13px">Se não foi você, troque a senha do painel e confira Configurações → Integrações.</p></div>`;
  await Promise.all(to.map((addr) => sendEmail({ to: addr, subject: `⚠️ Configurações da loja alteradas (${fields.length} campo${fields.length === 1 ? "" : "s"})`, html })));
}
