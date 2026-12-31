import { z } from "zod";
import { dentroDoLimite, ipDe } from "@/lib/limites";
import { saveCheckoutLead } from "@/lib/checkout-leads";

// Lead de checkout (src/lib/checkout-leads.ts): o checkout manda quando a pessoa sai do campo de e-mail (ou do nome, ou
// da página) sem enviar o pedido. Vem por fetch keepalive ou sendBeacon, como o rastreio de interesse. Nada no log
// além de erros sem dados pessoais.

const MAX_BYTES = 4096;
// "[^u]bot" deixa passar celulares Cubot
const BOT_UA = /(^|[^u])bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|python|curl|wget|axios|node-fetch|go-http|java\//i;

const bodySchema = z.object({
  cid: z.uuid(),
  email: z.string().trim().toLowerCase().max(200).email(),
  name: z.string().max(120).optional(),
  items: z
    .array(z.object({ variantId: z.number().int().positive(), quantity: z.number().int().min(1).max(20) }))
    .min(1)
    .max(30),
});

const reply = (status: number) => new Response(null, { status });

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT_UA.test(ua)) return reply(204); // robô: ignora sem erro
  if (req.headers.get("sec-fetch-site") === "cross-site") return reply(403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return reply(413);
  const text = await req.text();
  if (text.length > MAX_BYTES) return reply(413);

  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    // corpo inválido: cai na validação abaixo
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return reply(400);
  if (!(await dentroDoLimite("lead", ipDe(req.headers)))) return reply(429);
  try {
    const { cid, email, name, items } = parsed.data;
    await saveCheckoutLead({ clientId: cid, email, name, items });
  } catch (err) {
    // só o código: a mensagem do Drizzle repete a consulta com os parâmetros (e-mail e nome)
    const e = err as { code?: string; name?: string; cause?: { code?: string } };
    console.error("[carrinho] lead não gravado:", e.cause?.code ?? e.code ?? e.name ?? "erro");
    return reply(500);
  }
  return reply(204);
}
