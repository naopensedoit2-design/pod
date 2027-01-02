import { canonicalTrackingUrl, isJtTracking } from "@/lib/tracking-url";
import { CopyCode } from "@/components/store/copy-code";
import { RecessNote } from "@/components/store/recess-note";
import { recessAppliesToOrder } from "@/lib/recess";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { orderEvents, orders, products } from "@/db/schema";
import { isEmailConfigured } from "@/lib/email";
import { dividirPecas, resumoDoEnvio, situacaoDoPacote } from "@/lib/envio";
import { avisarEntrega, buscarPacotes } from "@/lib/envio-avisos";
import { addEventOnce } from "@/lib/fulfillment";
import { VOLTA_NO_AR } from "@/lib/volta-do-pagamento";
import { getBaseUrl } from "@/lib/site-url";
import { getInfinitePayConfig, isInfinitePayConfigured, isPaymentTestMode, isPixInStore } from "@/lib/infinitepay";
import { linkCreatedAt, linkState, pixPercentOf } from "@/lib/payment-link";
import { lastPixCharge, pixAmountOf, pixViewOf } from "@/lib/pix-charges";
import { getSettings } from "@/lib/settings";
import type { StoreSettings } from "@/lib/settings-schema";
import { cn, daysText, deliveryPromiseText, formatBRL, formatCep, formatDateTime, whatsappHref } from "@/lib/format";
import { EVENTO_PESQUISA, recompensaDoEvento, recompensaVigente } from "@/lib/pos-venda";
import { orderDiscountLabel } from "@/lib/promo";
import { HoraDoAparelho } from "@/components/store/hora-do-aparelho";
import { pressaNoPedido, pressaVenceu, reaisCurto } from "@/lib/pressa";
import { vencerPressa } from "@/lib/pressa-server";
import { simulatePaymentAction } from "../../actions";
import { CheckoutHeader, CheckoutMarker } from "../../checkout/checkout-header";
import { OrderClientEffects } from "./order-effects";
import { OrderReview } from "./order-review";
import { Pacotes } from "./pacotes";
import { PagarPedido } from "./pay-button";
import { PixPanel } from "./pix-panel";
import { canReviewOrder, reviewCouponForOrder, reviewProductsFor, reviewsForOrder } from "@/lib/review-reward";

export const metadata: Metadata = { title: "Seu pedido", robots: { index: false } };

const STEPS = [
  { key: "pending_payment", label: "Pedido recebido" },
  { key: "paid", label: "Pagamento aprovado" },
  { key: "in_production", label: "Em preparo" },
  { key: "shipped", label: "Enviado" },
  { key: "delivered", label: "Entregue" },
];

/** Faixa de quem respondeu o bilhete do e-mail "a caminho" (?pesquisa=1): a recompensa gravada junto com a resposta. */
async function bilheteDestravado(orderId: number, settings: StoreSettings) {
  const [ev] = await db
    .select({ data: orderEvents.data })
    .from(orderEvents)
    .where(and(eq(orderEvents.orderId, orderId), eq(orderEvents.type, EVENTO_PESQUISA)))
    .orderBy(asc(orderEvents.id))
    .limit(1);
  return ev ? (recompensaDoEvento(ev.data) ?? recompensaVigente(settings)) : null;
}

/** Com o código Pix na tela, ou ao voltar da página de pagamento, o mesmo cabeçalho do checkout: menos saídas e o botão mais perto do topo. */
function Moldura({ foco, brand, children }: { foco: boolean; brand: StoreSettings["brand"]; children: React.ReactNode }) {
  return (
    <>
      {foco && (
        <>
          <CheckoutMarker />
          <CheckoutHeader logoUrl={brand.logoUrl} logoHeight={brand.logoHeight} name={brand.name} />
        </>
      )}
      <div className={cn("mx-auto max-w-3xl px-4 lg:py-14", foco ? "py-6" : "py-10")}>{children}</div>
    </>
  );
}

/** "27/12 às 17:32", no horário de Brasília. */
function validadeDoPix(iso: string): string {
  const [dia, hora] = formatDateTime(iso).split(", ");
  return `${dia.slice(0, 5)} às ${hora}`;
}

async function OrderContent({
  params,
  searchParams,
}: {
  params: PageProps<"/pedido/[token]">["params"];
  searchParams: PageProps<"/pedido/[token]">["searchParams"];
}) {
  const { token } = await params;
  const lerPedido = () => db.query.orders.findFirst({ where: eq(orders.token, token), with: { items: true } });
  const lido = await lerPedido();
  if (!lido) notFound();
  let order = lido;
  // Desconto com pressa fora do prazo: a página já mostra o preço normal, o mesmo que o botão vai cobrar.
  if (pressaVenceu(order) && (await vencerPressa(order.id, 0))) order = (await lerPedido()) ?? order;
  const settings = await getSettings();
  const query = await searchParams;
  const bilhete = query.pesquisa === "1" ? await bilheteDestravado(order.id, settings) : null;
  const testMode = isPaymentTestMode(settings);
  const paid = order.paymentStatus === "paid";
  const canceled = order.status === "canceled" || order.status === "refunded";
  // Pacotes: busca as leituras novas na YouDraw ao abrir (no máximo a cada 15 min por pedido). Se ela demorar, mostra o que já tem.
  let pacotes = order.shipments ?? [];
  if (paid && !canceled && order.ydOrderId && (order.status !== "delivered" || !order.shipments)) {
    const busca = buscarPacotes(order.id);
    after(async () => {
      if (await busca) await avisarEntrega(order.id, await getBaseUrl());
    });
    pacotes = (await Promise.race([busca, new Promise<null>((r) => setTimeout(() => r(null), 3000))])) ?? pacotes;
  }
  const { faltam } = dividirPecas(pacotes, order.items);
  const pecasQueFaltam = faltam.reduce((n, p) => n + p.quantity, 0);
  const tudoEntregue = pacotes.length > 0 && !pecasQueFaltam && pacotes.every((p) => situacaoDoPacote(p) === "entregue");
  const saiu = pacotes.some((p) => p.leituras.length > 0 || situacaoDoPacote(p) !== "etiqueta");
  const current = Math.max(0, STEPS.findIndex((s) => s.key === order.status), tudoEntregue ? 4 : saiu ? 3 : 0);
  const data = (d: Date | string | null | undefined) => (d ? formatDateTime(d).slice(0, 5) : "");
  const datas = [data(order.createdAt), data(order.paidAt), "", data(pacotes[0]?.postadoEm ?? order.shippedAt), tudoEntregue ? data(pacotes.map((p) => p.entregueEm ?? "").sort().at(-1)) : data(order.deliveredAt)];
  // Pagamento: com o link da InfinitePay valendo, "Pagar agora" leva direto a ele. Sem link (a criação falhou) ou com o link
  // vencido, "Finalizar pagamento" pede um novo ao servidor na hora, sem criar pedido novo (src/lib/payment-link.ts).
  const payOpen = !paid && !canceled;
  const configured = isInfinitePayConfigured(settings) && order.paymentProvider !== "teste";
  // Pix na própria loja (Mercado Pago): com um código valendo, o painel do Pix; sem código (ou vencido), os botões Pix e cartão.
  // Abrir a página nunca cria cobrança: só os botões criam (startPaymentAction).
  const pixLoja = payOpen && configured && isPixInStore(settings);
  const pix = pixLoja ? pixViewOf(order, await lastPixCharge(order.id)) : null;
  // O código acabou de vencer entre uma leitura e outra: o preço da tela tem de ser o que o botão vai cobrar.
  if (pix?.state === "expired" && pressaVenceu(order) && (await vencerPressa(order.id, 0))) order = (await lerPedido()) ?? order;
  const pressaAtiva = payOpen && pressaNoPedido(order) && order.pressaUntil ? { valor: reaisCurto(order.pressaCents), ate: (pix?.state === "waiting" && pix.expiresAt ? new Date(pix.expiresAt) : order.pressaUntil).getTime() } : null;
  const pixNaTela = pix?.state === "waiting" || pix?.state === "generating";
  const pixPercent = pixLoja ? await pixPercentOf(order.id, settings) : 0;
  // Foi à página de pagamento e voltou sem pagar (src/lib/volta-do-pagamento.ts). A InfinitePay não diz se o cartão foi recusado: o
  // texto só afirma o que a loja sabe, que o pagamento não chegou. Fica no histórico do pedido, uma vez.
  const voltou = VOLTA_NO_AR && (query.voltou === "1" || query.voltou === "aviso") && payOpen && !pixNaTela;
  if (voltou && query.voltou === "1") after(() => addEventOnce(order.id, "voltou_do_pagamento", "Voltou da página de pagamento sem concluir."));
  const estadoLink = payOpen && !pixLoja ? linkState(order, await linkCreatedAt(order.id, order.createdAt), Boolean(getInfinitePayConfig(settings).apiKey)) : "fresh";
  const pagarAgora = payOpen && !pixLoja && Boolean(order.checkoutUrl) && (estadoLink === "fresh" || !configured);
  const finalizar = payOpen && !pixLoja && configured && !pagarAgora;
  const waAjuda = whatsappHref(settings.company.whatsapp, `Oi! Meu pedido #${order.number} da LENTO ainda está aguardando pagamento e preciso de ajuda.`);
  // O prazo é o prometido nas Configurações (o mesmo do produto e do checkout); sem ele, o que foi calculado no pedido.
  const prazo = deliveryPromiseText(settings.sales.deliveryDaysMin, settings.sales.deliveryDaysMax) ?? (order.shippingDays ? `até ${daysText(order.shippingDays)}` : null);
  // slugs dos produtos pagos (sem brinde) = item_group_id do catálogo da Meta: o anúncio de catálogo sabe o que já foi comprado
  const paidProductIds = [...new Set(order.items.flatMap((it) => (it.productId && it.unitPriceCents > 0 ? [it.productId] : [])))];
  const contentIds =
    paid && paidProductIds.length
      ? (await db.select({ slug: products.slug }).from(products).where(inArray(products.id, paidProductIds))).map((p) => p.slug)
      : [];

  // Avaliação com cupom (src/lib/review-reward.ts): depois da entrega, o bloco "Chegou!" no topo.
  const avaliar = canReviewOrder(order);
  const [pecas, avaliacoes, cupomPedido] = avaliar
    ? await Promise.all([reviewProductsFor(order.id), reviewsForOrder(order.id), reviewCouponForOrder(order.number)])
    : [[], [], null];
  const nota = Number(query.nota) || 0;
  const waVideo = whatsappHref(settings.company.whatsapp, `Oi! Sou cliente, pedido #${order.number}. Quero mandar meu vídeo vestindo pra avaliação.`);

  return (
    <Moldura foco={pixNaTela || voltou} brand={settings.brand}>
      <OrderClientEffects
        token={order.token}
        orderNumber={order.number}
        open={payOpen}
        paid={paid}
        paidAtMs={order.paidAt?.getTime() ?? null}
        totalCents={order.paidAmountCents ?? order.totalCents}
        contentIds={contentIds}
        refresh={payOpen && !pixNaTela}
      />
      {bilhete && (
        <div role="status" className="mb-8 flex flex-wrap items-center justify-between gap-3 border-2 border-dashed border-brand bg-cream px-4 py-3.5 sm:px-5">
          <p className="text-sm leading-relaxed sm:text-[15px]">
            <span aria-hidden>🎟️ </span>
            <strong>Bilhete destravado:</strong> {bilhete.texto} com o cupom{" "}
            <strong className="font-wide tracking-[0.16em] text-brand">{bilhete.codigo}</strong>
          </p>
          <CopyCode code={bilhete.codigo} className="shrink-0 border-2 border-black bg-white px-4 py-2 text-xs font-bold tracking-[0.14em] uppercase" />
        </div>
      )}
      <p className="font-wide text-[11px] tracking-[0.24em] text-neutral-500 uppercase">Pedido #{order.number}</p>
      <h1 className="font-wide mt-2 text-2xl font-extrabold tracking-[0.08em] uppercase lg:text-3xl">
        {canceled ? "Pedido cancelado" : paid ? `Valeu, ${order.name.split(" ")[0]}!` : pixNaTela ? "Falta só o Pix" : voltou ? "Seu pedido está guardado" : "Aguardando pagamento"}
      </h1>
      {!pixNaTela && (
        <p className="mt-2 text-sm text-neutral-600">
          {canceled
            ? "Este pedido foi cancelado. Se tiver dúvidas, fale com a gente."
            : paid && (pacotes.length > 0 || current >= 3)
              ? pacotes.length
                ? resumoDoEnvio(pacotes, pecasQueFaltam)
                : current === 4
                  ? "Seu pedido foi entregue."
                  : "Seu pedido já foi enviado."
            : paid
              ? isEmailConfigured()
                ? `Pagamento aprovado. Enviamos a confirmação para ${order.email}. Sua peça já está sendo preparada e você recebe o rastreio por e-mail assim que ela for enviada.`
                : `Pagamento aprovado. Sua peça já está sendo preparada. Guarde o número do pedido (#${order.number}): com ele e seu e-mail você acompanha tudo em “Rastreie seu pedido”.`
              : pix?.state === "expired"
                ? order.pressaExpiredAt
                  ? "Esse código venceu e o desconto derreteu, mas seu pedido continua aqui, pelo preço normal. É só gerar outro código."
                  : "O código Pix venceu, mas seu pedido continua guardado. É só gerar outro código."
                : voltou
                  ? pixLoja
                    ? `Ainda não recebemos o pagamento. Se o cartão não passou, o Pix aprova na hora${pixPercent > 0 ? ` e sai com ${pixPercent}% de desconto` : ""}.`
                    : "Ainda não recebemos o pagamento. É só tocar no botão para tentar de novo."
                  : "Assim que o pagamento for aprovado, esta página é atualizada automaticamente."}
        </p>
      )}

      {pix && pixNaTela && (
        <PixPanel
          token={order.token}
          pix={{ state: pix.state, code: pix.code, qr: pix.qr }}
          amount={formatBRL(pix.amountCents)}
          offNote={pixPercent > 0 ? `${pixPercent}% OFF no Pix` : null}
          validUntil={pix.expiresAt ? validadeDoPix(pix.expiresAt) : null}
          card={formatBRL(order.totalCents)}
          whatsappHref={waAjuda}
          pressa={pressaAtiva}
          derreteu={order.pressaExpiredAt ? reaisCurto(order.pressaCents) : null}
        />
      )}
      {payOpen && !pixNaTela && (
        <div className="mt-6 space-y-3">
          {pressaAtiva && (
            <p className="max-w-md bg-[#d9f0ff] px-4 py-3 text-[15px] leading-snug">
              <strong>{pressaAtiva.valor} de desconto congelados.</strong> Pague até <HoraDoAparelho t={pressaAtiva.ate} />. Depois, o preço volta ao normal.
            </p>
          )}
          {voltou && order.pressaExpiredAt && (
            <p className="max-w-md text-[15px] leading-snug text-neutral-700">O desconto de {reaisCurto(order.pressaCents)} derreteu, e o pedido segue pelo preço normal.</p>
          )}
          {pixLoja && (
            <PagarPedido
              token={order.token}
              pix={formatBRL(pixAmountOf(order, pixPercent))}
              card={formatBRL(order.totalCents)}
              whatsappHref={waAjuda}
              falhou={query.pagamento === "falhou"}
              voltou={voltou}
            />
          )}
          {pagarAgora && order.checkoutUrl && (
            <a href={order.checkoutUrl} className="font-wide inline-flex h-12 items-center bg-btn px-8 text-xs font-bold tracking-[0.2em] text-btn-ink uppercase">
              Pagar agora
            </a>
          )}
          {finalizar && <PagarPedido token={order.token} whatsappHref={waAjuda} falhou={query.pagamento === "falhou"} voltou={voltou} />}
          {voltou && (
            <div className="max-w-md space-y-2 pt-1 text-[15px] leading-snug text-neutral-700">
              <p>Já pagou? Espere alguns segundos: esta página se atualiza sozinha.</p>
              <Link href="/checkout" className="inline-flex min-h-11 items-center font-semibold text-black underline underline-offset-4">
                Mudar dados ou peças
              </Link>
            </div>
          )}
          {testMode && (
            <div className="border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">Modo de teste</p>
              <p className="mt-1">A InfinitePay ainda não está configurada. Simule a aprovação para testar o fluxo completo (e-mails, painel e envio).</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={simulatePaymentAction.bind(null, order.token, "pix")}>
                  <button className="bg-black px-4 py-2 text-xs font-bold tracking-wider text-white uppercase">Simular Pix aprovado</button>
                </form>
                <form action={simulatePaymentAction.bind(null, order.token, "credit_card")}>
                  <button className="border border-black px-4 py-2 text-xs font-bold tracking-wider uppercase">Simular cartão aprovado</button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {pecas.length > 0 && (
        <OrderReview
          token={order.token}
          nota={nota}
          waVideo={waVideo}
          coupon={
            cupomPedido
              ? { code: cupomPedido.code, pct: cupomPedido.value, endsAt: cupomPedido.endsAt?.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) ?? null, used: cupomPedido.usedCount > 0 }
              : null
          }
          pieces={pecas.map((x) => {
            const r = avaliacoes.find((a) => a.productId === x.id);
            return {
              id: x.id,
              title: x.title,
              imageUrl: x.imageUrl,
              review: r ? { status: r.status, video: r.hasVideo ? ("aprovado" as const) : r.videoUrl ? ("enviado" as const) : null } : null,
            };
          })}
        />
      )}

      {!canceled && (
        <ol className="mt-10 grid grid-cols-5 gap-1">
          {STEPS.map((s, i) => (
            <li key={s.key} className="text-center">
              <div className={cn("h-1.5", i <= current ? "bg-brand" : "bg-neutral-200")} />
              <p className={cn("mt-2 text-[10px] leading-tight tracking-wide uppercase sm:text-[11px]", i <= current ? "font-bold text-black" : "text-neutral-400")}>
                {s.label}
              </p>
              {i <= current && datas[i] && <p className="mt-0.5 text-[11px] text-neutral-500">{datas[i]}</p>}
            </li>
          ))}
        </ol>
      )}

      {!canceled && pacotes.length > 0 && <Pacotes pacotes={pacotes} items={order.items} />}
      {paid && !canceled && !pacotes.length && !order.trackingCode && order.items.length > 1 && (
        <p className="mt-6 text-sm text-neutral-600">As peças podem sair de lugares diferentes. Se o seu pedido vier em mais de um pacote, você acompanha cada um por aqui.</p>
      )}
      {order.trackingCode && !pacotes.length && (
        <div className="mt-8 border-2 border-black p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs tracking-wider text-neutral-500 uppercase">Código de rastreio{order.carrier ? ` · ${order.carrier}` : ""}</p>
              <p className="mt-1 text-lg font-bold tracking-wider select-all">{order.trackingCode}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <CopyCode code={order.trackingCode} className="border-2 border-black px-4 py-2.5 text-xs font-bold tracking-[0.14em] uppercase" />
              {order.trackingUrl && (
                <a href={canonicalTrackingUrl(order.trackingUrl) ?? undefined} target="_blank" rel="noreferrer" className="font-wide bg-black px-5 py-3 text-xs font-bold tracking-[0.18em] text-white uppercase">
                  Rastrear
                </a>
              )}
            </div>
          </div>
          {isJtTracking(order.trackingUrl, order.carrier) && (
            <p className="mt-3 text-sm text-neutral-600">
              No site da J&amp;T: cole o código no campo de rastreio, toque em pesquisar e arraste a peça do quebra-cabeça. Aí aparece todo o caminho da
              sua encomenda.
            </p>
          )}
        </div>
      )}

      <section className="mt-10 border-t pt-6">
        <h2 className="font-wide mb-4 text-sm font-bold tracking-[0.16em] uppercase">Itens</h2>
        <ul className="divide-y">
          {order.items.map((it) => (
            <li key={it.id} className="flex gap-4 py-3">
              <div className="w-16 shrink-0 bg-neutral-100">
                {it.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.imageUrl} alt="" className="aspect-[3/4] w-full bg-white object-contain" />
                )}
              </div>
              <div className="flex-1 text-sm">
                <p className="font-medium">{it.title}</p>
                <p className="text-neutral-500">
                  {it.variantLabel} · {it.quantity}x
                </p>
              </div>
              <p className="text-sm font-medium">{formatBRL(it.totalCents)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 border-t pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-neutral-600">Subtotal</dt>
            <dd>{formatBRL(order.subtotalCents)}</dd>
          </div>
          {order.discountCents > 0 && (
            <div className="flex justify-between">
              <dt className="text-neutral-600">{orderDiscountLabel(order)}</dt>
              <dd>− {formatBRL(order.discountCents)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-neutral-600">Frete</dt>
            <dd>{order.shippingCents ? formatBRL(order.shippingCents) : "Grátis"}</dd>
          </div>
          {paid && order.captureMethod === "pix" && order.paidAmountCents != null && order.paidAmountCents < order.totalCents && (
            <div className="flex justify-between">
              <dt className="text-neutral-600">Desconto no Pix</dt>
              <dd>− {formatBRL(order.totalCents - order.paidAmountCents)}</dd>
            </div>
          )}
          <div className="flex justify-between text-base font-bold">
            <dt>Total{paid && order.paidAmountCents && order.paidAmountCents !== order.totalCents ? " pago" : ""}</dt>
            <dd>{formatBRL(paid ? (order.paidAmountCents ?? order.totalCents) : order.totalCents)}</dd>
          </div>
          {pixLoja && pixPercent > 0 && (
            <div className="flex justify-between text-base font-bold text-emerald-800">
              <dt>No Pix ({pixPercent}% OFF)</dt>
              <dd>{formatBRL(pixAmountOf(order, pixPercent))}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="mt-8 grid gap-6 border-t pt-6 text-sm sm:grid-cols-2">
        <div>
          <h2 className="font-wide mb-2 text-xs font-bold tracking-[0.16em] uppercase">Entrega</h2>
          <p className="text-neutral-700">
            {order.name}
            <br />
            {order.street}, {order.streetNumber}
            {order.complement && ` — ${order.complement}`}
            <br />
            {order.neighborhood} · {order.city}/{order.state}
            <br />
            CEP {formatCep(order.cep)}
          </p>
          {prazo && <p className="mt-2 text-neutral-500">Prazo estimado: {prazo} após a aprovação.</p>}
          {recessAppliesToOrder(order) && <RecessNote order className="mt-1" />}
        </div>
        <div>
          <h2 className="font-wide mb-2 text-xs font-bold tracking-[0.16em] uppercase">Pagamento</h2>
          <p className="text-neutral-700">
            {paid ? (
              <>
                {order.captureMethod === "pix" ? "Pix" : order.captureMethod === "credit_card" ? "Cartão de crédito" : "Aprovado"}
                {order.installments && order.installments > 1 ? ` em ${order.installments}x` : ""}
                <br />
                Aprovado em {formatDateTime(order.paidAt)}
              </>
            ) : (
              "Pendente"
            )}
          </p>
          {order.receiptUrl && (
            <a href={order.receiptUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block underline">
              Ver comprovante
            </a>
          )}
        </div>
      </section>

      <div className="mt-10 flex flex-wrap gap-4 border-t pt-6">
        <Link href="/produtos" className="font-wide inline-flex h-12 items-center bg-btn px-8 text-xs font-bold tracking-[0.2em] text-btn-ink uppercase">
          Continuar comprando
        </Link>
        <Link href="/p/trocas-e-devolucoes" className="inline-flex h-12 items-center text-sm underline">
          Trocas e devoluções
        </Link>
      </div>
    </Moldura>
  );
}

export default function OrderPage(props: PageProps<"/pedido/[token]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-14">
          <div className="h-8 w-1/2 animate-pulse bg-neutral-100" />
          <div className="mt-4 h-4 w-3/4 animate-pulse bg-neutral-100" />
        </div>
      }
    >
      <OrderContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
