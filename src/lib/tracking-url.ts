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
  // J&T: o link da YouDraw (m.jtexpress.com.br/?waybillNo=…) sem o "m." cai na página inicial deles (com aviso de
  // golpe). Vai direto para a página de rastreio; ela pede o código e um quebra-cabeça, então a loja mostra o código
  // com botão de copiar (isJtTracking).
  if (isJtTracking(u.toString())) {
    const code = u.searchParams.get("waybillNo") ?? u.searchParams.get("billcode") ?? "";
    return `https://www.jtexpress.com.br/trajectoryQuery${code ? `?waybillNo=${encodeURIComponent(code)}` : ""}`;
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

/** Rastreio da J&T Express (o site deles pede o código e um quebra-cabeça: a loja explica o passo a passo). */
export function isJtTracking(url: string | null | undefined, carrier?: string | null): boolean {
  return /jtexpress|j\s*&\s*t/i.test(`${url ?? ""} ${carrier ?? ""}`);
}
