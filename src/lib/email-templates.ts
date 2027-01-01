import { horaNoEmail, PRESSA, pressaNoPedido, reaisCurto } from "./pressa";
import { caminhoDoPacote, nomeDasPecas, SITUACAO_LABEL, situacaoDoPacote, type Pacote, type PecaDoPacote } from "./envio";
import "server-only";
import { canonicalTrackingUrl, isJtTracking } from "@/lib/tracking-url";
import type { CheckoutLeadItem, Order, OrderItem } from "@/db/schema";
import { deliveryPromiseText, formatBRL, formatDateTime, whatsappHref } from "./format";
import { linkPesquisa, PESQUISA_OPCOES, type PosVendaConfig } from "./pos-venda";
import { orderDiscountLabel } from "./promo";
import { RECESS_END, RECESS_TEXT_ORDER, recessAppliesToOrder } from "./recess";
import type { StoreSettings } from "./settings-schema";

const esc = (s: string | null | undefined) =>
  (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Rodapé dos e-mails (dono, 22/12): sem CPF nem e-mail pessoal; contato@lentoclub.com.br e WhatsApp clicável com uma
 * mensagem pronta que diz de qual e-mail a pessoa veio (e o número do pedido, quando houver).
 */
const CONTATO_EMAIL = "contato@lentoclub.com.br";
const WA_PADRAO = "Oi! Vim pelo e-mail da LENTO.";

/** `hero`: linha de largura total entre o logo e o texto (arte de campanha). */
function layout(settings: StoreSettings, baseUrl: string, title: string, body: string, wa: string = WA_PADRAO, hero = "") {
  const t = settings.theme;
  const logo = settings.brand.logoUrl.startsWith("/brand/")
    ? `${baseUrl}/brand/lento-logo-email.png`
    : settings.brand.logoUrl.startsWith("http")
      ? settings.brand.logoUrl
      : `${baseUrl}${settings.brand.logoUrl}`;
  const c = settings.company;
  const zap = whatsappHref(c.whatsapp, wa);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;background:#f4f2ee;font-family:Helvetica,Arial,sans-serif;color:#111">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:4px;overflow:hidden">
<tr><td style="background:${t.primary};height:6px"></td></tr>
<tr><td align="center" style="padding:28px 24px 8px"><a href="${baseUrl}" style="color:${t.primary};text-decoration:none"><img src="${logo}" alt="${esc(settings.brand.name)}" width="160" style="display:block;border:0;max-width:160px;color:${t.primary};font-size:30px;font-weight:bold;letter-spacing:.06em;line-height:1.3;text-align:center;text-decoration:none"></a></td></tr>
${hero ? `<tr><td style="padding:14px 0 12px">${hero}</td></tr>
` : ""}<tr><td style="padding:8px 32px 32px;font-size:15px;line-height:1.55">${body}</td></tr>
<tr><td style="background:#111;color:#bbb;font-size:12px;line-height:1.5;padding:20px 32px;text-align:center">
${esc(settings.brand.name)}<br>
<a href="mailto:${CONTATO_EMAIL}" style="color:#bbb">${CONTATO_EMAIL}</a>${zap ? ` · <a href="${esc(zap)}" style="color:#bbb">WhatsApp ${esc(c.whatsapp)}</a>` : ""}
</td></tr></table></td></tr></table></body></html>`;
}

function button(href: string, label: string, color = "#111") {
  return `<p style="margin:24px 0"><a href="${href}" style="display:inline-block;background:${color};color:#fff;text-decoration:none;padding:14px 26px;font-weight:bold;letter-spacing:.12em;text-transform:uppercase;font-size:13px">${esc(label)}</a></p>`;
}

/** Uma linha por peça: nome, variação · quantidade e o valor. */
function itemRows(items: OrderItem[]) {
  return items
    .map(
      (i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eee">${esc(i.title)}<br><span style="color:#777;font-size:13px">${esc(i.variantLabel)} · ${i.quantity}x</span></td>
<td align="right" style="padding:8px 0;border-bottom:1px solid #eee;white-space:nowrap">${formatBRL(i.totalCents)}</td></tr>`,
    )
    .join("");
}

/** Linha de resumo do pedido ("Frete   Grátis"); `label` e `value` já vêm escapados. */
function summaryLine(label: string, value: string, bold = false) {
  return `<tr><td style="padding:4px 0;${bold ? "font-weight:bold" : "color:#555"}">${label}</td><td align="right" style="padding:4px 0;${bold ? "font-weight:bold" : ""}">${value}</td></tr>`;
}

function itemsTable(items: OrderItem[], order: Order) {
  const rows = itemRows(items);
  // pago no Pix com desconto: mostra a diferença para a conta fechar (subtotal − descontos + frete = total)
  const pixSavings = order.captureMethod === "pix" && order.paidAmountCents != null ? Math.max(0, order.totalCents - order.paidAmountCents) : 0;
  const line = summaryLine;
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

/** Aviso da pausa de fim de ano nos e-mails de antes do envio; vazio fora da pausa ou quando não vale para o pedido. */
function recessLine(order: Order, margin: string) {
  if (Date.now() >= RECESS_END || !recessAppliesToOrder(order)) return "";
  return `<p style="color:#555;font-size:14px;margin:${margin}">${RECESS_TEXT_ORDER}</p>`;
}

export function orderPaidEmail(settings: StoreSettings, baseUrl: string, order: Order, items: OrderItem[]) {
  const first = order.name.split(" ")[0];
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">Pagamento aprovado, ${esc(first)}!</h1>
<p>Seu pedido <strong>#${order.number}</strong> foi confirmado. Sua peça já está sendo preparada com cuidado e você recebe o código de rastreio assim que for enviada.</p>
${itemsTable(items, order)}
${address(order)}
${recessLine(order, "12px 0 0")}
${button(`${baseUrl}/pedido/${order.token}`, "Acompanhar pedido", settings.theme.button)}
<p style="color:#777;font-size:13px">Dúvidas? Responda este e-mail${settings.company.whatsapp ? " ou chame no WhatsApp" : ""}.</p>`;
  return { subject: `Pedido #${order.number} confirmado ✦ ${settings.brand.name}`, html: layout(settings, baseUrl, "Pedido confirmado", body, `Oi! Sou cliente, pedido #${order.number}, tenho uma dúvida sobre a entrega.`) };
}

/** Com o Pix na loja, quem processa cada forma de pagamento (sem ele, os e-mails citam só a InfinitePay). */
const QUEM_PROCESSA = "Compra segura: Pix pelo Mercado Pago e cartão pela InfinitePay";

/** Lembrete para pedido criado e não pago (uma vez, de 1 h a 48 h depois): leva direto ao pagamento. */
export function paymentReminderEmail(
  settings: StoreSettings,
  baseUrl: string,
  order: Order,
  items: OrderItem[],
  promo: { label: string; pixPercent: number; lastDay: string | null } | null,
  pixInStore = false,
) {
  const first = order.name.split(" ")[0];
  // O botão passa pela loja: ela leva ao link da InfinitePay que vale, ou refaz o link na hora (pedido sem link ou link vencido).
  const payUrl = `${baseUrl}/pedido/${order.token}/pagar`;
  const pix =
    promo && promo.pixPercent > 0
      ? `<p style="margin:16px 0;padding:12px 14px;background:#ecfdf3;border:1px solid #a7f3d0;font-size:14px"><strong>${esc(promo.label)}:</strong> Pix com ${promo.pixPercent}% OFF${promo.lastDay ? ` até ${esc(promo.lastDay)}` : ""}. No Pix a aprovação é na hora.</p>`
      : `<p style="font-size:14px">No Pix a aprovação é na hora.</p>`;
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">Seu pedido está te esperando, ${esc(first)}.</h1>
<p>O pedido <strong>#${order.number}</strong> foi criado, mas o pagamento ainda não caiu. Falta só finalizar.</p>
${itemsTable(items, order)}
${pix}
${button(payUrl, "Finalizar pagamento", settings.theme.button)}
<p style="color:#777;font-size:13px">${pixInStore ? QUEM_PROCESSA : "Pagamento seguro pela InfinitePay"}. Se você já pagou, pode ignorar este e-mail. Dúvidas? É só responder.</p>`;
  return {
    subject: `Seu pedido #${order.number} está te esperando ✦ ${settings.brand.name}`,
    html: layout(settings, baseUrl, "Pedido aguardando pagamento", body, `Oi! Vim pelo e-mail da LENTO, fiquei com uma dúvida antes de fechar o pedido #${order.number}.`),
  };
}

/**
 * 2º lembrete de pedido não pago (~24 h depois, src/lib/payment-reminder.ts; aprovado pelo dono em 22/12). Curto e
 * diferente do 1º: o pedido continua guardado, as peças, o botão e o aviso do código do Pix no WhatsApp (a InfinitePay
 * só mostra o QR depois do código). Sem urgência, sem cupom e sem desconto extra: o Pix é o mesmo do pedido.
 * `pix`: % e total no Pix do pedido (null sem desconto no Pix). `pixInStore`: o Pix é pago na página do pedido (Mercado
 * Pago), sem código no WhatsApp.
 */
export function paymentReminder2Email(
  settings: StoreSettings,
  baseUrl: string,
  order: Order,
  items: OrderItem[],
  pix: { percent: number; totalCents: number } | null,
  pixInStore = false,
) {
  const nome = primeiroNome(order.name);
  const payUrl = `${baseUrl}/pedido/${order.token}/pagar`;
  const prazo = deliveryPromiseText(settings.sales.deliveryDaysMin, settings.sales.deliveryDaysMax);
  const wa = whatsappHref(settings.company.whatsapp, `Oi! Fiz o pedido #${order.number} na LENTO e tenho uma dúvida antes de pagar.`);
  const pixLinha = pix
    ? `<p style="margin:16px 0 0;padding:12px 14px;background:#ecfdf3;border:1px solid #a7f3d0;font-size:14px;color:#064e3b"><strong>No Pix: ${formatBRL(pix.totalCents)}</strong> (${pix.percent}% de desconto). No cartão: ${formatBRL(order.totalCents)}.</p>`
    : "";
  const body = `${preheader("Seu pedido continua guardado. Falta só o pagamento.")}
<h1 style="font-size:22px;margin:8px 0 12px">${nome ? `${esc(nome)}, seu` : "Seu"} pedido continua guardado.</h1>
<p>O pedido <strong>#${order.number}</strong> está aqui, do jeito que você montou. Quando quiser, é só finalizar o pagamento.</p>
${itemsTable(items, order)}
${pixLinha}
${button(payUrl, "Finalizar pagamento", settings.theme.button)}
<p style="font-size:14px">${
    pixInStore
      ? "No Pix, o código aparece na página do seu pedido: é só copiar e colar no app do seu banco. A aprovação é na hora."
      : "No Pix, a InfinitePay manda um código no WhatsApp do celular cadastrado para confirmar. Deixe o celular por perto."
  }</p>
${prazo ? `<p style="font-size:14px">Chega em ${esc(prazo)}, contados a partir da confirmação do pagamento.</p>` : ""}
${recessLine(order, "0 0 14px")}
<p style="font-size:14px">Ficou com alguma dúvida? É só responder este e-mail${wa ? ` ou <a href="${esc(wa)}" style="color:#111">chamar no WhatsApp</a>` : ""}.</p>
<p style="color:#777;font-size:13px">Se você já pagou, pode ignorar este e-mail.</p>`;
  return {
    subject: `Seu pedido #${order.number} continua guardado ✦ ${settings.brand.name}`,
    html: layout(settings, baseUrl, "Pedido aguardando pagamento", body, `Oi! Vim pelo e-mail da LENTO, tenho uma dúvida sobre o pedido #${order.number}.`),
  };
}

/** O que o e-mail "falta só o pagamento" mostra de preço: as mesmas contas que o checkout mostrou na hora de pagar. */
export type PendingPaymentOffer = {
  /** Pix: % e total (já com o desconto sobre os produtos e o frete); null quando o Pix não tem desconto. */
  pix: { percent: number; totalCents: number } | null;
  /** Parcelas sem juros no cartão; 1 = sem a frase de parcelas. */
  installments: number;
  /** O Pix é pago na própria loja, pelo Mercado Pago (isPixInStore); o cartão segue na InfinitePay. */
  pixInStore?: boolean;
};

/**
 * Pedido criado e ainda não pago, na hora (uma vez por pedido, ver src/lib/order-created-email.ts): confirma que
 * recebemos, mostra o que falta e leva ao pagamento. Sem urgência: a peça não é reservada, então nada de "últimas unidades".
 * Só promete o que o pedido tem: "frete grátis" só com frete zero; o prazo é o das Configurações.
 */
export function orderPendingPaymentEmail(settings: StoreSettings, baseUrl: string, order: Order, items: OrderItem[], offer: PendingPaymentOffer) {
  const nome = primeiroNome(order.name);
  // O botão passa pela loja: ela leva ao link da InfinitePay que vale, ou refaz o link na hora (pedido sem link ou link vencido).
  const payUrl = `${baseUrl}/pedido/${order.token}/pagar`;
  const prazo = deliveryPromiseText(settings.sales.deliveryDaysMin, settings.sales.deliveryDaysMax);
  const freteGratis = order.shippingCents === 0;
  const wa = whatsappHref(settings.company.whatsapp, `Oi! Fiz o pedido #${order.number} na LENTO e tenho uma dúvida.`);
  const { pix, installments, pixInStore } = offer;

  const entrega = freteGratis && prazo ? `Frete grátis e entrega em ${prazo}.` : freteGratis ? "Frete grátis." : prazo ? `Entrega em ${prazo}.` : "";
  const resumo = [pix ? "Pague no Pix e o desconto já entra." : "Falta só finalizar o pagamento.", entrega].filter(Boolean).join(" ");

  const parcela = installments > 1 ? `em até ${installments}x de ${formatBRL(Math.ceil(order.totalCents / installments))} sem juros` : "";
  const totais = pix
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0;background:#ecfdf3;border:1px solid #a7f3d0"><tr>
<td style="padding:12px 14px;font-size:14px;color:#064e3b"><strong>Total no Pix</strong><br><span style="font-size:13px">${pix.percent}% de desconto · aprovação na hora</span></td>
<td align="right" style="padding:12px 14px;font-size:20px;font-weight:bold;color:#064e3b;white-space:nowrap">${formatBRL(pix.totalCents)}</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0;border:1px solid #e5e5e5"><tr>
<td style="padding:10px 14px;font-size:14px"><strong>Total no cartão</strong>${parcela ? `<br><span style="color:#555;font-size:13px">${esc(parcela)}</span>` : ""}</td>
<td align="right" style="padding:10px 14px;font-size:16px;font-weight:bold;white-space:nowrap">${formatBRL(order.totalCents)}</td></tr></table>`
    : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:4px 0 0">${summaryLine("Total", formatBRL(order.totalCents), true)}</table>${
        parcela ? `<p style="margin:2px 0 0;color:#555;font-size:13px">${esc(parcela)}</p>` : ""
      }`;

  const pressa =
    pressaNoPedido(order) && order.pressaUntil
      ? `<p style="margin:8px 0 0;padding:10px 14px;background:#d9f0ff;font-size:14px;color:#111"><strong>${reaisCurto(order.pressaCents)} de desconto congelados até ${horaNoEmail(order.pressaUntil, order.state)}.</strong> Depois, o pedido continua aqui, pelo preço normal.</p>`
      : "";

  const garantias = [freteGratis ? "Frete grátis para todo o Brasil" : null, prazo ? `Chega em ${prazo}` : null, "Troca de tamanho grátis em até 30 dias"].filter(
    (g): g is string => Boolean(g),
  );
  const lista = `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0 4px;font-size:14px">${garantias
    .map((g) => `<tr><td valign="top" style="padding:3px 10px 3px 0;color:${settings.theme.primary};font-weight:bold">&#10003;</td><td style="padding:3px 0">${esc(g)}</td></tr>`)
    .join("")}</table>`;

  const body = `${preheader(resumo)}
<h1 style="font-size:22px;margin:8px 0 12px">Falta só o pagamento${nome ? `, ${esc(nome)}` : ""}</h1>
<p>Recebemos o seu pedido <strong>#${order.number}</strong>. Assim que o pagamento for confirmado, a gente já começa a preparar a sua peça.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:16px 0 0">${itemRows(items)}
${pressa ? summaryLine(PRESSA.label, `<span style="white-space:nowrap">− ${formatBRL(order.pressaCents)}</span>`) : ""}
${order.shippingCents ? summaryLine("Frete", formatBRL(order.shippingCents)) : summaryLine("Frete", "Grátis")}
</table>
${totais}
${pressa}
${button(payUrl, "Finalizar pagamento", settings.theme.button)}
${lista}
${recessLine(order, "4px 0 0")}
<p style="color:#555;font-size:14px;margin:14px 0 0">${pixInStore ? QUEM_PROCESSA : "Compra segura pela InfinitePay"}.</p>
<p style="color:#555;font-size:14px;margin:8px 0 0">Já pagou? Pode ignorar este e-mail: a confirmação chega em instantes.</p>
<p style="color:#555;font-size:14px;margin:8px 0 0">Dúvidas? Responda este e-mail${wa ? ` ou <a href="${wa}" style="color:#111">chame no WhatsApp</a>` : ""}.</p>`;
  return {
    subject: `${nome ? `${nome}, falta` : "Falta"} só o pagamento do seu pedido #${order.number}`,
    html: layout(settings, baseUrl, "Falta só o pagamento", body, `Oi! Vim pelo e-mail da LENTO, fiquei com uma dúvida antes de fechar o pedido #${order.number}.`),
  };
}

/** O que o lembrete de carrinho oferece além das peças: tudo calculado na hora do envio (src/lib/checkout-leads.ts). */
export type CheckoutReminderOffer = {
  /** "Frete grátis para todo o Brasil" ou "Frete grátis acima de R$ 90,00"; null quando não há frete grátis. */
  freeShipping: string | null;
  pixPercent: number;
  /** Regra da promoção em vigor (src/lib/promo.ts, bundleRuleText): "a cada 2 peças, …" ou as faixas do progressivo. */
  bundle: { label: string; text: string } | null;
  /** Só no 2º lembrete e só com o cupom valendo. */
  coupon: { code: string; percent: number } | null;
};

/**
 * Checkout abandonado: 1º lembrete (cerca de 1 h depois, sem cupom) e 2º (cerca de 24 h depois, com o cupom).
 * Mostra foto e nome das peças, o botão que refaz o carrinho e o link para parar os lembretes.
 */
export function checkoutReminderEmail(
  settings: StoreSettings,
  baseUrl: string,
  input: { stage: 1 | 2; firstName: string; items: CheckoutLeadItem[]; restoreUrl: string; stopUrl: string; offer: CheckoutReminderOffer },
) {
  const { offer } = input;
  const coupon = input.stage === 2 ? offer.coupon : null;
  const nome = primeiroNome(input.firstName);
  const cor = settings.theme.primary;
  const shown = input.items.slice(0, 4);
  const more = input.items.length - shown.length;
  const pecas = shown
    .map((i) => {
      const img = fotoEmail(baseUrl, i.imageUrl);
      const detalhe = [i.variantLabel, i.quantity > 1 ? `${i.quantity} peças` : ""].filter(Boolean).join(" · ");
      return `<tr><td width="86" valign="top" style="padding:8px 14px 8px 0">${img ? `<img src="${img}" width="72" alt="" style="display:block;border:0;width:72px;background:#f4f2ee">` : ""}</td>
<td valign="middle" style="padding:8px 0;font-size:15px"><strong>${esc(i.title.split(" — ")[0].trim())}</strong>${detalhe ? `<br><span style="color:#777;font-size:13px">${esc(detalhe)}</span>` : ""}</td></tr>`;
    })
    .join("");
  const extra = more > 0 ? `<p style="margin:0 0 6px;color:#777;font-size:13px">e mais ${more} peça${more > 1 ? "s" : ""}</p>` : "";
  const vantagens = [
    offer.freeShipping,
    "Troca de tamanho grátis",
    offer.pixPercent > 0 ? `${offer.pixPercent}% OFF no Pix` : null,
    offer.bundle ? `${offer.bundle.label}: ${offer.bundle.text}` : null,
  ].filter((v): v is string => Boolean(v));
  const lista = `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:14px 0 4px;font-size:14px">${vantagens
    .map((v) => `<tr><td valign="top" style="padding:3px 10px 3px 0;color:${cor};font-weight:bold">&#10003;</td><td style="padding:3px 0">${esc(v)}</td></tr>`)
    .join("")}</table>`;
  const cupom = coupon
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 0;border:2px dashed ${cor};background:${settings.theme.accent}">
<tr><td style="padding:14px 18px">
<p style="margin:0 0 6px;font-size:17px;font-weight:bold;line-height:1.3">${coupon.percent}% para fechar hoje com o cupom <span style="color:${cor};letter-spacing:.12em">${esc(coupon.code)}</span></p>
<p style="margin:0;color:#555;font-size:14px">Digite o cupom no checkout, antes de ir para o pagamento.${offer.bundle ? ` Não soma com o ${esc(offer.bundle.label)}: vale o maior desconto.` : ""}</p>
</td></tr></table>`
    : "";
  const wa = whatsappHref(settings.company.whatsapp, "Oi! Recebi o e-mail da LENTO sobre a minha seleção e tenho uma dúvida.");
  const body = `${preheader(coupon ? `Use o cupom ${coupon.code} e finalize com ${coupon.percent}% OFF.` : `Deixamos tudo pronto para você finalizar. ${vantagens.slice(0, 3).join(", ")}.`)}
<h1 style="font-size:22px;margin:8px 0 10px">${nome ? `${esc(nome)}, sua` : "Sua"} seleção ainda está aqui.</h1>
<p style="margin:0 0 10px">${
    coupon
      ? `${input.items.length > 1 ? "As peças que você escolheu continuam" : "A peça que você escolheu continua"} no carrinho. Para fechar hoje, tem um cupom de ${coupon.percent}% para você.`
      : "Você começou uma compra na LENTO e ela ficou pela metade. Deixamos tudo pronto: é só tocar no botão para continuar de onde parou."
  }</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0">${pecas}</table>
${extra}${lista}${cupom}
${button(input.restoreUrl, "Finalizar compra", settings.theme.button)}
<p style="color:#555;font-size:14px;margin:0">Dúvida sobre tamanho ou entrega? É só responder este e-mail${wa ? ` ou <a href="${wa}" style="color:#111">chamar no WhatsApp</a>` : ""}.</p>
<p style="color:#999;font-size:12px;margin:26px 0 0">Você recebeu porque começou uma compra na LENTO. <a href="${input.stopUrl}" style="color:#999">Parar os lembretes</a>.</p>`;
  return {
    subject: coupon ? `${coupon.percent}% para fechar hoje ✦ sua seleção ainda está aqui` : `Sua seleção ainda está aqui ✦ ${settings.brand.name}`,
    html: layout(settings, baseUrl, "Sua seleção ainda está aqui", body, "Oi! Vim pelo e-mail da LENTO, fiquei com uma dúvida antes de fechar o pedido."),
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
  return { subject: `Pedido #${order.number} enviado — acompanhe a entrega`, html: layout(settings, baseUrl, "Pedido enviado", body, `Oi! Sou cliente, pedido #${order.number}, tenho uma dúvida sobre a entrega.`) };
}

/** "VITOR ALMEIDA" ou "vitor" → "Vitor": muita gente preenche o checkout em maiúsculas. "DeLuca" fica como está. */
const primeiroNome = (nome: string) => {
  const n = nome.trim().split(/\s+/)[0] || "";
  const base = n === n.toLocaleUpperCase("pt-BR") ? n.toLocaleLowerCase("pt-BR") : n;
  return base.replace(/^./, (c) => c.toLocaleUpperCase("pt-BR"));
};
const nomeProduto = (items: OrderItem[]) => {
  const t = (items[0]?.title ?? "camiseta").split(" — ")[0].trim();
  return items.length > 1 ? `${t} e mais ${items.length - 1} peça${items.length > 2 ? "s" : ""}` : t;
};
const absUrl = (baseUrl: string, u?: string | null) => (!u ? "" : u.startsWith("http") ? u : `${baseUrl}${u}`);
/** Foto da peça no e-mail: as da loja são WebP, que o Outlook não mostra; vão em JPG pela rota das fotos do catálogo. */
const fotoEmail = (baseUrl: string, u?: string | null) =>
  u && /^\/products\/[\w\-./]+\.webp$/.test(u) && !u.includes("..") ? `${baseUrl}/api/feed/img?u=${encodeURIComponent(u)}` : absUrl(baseUrl, u);
const preheader = (t: string) =>
  `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(t)}</div>`;

/** Concordância do "a caminho": camiseta, ecobag ou peça (pedido misto), no singular ou no plural (todas femininas). */
function pecasDoPedido(items: OrderItem[]) {
  const qtd = items.reduce((n, i) => n + i.quantity, 0);
  const tipos = new Set(items.map((i) => (/^camiseta/i.test(i.title) ? "camiseta" : /^ecobag/i.test(i.title) ? "ecobag" : "peça")));
  const nome = tipos.size === 1 ? [...tipos][0] : "peça";
  return qtd > 1
    ? { titulo: `suas ${nome}s estão a caminho`, despachada: "Já foram despachadas.", onde: "Ver onde elas estão", chegar: "Quando elas chegarem" }
    : { titulo: `sua ${nome} está a caminho`, despachada: "Já foi despachada.", onde: "Ver onde ela está", chegar: "Quando ela chegar" };
}

/** Linha do tempo visual do pedido (sem depender do site da transportadora). */
function statusLinha(atual: number) {
  const passos = ["Pago", "Em preparo", "A caminho", "Entregue"];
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
  return `<a href="${href}" style="display:inline-block;margin:0 6px 8px 0;padding:10px 14px;border:2px solid #111;background:#fff;color:#111;text-decoration:none;font-size:13px;font-weight:bold">${esc(label)}</a>`;
}

/** Bilhete com cara de ingresso: borda tracejada e picote pontilhado nas cores da marca, pergunta de 1 toque dentro. */
function bilhete(settings: StoreSettings, baseUrl: string, order: Order, cfg: PosVendaConfig) {
  const cor = settings.theme.primary;
  const botoes = PESQUISA_OPCOES.map((o) => botaoPesquisa(linkPesquisa(baseUrl, order.token, o.chave), o.rotulo)).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:30px 0 0;border:2px dashed ${cor};border-radius:8px;background:${settings.theme.accent}">
<tr><td style="padding:13px 18px 11px;border-bottom:2px dotted ${cor};color:${cor};font-size:12px;font-weight:bold;letter-spacing:.24em">SEU BILHETE ✦ ${cfg.surveyPercent}% OFF</td></tr>
<tr><td style="padding:16px 18px 10px">
<p style="margin:0 0 12px;font-size:17px;font-weight:bold;line-height:1.3">Como você ficou sabendo da LENTO?</p>
<div>${botoes}</div>
<p style="margin:6px 0 4px;color:#555;font-size:14px">Respondendo, o bilhete vira ${cfg.surveyPercent}% na próxima compra.</p>
</td></tr></table>`;
}

type EnvioDoEmail = { pacotes: Pacote[]; porPacote: PecaDoPacote<OrderItem>[][]; faltam: PecaDoPacote<OrderItem>[] };

/** Um pacote no e-mail: peças, situação e a última leitura. */
function pacoteEmail(envio: EnvioDoEmail, i: number) {
  const p = envio.pacotes[i];
  const s = situacaoDoPacote(p);
  const ultima = caminhoDoPacote(p)[0];
  const cor = s === "entregue" ? "#0a7d4b" : s === "problema" ? "#C4252F" : "#1F3D9C";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee;margin:10px 0 0"><tr><td style="padding:14px 16px;font-size:14px;line-height:1.5">
<strong style="color:${cor}">${envio.pacotes.length > 1 ? `Pacote ${i + 1} de ${envio.pacotes.length} · ` : ""}${SITUACAO_LABEL[s]}</strong><br>
<strong style="font-size:16px">${esc(nomeDasPecas(envio.porPacote[i]) || "Seu pedido")}</strong>
${ultima && s !== "entregue" ? `<br><span style="color:#555">${esc(ultima.texto)}${ultima.em ? `, ${esc(formatDateTime(ultima.em))}` : ""}</span>` : ""}
<br><span style="color:#777;font-size:13px">${p.transportadora ? `${esc(p.transportadora)} · ` : ""}${esc(p.codigo)}</span></td></tr></table>`;
}

const falaDoEnvio = (order: Order) => `Oi! Sou cliente, pedido #${order.number}, tenho uma dúvida sobre a entrega.`;
const paginaDoPedido = (baseUrl: string, order: Order) => `${baseUrl}/pedido/${order.token}`;

/** O pedido vai chegar em mais de um pacote (src/lib/envio-avisos.ts). */
export function splitShipmentEmail(settings: StoreSettings, baseUrl: string, order: Order, envio: EnvioDoEmail) {
  const n = envio.pacotes.length;
  const body = `${preheader("Está tudo certo: cada pacote tem o seu rastreio.")}
<h1 style="font-size:22px;margin:8px 0 6px">${esc(primeiroNome(order.name))}, seu pedido vem em ${n} pacotes.</h1>
<p style="margin:0 0 6px">As peças saem de lugares diferentes, então os pacotes podem chegar em dias diferentes. Está tudo certo com o seu pedido.</p>
${envio.pacotes.map((_, i) => pacoteEmail(envio, i)).join("\n")}
${button(paginaDoPedido(baseUrl, order), "Acompanhar os pacotes", settings.theme.button)}`;
  return { subject: `Seu pedido #${order.number} vem em ${n} pacotes`, html: layout(settings, baseUrl, "Seu pedido vem em mais de um pacote", body, falaDoEnvio(order)) };
}

/** Saiu para entrega. */
export function outForDeliveryEmail(settings: StoreSettings, baseUrl: string, order: Order, envio: EnvioDoEmail, i: number) {
  const varios = envio.pacotes.length > 1;
  const body = `${preheader("Se puder, deixe alguém para receber.")}
<h1 style="font-size:22px;margin:8px 0 6px">${esc(primeiroNome(order.name))}, ${varios ? "um pacote saiu" : "seu pedido saiu"} para entrega.</h1>
<p style="margin:0 0 6px">Já está com o entregador. Se puder, deixe alguém em casa para receber.</p>
${pacoteEmail(envio, i)}
<div style="height:16px;line-height:16px">&nbsp;</div>
${address(order)}
${button(paginaDoPedido(baseUrl, order), "Acompanhar a entrega", settings.theme.button)}`;
  return { subject: `Saiu para entrega ✦ pedido #${order.number}`, html: layout(settings, baseUrl, "Saiu para entrega", body, falaDoEnvio(order)) };
}

/** Chegou uma parte ou, quando não falta nada, o pedido inteiro. O pedido de avaliação é outro e-mail, 4 dias depois (review-reward.ts). */
export function deliveredPackageEmail(settings: StoreSettings, baseUrl: string, order: Order, envio: EnvioDoEmail) {
  const indices = envio.pacotes.map((_, k) => k);
  const chegaram = indices.filter((k) => situacaoDoPacote(envio.pacotes[k]) === "entregue");
  const outros = indices.filter((k) => !chegaram.includes(k));
  const falta = outros.length > 0 || envio.faltam.length > 0;
  const nome = esc(primeiroNome(order.name));
  const lista = (ks: number[]) => ks.map((k) => pacoteEmail(envio, k)).join("\n");
  const body = `${preheader(falta ? "O resto do pedido está a caminho." : "Não recebeu? Responda este e-mail.")}
<h1 style="font-size:22px;margin:8px 0 6px">${falta ? `${nome}, chegou uma parte do seu pedido.` : `${nome}, seu pedido chegou.`}</h1>
<p style="margin:0 0 6px">${falta ? `A transportadora marcou ${chegaram.length > 1 ? "estes pacotes" : "este pacote"} como entregue${chegaram.length > 1 ? "s" : ""}. O resto vem separado, e está tudo certo.` : "A transportadora marcou a entrega como feita. Esperamos que você goste."}</p>
${lista(chegaram)}
${falta ? `<p style="margin:22px 0 0"><strong>O que ainda vai chegar</strong></p>${lista(outros)}${envio.faltam.length ? `<p style="margin:12px 0 0;font-size:14px">Em preparo: ${esc(nomeDasPecas(envio.faltam))}.</p>` : ""}` : ""}
${button(paginaDoPedido(baseUrl, order), "Ver meu pedido", settings.theme.button)}
<p style="color:#555;font-size:14px;margin:18px 0 0">Não recebeu? Responda este e-mail que a gente resolve.</p>`;
  return { subject: falta ? `Chegou uma parte do seu pedido #${order.number}` : `Seu pedido #${order.number} chegou ✦ LENTO`, html: layout(settings, baseUrl, "Pedido entregue", body, falaDoEnvio(order)) };
}

/** "A caminho": status visual, rastreio e o bilhete (pesquisa de 1 toque; a recompensa vem de src/lib/pos-venda.ts). */
export function orderOnTheWayEmail(settings: StoreSettings, baseUrl: string, order: Order, items: OrderItem[], cfg: PosVendaConfig, envio: EnvioDoEmail | null = null) {
  const nome = primeiroNome(order.name);
  // a foto e o nome mostram a peça paga, não o brinde
  const lista = [...items].sort((a, b) => Number(b.unitPriceCents > 0) - Number(a.unitPriceCents > 0) || a.id - b.id);
  const vai = pecasDoPedido(lista);
  const produto = nomeProduto(lista);
  const variacao = lista.length === 1 ? lista[0].variantLabel : "";
  // Com os pacotes (src/lib/envio.ts): a nossa página, que mostra o caminho, e só as peças que saíram de verdade
  const parte = Boolean(envio && (envio.faltam.length || envio.pacotes.length > 1));
  // SKU que não bateu: não dá para dizer quais peças saíram
  const semPecas = Boolean(envio?.porPacote.some((p) => !p.length));
  const track = envio ? paginaDoPedido(baseUrl, order) : canonicalTrackingUrl(order.trackingUrl) || `${baseUrl}/pedido/${order.token}`;
  const img = fotoEmail(baseUrl, lista[0]?.imageUrl);
  const peca = `<strong>${esc(produto)}</strong>${variacao ? `<br><span style="color:#777;font-size:13px">${esc(variacao)}</span>` : ""}`;
  const comeco = (order.number ?? 0) <= 1030;
  const body = `${preheader(`Rastreio aqui dentro e um bilhete que vale ${cfg.surveyPercent}% OFF na próxima compra.`)}
<h1 style="font-size:22px;margin:8px 0 6px">${esc(nome)}, ${envio?.faltam.length ? "uma parte do seu pedido está a caminho" : semPecas ? "seu pedido está a caminho" : vai.titulo}.</h1>
<p style="margin:0 0 14px">${parte ? "As peças saem de lugares diferentes, então vêm em mais de um pacote e podem chegar em dias diferentes. Está tudo certo com o seu pedido." : semPecas ? "Você acompanha cada passo na página do pedido." : vai.despachada}</p>
${parte || semPecas ? "" : img ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 8px"><tr><td style="padding-right:14px" valign="top"><img src="${img}" width="96" alt="" style="display:block;border:0;width:96px;background:#f4f2ee"></td><td valign="middle" style="font-size:15px">${peca}</td></tr></table>` : `<p style="font-size:15px">${peca}</p>`}
${statusLinha(2)}
${envio ? `${envio.pacotes.map((_, i) => pacoteEmail(envio, i)).join("\n")}${envio.faltam.length ? `<p style="margin:12px 0 0;font-size:14px">Ainda em preparo, vai em outro pacote: <strong>${esc(nomeDasPecas(envio.faltam))}</strong>.</p>` : ""}` : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee;margin:14px 0 0"><tr><td style="padding:14px 16px;font-size:14px">
Código de rastreio${order.carrier ? ` (${esc(order.carrier)})` : ""}<br><strong style="font-size:18px;letter-spacing:.08em">${esc(order.trackingCode ?? "")}</strong></td></tr></table>`}
${button(track, envio ? "Acompanhar o pedido" : vai.onde, settings.theme.button)}
${!envio && isJtTracking(order.trackingUrl, order.carrier) ? `<p style="color:#555;font-size:14px;margin:0">No site da J&amp;T, cole o código acima no campo de rastreio, toque em pesquisar e arraste a peça do quebra-cabeça para ver o caminho da sua encomenda.</p>` : ""}
${bilhete(settings, baseUrl, order, cfg)}
<p style="margin:24px 0 0">${vai.chegar}, tem mais uma surpresa.</p>
<p style="margin-top:24px">A LENTO é uma marca pequena, feita com calma aqui no Brasil${comeco ? ", e o seu pedido foi um dos primeiros da loja" : ""}. Cada pedido é comemorado por aqui. Obrigado por confiar na gente.</p>
<p>Com calma,<br><strong>${esc(cfg.assinatura)}</strong><br><span style="color:#777">LENTO Social Club</span></p>`;
  return { subject: `A caminho, ${nome}! E tem uma surpresa pra você 🎁`, html: layout(settings, baseUrl, "Pedido a caminho", body, `Oi! Sou cliente, pedido #${order.number}, tenho uma dúvida sobre a entrega.`) };
}

type ReviewProduct = { title: string; variant: string; imageUrl: string | null };

/** Página do pedido, no bloco de avaliação (compra verificada). `nota` pré-marca as estrelas. */
export function orderReviewUrl(baseUrl: string, order: Pick<Order, "token">, nota?: number) {
  return `${baseUrl}/pedido/${order.token}${nota ? `?nota=${nota}` : ""}#avaliar`;
}

/** Estrelas clicáveis (cada uma leva à página do pedido com a nota marcada) e a escada 10/15/20%. */
function reviewLadder(settings: StoreSettings, baseUrl: string, order: Order) {
  const red = settings.theme.primary;
  const stars = [1, 2, 3, 4, 5]
    .map((n) => `<a href="${orderReviewUrl(baseUrl, order, n)}" style="color:#f2a900;text-decoration:none;font-size:34px;line-height:1;padding:0 3px">&#9733;</a>`)
    .join("");
  const tier = (t: string, d: string, pct: number, top = false) =>
    `<tr><td style="border:${top ? `2px solid ${red}` : "1px solid #e4e0d8"};border-radius:10px;padding:12px 14px;background:#f7f5f0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:15px;line-height:1.25"><strong>${t}</strong><br><span style="color:#666;font-size:13px">${d}</span></td><td align="right" style="font-size:24px;font-weight:bold;color:${red};white-space:nowrap">${pct}%</td></tr></table></td></tr><tr><td style="height:8px"></td></tr>`;
  return `<p style="margin:18px 0 4px;font-weight:bold">Como ficou a sua peça?</p>
<p style="margin:0 0 14px">${stars}</p>
<p>Conta pra gente e sua próxima peça sai com até <strong style="color:${red}">20% off</strong>:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tier("Escrever", "2 ou 3 frases sobre a peça", 10)}${tier("Foto vestindo", "uma foto no espelho já vale", 15)}${tier("Vídeo vestindo", "até 15 segundos, direto no site", 20, true)}</table>`;
}

const REVIEW_RULES =
  "Cupom em compras acima de R$ 100, com qualquer nota. Ele sai quando a gente aprovar a avaliação. Um cupom por pedido, de uso único, válido por 60 dias, sem somar com outras promoções.";

/** As peças do pedido; com mais de uma, avisa que dá para avaliar cada uma e que o cupom é um só. */
function reviewProductRows(pecas: ReviewProduct[]) {
  const linhas = pecas.map((prod) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 4px"><tr>${prod.imageUrl ? `<td style="padding-right:12px"><img src="${esc(prod.imageUrl)}" alt="" width="64" style="display:block;width:64px;border-radius:8px;background:#f4f2ee"></td>` : ""}<td style="font-size:14px;line-height:1.35"><strong>${esc(prod.title)}</strong><br><span style="color:#777">${esc(prod.variant)}</span></td></tr></table>`).join("");
  return pecas.length > 1 ? `${linhas}<p style="color:#777;font-size:13px">Dá pra avaliar cada peça na página do pedido. O cupom é um por pedido.</p>` : linhas;
}

/**
 * "Chegou!" (4 dias depois da entrega, cron diário; src/lib/review-reward.ts): convida para avaliar pela página do pedido
 * (compra verificada) com a escada de cupom 10/15/20%. Sem VOLTA10 (regra do dono, 22/12).
 */
export function orderDeliveredEmail(settings: StoreSettings, baseUrl: string, order: Order, pecas: ReviewProduct[] = []) {
  const nome = (order.name ?? "").trim().split(/\s+/)[0] || "Oi";
  const body = `<h1 style="font-size:24px;margin:8px 0 12px">Chegou! Agora você é da LENTO.</h1>
<p>Oi, ${esc(nome)}. Seu pedido <strong>#${order.number}</strong> chegou, e agora você é oficialmente do clube.</p>
${reviewProductRows(pecas)}
${reviewLadder(settings, baseUrl, order)}
${button(orderReviewUrl(baseUrl, order), "Avaliar minha peça", settings.theme.primary)}
<p>Foto e vídeo só aparecem na loja se você autorizar.</p>
<p style="color:#777;font-size:13px">Algum problema com o pedido? Responda este e-mail ou chame no WhatsApp aqui embaixo.</p>
<p style="color:#777;font-size:12px">${REVIEW_RULES}</p>`;
  return {
    subject: `Chegou! Sua avaliação vale até 20% na próxima ✦ ${settings.brand.name}`,
    html: layout(settings, baseUrl, "Pedido entregue", body, `Oi! Recebi o pedido #${order.number} e queria falar sobre ele.`),
  };
}

/** Lembrete único (10 dias depois do "Chegou", sem avaliação). */
export function reviewReminderEmail(settings: StoreSettings, baseUrl: string, order: Order, pecas: ReviewProduct[] = []) {
  const nome = (order.name ?? "").trim().split(/\s+/)[0] || "Oi";
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">${esc(nome)}, seu cupom ainda está separado.</h1>
<p>Conta em 2 ou 3 frases como ficou a peça do pedido <strong>#${order.number}</strong> e a próxima sai com desconto. Com foto ou vídeo vestindo, o desconto sobe.</p>
${reviewProductRows(pecas)}
${reviewLadder(settings, baseUrl, order)}
${button(orderReviewUrl(baseUrl, order), "Avaliar minha peça", settings.theme.primary)}
<p style="color:#777;font-size:12px">Este é o único lembrete. ${REVIEW_RULES}</p>`;
  return {
    subject: `${nome}, sua avaliação ainda vale até 20% ✦ ${settings.brand.name}`,
    html: layout(settings, baseUrl, "Sua avaliação", body, `Oi! Recebi o pedido #${order.number} e queria falar sobre ele.`),
  };
}

/** Cupom de agradecimento, quando o dono aprova a avaliação (ou sobe o percentual depois de foto ou vídeo). */
export function reviewCouponEmail(settings: StoreSettings, baseUrl: string, order: Order, code: string, pct: number, endsAt: Date | null, upgraded: boolean) {
  const nome = (order.name ?? "").trim().split(/\s+/)[0] || "Oi";
  const red = settings.theme.primary;
  const ate = endsAt ? endsAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : null;
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">${upgraded ? `Seu cupom subiu pra ${pct}%!` : `Valeu por avaliar, ${esc(nome)}!`}</h1>
<p>${upgraded ? "Recebemos e aprovamos seu conteúdo. O mesmo cupom agora vale mais:" : "Sua avaliação já está na loja. Aqui está o seu cupom de agradecimento:"}</p>
<p style="font-size:24px;letter-spacing:.12em;border:2px dashed ${red};color:${red};padding:12px 18px;display:inline-block;margin:6px 0"><strong>${esc(code)}</strong></p>
<p><strong>${pct}% off</strong> na próxima compra acima de R$ 100${ate ? `, até ${ate}` : ""}.</p>
${!upgraded && pct < 20 ? `<p>Quer mais? Um vídeo de até 15 segundos vestindo sobe o cupom pra 20%. É só mandar <a href="${orderReviewUrl(baseUrl, order)}" style="color:${red}">na página do seu pedido</a>.</p>` : ""}
${button(`${baseUrl}/produtos`, "Escolher a próxima", settings.theme.button)}
<p style="color:#777;font-size:12px">Uso único, sem somar com outras promoções.</p>`;
  return {
    subject: upgraded ? `Seu cupom subiu pra ${pct}% ✦ ${settings.brand.name}` : `Seu cupom de ${pct}% chegou ✦ ${settings.brand.name}`,
    html: layout(settings, baseUrl, "Seu cupom", body, `Oi! Avaliei o pedido #${order.number} e tenho uma dúvida sobre o cupom.`),
  };
}

/**
 * Pedido de avaliação enviado à mão pelo painel (botão "Pedir avaliação" no pedido): a mesma escada do "Chegou", com o
 * link para o bloco de avaliação da página do pedido (compra verificada).
 */
export function reviewRequestEmail(settings: StoreSettings, baseUrl: string, order: Order, pecas: ReviewProduct[] = []) {
  const nome = (order.name ?? "").trim().split(/\s+/)[0] || "Oi";
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">${esc(nome)}, o que achou da sua peça?</h1>
<p>Esperamos que você esteja curtindo o pedido <strong>#${order.number}</strong>. A LENTO é uma marca pequena, e a opinião de quem já comprou ajuda muito quem ainda está em dúvida.</p>
${reviewProductRows(pecas)}
${reviewLadder(settings, baseUrl, order)}
${button(orderReviewUrl(baseUrl, order), "Avaliar minha peça", settings.theme.primary)}
<p style="color:#777;font-size:12px">${REVIEW_RULES}</p>`;
  return { subject: `${nome}, conta pra gente o que achou? ✦ ${settings.brand.name}`, html: layout(settings, baseUrl, "Sua avaliação", body, `Oi! Recebi o pedido #${order.number} e queria falar sobre ele.`) };
}

export function welcomeEmail(settings: StoreSettings, baseUrl: string) {
  const club = settings.club.popupEnabled;
  const coupon = club ? settings.club.couponCode : settings.sales.welcomeCouponCode;
  const body = `<h1 style="font-size:22px;margin:8px 0 12px">Você agora é membro.</h1>
${club ? `<p>Seu cupom vale ${settings.club.percent}% sobre os produtos na primeira compra (não acumula com outras promoções).</p>` : ""}
<p>Obrigado por entrar para o ${esc(settings.brand.name)}. Você vai receber os drops antes de todo mundo.</p>
${coupon ? `<p>Seu presente de boas-vindas:</p><p style="font-size:22px;letter-spacing:.15em;border:2px dashed ${settings.theme.primary};color:${settings.theme.primary};padding:12px 18px;display:inline-block"><strong>${esc(coupon)}</strong></p>` : ""}
${button(`${baseUrl}/produtos`, "Ir para a loja", settings.theme.button)}`;
  return { subject: `Bem-vindo ao clube ✦ ${settings.brand.name}`, html: layout(settings, baseUrl, "Bem-vindo", body, "Oi! Acabei de entrar no clube da LENTO.") };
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

/** Camiseta mostrada no e-mail do clube: preço lido do banco na hora do envio (src/lib/clube-email.ts). */
export type ClubEmailProduct = { name: string; detail: string; priceCents: number; path: string; image: string };

/**
 * E-mail para o clube na reta final do desconto progressivo (enviado em 29/12/2026; acaba na quinta, 31/12). As faixas, o exemplo e os preços vêm de quem chama, já
 * conferidos com a loja. `unsubUrl`: sair da lista, obrigatório em todo envio para o clube.
 */
export function clubLastCallEmail(
  settings: StoreSettings,
  baseUrl: string,
  input: { unsubUrl: string; tiers: { label: string; percent: number; gift: boolean }[]; example: { shirts: number; unitCents: number; pixCents: number }; pixPercent: number; products: ClubEmailProduct[]; recess: boolean },
) {
  const utm = "utm_source=email&amp;utm_medium=newsletter&amp;utm_campaign=pressa-do-ano-29-12";
  const loja = `${baseUrl}/produtos?${utm}`;
  const cor = settings.theme.primary;
  const { example: ex } = input;
  const faixas = input.tiers
    .map(
      (f, i) => `<td width="33%" align="center" valign="top" style="padding:14px 4px;${i ? "border-left:1px solid #e5e0d6;" : ""}font-size:13px;color:#555">${esc(f.label)}<br>
<strong style="font-size:26px;line-height:1.3;color:${cor}">${f.percent}%</strong>${f.gift ? `<br><span style="font-size:12px;color:#111">+ ecobag</span>` : ""}</td>`,
    )
    .join("");
  const card = (p: ClubEmailProduct) => `<td width="50%" valign="top" style="padding:0 6px 18px"><a href="${baseUrl}${p.path}?${utm}" style="color:#111;text-decoration:none">
<img src="${baseUrl}${p.image}" alt="Camiseta ${esc(p.name)}, vista de costas" width="236" style="display:block;border:0;width:100%;height:auto">
<span style="display:block;padding-top:6px;font-size:14px;font-weight:bold;line-height:1.35">${esc(p.name)}</span>
<span style="display:block;font-size:13px;color:#555;line-height:1.4">${esc(p.detail)}</span>
<span style="display:block;font-size:14px;line-height:1.5">${formatBRL(p.priceCents)}</span></a></td>`;
  const linhas: string[] = [];
  for (let i = 0; i < input.products.length; i += 2) linhas.push(`<tr>${card(input.products[i])}${input.products[i + 1] ? card(input.products[i + 1]) : "<td></td>"}</tr>`);
  const novas = linhas.length
    ? `<h2 style="font-size:18px;margin:30px 0 4px">Acabaram de chegar</h2>
<p style="margin:0 0 14px;color:#555;font-size:14px">E já entram no desconto.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed">${linhas.join("")}</table>`
    : "";
  const vantagens = ["Frete grátis para todo o Brasil", `Mais ${input.pixPercent}% de desconto no Pix`, "Troca de tamanho grátis em até 30 dias"];
  const lista = `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 0;font-size:14px">${vantagens
    .map((v) => `<tr><td valign="top" style="padding:3px 10px 3px 0;color:${cor};font-weight:bold">&#10003;</td><td style="padding:3px 0">${esc(v)}</td></tr>`)
    .join("")}</table>`;
  const hero = `<a href="${loja}"><img src="${baseUrl}/email/pressa-do-ano-topo.jpg" alt="A única pressa do ano. Só até quinta, 31/12, às 23h59: 2 peças 15% off, 3 peças 20% off, 4 ou mais 25% off." width="560" style="display:block;border:0;width:100%;height:auto;background:#C4252F;color:#F1E9D8;font-size:18px;line-height:1.5"></a>`;
  const body = `${preheader("2 camisetas com 15% off, 3 com 20% e ecobag de brinde, 4 ou mais com 25%. Só até quinta, 31/12.")}
<h1 style="font-size:24px;line-height:1.25;margin:10px 0 10px">Uma pressa por ano a gente se permite.</h1>
<p style="margin:0 0 16px">O desconto de fim de ano acaba na quinta, 31/12, às 23h59. E quanto mais camisetas, maior ele fica:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f5ee;table-layout:fixed"><tr>${faixas}</tr></table>
<p style="margin:16px 0 0">Na prática: <strong>${ex.shirts} camisetas de ${formatBRL(ex.unitCents)} ficam ${formatBRL(ex.pixCents)} no Pix</strong>, com frete grátis e a ecobag junto. O desconto entra sozinho no carrinho.</p>
${button(loja, "Montar meu kit", settings.theme.button)}
${lista}
${novas}
${novas ? button(loja, "Ver todas as camisetas", settings.theme.button) : ""}
<p style="margin:22px 0 0">Bom ano novo. A partir de sexta, sem pressa de novo.</p>
<p style="margin:4px 0 0">Equipe LENTO</p>
${input.recess ? `<p style="color:#777;font-size:12px;margin:24px 0 0">Pausa de fim de ano de 24/12 a 04/01: dá para comprar normalmente, e o prazo de entrega, de até ${settings.sales.deliveryDaysMax} dias úteis, conta a partir de 05/01.</p>` : ""}
<p style="color:#777;font-size:12px;margin:${input.recess ? "8px" : "24px"} 0 0">O desconto vale para camisetas, moletons e baby looks, menos as peças em SALE. Você recebe este e-mail porque faz parte do clube LENTO: deixou seu e-mail no site ou comprou com a gente. <a href="${esc(input.unsubUrl)}" style="color:#777">Sair da lista</a>.</p>`;
  return { subject: "A única pressa do ano acaba quinta", html: layout(settings, baseUrl, "A única pressa do ano acaba quinta", body, "Oi! Vim pelo e-mail do clube LENTO.", hero) };
}
