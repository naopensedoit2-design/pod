import type { MetadataRoute } from "next";
import { getBaseUrl } from "@/lib/site-url";

/** Buscadores podem ver a loja toda, menos o painel. Os catálogos (/api/feed) ficam abertos de propósito: a Meta e o Google leem. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  return { rules: { userAgent: "*", allow: "/", disallow: "/admin" }, sitemap: `${await getBaseUrl()}/sitemap.xml` };
}
