import "server-only";
import { formatDateTime } from "./format";
import { adminNotifyEmail, sendEmail } from "./email";
import { getSettingsFresh } from "./settings";
import { getBaseUrl } from "./site-url";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Para onde vão o código de acesso e os avisos: os e-mails do dono na Vercel (ADMIN_NOTIFY_EMAIL), fora do alcance do painel. */
export async function emailsDoDono(): Promise<string | null> {
  return adminNotifyEmail(await getSettingsFresh());
}

/** "gestor@gmail.com" → "ge***@gmail.com" (na tela de quem está entrando). */
export const mascarar = (lista: string) =>
  lista.split(/[,;]+/).map((e) => e.trim().replace(/^(.{2})[^@]*@/, "$1***@")).join(" e ");

/** E-mail curto ao dono. Nunca lança: o aviso não pode atrapalhar quem está usando a loja. */
export async function avisarSeguranca(titulo: string, linhas: string[]): Promise<boolean> {
  try {
    const to = await emailsDoDono();
    if (!to) return false;
    const base = await getBaseUrl();
    const r = await sendEmail({
      to,
      subject: `🔒 ${titulo}`,
      html: `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px"><h1 style="font-size:18px">${esc(titulo)}</h1>
${linhas.map((l) => `<p>${esc(l)}</p>`).join("\n")}
<p><a href="${esc(base)}/admin/conta">Abrir Minha conta</a></p><p style="color:#777;font-size:13px">${esc(formatDateTime(new Date()))}, horário de Brasília.</p></div>`,
    });
    return r.ok;
  } catch (err) {
    console.error("[seguranca] aviso não enviado:", (err as Error).name);
    return false;
  }
}

/** De onde veio o acesso, para o aviso: cidade e aparelho, aproximados (a Vercel informa a cidade pelo IP). */
export function deOnde(h: Headers): string {
  let cidade = h.get("x-vercel-ip-city") ?? "";
  try {
    cidade = decodeURIComponent(cidade);
  } catch {
    // fica como veio
  }
  const lugar = [cidade, h.get("x-vercel-ip-country-region"), h.get("x-vercel-ip-country")].filter(Boolean).join(", ");
  const ua = h.get("user-agent") ?? "";
  const aparelho = /iPhone|iPad/.test(ua) ? "iPhone ou iPad" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "aparelho não identificado";
  return `${aparelho}${lugar ? `, perto de ${lugar}` : ""}`;
}
