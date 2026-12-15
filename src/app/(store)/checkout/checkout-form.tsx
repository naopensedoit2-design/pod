"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cartSubtotal, promoLines, useCart } from "@/components/store/cart-store";
import { priceLines, type PricingConfig } from "@/components/store/pricing";
import { BundleProgress } from "@/components/store/promo-bar";
import { GiftNote } from "@/components/store/gift-note";
import { setServerNow, usePricing, usePromo } from "@/components/store/promo-client";
import { readUtm, track, trackInterest } from "@/components/store/tracking";
import { PixHighlight, TrustSeals } from "@/components/store/trust-seals";
import { stepOfField, stepsFromForm, type CheckoutStepKey } from "@/lib/checkout-steps.mjs";
import { cn, daysText, formatBRL, formatCep, formatCpf, formatPhone, isValidCpf, onlyDigits, whatsappHref } from "@/lib/format";
import { bundleMissing, quoteCart, type QuoteCoupon } from "@/lib/promo";
import { safeLocal } from "@/lib/safe-storage";
import { checkCouponAction, createOrderAction, type CheckoutResult } from "../actions";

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

/**
 * O checkout tem 3 etapas curtas, uma de cada vez: 1. Seus dados, 2. Entrega, 3. Pagamento. "Continuar" só avança com
 * a etapa toda certa (o CPF não tem como ser pulado) e o erro aparece no próprio campo. Etapa pronta vira um resumo com
 * "Alterar". Tudo continua numa página só: o preenchimento automático do celular e o "Voltar" do navegador seguem iguais.
 */
type Step = 1 | 2 | 3;
const STEP_FIELDS = {
  1: ["email", "name", "phone", "document"],
  2: ["cep", "street", "number", "neighborhood", "city", "state"],
} as const satisfies Record<1 | 2, readonly (keyof Form)[]>;
const stepOf = (k: string): 1 | 2 => ((STEP_FIELDS[1] as readonly string[]).includes(k) ? 1 : 2);

/** Mesmas regras do servidor (createOrderAction): quem passa aqui passa lá. Devolve só os campos com problema. */
function localFieldErrors(f: Record<string, string>): Record<string, string> {
  const e: Record<string, string> = {};
  const v = (k: string) => (f[k] ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"))) e.email = v("email") ? "Confira o e-mail: falta o @ ou o final (ex.: @gmail.com)." : "Informe seu e-mail.";
  if (v("name").length < 5 || v("name").split(/\s+/).length < 2) e.name = "Informe nome e sobrenome.";
  const phone = onlyDigits(f.phone ?? "").length;
  if (phone < 10 || phone > 13) e.phone = "Informe o celular com DDD.";
  if (!onlyDigits(f.document ?? "").length) e.document = "Falta o CPF. Digite os 11 números.";
  else if (!isValidCpf(f.document ?? "")) e.document = "O CPF não parece certo. Confira os 11 números.";
  if (onlyDigits(f.cep ?? "").length !== 8) e.cep = "Informe o CEP com 8 números.";
  if (v("street").length < 2) e.street = "Informe a rua.";
  if (!v("number")) e.number = "Informe o número (ou escreva S/N).";
  if (v("neighborhood").length < 2) e.neighborhood = "Informe o bairro.";
  if (v("city").length < 2) e.city = "Informe a cidade.";
  if (!/^[A-Za-z]{2}$/.test(v("state"))) e.state = "Escolha o estado.";
  return e;
}

const stepErrors = (f: Form, step: 1 | 2) => {
  const all = localFieldErrors(f);
  return STEP_FIELDS[step].filter((k) => all[k]).map((k) => [k, all[k]] as const);
};

/** Leva a tela até o campo e põe o cursor nele. */
function goToField(key: string) {
  const target = document.getElementById(key);
  if (!target) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  target.focus({ preventScroll: true });
}

/** Leva a tela até o começo de uma etapa (logo abaixo do cabeçalho). */
function goToStep(step: Step) {
  const el = document.getElementById(`etapa-${step}`);
  if (!el) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
}

const FIELD_ORDER = ["email", "name", "phone", "document", "cep", "street", "number", "complement", "neighborhood", "city", "state"] as const;

/** Sem resposta do servidor por tanto tempo: o aviso "está demorando" aparece. */
const SLOW_AFTER_MS = 8_000;
/** Sem resposta por tanto tempo: a tela libera o "Tentar de novo" (se a resposta chegar depois, ela ainda vale). */
const GIVE_UP_AFTER_MS = 30_000;

/** Falha no envio do pedido que não é de um campo: o que mostrar e se o "Tentar de novo" adianta. */
type Failure = { kind: "offline" | "slow" | "changed" | "link" | "server" | "other"; message: string; retry: boolean };

const FAILURE_TEXT = {
  offline: "Sem conexão agora. Seus dados continuam aqui: toque em “Tentar de novo” quando a internet voltar.",
  slow: "O pagamento está demorando para abrir. Seus dados continuam aqui: toque em “Tentar de novo”.",
  changed: "Os valores do seu pedido mudaram (promoção ou preço). O novo total já está na tela: confira e toque em “Tentar de novo”.",
  link: "Não conseguimos abrir o pagamento agora. Seus dados estão salvos: toque em “Tentar de novo” ou fale com a gente.",
} as const;

/** O CPF nunca fica gravado no aparelho (celular compartilhado): tudo o mais do formulário segue como estava. */
function withoutCpf(form: Partial<Form>): Partial<Form> {
  const copy = { ...form };
  delete copy.document;
  return copy;
}

type Quote = { name: string; priceCents: number; days: number | null; free: boolean };
type AppliedCoupon = QuoteCoupon;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Provedores de e-mail mais usados no Brasil: base da sugestão "Você quis dizer…?" (gmial.com, hotmail.con…). */
const EMAIL_DOMAINS = [
  "gmail.com",
  "hotmail.com",
  "hotmail.com.br",
  "outlook.com",
  "outlook.com.br",
  "yahoo.com",
  "yahoo.com.br",
  "icloud.com",
  "live.com",
  "msn.com",
  "me.com",
  "bol.com.br",
  "uol.com.br",
  "terra.com.br",
  "ig.com.br",
  "globo.com",
];
const EMAIL_FIXES: Record<string, string> = { "gmail.com.br": "gmail.com", "gmail.br": "gmail.com", gmail: "gmail.com", hotmail: "hotmail.com", outlook: "outlook.com", icloud: "icloud.com" };

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

/** "fulano@gmial.com" → "fulano@gmail.com". Só sugere (a pessoa confirma com um toque); null = nada a sugerir. */
function emailSuggestion(email: string): string | null {
  const m = email.trim().toLowerCase().match(/^([^\s@]+)@([^\s@]+)$/);
  if (!m) return null;
  const [, user, domain] = m;
  if (EMAIL_DOMAINS.includes(domain)) return null;
  if (EMAIL_FIXES[domain]) return `${user}@${EMAIL_FIXES[domain]}`;
  let best = "";
  let bestDist = Infinity;
  for (const d of EMAIL_DOMAINS) {
    const dist = editDistance(domain, d);
    if (dist < bestDist) [best, bestDist] = [d, dist];
  }
  return bestDist <= (domain.length >= 8 ? 2 : 1) ? `${user}@${best}` : null;
}

type CepAddress = { street: string; neighborhood: string; city: string; state: string };
/** Busca do endereço pelo CEP: o que veio preenchido aparece num cartão; o que não veio vira campo para digitar. */
type CepLookup = { cep: string; status: "loading" | "found" | "failed"; filled: Partial<Record<keyof CepAddress, boolean>> };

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

/** Aviso de falha no envio, logo acima do botão de pagar: diz o que houve e o que fazer. "Valores mudaram" é aviso neutro, não erro. */
function SubmitFailure({
  failure,
  waHref,
  busy,
  onRetry,
  ref,
}: {
  failure: Failure;
  waHref: string | null;
  busy: boolean;
  onRetry: () => void;
  ref?: React.Ref<HTMLDivElement>;
}) {
  const neutral = failure.kind === "changed";
  const showWhatsApp = Boolean(waHref) && !neutral;
  return (
    <div
      ref={ref}
      role="alert"
      className={cn(
        "mt-4 scroll-mt-24 scroll-mb-28 border-l-4 px-3 py-3 text-[15px] leading-snug",
        neutral ? "border-sky-700 bg-sky-50 text-sky-950" : "border-red-700 bg-red-50 text-red-900",
      )}
    >
      <p>{failure.message}</p>
      {(failure.retry || showWhatsApp) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {failure.retry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={busy}
              className="font-wide h-12 bg-btn px-5 text-xs font-bold tracking-[0.14em] text-btn-ink uppercase disabled:opacity-50"
            >
              Tentar de novo
            </button>
          )}
          {showWhatsApp && waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center border border-neutral-900 bg-white px-4 text-[15px] font-semibold text-neutral-900"
            >
              Chamar no WhatsApp
            </a>
          )}
        </div>
      )}
    </div>
  );
}

const isField = (el: EventTarget | null) => el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;

const check = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12.5l4.5 4.5L19 7" />
  </svg>
);

/** Título de cada etapa: número (ou ✓ quando pronta), nome e, na etapa pronta, o botão "Alterar". */
function StepTitle({ n, title, state, onEdit }: { n: Step; title: string; state: "open" | "done" | "next"; onEdit?: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[15px] font-bold",
          state === "done" ? "bg-emerald-700 text-white" : state === "open" ? "bg-black text-white" : "bg-neutral-200 text-neutral-600",
        )}
        aria-hidden
      >
        {state === "done" ? check : n}
      </span>
      <h2 className={cn("font-wide flex-1 text-[15px] font-bold tracking-[0.12em] uppercase", state === "next" && "text-neutral-500")}>
        {title}
        {state === "done" && <span className="sr-only"> (pronto)</span>}
      </h2>
      {state === "done" && onEdit && (
        <button type="button" onClick={onEdit} className="h-11 px-2 text-[15px] font-semibold underline underline-offset-4">
          Alterar<span className="sr-only"> {title.toLowerCase()}</span>
        </button>
      )}
    </div>
  );
}

export function CheckoutForm({
  pricing: basePricing,
  testMode,
  whatsapp,
  delivery,
}: {
  pricing: PricingConfig;
  testMode: boolean;
  /** WhatsApp da loja (Configurações → Empresa); vazio = sem o link de ajuda. */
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
  const [step, setStep] = useState<Step>(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteState, setQuoteState] = useState<{ loading: boolean; error: string }>({ loading: false, error: "" });
  const [cepLookup, setCepLookup] = useState<CepLookup | null>(null);
  /** "Alterar" no cartão do endereço: mostra rua, bairro, cidade e UF para digitar. */
  const [editAddress, setEditAddress] = useState(false);
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [slowNotice, setSlowNotice] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  /** Um campo está com o cursor (no celular, o teclado está aberto): a barra fixa sai do caminho. */
  const [typing, setTyping] = useState(false);
  const failureRef = useRef<HTMLDivElement>(null);
  /** Número da tentativa de envio: uma resposta atrasada de uma tentativa antiga não pisa na mais nova. */
  const attemptRef = useRef(0);
  const inFlight = useRef(false);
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
  /** Botão principal da etapa aberta ("Continuar" ou "Ir para o pagamento"): com ele na tela, a barra fixa some. */
  const mainButtonRef = useRef<HTMLButtonElement>(null);
  const [mainButtonVisible, setMainButtonVisible] = useState(false);
  const viewedCheckout = useRef(false);
  // "Último passo" do checkout (src/lib/checkout-steps.mjs): até que campo a pessoa chegou, sem dado pessoal (só o passo, o id
  // anônimo da sessão e o produto). Cada passo sai uma vez por carga da página; o servidor também guarda um por sessão a cada 6 h.
  const stepsSent = useRef(new Set<CheckoutStepKey>());
  const reach = useCallback(
    (s: CheckoutStepKey) => {
      if (stepsSent.current.has(s) || !lines.length) return;
      stepsSent.current.add(s);
      trackInterest(`checkout_passo_${s}`, lines.map((l) => ({ productId: l.productId, variantId: l.variantId })));
    },
    [lines],
  );

  // A sessão abriu o checkout, uma vez por carga da página. Banco: checkout_view (mede carrinho → checkout → envio →
  // pagamento). Meta: InitiateCheckout, sem `items` de propósito: o "checkout" do banco é o clique em pagar (AddPaymentInfo).
  useEffect(() => {
    if (!hydrated || !lines.length || viewedCheckout.current) return;
    viewedCheckout.current = true;
    trackInterest("checkout_view", lines.map((l) => ({ productId: l.productId, variantId: l.variantId })));
    track("InitiateCheckout", { value: total, contentIds: lines.map((l) => l.slug), contentType: "product_group" });
  }, [hydrated, lines, total]);

  // Passos já cumpridos sem o cursor ter passado (preenchimento automático do celular, dados guardados no aparelho).
  useEffect(() => {
    if (!hydrated || !lines.length) return;
    for (const s of stepsFromForm(form, isValidCpf)) reach(s);
  }, [hydrated, lines.length, form, reach]);

  // Celular: barra fixa com o preço e o botão da etapa, que some quando o botão da própria etapa aparece.
  useEffect(() => {
    const el = mainButtonRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setMainButtonVisible(e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, [hydrated, lines.length, step]);
  useEffect(() => {
    document.body.dataset.stickyBuy = "on";
    return () => {
      delete document.body.dataset.stickyBuy;
    };
  }, []);

  useEffect(() => {
    let saved: Partial<Form> = {};
    try {
      const raw = safeLocal.getItem("loja-checkout");
      // versões antigas do checkout gravavam o CPF: ele não volta (e some do aparelho na próxima gravação, logo abaixo)
      if (raw) saved = withoutCpf(JSON.parse(raw) as Partial<Form>);
    } catch {
      // dado quebrado no armazenamento: começa com o formulário vazio
    }
    if (Object.keys(saved).length) setForm((f) => ({ ...f, ...saved }));
    loaded.current = true;
  }, []);

  useEffect(() => {
    // o estado inicial (vazio) nunca é gravado: com os efeitos rodando duas vezes (StrictMode), ele apagaria o que foi
    // salvo antes de ser carregado (ex.: e-mail preenchido pelo link "Finalizar compra" do lembrete)
    if (!loaded.current || form === EMPTY) return;
    safeLocal.setItem("loja-checkout", JSON.stringify(withoutCpf(form)));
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
        let cid = safeLocal.getItem("loja-lead");
        if (!cid) {
          cid = crypto.randomUUID();
          safeLocal.setItem("loja-lead", cid);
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

  // Falha no envio: rola até o aviso (fica em cima do botão de pagar), para a pessoa ver o que fazer.
  useEffect(() => {
    if (!failure) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    failureRef.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  }, [failure]);

  // Esperando a resposta há mais de 8 s: avisa que está demorando, para a tela não parecer travada.
  useEffect(() => {
    if (!submitting) return;
    const t = window.setTimeout(() => setSlowNotice(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [submitting]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    let v = e.target.value;
    if (k === "cep") v = formatCep(v);
    if (k === "document") v = formatCpf(v);
    if (k === "phone") v = formatPhone(v);
    setForm((f) => ({ ...f, [k]: v }));
    // CPF: com os 11 números digitados, já confere (a pessoa vê o erro antes de sair do campo)
    if (k === "document" && onlyDigits(v).length === 11) {
      setErrors((er) => ({ ...er, document: isValidCpf(v) ? "" : "O CPF não parece certo. Confira os 11 números." }));
    } else if (errors[k]) setErrors((er) => ({ ...er, [k]: "" }));
  };

  /** Ao sair de um campo já preenchido, confere na hora (campo vazio não é erro enquanto a pessoa ainda está preenchendo). */
  const checkOnBlur = (k: keyof Form) => () => {
    if (!form[k].trim()) return;
    const msg = localFieldErrors(form)[k];
    if (msg) setErrors((er) => ({ ...er, [k]: msg }));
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
      setCepLookup(null);
      return;
    }
    let cancelled = false;
    setCepLookup({ cep: cepDigits, status: "loading", filled: {} });
    setEditAddress(false);
    (async () => {
      const a = await lookupCep(cepDigits);
      if (cancelled) return;
      if (!a) {
        // sem resposta dos dois: o cliente preenche rua, bairro, cidade e UF
        setCepLookup({ cep: cepDigits, status: "failed", filled: {} });
        return;
      }
      // flushSync: o campo que falta (número ou rua) já existe na tela quando o cursor vai para ele, logo abaixo
      flushSync(() => {
        setForm((f) => ({
          ...f,
          street: a.street || f.street,
          neighborhood: a.neighborhood || f.neighborhood,
          city: a.city || f.city,
          state: a.state || f.state,
        }));
        setCepLookup({
          cep: cepDigits,
          status: "found",
          filled: { street: Boolean(a.street), neighborhood: Boolean(a.neighborhood), city: Boolean(a.city), state: Boolean(a.state) },
        });
        setErrors((er) => ({ ...er, street: "", neighborhood: "", city: "", state: "" }));
      });
      // O cliente ainda está no CEP: leva o cursor para o que falta, o número (ou a rua, se o CEP é da cidade toda). Quem
      // já foi para outro campo, ou abriu a página com o CEP salvo, não tem o foco tirado do lugar.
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
    if (!couponInput.trim()) {
      setCouponError("Digite o código do cupom.");
      return;
    }
    const r = await checkCouponAction(couponInput, subtotal, form.email, form.document);
    setServerNow(r.serverNow);
    if (r.ok) {
      setCoupon({ code: r.code, label: r.label, discountCents: r.discountCents, freeShipping: r.freeShipping });
      setCouponInput("");
    } else setCouponError(r.error);
  }

  /** Abre a etapa do campo e leva a tela até ele (rua, bairro, cidade e UF escondidos no cartão do endereço voltam a ser campos). */
  function showField(key: string) {
    const hiddenInCard = ["street", "neighborhood", "city", "state"].includes(key) && !document.getElementById(key);
    flushSync(() => {
      setStep(stepOf(key));
      if (hiddenInCard) setEditAddress(true);
    });
    goToField(key);
  }

  /** "Continuar": só passa com a etapa toda certa; senão marca os campos com problema e leva ao primeiro. */
  function continueFrom(from: 1 | 2) {
    const errs = stepErrors(form, from);
    if (errs.length) {
      setErrors((er) => ({ ...er, ...Object.fromEntries(errs) }));
      showField(errs[0][0]);
      return;
    }
    if (from === 1) saveLead();
    const next: Step = from === 1 && stepErrors(form, 2).length ? 2 : 3;
    flushSync(() => setStep(next));
    // Etapa 2: o cursor vai direto para o CEP (é a única coisa a digitar ali). Etapa 3: só leva a tela até ela.
    if (next === 2 && !form.cep) goToField("cep");
    else goToStep(next);
  }

  /** "Alterar" numa etapa pronta: abre de novo essa etapa. */
  function showStep(s: 1 | 2) {
    flushSync(() => setStep(s));
    goToStep(s);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Enter num campo das etapas 1 e 2 nunca cria o pedido: vale como "Continuar".
    if (step !== 3) continueFrom(step);
    else void send();
  }

  /** Mostra uma falha que não é de campo, perto do botão (o efeito abaixo rola até ela). */
  function showFailure(kind: Failure["kind"], message: string, retry: boolean) {
    setFailure({ kind, message, retry });
  }

  /** Cria o pedido e leva à InfinitePay. Também é o "Tentar de novo": roda de novo do começo, com os valores da tela. */
  async function send() {
    if (!lines.length || inFlight.current) return;
    // Falta dado? Abre a etapa e leva a tela ao campo na hora (sem esperar o servidor), com as mesmas regras do servidor.
    const local = localFieldErrors(form);
    const firstLocal = FIELD_ORDER.find((k) => local[k]);
    if (firstLocal) {
      setFailure(null);
      setErrors(local);
      showField(firstLocal);
      return;
    }
    inFlight.current = true;
    const attempt = ++attemptRef.current;
    // enviou: a saída da página (ida para a InfinitePay) não grava lead
    submitted.current = true;
    setSubmitting(true);
    setSlowNotice(false);
    setFailure(null);
    setErrors({});
    // Clique em pagar: AddPaymentInfo na Meta e "checkout" (enviou) no banco. O InitiateCheckout já saiu ao abrir a página.
    track("AddPaymentInfo", {
      value: total,
      contentIds: lines.map((l) => l.slug),
      contentType: "product_group",
      items: lines.map((l) => ({ productId: l.productId, variantId: l.variantId })),
    });
    // Sem resposta por muito tempo: libera o "Tentar de novo". A resposta que chegar depois ainda vale (abaixo), a não ser
    // que a pessoa já tenha começado outra tentativa.
    const giveUp = window.setTimeout(() => {
      if (attemptRef.current !== attempt) return;
      inFlight.current = false;
      submitted.current = false;
      setSubmitting(false);
      showFailure("slow", FAILURE_TEXT.slow, true);
    }, GIVE_UP_AFTER_MS);
    const stale = () => attemptRef.current !== attempt;
    const finish = () => {
      window.clearTimeout(giveUp);
      inFlight.current = false;
      submitted.current = false;
      setSubmitting(false);
    };
    let res: CheckoutResult;
    try {
      res = await createOrderAction({
        ...form,
        couponCode: coupon?.code ?? "",
        items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
        utm: readUtm(),
        // o que está na tela: o servidor confere antes de criar o pedido e o link
        expected: { itemsCents: q.itemsCents, pixPercent: pricing.pixDiscountPercent, shippingCents: quote ? shipping : null },
      });
    } catch (err) {
      window.clearTimeout(giveUp);
      if (stale()) return;
      finish();
      // sem rede o navegador lança TypeError ("Failed to fetch", "Load failed"); outro erro é do servidor
      const offline = !navigator.onLine || err instanceof TypeError;
      if (offline) showFailure("offline", FAILURE_TEXT.offline, true);
      else showFailure("server", FAILURE_TEXT.link, true);
      return;
    }
    window.clearTimeout(giveUp);
    if (stale()) return; // veio atrasada e a pessoa já tentou de novo: vale a tentativa mais nova

    if (res.ok) {
      safeLocal.setItem("loja-ultimo-pedido", res.token);
      // pedido criado: a próxima compra começa um lead novo
      safeLocal.removeItem("loja-lead");
      setFailure(null);
      setSubmitting(true); // a página está saindo: nada de segundo toque (vale também para a resposta que chegou depois da espera)
      if (res.external) window.location.href = res.redirectUrl;
      else router.push(res.redirectUrl);
      return;
    }

    finish();
    if (res.refresh) {
      // a promoção virou ou um preço mudou: acerta o relógio e os preços; o resumo se recalcula sozinho
      setServerNow(res.refresh.serverNow);
      useCart.getState().reprice(res.refresh.prices);
      if (cepDigits.length === 8) void fetchQuote(cepDigits);
    }
    // Erro de campo: abre a etapa do campo e leva a tela até ele (o aviso fica embaixo do próprio campo).
    const firstKey = FIELD_ORDER.find((k) => res.fieldErrors?.[k]);
    if (firstKey) {
      setErrors(res.fieldErrors ?? {});
      showField(firstKey);
      return;
    }
    if (res.fieldErrors?.couponCode) {
      setCouponOpen(true);
      setCouponError(res.fieldErrors.couponCode);
    }
    // Erro geral: o aviso aparece em cima do botão, onde a pessoa está olhando, com "Tentar de novo" quando adianta.
    if (res.refresh) showFailure("changed", FAILURE_TEXT.changed, true);
    else if (res.kind === "link") showFailure("link", FAILURE_TEXT.link, true);
    else showFailure("other", res.error, false);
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

  // Ajuda no WhatsApp com as peças já escritas na mensagem
  const pecas = lines.slice(0, 3).map((l) => `${l.title.split(" — ")[0].trim()}${l.variantLabel ? ` (${l.variantLabel})` : ""}`);
  const waHref = whatsappHref(
    whatsapp,
    `Oi! Estou finalizando uma compra no site da LENTO e preciso de ajuda.${pecas.length ? ` ${pecas.length > 1 ? "Peças" : "Peça"}: ${pecas.join(", ")}${lines.length > 3 ? " e mais" : ""}.` : ""}`,
  );

  const localErrors = localFieldErrors(form);
  const fieldOk = (k: keyof Form) => Boolean(form[k].trim()) && !localErrors[k];
  const suggestion = emailSuggestion(form.email);
  const step1Ready = stepErrors(form, 1).length === 0;
  const step2Ready = stepErrors(form, 2).length === 0;
  const stateOf = (s: 1 | 2): "open" | "done" | "next" => (step === s ? "open" : (s === 1 ? step1Ready : step2Ready) ? "done" : "next");
  const lookupHere = cepLookup?.cep === cepDigits ? cepLookup : null;
  /** Campo de endereço que veio do CEP e fica no cartão (sem "Alterar"); o que não veio vira campo para digitar. */
  const inCard = (k: keyof CepAddress) => !editAddress && lookupHere?.status === "found" && Boolean(lookupHere.filled[k]) && Boolean(form[k].trim());
  const showAddress = cepDigits.length === 8 && lookupHere != null && lookupHere.status !== "loading";
  const deliveryLine = quote?.days ? `chega em até ${daysText(quote.days)}` : delivery ? `chega em ${delivery}` : "";
  const shippingLabel = quote ? (shipping === 0 ? "Frete grátis" : `Frete ${formatBRL(shipping)}`) : freeShipping ? "Frete grátis" : "";
  // "em 3x de R$ 39,97 sem juros" (só quando há parcelas; com 1x a linha do cartão já basta)
  const cardInstallments = /^ou \d+x de /.test(p.installmentLabel) ? `em ${p.installmentLabel.slice(3)}` : "";
  const maskedCpf = onlyDigits(form.document).length === 11 ? `•••.•••.${form.document.slice(-6)}` : "";

  // enterKeyHint "next": a tecla do celular diz "Próximo" (e onKeyDown, abaixo, faz o Enter ir para o campo seguinte).
  // `hint`: frase curta de apoio embaixo do campo (por que pedimos o dado). `aside`: link curto ao lado do rótulo.
  const input = (
    k: keyof Form,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
    opts: { hint?: string; aside?: React.ReactNode; optional?: boolean } = {},
  ) => {
    const { className, ...rest } = props;
    const ok = !opts.optional && fieldOk(k) && !errors[k];
    return (
      <div className={className}>
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor={k} className="label">
            {label}
          </label>
          {opts.aside}
        </div>
        <div className="relative">
          <input
            id={k}
            name={k}
            value={form[k]}
            onChange={set(k)}
            onBlur={checkOnBlur(k)}
            enterKeyHint="next"
            {...rest}
            className={cn("field", ok && "pr-10", errors[k] && "field-error")}
            aria-invalid={Boolean(errors[k])}
            aria-describedby={cn(opts.hint && `${k}-hint`, errors[k] && `${k}-error`) || undefined}
          />
          {ok && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-emerald-700">{check}</span>}
        </div>
        {opts.hint && (
          <p id={`${k}-hint`} className="mt-1 text-[14px] text-neutral-600">
            {opts.hint}
          </p>
        )}
        {errors[k] && (
          <p id={`${k}-error`} role="alert" className="mt-1 text-[15px] font-medium text-red-700">
            {errors[k]}
          </p>
        )}
      </div>
    );
  };

  // Enter num campo vai para o próximo da etapa, em vez de enviar o formulário pela metade (no iPhone a tecla "Próximo"
  // manda um Enter; no Android ela já troca de campo sozinha). No último campo da etapa, só fecha o teclado.
  function onFormKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
    const el = e.target;
    if (e.key !== "Enter" || e.nativeEvent.isComposing || !(el instanceof HTMLInputElement) || !el.classList.contains("field")) return;
    e.preventDefault();
    const fields = [...(el.closest("section")?.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".field") ?? [])].filter((f) => !f.disabled);
    const next = el.id === "document" ? undefined : fields[fields.indexOf(el) + 1];
    if (next) next.focus();
    else el.blur();
  }

  const primaryButton = "font-wide flex h-14 w-full items-center justify-center bg-btn text-sm font-bold tracking-[0.18em] text-btn-ink uppercase transition hover:opacity-90 disabled:opacity-50";
  const priceNow = formatBRL(p.hasPix ? pixTotal : total);

  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={onFormKeyDown}
      onFocus={(e) => {
        if (!isField(e.target)) return;
        setTyping(true);
        const s = stepOfField(e.target.id);
        if (s) reach(s);
      }}
      onBlur={() => {
        // a troca de um campo para o outro passa por um instante sem foco: espera para não piscar a barra
        window.setTimeout(() => setTyping(isField(document.activeElement)), 120);
      }}
      className="mx-auto max-w-6xl px-4 pt-5 pb-28 lg:grid lg:grid-cols-[1fr_400px] lg:gap-12 lg:py-10"
      noValidate
    >
      <div className="space-y-4">
        <h1 className="font-wide text-lg font-extrabold tracking-[0.1em] uppercase lg:text-2xl">Finalizar compra</h1>

        {/* Resumo do pedido no celular: fechado, com o valor no Pix; abre para ver as peças e o desconto progressivo. */}
        {hydrated && lines.length > 0 && (
          <details className="border border-neutral-200 lg:hidden">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
              <span className="text-[15px]">
                Seu pedido · {itemCount} {itemCount === 1 ? "peça" : "peças"} <span className="text-[14px] text-neutral-600 underline underline-offset-2">ver</span>
              </span>
              <span className="text-right leading-tight">
                <strong className="text-[17px]">{priceNow}</strong>
                {p.hasPix && <span className="block text-[13px] text-emerald-800">no Pix</span>}
              </span>
            </summary>
            <ul className="divide-y border-t px-4">
              {lines.map((l) => (
                <li key={l.variantId} className="flex items-center gap-3 py-2 text-[15px]">
                  {l.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.image} alt="" className="aspect-[3/4] w-10 shrink-0 bg-white object-contain" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2">
                      {l.quantity}× {l.title}
                    </span>
                    <span className="text-[13px] text-neutral-600">{l.variantLabel}</span>
                  </span>
                  <span>{formatBRL(l.unitPriceCents * l.quantity)}</span>
                </li>
              ))}
            </ul>
            {promo?.bundle && (
              <div className="border-t px-4 py-3">
                <BundleProgress label={promo.label} rule={promo.bundle} bundle={q.bundle} />
              </div>
            )}
            <GiftNote lines={lines} className="border-t px-4 py-2" />
          </details>
        )}

        {/* ── Etapa 1: seus dados ─────────────────────────────────────────────── */}
        <section id="etapa-1" aria-label="1. Seus dados" className="scroll-mt-4 border-t border-neutral-200 pt-4">
          <StepTitle n={1} title="Seus dados" state={stateOf(1)} onEdit={() => showStep(1)} />
          {step === 1 ? (
            <div className="mt-4 space-y-4">
              {input(
                "email",
                "E-mail",
                { type: "email", autoComplete: "email", required: true, inputMode: "email", autoCapitalize: "none", spellCheck: false, onBlur: () => {
                  checkOnBlur("email")();
                  saveLead();
                } },
              )}
              {suggestion && (
                <p className="-mt-2 text-[15px]">
                  Você quis dizer <strong>{suggestion}</strong>?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, email: suggestion }));
                      setErrors((er) => ({ ...er, email: "" }));
                    }}
                    className="h-11 px-1 font-semibold underline underline-offset-4"
                  >
                    Sim, corrigir
                  </button>
                </p>
              )}
              {input("name", "Nome completo", { autoComplete: "name", required: true, autoCapitalize: "words", onBlur: () => {
                checkOnBlur("name")();
                saveLead();
              } })}
              {input("phone", "Celular (WhatsApp)", { type: "tel", autoComplete: "tel", inputMode: "tel", required: true, placeholder: "(11) 99999-9999" }, { hint: "Para avisar sobre a entrega." })}
              {/* CPF não tem código padrão de preenchimento automático: "off" evita que o navegador ponha ali o telefone (e que
                  o CPF fique guardado no histórico de campos do aparelho). A tecla do teclado é "Concluir": fecha o teclado. */}
              {input(
                "document",
                "CPF",
                { inputMode: "numeric", autoComplete: "off", enterKeyHint: "done", required: true, placeholder: "000.000.000-00" },
                { hint: "Para registrar o envio no seu nome." },
              )}
              <button ref={mainButtonRef} type="button" onClick={() => continueFrom(1)} className={primaryButton}>
                Continuar
              </button>
            </div>
          ) : (
            step1Ready && (
              <div className="mt-2 pl-11 text-[15px] leading-relaxed text-neutral-700">
                <p className="font-medium text-neutral-900">{form.name}</p>
                <p className="break-all">{form.email}</p>
                <p>
                  {form.phone}
                  {maskedCpf && <> · CPF {maskedCpf}</>}
                </p>
              </div>
            )
          )}
        </section>

        {/* ── Etapa 2: entrega ────────────────────────────────────────────────── */}
        <section id="etapa-2" aria-label="2. Entrega" className="scroll-mt-4 border-t border-neutral-200 pt-4">
          <StepTitle n={2} title="Entrega" state={stateOf(2)} onEdit={() => showStep(2)} />
          {step === 2 ? (
            <div className="mt-4 space-y-4">
              {input(
                "cep",
                "CEP",
                { inputMode: "numeric", autoComplete: "postal-code", required: true, placeholder: "00000-000", className: "max-w-[220px]" },
                {
                  aside: (
                    <a
                      href="https://buscacepinter.correios.com.br/app/endereco/index.php"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center text-[14px] font-semibold whitespace-nowrap underline underline-offset-4"
                    >
                      Não sei meu CEP
                    </a>
                  ),
                },
              )}
              {cepDigits.length === 8 && lookupHere?.status === "loading" && (
                <p className="text-[15px] text-neutral-600" role="status">
                  Buscando seu endereço…
                </p>
              )}
              {showAddress && (
                <>
                  {lookupHere?.status === "failed" && (
                    <p className="text-[15px] text-neutral-700">Não achamos o endereço deste CEP automaticamente. Preencha abaixo, por favor.</p>
                  )}
                  {(inCard("street") || inCard("neighborhood") || inCard("city")) && (
                    <div className="flex items-start justify-between gap-3 border border-neutral-300 bg-neutral-50 px-4 py-3">
                      <div className="min-w-0 text-[15px] leading-snug">
                        {inCard("street") && <p className="font-semibold">{form.street}</p>}
                        <p className="text-neutral-700">
                          {[inCard("neighborhood") && form.neighborhood, inCard("city") && `${form.city}${form.state ? `/${form.state}` : ""}`].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <button type="button" onClick={() => setEditAddress(true)} className="-my-2 h-11 shrink-0 px-1 text-[15px] font-semibold underline underline-offset-4">
                        Alterar
                      </button>
                    </div>
                  )}
                  {!inCard("street") && input("street", "Rua", { autoComplete: "address-line1", required: true })}
                  <div className="grid grid-cols-[110px_1fr] gap-3">
                    {input("number", "Número", { autoComplete: "off", required: true })}
                    {input("complement", "Complemento", { autoComplete: "address-line2", placeholder: "Apto, bloco (opcional)" }, { optional: true })}
                  </div>
                  {!inCard("neighborhood") && input("neighborhood", "Bairro", { autoComplete: "address-level3", required: true })}
                  {(!inCard("city") || !inCard("state")) && (
                    <div className="grid grid-cols-[1fr_96px] gap-3">
                      {input("city", "Cidade", { autoComplete: "address-level2", required: true })}
                      <div>
                        <label htmlFor="state" className="label">
                          UF
                        </label>
                        <select
                          id="state"
                          name="state"
                          autoComplete="address-level1"
                          value={form.state}
                          onChange={set("state")}
                          className={cn("field", errors.state && "field-error")}
                        >
                          <option value="">—</option>
                          {UFS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                        {errors.state && <p className="mt-1 text-[15px] font-medium text-red-700">{errors.state}</p>}
                      </div>
                    </div>
                  )}
                </>
              )}
              {cepDigits.length === 8 &&
                (quoteState.loading ? (
                  <p className="text-[15px] text-neutral-600">Calculando o frete…</p>
                ) : quoteState.error ? (
                  <p className="text-[15px] text-red-700">{quoteState.error}</p>
                ) : quote ? (
                  <p className="flex items-center gap-2 border border-emerald-300 bg-emerald-50 px-4 py-3 text-[15px] text-emerald-900">
                    <span className="text-emerald-700">{check}</span>
                    <span>
                      <strong>{shippingLabel}</strong>
                      {deliveryLine && <> · {deliveryLine}</>}
                    </span>
                  </p>
                ) : null)}
              {cepDigits.length !== 8 && freeShipping && (
                <p className="text-[15px] text-neutral-700">
                  <strong>Frete grátis para todo o Brasil.</strong> Digite o CEP para ver o endereço{delivery ? ` e o prazo (${delivery})` : ""}.
                </p>
              )}
              <button ref={mainButtonRef} type="button" onClick={() => continueFrom(2)} className={primaryButton}>
                Continuar
              </button>
            </div>
          ) : (
            step2Ready &&
            stateOf(2) === "done" && (
              <div className="mt-2 pl-11 text-[15px] leading-relaxed text-neutral-700">
                <p className="font-medium text-neutral-900">
                  {form.street}, {form.number}
                  {form.complement.trim() && ` – ${form.complement.trim()}`}
                </p>
                <p>
                  {form.neighborhood} · {form.city}/{form.state} · CEP {form.cep}
                </p>
                {shippingLabel && (
                  <p className="text-emerald-800">
                    {shippingLabel}
                    {deliveryLine && ` · ${deliveryLine}`}
                  </p>
                )}
              </div>
            )
          )}
        </section>

        {/* ── Etapa 3: pagamento ──────────────────────────────────────────────── */}
        <section id="etapa-3" aria-label="3. Pagamento" className="scroll-mt-4 border-t border-neutral-200 pt-4">
          <StepTitle n={3} title="Pagamento" state={step === 3 ? "open" : "next"} />
          {step === 3 && (
            <div className="mt-4">
              <dl className="space-y-1.5 text-[15px]">
                <div className="flex justify-between">
                  <dt className="text-neutral-600">
                    Produtos ({itemCount} {itemCount === 1 ? "peça" : "peças"})
                  </dt>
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
                  <div className="flex justify-between text-emerald-800">
                    <dt>Cupom {q.coupon.code}</dt>
                    <dd>− {formatBRL(q.couponCents)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-neutral-600">Frete</dt>
                  <dd>{shipping === 0 && (quote || freeShipping) ? "Grátis" : quote ? formatBRL(shipping) : "—"}</dd>
                </div>
              </dl>

              {p.hasPix ? (
                <div className="mt-4 border-2 border-emerald-600 bg-emerald-50 px-4 py-3 text-emerald-950">
                  <p className="text-[15px] font-semibold">Total no Pix</p>
                  <p className="text-[30px] leading-tight font-extrabold tabular-nums">{formatBRL(pixTotal)}</p>
                  <p className="text-[14px]">
                    {pricing.pixDiscountPercent}% OFF no Pix{total > pixTotal && <> · você economiza {formatBRL(total - pixTotal)}</>}
                  </p>
                </div>
              ) : (
                <div className="mt-4 flex items-baseline justify-between border-t pt-3">
                  <span className="text-[17px] font-bold">Total</span>
                  <span className="text-[24px] font-extrabold tabular-nums">{formatBRL(total)}</span>
                </div>
              )}
              <p className="mt-2 text-[15px] text-neutral-700">
                {p.hasPix ? <>ou {formatBRL(total)} no cartão</> : "No cartão de crédito"}
                {cardInstallments && <>, {cardInstallments}</>}
              </p>

              {/* A tela da InfinitePay não muda (não dá para abrir já no Pix): a pessoa chega lá sabendo o que tocar. */}
              <div className="mt-5 bg-neutral-50 px-4 py-4">
                <p className="text-[15px] font-semibold">Como pagar, na próxima tela:</p>
                <ol className="mt-2 space-y-2 text-[15px] leading-snug">
                  {(p.hasPix
                    ? [
                        <>
                          Toque em <strong>Pix</strong>: o valor cai para <strong>{formatBRL(pixTotal)}</strong>.
                        </>,
                        <>Copie o código Pix.</>,
                        <>Abra o app do seu banco, entre em Pix e cole o código. Pronto!</>,
                      ]
                    : [<>Escolha como pagar.</>, <>Confirme o pagamento.</>, <>Pronto!</>]
                  ).map((text, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black text-[13px] font-bold text-white" aria-hidden>
                        {i + 1}
                      </span>
                      <span>{text}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-[14px] text-neutral-600">
                  Prefere cartão? Toque em <strong>Crédito</strong> (até {pricing.installmentsNoInterest}x sem juros). No iPhone, também dá para pagar com Apple Pay.
                  Depois de pagar, você volta para a nossa loja e recebe a confirmação por e-mail.
                </p>
              </div>

              {/* Cupom recolhido: campo sempre aberto convida a sair para procurar código. */}
              <div className="mt-4">
                {coupon ? (
                  <div>
                    <div className="flex items-center justify-between border border-emerald-300 bg-emerald-50 px-3 py-2 text-[15px]">
                      <span>
                        Cupom <strong>{coupon.code}</strong> aplicado
                      </span>
                      <button type="button" onClick={() => setCoupon(null)} className="h-11 px-1 text-[15px] underline">
                        Remover
                      </button>
                    </div>
                    {promo && q.couponDropped && (
                      <p className="mt-1.5 text-[14px] text-neutral-600">
                        Você já tem o {promo.label}. O cupom não soma: vale o maior desconto ({promo.label}).
                      </p>
                    )}
                    {promo && q.bundleDropped && (
                      <p className="mt-1.5 text-[14px] text-neutral-600">
                        O {promo.label} não soma com cupom: vale o maior desconto (cupom {coupon.code}).
                      </p>
                    )}
                  </div>
                ) : couponOpen ? (
                  <div>
                    <label htmlFor="coupon" className="label">
                      Cupom de desconto
                    </label>
                    <div className="flex">
                      <input
                        id="coupon"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void applyCoupon();
                          }
                        }}
                        autoComplete="off"
                        autoCapitalize="characters"
                        autoCorrect="off"
                        spellCheck={false}
                        enterKeyHint="go"
                        className="h-12 w-0 min-w-0 flex-1 border border-neutral-300 px-3 text-base uppercase outline-none focus:border-black"
                      />
                      <button type="button" onClick={applyCoupon} className="h-12 bg-neutral-900 px-4 text-xs font-bold tracking-wider text-white uppercase">
                        Aplicar
                      </button>
                    </div>
                    {couponError && <p className="mt-1 text-[15px] text-red-700">{couponError}</p>}
                  </div>
                ) : (
                  <button type="button" onClick={() => setCouponOpen(true)} className="h-11 text-[15px] underline underline-offset-4">
                    Tem cupom de desconto?
                  </button>
                )}
              </div>

              {testMode && (
                <p className="mt-3 border border-amber-300 bg-amber-50 p-2 text-[14px] text-amber-900">
                  Modo de teste: a InfinitePay ainda não está configurada. O pagamento será simulado.
                </p>
              )}
              {failure && <SubmitFailure ref={failureRef} failure={failure} waHref={waHref} busy={submitting} onRetry={() => void send()} />}
              <button ref={mainButtonRef} type="submit" disabled={submitting || !hydrated || !lines.length} className={cn(primaryButton, "mt-4")}>
                {submitting ? "Abrindo pagamento…" : "Ir para o pagamento"}
              </button>
              {submitting && slowNotice && (
                <p role="status" className="mt-2 text-center text-[15px] font-medium text-neutral-800">
                  Está demorando um pouco mais. Aguarde só mais um instante.
                </p>
              )}
              <TrustSeals freeShipping={freeShipping} freeShippingFromCents={pricing.freeShippingThresholdCents} className="mt-3 text-[13px]!" />
              <p className="mt-3 text-center text-[13px] text-neutral-600">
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
          )}
        </section>

        {waHref && (
          <p className="border-t border-neutral-200 pt-4 text-[15px] text-neutral-700">
            Precisa de ajuda para comprar?{" "}
            <a href={waHref} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center font-semibold text-black underline underline-offset-4">
              Chama no WhatsApp
            </a>
          </p>
        )}
      </div>

      {/* Resumo no computador: peças, desconto progressivo e totais, sempre à vista ao lado das etapas. */}
      <aside className="hidden lg:block">
        <div className="border border-neutral-200 p-5 lg:sticky lg:top-6">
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
          <dl className="mt-2 space-y-1.5 border-t pt-4 text-sm">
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
              <dt>{p.hasPix ? "Total no cartão" : "Total"}</dt>
              <dd>{formatBRL(total)}</dd>
            </div>
            <p className="text-right text-xs text-neutral-500">{p.installmentLabel}</p>
          </dl>
          {p.hasPix && <PixHighlight pixCents={pixTotal} savingsCents={Math.max(0, total - pixTotal)} percent={pricing.pixDiscountPercent} className="mt-4" />}
          {quote?.days && cepDigits.length === 8 && <p className="mt-3 text-center text-[13px] font-semibold">Chega em até {daysText(quote.days)}</p>}
        </div>
      </aside>

      {/* Celular: barra fixa com o valor e o botão da etapa. Some com o teclado aberto (no iPhone ela subia por cima do campo)
          e quando o botão da própria etapa já está na tela. */}
      {hydrated && lines.length > 0 && (
        <div
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] transition-transform lg:hidden",
            (mainButtonVisible || typing) && "pointer-events-none translate-y-full",
          )}
          aria-hidden={mainButtonVisible || typing}
        >
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 leading-tight whitespace-nowrap">
              <strong className="block text-[17px]">{priceNow}</strong>
              {p.hasPix && <span className="block text-[13px] font-semibold text-emerald-800">no Pix</span>}
            </p>
            {step === 3 ? (
              <button type="submit" tabIndex={mainButtonVisible || typing ? -1 : 0} disabled={submitting || !hydrated || !lines.length} className="font-wide h-12 shrink-0 bg-btn px-4 text-[12px] font-bold tracking-[0.1em] text-btn-ink uppercase disabled:opacity-50">
                {submitting ? "Abrindo…" : "Ir para o pagamento"}
              </button>
            ) : (
              <button type="button" tabIndex={mainButtonVisible || typing ? -1 : 0} onClick={() => continueFrom(step)} className="font-wide h-12 shrink-0 bg-btn px-6 text-[12px] font-bold tracking-[0.1em] text-btn-ink uppercase">
                Continuar
              </button>
            )}
          </div>
        </div>
      )}
    </form>
  );
}
