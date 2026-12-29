import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import type { clubLastCallEmail, ClubEmailProduct } from "./email-templates";
import { E08, LUCKY_300G, NEW_LUXURY, PACE_300G } from "./lancamentos";
import { promoAt, PROGRESSIVO_END, quoteCart, tierSteps } from "./promo";
import { RECESS_END } from "./recess";
import type { StoreSettings } from "./settings-schema";

/**
 * Conteúdo do e-mail de última chamada do desconto progressivo (31/12/2026) para o clube, conferido com a loja na hora do envio:
 * só monta no último dia da promoção e com as contas que a arte promete (15, 20 e 25%). Fora disso devolve o motivo e nada sai.
 */
export const LAST_CALL = { patch: "newsletter:ultima-chamada-31-12:v1", from: Date.parse("2026-12-31T00:00:00-03:00"), until: Date.parse("2026-12-31T22:00:00-03:00") } as const;

const EXAMPLE_CENTS = 11990;

const NOVAS: { slug: string; name: string; detail: string; image: string }[] = [
  { slug: NEW_LUXURY, name: "New Luxury", detail: "Corte boxy, 220 g/m²", image: "/email/novo-new-luxury.jpg" },
  { slug: PACE_300G, name: "Ninguém perguntou o pace", detail: "Linha 300G", image: "/email/novo-pace.jpg" },
  { slug: LUCKY_300G, name: "Lucky", detail: "Linha 300G", image: "/email/novo-lucky.jpg" },
  { slug: E08, name: "E08", detail: "Oversized em suedine", image: "/email/novo-e08.jpg" },
];

type Content = Omit<Parameters<typeof clubLastCallEmail>[2], "unsubUrl">;

export async function lastCallContent(settings: StoreSettings, now: number): Promise<{ ok: true; content: Content } | { ok: false; reason: string }> {
  const phase = promoAt(now);
  if (phase?.id !== "progressivo" || phase.bundle?.kind !== "tiers" || phase.endsAt !== PROGRESSIVO_END) return { ok: false, reason: "o desconto progressivo não está valendo" };
  const tiers = phase.bundle.tiers;
  if (tiers.map((t) => `${t.min}:${t.percent}`).join() !== "2:15,3:20,4:25") return { ok: false, reason: "as faixas mudaram: a arte do topo está errada" };
  if (settings.sales.freeShippingThresholdCents > EXAMPLE_CENTS) return { ok: false, reason: "o frete grátis mudou" };
  const rows = await db.select({ slug: products.slug, status: products.status, priceCents: products.priceCents }).from(products).where(eq(products.status, "active"));
  if (!rows.some((r) => r.slug.startsWith("camiseta-") && r.priceCents === EXAMPLE_CENTS)) return { ok: false, reason: "não há camiseta no preço do exemplo" };
  const q = quoteCart({ lines: [{ key: 1, unitPriceCents: EXAMPLE_CENTS, quantity: 3, title: "Camiseta" }], promo: phase, pixPercent: phase.pixDiscountPercent });
  const pixCents = q.pixItemsCents;
  if (pixCents !== 25898) return { ok: false, reason: `a conta do exemplo não bateu (${pixCents})` };
  const novas = NOVAS.flatMap((n): ClubEmailProduct[] => {
    const p = rows.find((r) => r.slug === n.slug);
    return p ? [{ name: n.name, detail: n.detail, image: n.image, path: `/produto/${n.slug}`, priceCents: p.priceCents }] : [];
  });
  return {
    ok: true,
    content: {
      tiers: tierSteps(phase.bundle).map((t) => ({ label: t.name, percent: t.percent, gift: t.gift })),
      example: { shirts: 3, unitCents: EXAMPLE_CENTS, pixCents },
      pixPercent: phase.pixDiscountPercent,
      products: novas,
      recess: now < RECESS_END,
    },
  };
}
