import { feedTsv } from "@/lib/feed-tsv";

/** Catálogo para o Google Merchant Center (listagens gratuitas no Google Shopping). */
export async function GET(req: Request) {
  return feedTsv(req, "google");
}
