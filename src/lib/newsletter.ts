import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/** Descadastro da newsletter: o e-mail sai da lista gravando `newsletter-unsub:<e-mail>` em data_patches (sem mexer no schema). */
const secret = () => process.env.CRON_SECRET ?? "";

export function unsubToken(email: string) {
  return createHmac("sha256", secret()).update(`newsletter-unsub:${email.trim().toLowerCase()}`).digest("hex").slice(0, 32);
}

export function unsubTokenOk(email: string, token: string) {
  if (!secret() || !email || !token) return false;
  const a = Buffer.from(unsubToken(email));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function unsubUrl(baseUrl: string, email: string) {
  return `${baseUrl}/api/newsletter/sair?e=${encodeURIComponent(email.trim().toLowerCase())}&t=${unsubToken(email)}`;
}

export async function unsubscribe(email: string) {
  await db.execute(sql`insert into data_patches (id) values (${"newsletter-unsub:" + email.trim().toLowerCase()}) on conflict do nothing`);
}

export async function isUnsubscribed(email: string) {
  const r = await db.execute(sql`select 1 from data_patches where id = ${"newsletter-unsub:" + email.trim().toLowerCase()}`);
  return r.length > 0;
}
