import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CHUNK = 1024 * 1024;

/** Vídeo em pedaços (Range): o Safari só toca assim. Fora da CDN, para um vídeo apagado sair mesmo do ar. */
async function serveVideo(req: Request, id: string, mime: string, size: number) {
  const headers = { "Content-Type": mime, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" };
  const m = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  let start = 0;
  let end = size - 1;
  const partial = Boolean(m && (m[1] || m[2]));
  if (m && partial) {
    if (m[1]) {
      start = Number(m[1]);
      end = Math.min(m[2] ? Number(m[2]) : size - 1, start + CHUNK - 1, size - 1);
    } else {
      start = Math.max(0, size - Number(m[2]));
    }
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  const [row] = await db
    .select({ part: sql<Buffer>`substring(${media.data} from ${start + 1}::int for ${end - start + 1}::int)` })
    .from(media)
    .where(eq(media.id, id));
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.part), {
    status: partial ? 206 : 200,
    headers: { ...headers, "Content-Length": String(end - start + 1), ...(partial ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}) },
  });
}

export async function GET(req: Request, ctx: RouteContext<"/media/[id]">) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const [info] = await db.select({ mime: media.mime, size: media.size }).from(media).where(eq(media.id, id)).limit(1);
  if (info?.mime.startsWith("video/")) return serveVideo(req, id, info.mime, info.size);
  const row = info && await db.query.media.findFirst({ where: eq(media.id, id) });
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.mime,
      "Content-Length": String(row.data.length),
      // O conteúdo de um id nunca muda: navegador e CDN da Vercel podem guardar por 1 ano.
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      ...(row.mime === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } : {}),
    },
  });
}
