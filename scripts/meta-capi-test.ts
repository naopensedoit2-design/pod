/**
 * Compra enviada à Meta pelo servidor (src/lib/meta-capi.ts), com a resposta da Meta simulada: nada sai para a internet.
 * Rodar: npm run test:meta
 */
import { createHash } from "node:crypto";
import { cleanFbCookie, resolveFbc } from "../src/lib/click-id";
import type { StoreSettings } from "../src/lib/settings-schema";

let bad = 0;
let n = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  n++;
  if (cond) return;
  bad++;
  console.error(`FALHOU: ${name}`, got ?? "");
};
const sha = (v: string) => createHash("sha256").update(v).digest("hex");

type Sent = { url: string; raw: string; ev: Record<string, unknown> & { user_data: Record<string, unknown>; custom_data: Record<string, unknown> } };
let sent: Sent | null = null;
let reply: { status: number; body: unknown } = { status: 200, body: { events_received: 1, messages: [] } };
globalThis.fetch = (async (url: string, init: RequestInit) => {
  const raw = String(init.body);
  sent = { url: String(url), raw, ev: JSON.parse(raw).data[0] };
  return new Response(JSON.stringify(reply.body), { status: reply.status });
}) as typeof fetch;

const created = new Date("2026-12-21T20:59:00Z");
const paid = new Date("2026-12-21T21:09:00Z");
const click = new Date("2026-12-20T12:00:00Z").getTime();
const fbclid = `IwY2xjawP_${"aB3-".repeat(60)}`; // 250 caracteres
const order = {
  id: 9, number: 1019, email: "Cliente@Exemplo.com ", phone: "(48) 99999-0000", city: "São José", state: "SC", cep: "88100-000",
  document: "52998224725", totalCents: 30000, paidAmountCents: 28776, createdAt: created, paidAt: paid, paymentProvider: "infinitepay",
  utm: { utm_source: "meta", fbclid, at: String(click) } as Record<string, string> | null, items: [] as { productId: number | null; unitPriceCents: number }[],
  clientUserAgent: "Mozilla/5.0 (iPhone)" as string | null, clientIp: "200.10.20.30" as string | null, fbp: "fb.2.1766000000000.123456789" as string | null, fbc: null as string | null,
};
const settings = { tracking: { metaPixelId: "401002402350096" } } as unknown as StoreSettings;

async function main() {
  process.env.DATABASE_URL ??= "postgres://localhost/nao-usado";
  const { sendPurchaseToMeta } = await import("../src/lib/meta-capi");
  const send = (o: Partial<typeof order> = {}) => ((sent = null), sendPurchaseToMeta({ ...order, ...o }, settings, "https://lentoclub.com.br"));
  const last = () => sent as Sent | null;

  delete process.env.META_CAPI_TOKEN;
  let r = await send();
  ok("sem chave: pulado, com motivo, sem envio", !r.ok && "skipped" in r && r.skipped.includes("META_CAPI_TOKEN") && !last(), r);

  process.env.META_CAPI_TOKEN = "EAAchavefalsa";
  r = await send();
  const s = last()!;
  const u = s.ev.user_data;
  ok("aceito", r.ok && r.note === "", r);
  ok("versão da API", s.url.startsWith("https://graph.facebook.com/v27.0/401002402350096/events?"), s.url);
  ok("evento e event_id", s.ev.event_name === "Purchase" && s.ev.event_id === "pedido-1019" && s.ev.action_source === "website");
  ok("hora do evento = pagamento", s.ev.event_time === paid.getTime() / 1000);
  ok("valor pago", s.ev.custom_data.value === 287.76 && s.ev.custom_data.currency === "BRL");
  ok("navegador, IP e _fbp como texto, sem hash", u.client_user_agent === order.clientUserAgent && u.client_ip_address === order.clientIp && u.fbp === order.fbp);
  ok("fbc com a hora do clique e o fbclid inteiro", u.fbc === `fb.1.${click}.${fbclid}`, u.fbc);
  ok("e-mail e celular em hash", (u.em as string[])[0] === sha("cliente@exemplo.com") && (u.ph as string[])[0] === sha("5548999990000"));
  ok("cidade, UF e CEP em hash", (u.ct as string[])[0] === sha("saojose") && (u.st as string[])[0] === sha("sc") && (u.zp as string[])[0] === sha("88100000"));
  ok("CPF nunca vai", !s.raw.includes(order.document) && !s.raw.includes(sha(order.document)));
  ok("contato nunca vai aberto", !/exemplo\.com|99999|88100/i.test(s.raw));

  await send({ fbc: "fb.2.1766000000001.XYZ" });
  ok("cookie _fbc vence o fbclid", last()!.ev.user_data.fbc === "fb.2.1766000000001.XYZ");
  r = await send({ clientUserAgent: null, clientIp: null, fbp: null, utm: null });
  ok("diz o que faltou", r.ok && r.note === "sem navegador, IP, _fbp, clique do anúncio", r);
  ok("campo vazio não vai", !("client_user_agent" in last()!.ev.user_data) && !("fbc" in last()!.ev.user_data));

  r = await send({ paymentProvider: "teste" });
  ok("pedido de teste: pulado", !r.ok && "skipped" in r && r.skipped === "pedido de teste" && !last(), r);

  reply = { status: 400, body: { error: { message: "Malformed access token EAAchavefalsa", code: 190 } } };
  r = await send();
  ok("erro com motivo e sem a chave", !r.ok && "error" in r && r.error.includes("HTTP 400: Malformed") && !r.error.includes("EAAchavefalsa"), r);
  reply = { status: 400, body: { error: { message: "Invalid parameter", error_subcode: 123, error_user_title: "Título", error_user_msg: "Falta o navegador" } } };
  r = await send();
  ok("erro traz o motivo detalhado", !r.ok && "error" in r && r.error === "HTTP 400: Invalid parameter · Título · Falta o navegador · código 123", r);
  reply = { status: 200, body: { events_received: 0 } };
  r = await send();
  ok("200 sem aceitar o evento é falha", !r.ok && "error" in r, r);

  const base = { createdAt: created };
  ok("fbc: sem utm.at usa a hora do pedido", resolveFbc({ ...base, utm: { fbclid: "abc" } }) === `fb.1.${created.getTime()}.abc`);
  ok("fbc: hora do clique no futuro é ignorada", resolveFbc({ ...base, utm: { fbclid: "abc", at: "1999999999999" } }) === `fb.1.${created.getTime()}.abc`);
  ok("fbc: fbclid cortado não vai", resolveFbc({ ...base, utm: { fbclid: "a".repeat(200) } }) === null && resolveFbc({ ...base, utm: { fbclid: "a".repeat(500) } }) === null);
  ok("cookie com formato errado é descartado", cleanFbCookie("fb.1.1766000000000.12\r\nX: y") === null && cleanFbCookie("oi") === null && cleanFbCookie(undefined) === null);
  ok("cookies válidos passam", cleanFbCookie("fb.2.1766000000000.123") !== null && cleanFbCookie(`fb.1.1766000000000.${fbclid}`) !== null);

  console.log(bad ? `${bad} de ${n} falharam` : `${n} ok`);
  process.exit(bad ? 1 : 0);
}
void main();
