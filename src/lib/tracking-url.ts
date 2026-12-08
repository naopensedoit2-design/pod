/**
 * Link de rastreio da transportadora sem a versão "mobile": a YouDraw às vezes manda m.site, /mobile ou
 * /app/mobile, que abre a tela de celular até no desktop. Usamos a versão canônica (responsiva) para todos.
 */
export function canonicalTrackingUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return raw;
  }
  if (u.protocol === "http:") u.protocol = "https:";
  u.hostname = u.hostname.replace(/^(m|mobile)\./i, "");
  u.pathname = u.pathname.replace(/\/(m|mobile)(?=\/|$)/gi, "") || "/";
  for (const k of ["mobile", "m", "isMobile", "device", "view"]) {
    const v = u.searchParams.get(k);
    if (v && /^(1|true|mobile|m)$/i.test(v)) u.searchParams.delete(k);
  }
  return u.toString();
}
