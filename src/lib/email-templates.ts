import "server-only";
import { canonicalTrackingUrl, isJtTracking } from "@/lib/tracking-url";
import type { Order, OrderItem } from "@/db/schema";
import { formatBRL } from "./format";
import { orderDiscountLabel } from "./promo";
import type { StoreSettings } from "./settings-schema";

const esc = (s: string | null | undefined) =>
  (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function layout(settings: StoreSettings, baseUrl: string, title: string, body: string) {
  const t = settings.theme;
  const logo = settings.brand.logoUrl.startsWith("/brand/")
    ? `${baseUrl}/brand/lento-logo-email.png`
    : settings.brand.logoUrl.startsWith("http")
      ? settings.brand.logoUrl
      : `${baseUrl}${settings.brand.logoUrl}`;
  const c = settings.company;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;background:#f4f2ee;font-family:Helvetica,Arial,sans-serif;color:#111">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:4px;overflow:hidden">
<tr><td style="background:${t.primary};height:6px"></td></tr>
<tr><td align="center" style="padding:28px 24px 8px"><a href="${baseUrl}"><img src="${logo}" alt="${esc(settings.brand.name)}" width="160" style="display:block;border:0;max-width:160px"></a></td></tr>
<tr><td style="padding:8px 32px 32px;font-size:15px;line-height:1.55">${body}</td></tr>
<tr><td style="background:#111;color:#bbb;font-size:12px;line-height:1.5;padding:20px 32px;text-align:center">
${esc(settings.brand.name)}${c.legalName ? ` · ${esc(c.legalName)}` : ""}${c.document ? ` · ${esc(c.document)}` : ""}<br>
${c.email ? `${esc(c.email)}` : ""}${c.whatsapp ? ` · WhatsApp ${esc(c.whatsapp)}` : ""}
</td></tr></table></td></tr></table></body></html>`;
}

function button(href: string, label: string, color = "#111") {
  return `<p style="margin:24px 0"><a href="${href}" style="display:inline-block;background:${color};color:#fff;text-decoration:none;padding:14px 26px;font-weight:bold;letter-spacing:.12em;text-transform:uppercase;font-size:13px">${esc(label)}</a></p>`;
}

function itemsTable(items: OrderItem[], order: Order) {
  const rows = items
    .map(
      (i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eee">${esc(i.title)}<br><span style="color:#777;font-size:13px">${esc(i.variantLabel)} · ${i.quantity}x</span></td>
<td align="right" style="padding:8px 0;border-bottom:1px solid #eee;white-space:nowrap">${formatBRL(i.totalCents)}</td></tr>`,
    )
    .join("");
  // pago no Pix com desconto: mostra a diferença para a conta fechar (subtotal − descontos + frete = total)
  const pixSavings = order.captureMethod === "pix" && order.paidAmountCents != null ? Math.max(0, order.totalCents - order.paidAmountCents) : 0;
  const line = (label: string, value: string, bold = false) =>
    `<tr><td style="padding:4px 0;${bold ? "font-weight:bold" : "color:#555"}">${label}</td><td align="right" style="padding:4px 0;${bold ? "font-weight:bold" : ""}">${value}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:16px 0">${rows}
${line("Subtotal", formatBRL(order.subtotalCents))}
${order.discountCents ? line(esc(orderDiscountLabel(order)), `− ${formatBRL(order.discountCents)}`) : ""}
${line("Frete", order.shippingCents ? formatBRL(order.shippingCents) : "Grátis")}
${pixSavings > 0 ? line("Desconto no Pix", `− ${formatBRL(pixSavings)}`) : ""}
${line("Total", formatBRL(order.paidAmountCents ?? order.totalCents), true)}
</table>`;
}

function address(order: Order) {
  return `<p style="color:#555;font-size:14px;margin:0"><strong style="color:#111">Entrega</strong><br>${esc(order.name)}<br>${esc(order.street)}, ${esc(order.streetNumber)}${order.complement ? ` — ${esc(order.complement)}` : ""}<br>${esc(order.neighborhood)} · ${esc(order.city)}/${esc(order.state)} · CEP ${esc(order.cep)}</p>`;
}

export function orderPaidEmail(settings: StoreSettings, baseUrl: string, order: Order, items: OrderItem[]) {
  const first = order.name.split(" ")[0];
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">Pagamento aprovado, ${esc(first)}!</h1>
<p>Seu pedido <strong>#${order.number}</strong> foi confirmado. Sua peça já está sendo preparada com cuidado e você recebe o código de rastreio assim que for enviada.</p>
${itemsTable(items, order)}
${address(order)}
${button(`${baseUrl}/pedido/${order.token}`, "Acompanhar pedido", settings.theme.button)}
<p style="color:#777;font-size:13px">Dúvidas? Responda este e-mail${settings.company.whatsapp ? " ou chame no WhatsApp" : ""}.</p>`;
  return { subject: `Pedido #${order.number} confirmado ✦ ${settings.brand.name}`, html: layout(settings, baseUrl, "Pedido confirmado", body) };
}

/** Lembrete para pedido criado e não pago (uma vez, de 1 h a 48 h depois): leva direto ao pagamento. */
export function paymentReminderEmail(
  settings: StoreSettings,
  baseUrl: string,
  order: Order,
  items: OrderItem[],
  promo: { label: string; pixPercent: number; lastDay: string | null } | null,
) {
  const first = order.name.split(" ")[0];
  const payUrl = order.checkoutUrl || `${baseUrl}/pedido/${order.token}`;
  const pix =
    promo && promo.pixPercent > 0
      ? `<p style="margin:16px 0;padding:12px 14px;background:#ecfdf3;border:1px solid #a7f3d0;font-size:14px"><strong>${esc(promo.label)}:</strong> Pix com ${promo.pixPercent}% OFF${promo.lastDay ? ` até ${esc(promo.lastDay)}` : ""}. No Pix a aprovação é na hora.</p>`
      : `<p style="font-size:14px">No Pix a aprovação é na hora.</p>`;
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">Seu pedido está te esperando, ${esc(first)}.</h1>
<p>O pedido <strong>#${order.number}</strong> foi criado, mas o pagamento ainda não caiu. Falta só finalizar.</p>
${itemsTable(items, order)}
${pix}
${button(payUrl, "Finalizar pagamento", settings.theme.button)}
<p style="color:#777;font-size:13px">Pagamento seguro pela InfinitePay. Se você já pagou, pode ignorar este e-mail. Dúvidas? É só responder.</p>`;
  return {
    subject: `Seu pedido #${order.number} está te esperando ✦ ${settings.brand.name}`,
    html: layout(settings, baseUrl, "Pedido aguardando pagamento", body),
  };
}

export function orderShippedEmail(settings: StoreSettings, baseUrl: string, order: Order) {
  const track = canonicalTrackingUrl(order.trackingUrl) || `${baseUrl}/pedido/${order.token}`;
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">Seu pedido está a caminho</h1>
<p>O pedido <strong>#${order.number}</strong> foi enviado${order.carrier ? ` pela ${esc(order.carrier)}` : ""}.</p>
${order.trackingCode ? `<p style="font-size:18px;letter-spacing:.08em;background:#f4f2ee;padding:12px 16px;display:inline-block"><strong>${esc(order.trackingCode)}</strong></p>` : ""}
${button(track, "Rastrear entrega", settings.theme.button)}
${isJtTracking(order.trackingUrl, order.carrier) ? `<p style="color:#555;font-size:14px">No site da J&amp;T, cole o código acima no campo de rastreio, toque em pesquisar e arraste a peça do quebra-cabeça para ver o caminho da sua encomenda.</p>` : ""}
${address(order)}`;
  return { subject: `Pedido #${order.number} enviado — acompanhe a entrega`, html: layout(settings, baseUrl, "Pedido enviado", body) };
}

/** Configuração da "dobradinha" pós-compra: cupom por responder a pesquisa e prêmio pelo vídeo. */
export type PosVendaConfig = { surveyCoupon: string; surveyPercent: number; videoReward: string; assinatura: string };

const primeiroNome = (nome: string) => (nome.trim().split(/\s+/)[0] || "").replace(/^./, (c) => c.toUpperCase());
const nomeProduto = (items: OrderItem[]) => {
  const t = (items[0]?.title ?? "camiseta").split(" — ")[0].trim();
  return items.length > 1 ? `${t} e mais ${items.length - 1} peça${items.length > 2 ? "s" : ""}` : t;
};
const absUrl = (baseUrl: string, u?: string | null) => (!u ? "" : u.startsWith("http") ? u : `${baseUrl}${u}`);
const preheader = (t: string) =>
  `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(t)}</div>`;

/** Linha do tempo visual do pedido (sem depender do site da transportadora). */
function statusLinha(atual: number) {
  const passos = ["Pago", "Produzida", "A caminho", "Entregue"];
  const cel = passos
    .map((p, i) => {
      const feito = i < atual, agora = i === atual;
      const bg = feito ? "#C4252F" : agora ? "#1F3D9C" : "#fff";
      const borda = feito ? "#C4252F" : agora ? "#1F3D9C" : "#ccc";
      const marca = feito ? "&#10003;" : agora ? "&#9679;" : "";
      const cor = feito || agora ? "#fff" : "#ccc";
      return `<td align="center" width="25%" style="padding:0 2px"><div style="width:26px;height:26px;border-radius:50%;background:${bg};border:2px solid ${borda};color:${cor};font-size:13px;line-height:26px;margin:0 auto;font-weight:bold">${marca}</div>
<div style="font-size:12px;margin-top:6px;color:${feito || agora ? "#111" : "#999"};${agora ? "font-weight:bold" : ""}">${p}</div></td>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 6px"><tr>${cel}</tr></table>`;
}

function botaoPesquisa(href: string, label: string) {
  return `<a href="${href}" style="display:inline-block;margin:0 6px 8px 0;padding:10px 14px;border:2px solid #111;color:#111;text-decoration:none;font-size:13px;font-weight:bold">${esc(label)}</a>`;
}

function whatsappLink(settings: StoreSettings, texto: string) {
  const d = (settings.company.whatsapp || "").replace(/\D/g, "");
  if (!d) return "";
  return `https://wa.me/${d.startsWith("55") ? d : `55${d}`}?text=${encodeURIComponent(texto)}`;
}

/** "A caminho": status visual + rastreio + pergunta de 1 toque (como conheceu) + convite do vídeo. */
export function orderOnTheWayEmail(settings: StoreSettings, baseUrl: string, order: Order, items: OrderItem[], cfg: PosVendaConfig) {
  const nome = primeiroNome(order.name);
  const produto = nomeProduto(items);
  const track = canonicalTrackingUrl(order.trackingUrl) || `${baseUrl}/pedido/${order.token}`;
  const img = absUrl(baseUrl, items[0]?.imageUrl);
  const opcoes: [string, string][] = [
    ["instagram", "Instagram"],
    ["indicacao", "Indicação de alguém"],
    ["anuncio", "Anúncio"],
    ["google", "Google"],
    ["outro", "Outro jeito"],
  ];
  const pesquisa = opcoes.map(([k, l]) => botaoPesquisa(`${baseUrl}/api/pesquisa/${order.token}?r=${k}`, l)).join("");
  const comeco = (order.number ?? 0) <= 1030;
  const body = `${preheader("Rastreio aqui dentro + uma pergunta de 1 toque que vale desconto.")}
<h1 style="font-size:22px;margin:8px 0 12px">Oi, ${esc(nome)}! Sua LENTO está a caminho.</h1>
${img ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 8px"><tr><td style="padding-right:14px" valign="top"><img src="${img}" width="96" alt="" style="display:block;border:0;width:96px;background:#f4f2ee"></td><td valign="middle" style="font-size:15px">A sua <strong>${esc(produto)}</strong> já foi produzida e saiu para entrega.</td></tr></table>` : `<p>A sua <strong>${esc(produto)}</strong> já foi produzida e saiu para entrega.</p>`}
${statusLinha(2)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee;margin:14px 0 0"><tr><td style="padding:14px 16px;font-size:14px">
Código de rastreio${order.carrier ? ` (${esc(order.carrier)})` : ""}<br><strong style="font-size:18px;letter-spacing:.08em">${esc(order.trackingCode ?? "")}</strong></td></tr></table>
${button(track, "Ver onde ela está", settings.theme.button)}
<p style="margin:28px 0 10px"><strong>Uma pergunta rápida, só 1 toque:</strong> como você conheceu a LENTO?</p>
<div>${pesquisa}</div>
<p style="color:#555;font-size:14px;margin:6px 0 24px">Tocou, respondeu: você ganha <strong>${cfg.surveyPercent}% na próxima compra</strong>.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px dashed ${settings.theme.primary}"><tr><td style="padding:16px 18px;font-size:15px">
<strong>E quando chegar&hellip;</strong> grava um vídeo curtinho abrindo e provando a peça, do jeito que for, sem produção. Conta o que achou do tecido e do caimento e manda pra gente no WhatsApp. Pelo vídeo, você ganha <strong>${esc(cfg.videoReward)}</strong>. A gente te lembra quando ela chegar.
</td></tr></table>
<p style="margin-top:24px">A LENTO é uma marca pequena, feita com calma aqui no Brasil${comeco ? ", e o seu pedido foi um dos primeiros da loja" : ""}. Cada pedido é comemorado por aqui. Obrigado por confiar na gente.</p>
<p>Com calma,<br><strong>${esc(cfg.assinatura)}</strong><br><span style="color:#777">LENTO Social Club</span></p>`;
  return { subject: `${nome}, sua LENTO está a caminho ✦`, html: layout(settings, baseUrl, "Pedido a caminho", body) };
}

/** "Chegou": desafio do vídeo (WhatsApp com mensagem pronta e autorização de uso) + lembrete do cupom. */
export function orderDeliveredVideoEmail(settings: StoreSettings, baseUrl: string, order: Order, items: OrderItem[], cfg: PosVendaConfig) {
  const nome = primeiroNome(order.name);
  const produto = nomeProduto(items);
  const zap = whatsappLink(
    settings,
    `Oi! Aqui é ${nome}, do pedido #${order.number}. Segue meu vídeo com a ${produto} 🎥\n\nAutorizo a LENTO a mostrar este vídeo nas redes sociais e no site.`,
  );
  const body = `${preheader("Seu presente de R$ 40 está a um vídeo de distância.")}
<h1 style="font-size:22px;margin:8px 0 12px">Chegou, ${esc(nome)}! Agora o desafio do vídeo.</h1>
<p>A sua <strong>${esc(produto)}</strong> foi entregue. Esperamos que você curta muito.</p>
${statusLinha(4)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px dashed ${settings.theme.primary};margin-top:16px"><tr><td style="padding:16px 18px;font-size:15px">
<strong>Vale ${esc(cfg.videoReward)}:</strong> grava um vídeo de até 30 segundos abrindo e provando a peça. Pode ser no espelho, sem produção: conta o que achou do tecido, do caimento e da estampa.
${zap ? button(zap, "Mandar meu vídeo no WhatsApp", "#1F3D9C") : `<p>É só responder este e-mail com o vídeo.</p>`}
<p style="color:#777;font-size:12px;line-height:1.45;margin:0">A mensagem já vai pronta com o número do pedido e a autorização para a LENTO mostrar o vídeo. Se preferir que a gente não poste, é só apagar essa parte.</p>
</td></tr></table>
<p style="margin-top:22px">E o seu cupom de ${cfg.surveyPercent}% continua valendo na próxima compra:</p>
<p style="font-size:20px;letter-spacing:.15em;border:2px dashed ${settings.theme.primary};color:${settings.theme.primary};padding:10px 16px;display:inline-block;margin:0"><strong>${esc(cfg.surveyCoupon)}</strong></p>
<p style="margin-top:24px">Com calma,<br><strong>${esc(cfg.assinatura)}</strong><br><span style="color:#777">LENTO Social Club</span></p>`;
  return { subject: `Chegou, ${nome}? Seu presente está a um vídeo de distância 🎥`, html: layout(settings, baseUrl, "Pedido entregue", body) };
}

export function orderDeliveredEmail(settings: StoreSettings, baseUrl: string, order: Order) {
  const coupon = settings.sales.thankYouCouponCode;
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">Chegou! Bem-vindo ao clube.</h1>
<p>O pedido <strong>#${order.number}</strong> foi entregue. Esperamos que você curta muito.</p>
${coupon ? `<p>Como agradecimento, sua próxima compra tem desconto com o cupom:</p><p style="font-size:22px;letter-spacing:.15em;border:2px dashed ${settings.theme.primary};color:${settings.theme.primary};padding:12px 18px;display:inline-block"><strong>${esc(coupon)}</strong></p>` : ""}
${button(`${baseUrl}/produtos?novidades=1`, "Ver lançamentos", settings.theme.button)}
<p style="color:#777;font-size:13px">Algum problema com o pedido? Responda este e-mail que a gente resolve.</p>`;
  return { subject: `Chegou! Um presente para a próxima ✦ ${settings.brand.name}`, html: layout(settings, baseUrl, "Pedido entregue", body) };
}

export function welcomeEmail(settings: StoreSettings, baseUrl: string) {
  const club = settings.club.popupEnabled;
  const coupon = club ? settings.club.couponCode : settings.sales.welcomeCouponCode;
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">Você agora é membro.</h1>
${club ? `<p>Seu cupom vale ${settings.club.percent}% sobre os produtos na primeira compra (não acumula com outras promoções).</p>` : ""}
<p>Obrigado por entrar para o ${esc(settings.brand.name)}. Você vai receber os drops antes de todo mundo.</p>
${coupon ? `<p>Seu presente de boas-vindas:</p><p style="font-size:22px;letter-spacing:.15em;border:2px dashed ${settings.theme.primary};color:${settings.theme.primary};padding:12px 18px;display:inline-block"><strong>${esc(coupon)}</strong></p>` : ""}
${button(`${baseUrl}/produtos`, "Ir para a loja", settings.theme.button)}`;
  return { subject: `Bem-vindo ao clube ✦ ${settings.brand.name}`, html: layout(settings, baseUrl, "Bem-vindo", body) };
}

export function adminNewOrderEmail(settings: StoreSettings, baseUrl: string, order: Order, items: OrderItem[], extra = "") {
  const body = `<h1 style="font-size:20px;margin:8px 0 12px">Novo pedido pago: #${order.number}</h1>
<p><strong>${esc(order.name)}</strong> · ${esc(order.email)} · ${esc(order.phone)}<br>${formatBRL(order.paidAmountCents ?? order.totalCents)} via ${esc(order.captureMethod ?? "—")}${order.installments ? ` (${order.installments}x)` : ""}</p>
${itemsTable(items, order)}
${extra}
${button(`${baseUrl}/admin/pedidos/${order.id}`, "Abrir no painel", "#111")}`;
  return { subject: `💰 Pedido #${order.number} pago — ${formatBRL(order.paidAmountCents ?? order.totalCents)}`, html: layout(settings, baseUrl, "Novo pedido", body) };
}

export function adminProductionPixEmail(settings: StoreSettings, baseUrl: string, order: Order) {
  const body = `<h1 style="font-size:20px;margin:8px 0 12px">Pague a produção do pedido #${order.number}</h1>
<p>O pedido foi criado na YouDraw (${esc(order.ydPublicCode)}) e só entra em produção depois do pagamento. Custo: <strong>${formatBRL(order.ydCostCents)}</strong>.</p>
${order.ydPixQrUrl ? `<p><img src="${order.ydPixQrUrl}" alt="QR Code Pix" width="220" style="display:block"></p>` : ""}
${order.ydPixCopyPaste ? `<p style="font-size:12px;word-break:break-all;background:#f4f2ee;padding:12px">${esc(order.ydPixCopyPaste)}</p>` : ""}
${button(`${baseUrl}/admin/pedidos/${order.id}`, "Abrir no painel", "#111")}`;
  return { subject: `⚠️ Pague a produção do pedido #${order.number}`, html: layout(settings, baseUrl, "Pagar produção", body) };
}

export function adminAlertEmail(settings: StoreSettings, baseUrl: string, order: Order, title: string, message: string) {
  const body = `<h1 style="font-size:20px;margin:8px 0 12px">${esc(title)}</h1>
<p>${esc(message)}</p>
${button(`${baseUrl}/admin/pedidos/${order.id}`, "Abrir no painel", "#111")}`;
  return { subject: `⚠️ ${title} — pedido #${order.number}`, html: layout(settings, baseUrl, title, body) };
}
