"use client";

import Script from "next/script";
import { useEffect } from "react";
import type { CheckoutStepKey } from "@/lib/checkout-steps.mjs";
import { FBCLID_MAX, UTM_MAX } from "@/lib/click-id";
import { safeLocal } from "@/lib/safe-storage";

type Win = Window & {
  fbq?: (...args: unknown[]) => void;
  gtag?: (...args: unknown[]) => void;
  ttq?: { track: (event: string, data?: unknown, options?: { event_id?: string }) => void; page: () => void };
};

type TrackEvent = "AddToCart" | "InitiateCheckout" | "AddPaymentInfo" | "Purchase" | "ViewContent" | "Lead";
type InterestItem = { productId: number; variantId?: number };

/**
 * O que o rastreio próprio grava no banco. "checkout" = enviou o pedido (clique em pagar), que o pixel chama de
 * AddPaymentInfo. InitiateCheckout (abrir o checkout) fica de fora de propósito: a abertura já entra como
 * checkout_view (trackInterest), então mapeá-lo aqui contaria a mesma etapa duas vezes.
 */
const INTEREST: Partial<Record<TrackEvent, string>> = { ViewContent: "view", AddToCart: "add_to_cart", AddPaymentInfo: "checkout" };

/**
 * Tráfego interno: navegador automatizado (Playwright, Selenium, robô que se anuncia em navigator.webdriver) ou a
 * loja rodando na máquina de quem desenvolve. Não entra no pixel nem no funil (sujava o pixel com testes). A mesma
 * regra está escrita à mão no texto do script do pixel, mais abaixo.
 */
function isInternalTraffic(): boolean {
  try {
    return navigator.webdriver === true || location.hostname === "localhost";
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------------------------------ armazenamento
// A origem (loja-utm) e a sessão (loja-sid) ficam no localStorage e, como reserva, num cookie com o mesmo nome:
// alguns navegadores embutidos (apps) bloqueiam ou zeram o localStorage, e sem ele nenhum evento chegava ao banco.
// O cookie é só do navegador (a loja não o lê no servidor) e dura os mesmos 30 dias da origem.

const THIRTY_DAYS_S = 30 * 24 * 3600;

function setCookie(name: string, value: string) {
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${THIRTY_DAYS_S}; path=/; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  } catch {
    // cookies bloqueados: segue sem a reserva
  }
}

function getCookie(name: string): string | null {
  try {
    for (const part of document.cookie.split("; ")) {
      const i = part.indexOf("=");
      if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
    }
  } catch {
    // cookies bloqueados ou valor quebrado
  }
  return null;
}

// localStorage bloqueado ou cheio: o safeLocal guarda na memória da aba (src/lib/safe-storage.ts) e nunca lança.
const getLocal = (key: string): string | null => safeLocal.getItem(key);
const setLocal = (key: string, value: string) => safeLocal.setItem(key, value);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Sem localStorage e sem cookie, a sessão vale só até a página recarregar (melhor que perder o evento). */
let memorySid: string | undefined;

/** Sessão anônima do navegador (uuid aleatório): localStorage, com o cookie de reserva. */
function getSessionId(): string {
  const saved = [getLocal("loja-sid"), getCookie("loja-sid")].find((v): v is string => Boolean(v && UUID_RE.test(v)));
  const sid = saved ?? (memorySid ??= crypto.randomUUID());
  // grava de novo o que faltar em um dos dois lugares (visitante antigo, que só tinha o localStorage)
  if (getLocal("loja-sid") !== sid) setLocal("loja-sid", sid);
  if (getCookie("loja-sid") !== sid) setCookie("loja-sid", sid);
  return sid;
}

/**
 * Rastreio próprio de interesse por produto (/admin/interesse), sem dados pessoais: a sessão é um uuid aleatório
 * guardado no navegador. Vai por sendBeacon (ou fetch keepalive), sem atrasar a navegação.
 */
function sendInterest(type: string, items: InterestItem[]) {
  if (isInternalTraffic()) return;
  try {
    const utm = readUtm();
    const body = JSON.stringify({ type, sid: getSessionId(), items, utmSource: utm?.utm_source, utmCampaign: utm?.utm_campaign, utmContent: utm?.utm_content });
    if (!navigator.sendBeacon?.("/api/interesse", body)) void fetch("/api/interesse", { method: "POST", body, keepalive: true }).catch(() => {});
  } catch {
    // criptografia ou rede indisponível: ignore
  }
}

/** Só o rastreio próprio (sem pixel), para etapas sem evento padrão: abrir o checkout e cada passo dele (src/lib/checkout-steps.mjs). */
export function trackInterest(type: "checkout_view" | `checkout_passo_${CheckoutStepKey}`, items: InterestItem[]) {
  if (typeof window === "undefined" || !items.length) return;
  sendInterest(type, items);
}

/** Dispara eventos de conversão nos pixels configurados (Meta, GA4, TikTok) e, com `items`, no rastreio próprio. */
export function track(
  event: TrackEvent,
  data: {
    value?: number;
    currency?: string;
    contentIds?: (string | number)[];
    contentName?: string;
    contentType?: "product" | "product_group";
    items?: InterestItem[];
    /** Mesmo id do evento enviado pelo servidor (API de Conversões): a Meta conta uma vez só. */
    eventId?: string;
  } = {},
) {
  if (typeof window === "undefined" || isInternalTraffic()) return;
  const interest = INTEREST[event];
  if (interest && data.items?.length) sendInterest(interest, data.items);
  const w = window as Win;
  const value = data.value != null ? Number((data.value / 100).toFixed(2)) : undefined;
  const payload = { value, currency: "BRL", content_ids: data.contentIds?.map(String), content_name: data.contentName, content_type: data.contentType ?? "product" };
  try {
    if (data.eventId) w.fbq?.("track", event, payload, { eventID: data.eventId });
    else w.fbq?.("track", event, payload);
    const ga: Record<TrackEvent, string> = {
      AddToCart: "add_to_cart",
      InitiateCheckout: "begin_checkout",
      AddPaymentInfo: "add_payment_info",
      Purchase: "purchase",
      ViewContent: "view_item",
      Lead: "generate_lead",
    };
    w.gtag?.("event", ga[event], { value, currency: "BRL" });
    const tt: Record<TrackEvent, string> = {
      AddToCart: "AddToCart",
      InitiateCheckout: "InitiateCheckout",
      AddPaymentInfo: "AddPaymentInfo",
      Purchase: "CompletePayment",
      ViewContent: "ViewContent",
      Lead: "SubmitForm",
    };
    // TikTok: o produto vai em `contents` (formato do pixel do TikTok) e o event_id é o mesmo da Meta (pedido-<número>),
    // para deduplicar se um dia houver a Events API do TikTok. Nada de dado pessoal: o mesmo que o pixel da Meta recebe.
    // O script do TikTok é afterInteractive e pode chegar depois do ViewContent (que sai na hidratação): nesse caso o
    // evento entra na fila padrão do pixel (o array window.ttq, que o script reaproveita e envia ao carregar).
    if (!w.ttq && tiktokEnabled) (window as unknown as { ttq: unknown[] }).ttq = [];
    if (w.ttq) {
      const ttPayload = {
        value,
        currency: "BRL",
        content_type: payload.content_type,
        contents: data.contentIds?.map((id) => ({ content_id: String(id), ...(data.contentName ? { content_name: data.contentName } : {}) })),
      };
      const args: unknown[] = data.eventId ? [tt[event], ttPayload, { event_id: data.eventId }] : [tt[event], ttPayload];
      if (typeof w.ttq.track === "function") w.ttq.track(...(args as [string, unknown, { event_id?: string }?]));
      else (w.ttq as unknown as unknown[]).push(["track", ...args]);
    }
  } catch {
    // pixel bloqueado pelo navegador: ignore
  }
}

/** ID do pixel do TikTok vindo da Vercel (embutido no build). Com ele, eventos anteriores ao script entram na fila. */
const tiktokEnabled = Boolean(process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID);

type StoredUtm = { at: number; data: Record<string, string> };

function parseUtm(raw: string | null): StoredUtm | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as StoredUtm;
    return p && typeof p.at === "number" && p.data && typeof p.data === "object" ? p : null;
  } catch {
    return null;
  }
}

/** Origem da visita (utm_*, fbclid...) para atribuir a venda no pedido e nos eventos. Vale 30 dias. */
export function readUtm(): Record<string, string> | undefined {
  for (const raw of [getLocal("loja-utm"), getCookie("loja-utm")]) {
    const p = parseUtm(raw);
    if (!p) continue;
    if (Date.now() - p.at > THIRTY_DAYS_S * 1000) return undefined;
    return { ...p.data, at: String(p.at) };
  }
  return undefined;
}

/** Guarda a origem da visita (utm_*) para atribuir a venda no pedido. */
function UtmCapture() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const data: Record<string, string> = {};
      for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "ttclid"]) {
        const v = params.get(key);
        if (v) data[key] = v.slice(0, key === "fbclid" ? FBCLID_MAX : UTM_MAX);
      }
      if (!Object.keys(data).length) return;
      // Só o fbclid (anúncio sem UTM ou link do Instagram/Facebook): a origem é a Meta. O pedido já tratava assim
      // (src/lib/order-origin.ts); agora o evento do banco também. utm_medium "fbclid" marca que a origem foi deduzida.
      if (data.fbclid && !data.utm_source) {
        data.utm_source = "meta";
        data.utm_medium ??= "fbclid";
      }
      // Mesma ideia para o TikTok: anúncio com ttclid e sem UTM conta como origem TikTok (src/lib/order-origin.ts).
      if (data.ttclid && !data.utm_source) {
        data.utm_source = "tiktok";
        data.utm_medium ??= "ttclid";
      }
      const raw = JSON.stringify({ at: Date.now(), data });
      setLocal("loja-utm", raw);
      setCookie("loja-utm", raw);
    } catch {
      // armazenamento indisponível
    }
  }, []);
  return null;
}

export function TrackingScripts({ metaPixelId, ga4Id, tiktokPixelId }: { metaPixelId: string; ga4Id: string; tiktokPixelId: string }) {
  // O pixel da Meta agora é inline no topo da loja (meta-pixel-inline.tsx): dispara sem esperar o React hidratar.
  void metaPixelId;
  const ga = ga4Id.replace(/[^A-Z0-9-]/gi, "");
  // Pixel do TikTok: o ID vem da variável NEXT_PUBLIC_TIKTOK_PIXEL_ID da Vercel (embutida no build; precisa de redeploy)
  // ou, na falta dela, do campo do painel. Sem nenhum dos dois, nenhum script do TikTok é carregado.
  const tt = (process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID || tiktokPixelId).replace(/[^A-Z0-9]/gi, "");
  return (
    <>
      <UtmCapture />
      {ga && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga}');`}
          </Script>
        </>
      )}
      {tt && (
        <Script id="tiktok-pixel" strategy="afterInteractive">
          {`if(!navigator.webdriver&&location.hostname!=='localhost')!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${tt}');ttq.page();}(window,document,'ttq');`}
        </Script>
      )}
    </>
  );
}
