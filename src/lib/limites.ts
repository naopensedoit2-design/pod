import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";
import { avisarSeguranca } from "./aviso-seguranca";

/**
 * Quantas vezes a mesma pessoa pode repetir uma ação pública (pedido, cupom, rastreio, clube, login…). A conta fica no banco,
 * porque cada servidor da Vercel tem memória própria. Os limites são folgados de propósito: operadora de celular põe muita gente no
 * mesmo IP. Do IP e do e-mail só se guarda um código (HMAC), e a linha some sozinha. Se o banco falhar aqui, deixa passar: o limite
 * nunca pode impedir uma compra.
 */
export const LIMITES = {
  pedido: { max: 12, minutos: 30 },
  pedidoEmail: { max: 6, minutos: 60 },
  pagar: { max: 30, minutos: 15 },
  cupom: { max: 30, minutos: 10 },
  pressa: { max: 120, minutos: 60 },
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
    if (r.hits === max + 1) {
      console.warn(`[limites] ${acao}: passou de ${max} em ${minutos} min`);
      if (AVISAR[acao]) after(() => avisarUmaVez(acao));
    }
    return r.hits <= max;
  } catch (err) {
    console.error("[limites] conta não feita:", (err as Error).name);
    return true;
  }
}

/** O que o dono fica sabendo por e-mail quando alguém passa do limite. */
const AVISAR: Partial<Record<keyof typeof LIMITES, string>> = {
  pedido: "Alguém criou muitos pedidos seguidos na loja e foi barrado. Pedidos com nome estranho e sem pagamento podem ser arquivados.",
  loginPar: "Alguém errou a senha do painel várias vezes seguidas e foi barrado por alguns minutos.",
  loginIp: "Alguém tentou entrar no painel muitas vezes e foi barrado por alguns minutos.",
  loginConta: "Muitas tentativas de entrar no painel, de lugares diferentes. Foram barradas.",
};

/** No máximo um aviso por assunto a cada 6 horas: quem ataca não enche a caixa do dono. */
async function avisarUmaVez(acao: keyof typeof LIMITES) {
  try {
    const [r] = await db
      .insert(rateLimits)
      .values({ key: `aviso:${acao}`, hits: 1, resetAt: sql`now() + interval '6 hours'` })
      .onConflictDoUpdate({ target: rateLimits.key, set: { resetAt: sql`now() + interval '6 hours'` }, setWhere: sql`${rateLimits.resetAt} <= now()` })
      .returning({ key: rateLimits.key });
    if (r) await avisarSeguranca("Tentativas barradas na loja", [AVISAR[acao] ?? "", "A proteção funcionou e você não precisa fazer nada. Se continuar, fale com o gerente."]);
  } catch (err) {
    console.error("[limites] aviso não feito:", (err as Error).name);
  }
}

/** O mesmo, pelo IP de quem chamou a server action. */
export async function ipDentroDoLimite(acao: keyof typeof LIMITES): Promise<boolean> {
  return dentroDoLimite(acao, ipDe(await headers()));
}
