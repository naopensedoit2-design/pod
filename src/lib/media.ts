import "server-only";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { media } from "@/db/schema";

const MAX_BYTES = 8 * 1024 * 1024;

/** Otimiza (WebP, até 2400px, alta qualidade) e guarda a imagem no banco. Retorna a URL pública (/media/{id}). */
export async function storeImage(buffer: Buffer, mime: string, name?: string): Promise<string> {
  if (buffer.length > MAX_BYTES) throw new Error("Imagem muito grande (máx. 8 MB).");

  if (mime === "image/svg+xml") {
    const text = buffer.toString("utf8");
    if (/<script|on\w+\s*=|javascript:/i.test(text)) throw new Error("SVG com conteúdo não permitido.");
    const [row] = await db.insert(media).values({ mime, data: buffer, size: buffer.length, name }).returning({ id: media.id });
    return `/media/${row.id}`;
  }

  if (!mime.startsWith("image/")) throw new Error("Envie um arquivo de imagem.");
  const image = sharp(buffer, { failOn: "none" }).rotate();
  const meta = await image.metadata();
  const isIcon = (meta.width ?? 0) <= 256 && (meta.height ?? 0) <= 256;
  const output = await image
    .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
    .webp({ quality: isIcon ? 95 : 90, alphaQuality: 95, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });

  const [row] = await db
    .insert(media)
    .values({
      mime: "image/webp",
      data: output.data,
      size: output.data.length,
      width: output.info.width,
      height: output.info.height,
      name,
    })
    .returning({ id: media.id });
  return `/media/${row.id}`;
}

/** Baixa uma imagem externa (ex.: mockup da YouDraw) e guarda uma cópia. */
export async function importRemoteImage(url: string, name?: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Não foi possível baixar a imagem (${res.status}).`);
  const mime = res.headers.get("content-type")?.split(";")[0] ?? "image/jpeg";
  const buf = Buffer.from(await res.arrayBuffer());
  return storeImage(buf, mime, name);
}

/** Limite do vídeo de avaliação já comprimido no navegador (a Vercel corta o corpo do pedido em ~4,5 MB). */
export const MAX_VIDEO_BYTES = 4 * 1024 * 1024;

/** Guarda um vídeo MP4 ou WebM (conferido pelos primeiros bytes, não pelo tipo que o navegador declara). */
export async function storeVideo(buffer: Buffer, name?: string): Promise<string> {
  if (buffer.length > MAX_VIDEO_BYTES) throw new Error("O vídeo ficou grande demais.");
  const mime =
    buffer.subarray(4, 8).toString("latin1") === "ftyp" ? "video/mp4" : buffer.subarray(0, 4).toString("hex") === "1a45dfa3" ? "video/webm" : null;
  if (!mime) throw new Error("Formato de vídeo não aceito.");
  const [row] = await db.insert(media).values({ mime, data: buffer, size: buffer.length, name }).returning({ id: media.id });
  return `/media/${row.id}`;
}

/** Apaga do banco uma mídia guardada por aqui (libera espaço). Endereço de fora de /media: nada. */
export async function deleteStoredMedia(url: string | null | undefined) {
  const id = url?.match(/^\/media\/([0-9a-f-]{36})$/i)?.[1];
  if (id) await db.delete(media).where(eq(media.id, id));
}
