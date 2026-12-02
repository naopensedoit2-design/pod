import sharp from "sharp";
import { getBaseUrlFromRequest } from "@/lib/site-url";

/** Fotos do catálogo em JPG (as da loja são WebP; o catálogo da Meta aceita JPG/PNG com segurança). Só arquivos da própria loja. */
export async function GET(req: Request) {
  const u = new URL(req.url).searchParams.get("u") ?? "";
  if (!/^\/(products|banners|brand)\/[\w\-./]+\.(webp|png|jpe?g)$/.test(u) || u.includes("..")) {
    return new Response("não encontrado", { status: 404 });
  }
  const src = await fetch(`${getBaseUrlFromRequest(req)}${u}`);
  if (!src.ok) return new Response("não encontrado", { status: 404 });
  const jpg = await sharp(Buffer.from(await src.arrayBuffer())).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer();
  return new Response(new Uint8Array(jpg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable" },
  });
}
