import { jwtVerify } from "jose";

/**
 * O cookie da sessão do painel, lido e conferido. Leve de propósito (sem banco): a porta do painel (`src/proxy.ts`) usa em toda página, e
 * `getAdmin` (`src/lib/auth.ts`) usa antes de conferir no banco se a pessoa ainda é administradora.
 */
export const SESSION_COOKIE = "loja_admin";

export function secretKey() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("Defina AUTH_SECRET (mínimo 16 caracteres) nas variáveis de ambiente.");
  return new TextEncoder().encode(s);
}

/** Id de quem entrou, ou null quando o cookie falta, foi inventado, foi alterado ou venceu. */
export async function readSessionToken(token: string | null | undefined): Promise<number | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}
