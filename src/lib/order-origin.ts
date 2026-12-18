/** Interpreta orders.utm (gravado no checkout a partir do localStorage "loja-utm"). */
export type OrderOrigin = {
  kind: "meta" | "google" | "tiktok" | "other" | "direct";
  label: string;
  short: string;
  tone: "blue" | "green" | "purple" | "gray";
  details: { label: string; value: string }[];
  firstVisit: Date | null;
};

/** utm_source do TikTok (link do perfil, anúncio ou Spark Ad). */
const TIKTOK_SOURCES = /^(tiktok|tt|tiktok_ads|tiktokads|tiktok-ads)$/i;
const META_SOURCES = /^(meta|facebook|fb|instagram|ig|an|msg|threads)$/i;

export function getOrderOrigin(utm: Record<string, string> | null | undefined): OrderOrigin {
  const u = utm ?? {};
  const src = (u.utm_source ?? "").trim();
  const atNum = u.at ? Number(u.at) : NaN;
  const firstVisit = Number.isFinite(atNum) ? new Date(atNum) : u.at && !Number.isNaN(Date.parse(u.at)) ? new Date(u.at) : null;

  const details: { label: string; value: string }[] = [];
  if (u.utm_campaign) details.push({ label: "Campanha", value: u.utm_campaign });
  if (u.utm_content) details.push({ label: "Conteúdo", value: u.utm_content });
  if (u.utm_term) details.push({ label: "Termo", value: u.utm_term });
  if (u.utm_medium) details.push({ label: "Meio", value: u.utm_medium });
  if (src) details.push({ label: "Fonte", value: src });

  if (u.fbclid || META_SOURCES.test(src)) {
    const placement = /^(instagram|ig)$/i.test(src) ? " (Instagram)" : /^(facebook|fb)$/i.test(src) ? " (Facebook)" : "";
    return { kind: "meta", label: `Anúncio Meta${placement}`, short: "Meta", tone: "blue", details, firstVisit };
  }
  if (u.gclid || /^(google|adwords|gads)$/i.test(src)) return { kind: "google", label: "Google Ads", short: "Google", tone: "green", details, firstVisit };
  if (u.ttclid || TIKTOK_SOURCES.test(src)) return { kind: "tiktok", label: "TikTok", short: "TikTok", tone: "purple", details, firstVisit };
  if (src) return { kind: "other", label: src, short: src.slice(0, 14), tone: "purple", details, firstVisit };
  return { kind: "direct", label: "Direto / sem rastreio", short: "Direto", tone: "gray", details: [], firstVisit };
}
