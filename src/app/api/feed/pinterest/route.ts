import { feedTsv } from "@/lib/feed-tsv";

/** Catálogo para o Pinterest (pins de produto). */
export async function GET(req: Request) {
  return feedTsv(req, "pinterest");
}
