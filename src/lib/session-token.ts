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

/** Quem entrou e quando (ms), ou null quando o cookie falta, foi inventado, foi alterado ou venceu. `key`: a chave que assinou. */
export async function readSignedId(token: string | null | undefined, key: () => Uint8Array = secretKey): Promise<{ id: number; at: number } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    return Number.isInteger(id) && id > 0 ? { id, at: (payload.iat ?? 0) * 1000 } : null;
  } catch {
    return null;
  }
}

export async function readSessionToken(token: string | null | undefined): Promise<number | null> {
  return (await readSignedId(token))?.id ?? null;
}

/** A sessão (ou o aparelho) foi criada antes do último "sair de todos"? O token guarda só os segundos. */
export function isRevoked(at: number, sessionsAfter: Date | null | undefined): boolean {
  return Boolean(sessionsAfter) && at < Math.floor(sessionsAfter!.getTime() / 1000) * 1000;
}
