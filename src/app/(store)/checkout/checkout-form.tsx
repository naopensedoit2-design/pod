"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cartSubtotal, promoLines, useCart } from "@/components/store/cart-store";
import { priceLines, type PricingConfig } from "@/components/store/pricing";
import { BundleProgress, PromoLine } from "@/components/store/promo-bar";
import { GiftNote } from "@/components/store/gift-note";
import { setServerNow, usePricing, usePromo } from "@/components/store/promo-client";
import { readUtm, track, trackInterest } from "@/components/store/tracking";
import { PixHighlight, TrustSeals } from "@/components/store/trust-seals";
import { WhatsAppHelp } from "@/components/store/whatsapp-help";
import { cn, formatBRL, formatCep, formatCpf, formatPhone, onlyDigits, whatsappHref } from "@/lib/format";
import { bundleMissing, quoteCart, type QuoteCoupon } from "@/lib/promo";
import { checkCouponAction, createOrderAction } from "../actions";

type Form = {
  email: string;
  name: string;
  phone: string;
  document: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
};

const EMPTY: Form = { email: "", name: "", phone: "", document: "", cep: "", street: "", number: "", complement: "", neighborhood: "", city: "", state: "" };
const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
/** Campos na ordem em que aparecem na tela: o primeiro com erro é o que a tela mostra de novo. */
const FIELD_ORDER = ["email", "name", "document", "phone", "cep", "street", "number", "complement", "neighborhood", "city", "state"] as const;

type Quote = { name: string; priceCents: number; days: number | null; free: boolean };
type AppliedCoupon = QuoteCoupon;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type CepAddress = { street: string; neighborhood: string; city: string; state: string };

async function getJson(url: string, timeoutMs: number): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Endereço do CEP: ViaCEP e, se ele falhar (fora do ar, lento, resposta quebrada ou CEP que ele não acha), a BrasilAPI.
 * null = nenhum dos dois respondeu: o cliente preenche rua, bairro, cidade e UF à mão.
 */
async function lookupCep(cep: string): Promise<CepAddress | null> {
  try {
    const d = (await getJson(`https://viacep.com.br/ws/${cep}/json/`, 5000)) as { erro?: unknown; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
    if (d && !d.erro && (d.uf || d.localidade)) return { street: d.logradouro ?? "", neighborhood: d.bairro ?? "", city: d.localidade ?? "", state: d.uf ?? "" };
  } catch {
    // ViaCEP fora do ar, lento ou sem CORS: tenta a BrasilAPI
  }
  try {
    const d = (await getJson(`https://brasilapi.com.br/api/cep/v1/${cep}`, 6000)) as { street?: string; neighborhood?: string; city?: string; state?: string };
    if (d && (d.state || d.city)) return { street: d.street ?? "", neighborhood: d.neighborhood ?? "", city: d.city ?? "", state: d.state ?? "" };
  } catch {
    // os dois fora do ar: preenchimento manual
  }
  return null;
}

const isField = (el: EventTarget | null) => el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;

export function CheckoutForm({
  pricing: basePricing,
  testMode,
  whatsapp,
  delivery,
}: {
  pricing: PricingConfig;
  testMode: boolean;
  /** WhatsApp da loja (Configurações → Empresa); vazio = sem o link de dúvida. */
  whatsapp: string;
  /** Prazo sem CEP ("10 a 15"), das Configurações → Vendas e frete; null = não mostra. */
  delivery: string | null;
}) {
  const router = useRouter();
  const promo = usePromo();
  // Pix da promoção em vigor (src/lib/promo.ts): o mesmo que o servidor coloca no link de pagamento.
  const pricing = usePricing(basePricing);
  const lines = useCart((s) => s.lines);
  const hydrated = useCart((s) => s.hydrated);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteState, setQuoteState] = useState<{ loading: boolean; error: string }>({ loading: false, error: "" });
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const loaded = useRef(false);

  const subtotal = cartSubtotal(lines);
  // Mesmo cálculo do servidor: regra da fase, Leve 2 ou progressivo (cupom não acumula, vale o maior desconto), e Pix
  // só sobre os produtos.
  const q = quoteCart({ lines: promoLines(lines), promo, coupon, pixPercent: pricing.pixDiscountPercent });
  const shipping = q.freeShippingCoupon ? 0 : (quote?.priceCents ?? 0);
  const total = Math.max(0, q.itemsCents + shipping);
  const pixTotal = q.pixItemsCents + shipping;
  const p = priceLines(total, pricing);
  // Frete grátis já conhecido antes do CEP (limite do painel ou cupom): o cliente não fica na dúvida até o fim.
  const freeShipping =
    Boolean(coupon?.freeShipping) || (pricing.freeShippingThresholdCents > 0 && subtotal >= pricing.freeShippingThresholdCents) || (quote != null && shipping === 0);
  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  const mainPayRef = useRef<HTMLButtonElement>(null);
  const [mainPayVisible, setMainPayVisible] = useState(false);
  // Um campo está com o cursor (teclado aberto): a barra fixa de pagar sai do caminho.
  const [typing, setTyping] = useState(false);
  const viewedCheckout = useRef(false);

  // A sessão abriu o checkout, uma vez por carga da página. Banco: checkout_view (mede carrinho → checkout → envio →
  // pagamento). Meta: InitiateCheckout, sem `items` de propósito: o "checkout" do banco é o clique em pagar (AddPaymentInfo).
  useEffect(() => {
    if (!hydrated || !lines.length || viewedCheckout.current) return;
    viewedCheckout.current = true;
    trackInterest("checkout_view", lines.map((l) => ({ productId: l.productId, variantId: l.variantId })));
    track("InitiateCheckout", { value: total, contentIds: lines.map((l) => l.slug), contentType: "product_group" });
  }, [hydrated, lines, total]);

  // Celular: barra fixa de pagamento, que some quando o botão do resumo aparece; o "Ajuda" flutuante sai do caminho.
  useEffect(() => {
    const el = mainPayRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setMainPayVisible(e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, [hydrated, lines.length]);
  useEffect(() => {
    document.body.dataset.stickyBuy = "on";
    return () => {
      delete document.body.dataset.stickyBuy;
    };
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("loja-checkout");
      if (saved) setForm((f) => ({ ...f, ...JSON.parse(saved) }));
    } catch {
      // ignore
    }
    loaded.current = true;
  }, []);

  useEffect(() => {
    // o estado inicial (vazio) nunca é gravado: com os efeitos rodando duas vezes (StrictMode), ele apagaria o que foi
    // salvo antes de ser carregado (ex.: e-mail preenchido pelo link "Finalizar compra" do lembrete)
    if (!loaded.current || form === EMPTY) return;
    try {
      localStorage.setItem("loja-checkout", JSON.stringify(form));
    } catch {
      // ignore
    }
  }, [form]);

  // Checkout abandonado (src/lib/checkout-leads.ts): com um e-mail válido, sair do campo (ou do nome, ou da página) grava
  // o lead dos lembretes. Vai só o e-mail, o primeiro nome e as peças; o id do lead é aleatório e só deste navegador.
  const leadSig = useRef("");
  const submitted = useRef(false);
  const saveLead = useCallback(
    (beacon = false) => {
      const email = form.email.trim().toLowerCase();
      if (submitted.current || !EMAIL_RE.test(email) || !lines.length) return;
      const name = form.name.trim().split(/\s+/)[0] ?? "";
      const items = lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity }));
      const sig = JSON.stringify([email, name, items]);
      if (sig === leadSig.current) return;
      try {
        let cid = localStorage.getItem("loja-lead");
        if (!cid) {
          cid = crypto.randomUUID();
          localStorage.setItem("loja-lead", cid);
        }
        const body = JSON.stringify({ cid, email, name, items });
        leadSig.current = sig;
        if (beacon && navigator.sendBeacon?.("/api/carrinho/lead", body)) return;
        void fetch("/api/carrinho/lead", { method: "POST", body, keepalive: true }).catch(() => {});
      } catch {
        // sem armazenamento ou sem crypto: segue sem lembrete
      }
    },
    [form.email, form.name, lines],
  );
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") saveLead(true);
    };
    const onPageHide = () => saveLead(true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [saveLead]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    let v = e.target.value;
    if (k === "cep") v = formatCep(v);
    if (k === "document") v = formatCpf(v);
    if (k === "phone") v = formatPhone(v);
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: "" }));
  };

  const fetchQuote = useCallback(
    async (cep: string) => {
      if (onlyDigits(cep).length !== 8 || !lines.length) return;
      setQuoteState({ loading: true, error: "" });
      try {
        const res = await fetch("/api/shipping", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cep: onlyDigits(cep), items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })) }),
        });
        const data = await res.json();
        setServerNow(data.serverNow);
        if (data.ok) {
          setQuote(data.quote);
          setQuoteState({ loading: false, error: "" });
        } else {
          setQuote(null);
          setQuoteState({ loading: false, error: data.error ?? "Não foi possível calcular o frete." });
        }
      } catch {
        setQuoteState({ loading: false, error: "Não foi possível calcular o frete." });
      }
    },
    [lines],
  );

  // CEP completo: busca endereço (ViaCEP, com a BrasilAPI de plano B) e calcula o frete.
  const cepDigits = onlyDigits(form.cep);
  useEffect(() => {
    if (cepDigits.length !== 8) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const a = await lookupCep(cepDigits);
      if (cancelled || !a) return; // sem resposta dos dois: o cliente preenche manualmente
      setForm((f) => ({
        ...f,
        street: a.street || f.street,
        neighborhood: a.neighborhood || f.neighborhood,
        city: a.city || f.city,
        state: a.state || f.state,
      }));
      // O cliente ainda está no CEP: leva o cursor para o que falta, o número (ou a rua, se o CEP não traz rua). Quem já
      // foi para outro campo, ou abriu a página com o CEP salvo, não tem o foco tirado do lugar.
      if (document.activeElement?.id === "cep") document.getElementById(a.street ? "number" : "street")?.focus();
    })();
    void fetchQuote(cepDigits);
    return () => {
      cancelled = true;
    };
  }, [cepDigits, fetchQuote]);

  // Recalcula o cupom quando o carrinho muda.
  useEffect(() => {
    if (!coupon) return;
    let cancelled = false;
    void checkCouponAction(coupon.code, subtotal, form.email, form.document).then((r) => {
      if (cancelled) return;
      setServerNow(r.serverNow);
      if (r.ok) setCoupon({ code: r.code, label: r.label, discountCents: r.discountCents, freeShipping: r.freeShipping });
      else {
        setCoupon(null);
        setCouponError(r.error);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  async function applyCoupon() {
    setCouponError("");
    if (!couponInput.trim()) return;
    const r = await checkCouponAction(couponInput, subtotal, form.email, form.document);
    setServerNow(r.serverNow);
    if (r.ok) {
      setCoupon({ code: r.code, label: r.label, discountCents: r.discountCents, freeShipping: r.freeShipping });
      setCouponInput("");
    } else setCouponError(r.error);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!lines.length) return;
    // enviou: a saída da página (ida para a InfinitePay) não grava lead
    submitted.current = true;
    setSubmitting(true);
    setFormError("");
    setErrors({});
    // Clique em pagar: AddPaymentInfo na Meta e "checkout" (enviou) no banco. O InitiateCheckout já saiu ao abrir a página.
    track("AddPaymentInfo", {
      value: total,
      contentIds: lines.map((l) => l.slug),
      contentType: "product_group",
      items: lines.map((l) => ({ productId: l.productId, variantId: l.variantId })),
    });
    try {
      const res = await createOrderAction({
        ...form,
        couponCode: coupon?.code ?? "",
        items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
        utm: readUtm(),
        // o que está na tela: o servidor confere antes de criar o pedido e o link
        expected: { itemsCents: q.itemsCents, pixPercent: pricing.pixDiscountPercent, shippingCents: quote ? shipping : null },
      });
      if (!res.ok) {
        if (res.refresh) {
          // a promoção virou ou um preço mudou: acerta o relógio e os preços; o resumo se recalcula sozinho
          setServerNow(res.refresh.serverNow);
          useCart.getState().reprice(res.refresh.prices);
          if (cepDigits.length === 8) void fetchQuote(cepDigits);
        }
        setErrors(res.fieldErrors ?? {});
        setFormError(res.error);
        setSubmitting(false);
        submitted.current = false;
        // Erro de campo: a tela vai ao primeiro campo com erro (na ordem da tela), não ao topo, onde ele pode estar a
        // 3 ou 4 telas de distância. Erro geral (sem campo): o aviso fica no topo.
        const firstKey = FIELD_ORDER.find((k) => res.fieldErrors?.[k]);
        const target = firstKey ? document.getElementById(firstKey) : null;
        if (target) {
          const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          target.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
          target.focus({ preventScroll: true });
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }
      try {
        localStorage.setItem("loja-ultimo-pedido", res.token);
        // pedido criado: a próxima compra começa um lead novo
        localStorage.removeItem("loja-lead");
      } catch {
        // ignore
      }
      if (res.external) window.location.href = res.redirectUrl;
      else router.push(res.redirectUrl);
    } catch {
      setFormError("Algo deu errado. Tente novamente.");
      setSubmitting(false);
      submitted.current = false;
    }
  }

  if (hydrated && lines.length === 0 && !submitting) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="font-wide text-xl font-extrabold tracking-[0.12em] uppercase">Seu carrinho está vazio</h1>
        <Link href="/produtos" className="font-wide mt-6 inline-flex h-12 items-center bg-btn px-8 text-xs font-bold tracking-[0.2em] text-btn-ink uppercase">
          Ver produtos
        </Link>
      </div>
    );
  }

  // Dúvida no WhatsApp com as peças já escritas na mensagem
  const pecas = lines.slice(0, 3).map((l) => `${l.title.split(" — ")[0].trim()}${l.variantLabel ? ` (${l.variantLabel})` : ""}`);
  const waHref = whatsappHref(
    whatsapp,
    `Oi! Estou finalizando uma compra no site da LENTO e tenho uma dúvida.${pecas.length ? ` ${pecas.length > 1 ? "Peças" : "Peça"}: ${pecas.join(", ")}${lines.length > 3 ? " e mais" : ""}.` : ""}`,
  );

  // enterKeyHint "next": a tecla do celular diz "Próximo" (e onKeyDown, abaixo, faz o Enter ir para o campo seguinte).
  const input = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className={props.className}>
      <label htmlFor={k} className="label">
        {label}
      </label>
      <input
        id={k}
        name={k}
        value={form[k]}
        onChange={set(k)}
        enterKeyHint="next"
        {...props}
        className={cn("field", errors[k] && "field-error")}
        aria-invalid={Boolean(errors[k])}
      />
      {errors[k] && <p className="mt-1 text-xs text-red-600">{errors[k]}</p>}
    </div>
  );

  // Enter num campo vai para o próximo, em vez de enviar o pedido com o formulário pela metade (no iPhone a tecla
  // "Próximo" manda um Enter; no Android ela já troca de campo sozinha). No último campo, o Enter envia como antes.
  function onFormKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
    const el = e.target;
    if (e.key !== "Enter" || e.nativeEvent.isComposing || !(el instanceof HTMLInputElement) || !el.classList.contains("field")) return;
    const fields = [...e.currentTarget.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".field")].filter((f) => !f.disabled);
    const next = fields[fields.indexOf(el) + 1];
    if (!next) return;
    e.preventDefault();
    next.focus();
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={onFormKeyDown}
      onFocus={(e) => isField(e.target) && setTyping(true)}
      onBlur={(e) => {
        if (!isField(e.relatedTarget)) setTyping(false);
      }}
      className="mx-auto max-w-6xl px-4 pt-8 pb-28 lg:grid lg:grid-cols-[1fr_400px] lg:gap-12 lg:py-12"
      noValidate
    >
      <div className="space-y-10">
        <div>
          <h1 className="font-wide text-2xl font-extrabold tracking-[0.1em] uppercase">Finalizar compra</h1>
          <p className="mt-1 text-sm text-neutral-500">Compra 100% segura. Você paga no ambiente protegido da InfinitePay.</p>
          <PromoLine className="mt-3" />
          {waHref && <WhatsAppHelp href={waHref} className="mt-3" />}
        </div>

        {hydrated && lines.length > 0 && (
          <details className="border border-neutral-200 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
              <span className="text-sm">
                Seu pedido · {itemCount} {itemCount === 1 ? "peça" : "peças"}{" "}
                <span className="text-xs text-neutral-500 underline underline-offset-2">ver</span>
              </span>
              <span className="text-right leading-tight">
                <strong className="text-base">{formatBRL(p.hasPix ? pixTotal : total)}</strong>
                {p.hasPix && <span className="block text-[11px] text-neutral-500">no Pix · {formatBRL(total)} no cartão</span>}
              </span>
            </summary>
            <ul className="divide-y border-t px-4">
              {lines.map((l) => (
                <li key={l.variantId} className="flex items-center gap-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">
                    {l.quantity}× {l.title} <span className="text-xs text-neutral-500">{l.variantLabel}</span>
                  </span>
                  <span>{formatBRL(l.unitPriceCents * l.quantity)}</span>
                </li>
              ))}
            </ul>
            <GiftNote lines={lines} className="border-t px-4 py-2" />
            <p className="border-t px-4 py-2 text-xs font-semibold">{freeShipping ? "Frete grátis para todo o Brasil ✦" : "Frete calculado pelo CEP"}</p>
          </details>
        )}

        {formError && (
          <div className="border-l-4 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            {formError}
          </div>
        )}

        <fieldset className="space-y-4">
          <legend className="font-wide mb-4 text-sm font-bold tracking-[0.16em] uppercase">1. Seus dados</legend>
          {input("email", "E-mail", { type: "email", autoComplete: "email", required: true, inputMode: "email", onBlur: () => saveLead() })}
          {input("name", "Nome completo", { autoComplete: "name", required: true, onBlur: () => saveLead() })}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* CPF e número não têm código padrão de preenchimento automático: "off" evita que o navegador ponha ali o
                telefone ou a rua inteira (e que o CPF fique guardado no histórico de campos do aparelho). O próprio
                formulário já guarda o que a pessoa digitou (loja-checkout). */}
            {input("document", "CPF", { inputMode: "numeric", autoComplete: "off", required: true, placeholder: "000.000.000-00" })}
            {input("phone", "Celular / WhatsApp", { type: "tel", autoComplete: "tel", inputMode: "tel", required: true, placeholder: "(11) 99999-9999" })}
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="font-wide mb-4 text-sm font-bold tracking-[0.16em] uppercase">2. Entrega</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[180px_1fr]">
            {input("cep", "CEP", { inputMode: "numeric", autoComplete: "postal-code", required: true, placeholder: "00000-000" })}
            <div className="hidden sm:block" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_140px]">
            {input("street", "Rua", { autoComplete: "address-line1", required: true })}
            {input("number", "Número", { autoComplete: "off", required: true })}
          </div>
          {input("complement", "Complemento (opcional)", { autoComplete: "address-line2" })}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr_110px]">
            {input("neighborhood", "Bairro", { autoComplete: "address-level3", required: true })}
            {input("city", "Cidade", { autoComplete: "address-level2", required: true })}
            <div>
              <label htmlFor="state" className="label">
                UF
              </label>
              <select id="state" name="state" autoComplete="address-level1" value={form.state} onChange={set("state")} className={cn("field", errors.state && "field-error")}>
                <option value="">—</option>
                {UFS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-wide mb-4 text-sm font-bold tracking-[0.16em] uppercase">3. Frete</legend>
          {cepDigits.length !== 8 ? (
            <p className="text-sm text-neutral-500">
              {freeShipping && (
                <>
                  <strong className="text-black">Frete grátis para todo o Brasil.</strong>{" "}
                </>
              )}
              {delivery ? (
                <>
                  Seu pedido é preparado para você e chega em cerca de <strong className="text-black">{delivery} dias úteis</strong>. Informe o CEP
                  para ver o prazo exato{freeShipping ? "" : " e o frete"}.
                </>
              ) : freeShipping ? (
                "Informe o CEP para ver o prazo de entrega."
              ) : (
                "Informe o CEP para calcular o frete e o prazo."
              )}
            </p>
          ) : quoteState.loading ? (
            <p className="text-sm text-neutral-500">Calculando frete…</p>
          ) : quoteState.error ? (
            <p className="text-sm text-red-600">{quoteState.error}</p>
          ) : quote ? (
            <div className="flex items-center justify-between border-2 border-black px-4 py-3">
              <div>
                <p className="text-sm font-semibold">{quote.name}</p>
                {quote.days && <p className="text-xs text-neutral-500">Produção + entrega: até {quote.days} dias úteis</p>}
              </div>
              <p className="text-sm font-bold">{quote.free || coupon?.freeShipping ? "Grátis" : formatBRL(quote.priceCents)}</p>
            </div>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="font-wide mb-4 text-sm font-bold tracking-[0.16em] uppercase">4. Pagamento</legend>
          <div className="space-y-2 bg-neutral-50 p-4 text-sm">
            {pricing.pixDiscountPercent > 0 && (
              <p>
                <strong>Pix com {pricing.pixDiscountPercent}% OFF</strong>
                {q.bundleCents > 0 && promo ? ` sobre o valor já com o ${promo.label}` : ""} — aprovação na hora.
              </p>
            )}
            <p>
              <strong>Cartão de crédito</strong> em até {pricing.maxInstallments}x ({pricing.installmentsNoInterest}x sem juros).
            </p>
            <p className="text-neutral-500">Ao continuar, você vai para o checkout seguro da InfinitePay e volta para cá depois do pagamento.</p>
            {p.hasPix && (
              <p className="border-l-2 border-green-600 pl-3 text-neutral-700">
                Na tela da InfinitePay, toque em <strong>Pix</strong>: o total aparece cheio até você escolher, e o desconto entra na hora (
                <strong>{formatBRL(pixTotal)}</strong>).
              </p>
            )}
            {testMode && (
              <p className="mt-2 border border-amber-300 bg-amber-50 p-2 text-amber-900">
                Modo de teste: a InfinitePay ainda não está configurada. O pagamento será simulado.
              </p>
            )}
          </div>
        </fieldset>
      </div>

      <aside className="mt-10 lg:mt-0">
        <div className="border border-neutral-200 p-5 lg:sticky lg:top-24">
          <h2 className="font-wide mb-4 text-sm font-bold tracking-[0.16em] uppercase">Resumo</h2>
          {promo?.bundle && hydrated && lines.length > 0 && (
            <div className="mb-3 border-b pb-4">
              <BundleProgress label={promo.label} rule={promo.bundle} bundle={q.bundle} />
              {bundleMissing(q.bundle.units, promo.bundle) > 0 && (
                <Link href="/produtos" className="mt-2 inline-block text-xs font-semibold underline underline-offset-4">
                  Ver peças
                </Link>
              )}
            </div>
          )}
          <ul className="divide-y">
            {lines.map((l) => (
              <li key={l.variantId} className="flex gap-3 py-3">
                <div className="relative w-14 shrink-0 bg-neutral-100">
                  {l.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.image} alt="" className="aspect-[3/4] w-full bg-white object-contain" />
                  )}
                  <span className="absolute -top-2 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-black px-1 text-[10px] font-bold text-white">
                    {l.quantity}
                  </span>
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium">{l.title}</p>
                  <p className="text-xs text-neutral-500">{l.variantLabel}</p>
                </div>
                <p className="text-sm font-medium">{formatBRL(l.unitPriceCents * l.quantity)}</p>
              </li>
            ))}
          </ul>
          <GiftNote lines={lines} className="border-t py-3" />

          <div className="mt-4 border-t pt-4">
            {coupon ? (
              <div>
                <div className="flex items-center justify-between bg-neutral-50 px-3 py-2 text-sm">
                  <span>
                    Cupom <strong>{coupon.code}</strong> ({coupon.label})
                  </span>
                  <button type="button" onClick={() => setCoupon(null)} className="text-xs underline">
                    Remover
                  </button>
                </div>
                {promo && q.couponDropped && (
                  <p className="mt-1.5 text-xs text-neutral-600">
                    O cupom não acumula com o {promo.label}: aplicamos o maior desconto ({promo.label}).
                  </p>
                )}
                {promo && q.bundleDropped && (
                  <p className="mt-1.5 text-xs text-neutral-600">
                    O {promo.label} não acumula com cupom: aplicamos o maior desconto (cupom {coupon.code}).
                  </p>
                )}
              </div>
            ) : (
              <div>
                <div className="flex">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void applyCoupon();
                      }
                    }}
                    placeholder="Cupom de desconto"
                    aria-label="Cupom de desconto"
                    autoComplete="off"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="go"
                    className="w-0 min-w-0 flex-1 border border-neutral-300 px-3 py-2.5 text-base uppercase outline-none focus:border-black"
                  />
                  <button type="button" onClick={applyCoupon} className="bg-neutral-900 px-4 text-xs font-bold tracking-wider text-white uppercase">
                    Aplicar
                  </button>
                </div>
                {couponError && <p className="mt-1 text-xs text-red-600">{couponError}</p>}
              </div>
            )}
          </div>

          <dl className="mt-4 space-y-1.5 border-t pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-neutral-600">Subtotal</dt>
              <dd>{formatBRL(subtotal)}</dd>
            </div>
            {q.bundleCents > 0 && promo?.bundle && (
              <div className="flex justify-between font-semibold text-brand">
                <dt>
                  {promo.label} · {q.bundle.percent}% OFF
                </dt>
                <dd>− {formatBRL(q.bundleCents)}</dd>
              </div>
            )}
            {q.couponCents > 0 && q.coupon && (
              <div className="flex justify-between text-green-700">
                <dt>Cupom {q.coupon.code}</dt>
                <dd>− {formatBRL(q.couponCents)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-neutral-600">Frete</dt>
              <dd>{cepDigits.length !== 8 || !quote ? (freeShipping ? "Grátis" : "—") : shipping === 0 ? "Grátis" : formatBRL(shipping)}</dd>
            </div>
            <div className="flex justify-between border-t pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd>{formatBRL(total)}</dd>
            </div>
            <p className="text-right text-xs text-neutral-500">{p.installmentLabel}</p>
          </dl>

          {p.hasPix && <PixHighlight pixCents={pixTotal} savingsCents={Math.max(0, total - pixTotal)} percent={pricing.pixDiscountPercent} className="mt-4" />}
          {quote?.days && cepDigits.length === 8 && <p className="mt-3 text-center text-[13px] font-semibold">Chega em até {quote.days} dias úteis</p>}
          <button
            ref={mainPayRef}
            type="submit"
            disabled={submitting || !hydrated || !lines.length}
            className={cn(
              "font-wide flex h-[52px] w-full items-center justify-center bg-btn text-sm font-bold tracking-[0.2em] text-btn-ink uppercase transition hover:opacity-90 disabled:opacity-50",
              quote?.days && cepDigits.length === 8 ? "mt-2" : "mt-3",
            )}
          >
            {submitting ? "Abrindo pagamento…" : "Ir para o pagamento"}
          </button>
          {p.hasPix && (
            <p className="mt-2 text-center text-[12px] text-neutral-600">
              Na próxima tela, escolha <strong>Pix</strong> para pagar {formatBRL(pixTotal)}.
            </p>
          )}
          <TrustSeals
            freeShipping={freeShipping}
            freeShippingFromCents={pricing.freeShippingThresholdCents}
            className="mt-3"
          />
          <p className="mt-3 text-center text-[11px] text-neutral-500">
            Ao finalizar você concorda com nossos{" "}
            <Link href="/p/termos-de-uso" className="underline">
              termos
            </Link>{" "}
            e a{" "}
            <Link href="/p/trocas-e-devolucoes" className="underline">
              política de trocas
            </Link>
            .
          </p>
        </div>
      </aside>

      {hydrated && lines.length > 0 && (
        <div
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] transition-transform lg:hidden",
            // some quando o botão do resumo está na tela e enquanto um campo tem o cursor (o teclado já ocupa o lugar)
            (mainPayVisible || typing) && "translate-y-full",
          )}
        >
          <div className="flex items-center gap-3">
            {/* uma linha só, com o valor real: "R$ 107,91 no Pix" (ou o total, sem Pix) */}
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-[15px] font-bold whitespace-nowrap">
                {formatBRL(p.hasPix ? pixTotal : total)}
                {p.hasPix && (
                  <>
                    {" "}
                    <span className="text-xs font-semibold text-green-700">no Pix</span>
                  </>
                )}
              </p>
              {!p.hasPix && <p className="truncate text-[11px] text-neutral-500">{freeShipping ? "frete grátis" : "frete pelo CEP"}</p>}
            </div>
            <button
              type="submit"
              disabled={submitting || !hydrated || !lines.length}
              className="font-wide h-12 shrink-0 bg-btn px-3 text-[11px] font-bold tracking-[0.08em] text-btn-ink uppercase disabled:opacity-50 max-[339px]:px-2.5 max-[339px]:text-[10px] max-[339px]:tracking-normal"
            >
              {submitting ? "Abrindo…" : "Ir para o pagamento"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
