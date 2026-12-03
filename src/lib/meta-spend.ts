import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { expenses } from "@/db/schema";

/**
 * Lança como despesa (categoria "anuncios") o gasto diário da Meta nas campanhas com "LENTO" no nome
 * (a conta de anúncio também tem campanhas de outro negócio). Precisa de META_ADS_ACCESS_TOKEN (token de
 * usuário do sistema com ads_read) e, opcionalmente, META_AD_ACCOUNT_ID. Atualiza os últimos 7 dias, sem duplicar.
 */
export async function syncMetaAdSpend(): Promise<{ days: number; skipped?: string }> {
  const token = process.env.META_ADS_ACCESS_TOKEN;
  const account = (process.env.META_AD_ACCOUNT_ID ?? "3765004703782009").replace(/^act_/, "");
  if (!token) return { days: 0, skipped: "META_ADS_ACCESS_TOKEN não configurado" };
  const url = new URL(`https://graph.facebook.com/v21.0/act_${account}/insights`);
  url.searchParams.set("level", "campaign");
  url.searchParams.set("time_increment", "1");
  url.searchParams.set("date_preset", "last_7d");
  url.searchParams.set("fields", "campaign_name,spend,date_start");
  url.searchParams.set("filtering", JSON.stringify([{ field: "campaign.name", operator: "CONTAIN", value: "LENTO" }]));
  url.searchParams.set("limit", "500");
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Meta insights HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { data?: { spend?: string; date_start?: string }[] };
  const byDay = new Map<string, number>();
  for (const r of json.data ?? []) {
    if (!r.date_start) continue;
    byDay.set(r.date_start, (byDay.get(r.date_start) ?? 0) + Math.round(Number(r.spend ?? 0) * 100));
  }
  for (const [day, cents] of byDay) {
    if (cents <= 0) continue;
    await db
      .insert(expenses)
      .values({
        date: new Date(`${day}T12:00:00-03:00`),
        category: "anuncios",
        description: "Anúncios Meta (campanhas LENTO)",
        amountCents: cents,
        source: "meta",
        externalRef: `meta:${account}:${day}`,
      })
      .onConflictDoUpdate({ target: expenses.externalRef, set: { amountCents: sql`excluded.amount_cents` } });
  }
  return { days: byDay.size };
}
