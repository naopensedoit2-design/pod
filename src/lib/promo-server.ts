import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { LINHA_300G_START } from "./lancamentos";
import { pressaAberta, pressaProximaVirada } from "./pressa";
import { nextPromoChange, promoAt, type PromoId } from "./promo";

/**
 * Hora usada pelas promoções no servidor. Simulação SÓ fora de produção: com PROMO_NOW (ex.: 2026-12-11T10:00:00-03:00)
 * em dev, `next start` local ou preview, o servidor se comporta como se fosse aquele instante (hora parada).
 * Na produção da Vercel (VERCEL_ENV=production) PROMO_NOW é ignorada.
 */
export function promoNowServer(): number {
  return promoSimulatedNow() ?? Date.now();
}

/** Instante simulado (PROMO_NOW), só fora de produção; null na produção ou sem simulação. Não lê o relógio. */
export function promoSimulatedNow(): number | null {
  const raw = process.env.PROMO_NOW;
  if (!raw || process.env.VERCEL_ENV === "production") return null;
  const t = Date.parse(raw);
  return Number.isFinite(t) ? t : null;
}

/** Vida do cache que termina em `next` (mínimo de 60 s); sem data marcada, não vence sozinho. */
function cacheUntil(next: number | null, now: number) {
  if (next == null) return cacheLife("max");
  const revalidate = Math.max(60, Math.ceil((next - now) / 1000));
  cacheLife({ stale: 300, revalidate, expire: revalidate + 86_400 });
}

/**
 * Fase usada no HTML gerado no servidor (o navegador confere e corrige pela hora dele logo depois de carregar).
 * Fica no cache da vitrine até a próxima virada de fase: a vida do cache termina na virada (mínimo de 60 s) e o
 * cron /api/cron/promo invalida a tag "promo" logo depois da meia-noite.
 */
export async function getServerPromoId(): Promise<PromoId | null> {
  "use cache";
  cacheTag("promo");
  const now = promoNowServer();
  cacheUntil(nextPromoChange(now), now);
  return promoAt(now)?.id ?? null;
}

/** O desconto com pressa aceita gente nova agora? (src/lib/pressa.ts; mesma tag da virada das promoções) */
export async function getServerPressa(): Promise<boolean> {
  "use cache";
  cacheTag("promo");
  const now = promoNowServer();
  cacheUntil(pressaProximaVirada(now), now);
  return pressaAberta(now);
}

/** A página da linha 300G já tem link na loja? (de src/lib/lancamentos.ts; mesma tag da virada das promoções) */
export async function isLinha300gLive(): Promise<boolean> {
  "use cache";
  cacheTag("promo");
  const now = promoNowServer();
  const live = now >= LINHA_300G_START;
  cacheUntil(live ? null : LINHA_300G_START, now);
  return live;
}
