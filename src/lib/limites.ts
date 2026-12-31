import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Quantas vezes a mesma pessoa pode repetir uma ação pública (pedido, cupom, rastreio, clube, login…). A conta fica no banco,
 * porque cada servidor da Vercel tem memória própria. Os limites são folgados de propósito: operadora de celular põe muita gente no
 * mesmo IP. Do IP e do e-mail só se guarda um código (HMAC), e a linha some sozinha. Se o banco falhar aqui, deixa passar: o limite
 * nunca pode impedir uma compra.
 */
export const LIMITES = {
  pedido: { max: 12, minutos: 30 },
  pagar: { max: 30, minutos: 15 },
  cupom: { max: 30, minutos: 10 },
  rastreio: { max: 12, minutos: 15 },
  clube: { max: 8, minutos: 60 },
  lead: { max: 30, minutos: 60 },
  avaliacao: { max: 6, minutos: 60 },
  loginPar: { max: 5, minutos: 10 },
  loginIp: { max: 15, minutos: 15 },
  loginConta: { max: 40, minutos: 15 },
} as const;

export const MUITAS_TENTATIVAS = "Muitas tentativas seguidas. Espere alguns minutos e tente de novo, ou fale com a gente.";

const codigo = (v: string) => createHmac("sha256", process.env.AUTH_SECRET ?? "limites").update(v).digest("base64url").slice(0, 22);

/** O IP de quem chamou. Na Vercel, x-real-ip é escrito por ela: não dá para inventar. */
export const ipDe = (h: Headers) => (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim();

/** Conta mais uma tentativa. false = passou do limite. `quem` vazio (sem IP) não limita. */
export async function dentroDoLimite(acao: keyof typeof LIMITES, quem: string): Promise<boolean> {
  if (!quem) return true;
  const { max, minutos } = LIMITES[acao];
  const key = `${acao}:${codigo(quem.toLowerCase())}`;
  try {
    const [r] = await db
      .insert(rateLimits)
      .values({ key, hits: 1, resetAt: sql`now() + make_interval(mins => ${minutos}::int)` })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          hits: sql`case when ${rateLimits.resetAt} <= now() then 1 else ${rateLimits.hits} + 1 end`,
          resetAt: sql`case when ${rateLimits.resetAt} <= now() then now() + make_interval(mins => ${minutos}::int) else ${rateLimits.resetAt} end`,
        },
      })
      .returning({ hits: rateLimits.hits });
    if (r.hits === 1) await db.delete(rateLimits).where(sql`${rateLimits.resetAt} < now() - interval '1 day'`);
    if (r.hits === max + 1) console.warn(`[limites] ${acao}: passou de ${max} em ${minutos} min`);
    return r.hits <= max;
  } catch (err) {
    console.error("[limites] conta não feita:", (err as Error).name);
    return true;
  }
}

/** O mesmo, pelo IP de quem chamou a server action. */
export async function ipDentroDoLimite(acao: keyof typeof LIMITES): Promise<boolean> {
  return dentroDoLimite(acao, ipDe(await headers()));
}
