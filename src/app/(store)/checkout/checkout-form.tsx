"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cartSubtotal, promoLines, useCart } from "@/components/store/cart-store";
import { priceLines, type PricingConfig } from "@/components/store/pricing";
import { BundleProgress } from "@/components/store/promo-bar";
import { GiftNote } from "@/components/store/gift-note";
import { setServerNow, usePricing, usePromo } from "@/components/store/promo-client";
import { readUtm, track, trackInterest } from "@/components/store/tracking";
import { PixHighlight, TrustSeals } from "@/components/store/trust-seals";
import { useOnReturn } from "@/components/store/use-on-return";
import { stepOfField, stepsFromForm, type CheckoutStepKey } from "@/lib/checkout-steps.mjs";
import { cn, daysText, formatBRL, formatCep, formatCpf, formatPhone, isValidCpf, onlyDigits, whatsappHref } from "@/lib/format";
import { bundleMissing, quoteCart, type GiftOption, type QuoteCoupon } from "@/lib/promo";
import { safeLocal } from "@/lib/safe-storage";
import { AJUSTES_NO_AR, foiPagar, guardarPedido, paginaDaVolta, paginaDoAviso, pedidoGuardado, voltouDoPagamento } from "@/lib/volta-do-pagamento";
import { STEP1_FIELDS, showContactFields } from "@/lib/checkout-fields";
import { checkCouponAction, createOrderAction, startPaymentAction, type CheckoutResult, type StartPaymentResult } from "../actions";
import { RecessNote } from "@/components/store/recess-note";
import { SaleNote } from "@/components/store/sale-note";
import { PressaNoCheckout } from "@/components/store/pressa-avisos";
import { acertarPressa, congelarPressa, firmarPressa, usePressa, usePressaAberta } from "@/components/store/pressa-client";
import { contaNaPressa, PRESSA } from "@/lib/pressa";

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
 * O checkout tem 2 etapas curtas, uma de cada vez: 1. Seus dados, 2. Entrega e pagamento. "Continuar" só avança com
 * a etapa toda certa (o CPF não tem como ser pulado) e o erro aparece no próprio campo. Etapa pronta vira um resumo com
 * "Alterar". Tudo continua numa página só: o preenchimento automático do celular e o "Voltar" do navegador seguem iguais.
 *
 * Com o Pix na loja (Mercado Pago), a pessoa escolhe Pix ou cartão aqui: o Pix abre o código na página do pedido e o cartão
 * segue na InfinitePay. Sem ele, o botão leva à InfinitePay, que oferece os dois.
 */
type Step = 1 | 2;
const STEP_FIELDS = {
  1: STEP1_FIELDS,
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

const FIELD_ORDER = ["document", "email", "name", "phone", "cep", "street", "number", "complement", "neighborhood", "city", "state"] as const;

/** Sem resposta do servidor por tanto tempo: o aviso "está demorando" aparece. */
const SLOW_AFTER_MS = 8_000;
/** Sem resposta por tanto tempo: a tela libera o "Tentar de novo" (se a resposta chegar depois, ela ainda vale). */
const GIVE_UP_AFTER_MS = 30_000;
/** Mandou para a página de pagamento e ela não abriu nesse tempo: solta o botão em vez de deixar a tela presa. */
const LEAVE_TIMEOUT_MS = 20_000;
/** O código Pix não saiu: tempo para ler o aviso antes de abrir a InfinitePay no lugar. */
const DETOUR_MS = 2_200;

/** Falha no envio do pedido que não é de um campo: o que mostrar e se o "Tentar de novo" adianta. */
type Failure = { kind: "offline" | "slow" | "changed" | "link" | "server" | "other"; message: string; retry: boolean; contact?: boolean };

const FAILURE_TEXT = {
  offline: "Sem conexão agora. Seus dados continuam aqui: toque em “Tentar de novo” quando a internet voltar.",
  slow: "O pagamento está demorando para abrir. Seus dados continuam aqui: toque em “Tentar de novo”.",
  changed: "Os valores do seu pedido mudaram (promoção ou preço). O novo total já está na tela: confira e toque em “Tentar de novo”.",
  link: "Não conseguimos abrir o pagamento agora. Seu pedido e seus dados estão salvos: toque em “Tentar de novo”.",
  linkAgain: "O pagamento ainda não abriu. Seu pedido está guardado: chame a gente no WhatsApp que a gente resolve com você agora.",
  detour: "O código Pix não saiu agora. Estamos abrindo o pagamento pela InfinitePay, com o mesmo desconto.",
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
  // Falha do link de pagamento: o contato aparece na segunda falha (a primeira oferece só "Tentar de novo").
  const showWhatsApp = Boolean(waHref) && !neutral && (failure.kind !== "link" || Boolean(failure.contact));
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

/** Campo que abre o teclado do celular (a escolha entre Pix e cartão não abre). */
const isField = (el: EventTarget | null) => (el instanceof HTMLInputElement && el.type !== "radio") || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;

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

/** Uma forma de pagamento: o cartão inteiro é o botão, com o valor dela à direita. */
function PayOption({
  value,
  checked,
  onSelect,
  title,
  tag,
  detail,
  cents,
}: {
  value: "pix" | "card";
  checked: boolean;
  onSelect: () => void;
  title: React.ReactNode;
  tag?: string;
  detail: string;
  cents: number;
}) {
  return (
    <label
      className={cn(
        "flex min-h-[68px] cursor-pointer items-center gap-3 border-2 px-3 py-2.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-black sm:px-4",
        checked ? "border-neutral-900 bg-neutral-50" : "border-neutral-300 bg-white",
      )}
    >
      <input type="radio" name="pagamento" value={value} checked={checked} onChange={onSelect} className="h-5 w-5 shrink-0 accent-black outline-none" />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[16px] font-bold">
          {title}
          {tag && <span className="bg-emerald-700 px-1.5 py-0.5 text-[12px] leading-tight font-bold whitespace-nowrap text-white">{tag}</span>}
        </span>
        <span className="block text-[14px] text-neutral-700">{detail}</span>
      </span>
      <strong className={cn("text-[18px] whitespace-nowrap tabular-nums", !checked && "font-semibold text-neutral-700")}>{formatBRL(cents)}</strong>
    </label>
  );
}

export function CheckoutForm({
  pricing: basePricing,
  testMode,
  whatsapp,
  delivery,
  giftOptions = [],
}: {
  pricing: PricingConfig;
  testMode: boolean;
  /** WhatsApp da loja (Configurações → Empresa); vazio = sem o link de ajuda. */
  whatsapp: string;
  /** Prazo sem CEP ("10 a 15"), das Configurações → Vendas e frete; null = não mostra. */
  delivery: string | null;
  /** Teto do prazo em dias úteis (Configurações): sem uso aqui desde 19/12 (o checkout mostra "chega em até N dias úteis"). */
  deliveryDaysMax?: number;
  /** Ecobags que podem ir de brinde (cartão "Seu brinde"); a escolha vai no pedido. */
  giftOptions?: GiftOption[];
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
  /** Pix ou cartão, com o Pix na loja. O Pix vem marcado: é o mais barato para a pessoa e aprova na hora. */
  const [method, setMethod] = useState<"pix" | "card">("pix");
  /** O código Pix não saiu: aviso enquanto a InfinitePay abre no lugar. */
  const [detour, setDetour] = useState(false);
  const failureRef = useRef<HTMLDivElement>(null);
  /** Número da tentativa de envio: uma resposta atrasada de uma tentativa antiga não pisa na mais nova. */
  const attemptRef = useRef(0);
  const inFlight = useRef(false);
  const leaveTimer = useRef(0);
  const loaded = useRef(false);

  const subtotal = cartSubtotal(lines);
  // Mesmo cálculo do servidor: regra da fase, Leve 2 ou progressivo (cupom não acumula, vale o maior desconto), e Pix
  // só sobre os produtos.
  const pressa = usePressa();
  const pressaAberta = usePressaAberta();
  const q = quoteCart({ lines: promoLines(lines), promo, coupon, pixPercent: pricing.pixDiscountPercent, pressaUnitCents: pressa?.unitCents });
  const shipping = q.freeShippingCoupon ? 0 : (quote?.priceCents ?? 0);
  const total = Math.max(0, q.itemsCents + shipping);
  const pixTotal = q.pixItemsCents + shipping;
  const p = priceLines(total, pricing);
  const pixInStore = pricing.pixInStore && !testMode;
  // Frete grátis já conhecido antes do CEP (limite do painel ou cupom): o cliente não fica na dúvida até o fim.
  const freeShipping =
    Boolean(coupon?.freeShipping) || (pricing.freeShippingThresholdCents > 0 && subtotal >= pricing.freeShippingThresholdCents) || (quote != null && shipping === 0);
  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  // Desconto com pressa: aqui ele já está congelado (o toque em "Finalizar compra"). Quem chega direto, por um link de e-mail,
  // congela ao abrir a página; para os outros, é só a conferência com o servidor.
  const temCamiseta = lines.some(contaNaPressa);
  const congelou = useRef(false);
  useEffect(() => {
    if (!hydrated || !temCamiseta || congelou.current || (!pressaAberta && !pressa?.unitCents)) return;
    congelou.current = true;
    congelarPressa();
  }, [hydrated, temCamiseta, pressaAberta, pressa]);
  /** Botão principal da etapa aberta ("Continuar" ou "Ir para o pagamento"): com ele na tela, a barra fixa some. */
  const mainButtonRef = useRef<HTMLButtonElement>(null);
  const [mainButtonVisible, setMainButtonVisible] = useState(false);
  const viewedCheckout = useRef(false);
  /**
   * Pedido já criado nesta tela e tudo o que ele levou. Tocar em pagar de novo sem mudar nada (a pessoa voltou do pagamento,
   * trocou Pix por cartão ou o link falhou) paga esse mesmo pedido, em vez de criar outro. Só na memória: tem o CPF.
   */
  const made = useRef<{ sig: string; token: string } | null>(null);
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

  const cepDigits = onlyDigits(form.cep);
  const lookupHere = cepLookup?.cep === cepDigits ? cepLookup : null;
  /** CEP completo e já procurado: aparecem o endereço, o prazo e, logo abaixo, o pagamento. */
  const showAddress = cepDigits.length === 8 && lookupHere != null && lookupHere.status !== "loading";

  // Celular: barra fixa com o preço e o botão da etapa, que some quando o botão da própria etapa aparece.
  useEffect(() => {
    const el = mainButtonRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setMainButtonVisible(e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, [hydrated, lines.length, step, showAddress]);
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

  /** Destrava o botão de pagar, sem cancelar a tentativa (uma resposta atrasada ainda vale). */
  const release = useCallback(() => {
    window.clearTimeout(leaveTimer.current);
    inFlight.current = false;
    submitted.current = false;
    setSubmitting(false);
    setSlowNotice(false);
    setDetour(false);
  }, []);

  // Quem volta do pagamento encontra o botão pronto para tocar de novo, e não preso em "Abrindo pagamento…".
  const onReturn = useCallback(() => {
    attemptRef.current++;
    release();
  }, [release]);
  useOnReturn(onReturn);

  // Voltou da página de pagamento sem pagar: em vez do checkout de novo, a página do pedido que já existe, com o Pix a um toque.
  // Vale para a página recarregada (roda ao montar) e para a que o navegador guardou como estava (iPhone: "pageshow" com persisted).
  const [abrindoPedido, setAbrindoPedido] = useState(false);
  useLayoutEffect(() => {
    const ir = () => {
      const token = voltouDoPagamento();
      if (!token) return;
      setAbrindoPedido(true);
      if (AJUSTES_NO_AR) router.push(paginaDaVolta(token)); // push: o "Voltar" de lá cai aqui, no checkout, e não na página da peça
      else router.replace(paginaDaVolta(token));
    };
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) ir();
    };
    ir();
    window.addEventListener("pageshow", onShow);
    return () => {
      window.removeEventListener("pageshow", onShow);
      setAbrindoPedido(false); // o Next guarda esta tela escondida: ao voltar a ela, é o checkout normal
    };
  }, [router]);

  // Já há um pedido com estas mesmas peças: um toque volta a ele, sem digitar nada de novo.
  const [guardado, setGuardado] = useState<string | null>(null);
  useEffect(() => {
    setGuardado(hydrated ? pedidoGuardado(lines) : null);
  }, [hydrated, lines]);
  // Pelo "Voltar", o navegador abre a página no ponto em que a pessoa estava, lá no meio: o aviso fica no topo, então a tela vai até ele.
  useEffect(() => {
    if (!pedidoGuardado(useCart.getState().lines)) return;
    const id = window.setTimeout(() => window.scrollTo(0, 0), 60);
    return () => window.clearTimeout(id);
  }, []);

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
      // CPF certo e e-mail ainda vazio: o cursor já vai para o e-mail, que acabou de aparecer logo abaixo
      if (isValidCpf(v) && !form.email.trim()) window.setTimeout(() => document.getElementById("email")?.focus(), 0);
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
      if (r.ok) setCoupon({ code: r.code, label: r.label, discountCents: r.discountCents, freeShipping: r.freeShipping, stack: "stack" in r ? r.stack : undefined });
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
      setCoupon({ code: r.code, label: r.label, discountCents: r.discountCents, freeShipping: r.freeShipping, stack: "stack" in r ? r.stack : undefined });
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

  /** "Continuar" da etapa 1: só passa com os dados todos certos; senão marca os campos com problema e leva ao primeiro. */
  function continueToDelivery() {
    const errs = stepErrors(form, 1);
    if (errs.length) {
      setErrors((er) => ({ ...er, ...Object.fromEntries(errs) }));
      showField(errs[0][0]);
      return;
    }
    saveLead();
    flushSync(() => setStep(2));
    // O cursor vai direto para o CEP (é a única coisa a digitar ali).
    if (!form.cep) goToField("cep");
    else goToStep(2);
  }

  /** "Alterar" numa etapa pronta: abre de novo essa etapa. */
  function showStep(s: 1 | 2) {
    flushSync(() => setStep(s));
    goToStep(s);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Etapa 1: vale como "Continuar". Etapa 2 (Entrega): o botão leva direto ao pagamento.
    // Enter num campo nunca chega aqui (onFormKeyDown só passa para o próximo campo).
    if (step === 1) continueToDelivery();
    else void send();
  }

  /** Mostra uma falha que não é de campo, perto do botão (o efeito abaixo rola até ela). */
  function showFailure(kind: Failure["kind"], message: string, retry: boolean, contact = false) {
    setFailure({ kind, message, retry, contact });
  }

  /** Começa uma tentativa de pagar: trava o botão e, sem resposta por muito tempo, libera o "Tentar de novo". */
  function begin() {
    const attempt = ++attemptRef.current;
    inFlight.current = true;
    submitted.current = true; // enviou: a saída da página (ida para o pagamento) não grava lead
    setSubmitting(true);
    setSlowNotice(false);
    setFailure(null);
    setErrors({});
    // A resposta que chegar depois da espera ainda vale, a não ser que a pessoa já tenha começado outra tentativa.
    const stale = () => attemptRef.current !== attempt;
    const giveUp = window.setTimeout(() => {
      if (stale()) return;
      release();
      showFailure("slow", FAILURE_TEXT.slow, true);
    }, GIVE_UP_AFTER_MS);
    return { stale, answered: () => window.clearTimeout(giveUp) };
  }

  /** Vai para o pagamento: a InfinitePay ou a página do pedido, com o código Pix. O botão fica travado até a tela trocar. */
  function leave(to: { url: string; external: boolean; pixFailed?: boolean }, token: string, stale: () => boolean) {
    setFailure(null);
    setSubmitting(true); // nada de segundo toque (vale também para a resposta que chegou depois da espera)
    if (to.external) foiPagar(token);
    if (!to.external) router.push(to.url);
    else if (to.pixFailed) {
      setDetour(true);
      window.setTimeout(() => {
        if (!stale()) window.location.href = to.url;
      }, DETOUR_MS);
    } else window.location.href = to.url;
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => {
      release();
      showFailure("slow", FAILURE_TEXT.slow, true);
    }, LEAVE_TIMEOUT_MS);
  }

  /** Paga o pedido que já existe, sem criar outro. Falhou de novo: a mensagem passa a oferecer o WhatsApp. */
  async function payAgain(token: string) {
    const { stale, answered } = begin();
    let r: StartPaymentResult;
    try {
      r = await startPaymentAction(token, method);
    } catch {
      r = { ok: false, error: FAILURE_TEXT.linkAgain };
    }
    answered();
    if (stale()) return;
    if (r.ok) return leave(r, token, stale);
    if (r.paid) return leave({ url: `/pedido/${token}`, external: false }, token, stale);
    release();
    if (r.gone) {
      made.current = null; // o pedido foi cancelado: este toque cria outro
      void send();
    } else showFailure("link", FAILURE_TEXT.linkAgain, true, true);
  }

  /** Cria o pedido e leva ao pagamento. Também é o "Tentar de novo": roda de novo do começo, com os valores da tela. */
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
    const order = {
      ...form,
      couponCode: coupon?.code ?? "",
      giftVariantId: useCart.getState().giftVariantId,
      items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
      // o que está na tela: o servidor confere antes de criar o pedido e a cobrança
      expected: { itemsCents: q.itemsCents, pixPercent: pricing.pixDiscountPercent, shippingCents: quote ? shipping : null },
    };
    const sig = JSON.stringify(order);
    if (made.current?.sig === sig) return payAgain(made.current.token);

    const { stale, answered } = begin();
    // Clique em pagar: AddPaymentInfo na Meta e "checkout" (enviou) no banco. O InitiateCheckout já saiu ao abrir a página.
    track("AddPaymentInfo", {
      value: total,
      contentIds: lines.map((l) => l.slug),
      contentType: "product_group",
      items: lines.map((l) => ({ productId: l.productId, variantId: l.variantId })),
    });
    let res: CheckoutResult;
    try {
      const pressaChave = await firmarPressa();
      res = await createOrderAction({ ...order, pressaChave, utm: readUtm(), payment: pixInStore ? method : undefined, anterior: safeLocal.getItem("loja-ultimo-pedido") ?? undefined });
    } catch (err) {
      answered();
      if (stale()) return;
      release();
      // sem rede o navegador lança TypeError ("Failed to fetch", "Load failed"); outro erro é do servidor
      const offline = !navigator.onLine || err instanceof TypeError;
      if (offline) showFailure("offline", FAILURE_TEXT.offline, true);
      else showFailure("server", FAILURE_TEXT.link, true);
      return;
    }
    answered();
    // O pedido existe (mesmo que o link tenha falhado): o próximo toque, sem mudar nada, paga ele.
    if (res.token) {
      made.current = { sig, token: res.token };
      guardarPedido(res.token, lines);
    }
    if (stale()) return; // veio atrasada e a pessoa já tentou de novo: vale a tentativa mais nova

    if (res.ok) {
      safeLocal.setItem("loja-ultimo-pedido", res.token);
      // pedido criado: a próxima compra começa um lead novo
      safeLocal.removeItem("loja-lead");
      return leave({ url: res.redirectUrl, external: res.external, pixFailed: res.pixFailed }, res.token, stale);
    }

    release();
    if (res.refresh) {
      // a promoção virou ou um preço mudou: acerta o relógio e os preços; o resumo se recalcula sozinho
      setServerNow(res.refresh.serverNow);
      useCart.getState().reprice(res.refresh.prices);
      acertarPressa(res.refresh.pressa, res.refresh.pressaNow, res.pressaUsada);
      if (cepDigits.length === 8) void fetchQuote(cepDigits);
    }
    // Erro de campo: abre a etapa do campo e leva a tela até ele (o aviso fica embaixo do próprio campo).
    const fieldErrors = res.fieldErrors;
    const firstKey = FIELD_ORDER.find((k) => fieldErrors?.[k]);
    if (firstKey) {
      setErrors(fieldErrors ?? {});
      showField(firstKey);
      return;
    }
    if (fieldErrors?.couponCode) {
      setCouponOpen(true);
      setCouponError(fieldErrors.couponCode);
    }
    // Erro geral: o aviso aparece em cima do botão, onde a pessoa está olhando, com "Tentar de novo" quando adianta.
    if (res.refresh) showFailure("changed", res.pressaUsada ? res.error : FAILURE_TEXT.changed, true);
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
  // E-mail, nome e celular aparecem com o CPF válido, ou se já têm algo (dados guardados no aparelho, erro a mostrar).
  const showContact = showContactFields(form, errors, isValidCpf);
  // A Entrega é a última etapa (o botão dela já leva ao pagamento): só fica "pronta" a etapa 1.
  const stateOf = (s: 1 | 2): "open" | "done" | "next" => (step === s ? "open" : s === 1 && step1Ready ? "done" : "next");
  /** Campo de endereço que veio do CEP e fica no cartão (sem "Alterar"); o que não veio vira campo para digitar. */
  const inCard = (k: keyof CepAddress) => !editAddress && lookupHere?.status === "found" && Boolean(lookupHere.filled[k]) && Boolean(form[k].trim());
  const deliveryLine = quote?.days
      ? `chega em até ${daysText(quote.days)}`
      : delivery
        ? `chega em ${delivery}`
        : "";
  const shippingLabel = quote ? (shipping === 0 ? "Frete grátis" : `Frete ${formatBRL(shipping)}`) : freeShipping ? "Frete grátis" : "";
  // "em até 3x de R$ 39,97 sem juros" (só quando há parcelas; com 1x o valor do cartão já basta)
  const cardInstallments = p.installments > 1 ? `em até ${p.installments}x de ${formatBRL(Math.ceil(total / p.installments))} sem juros` : "";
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
    if (e.key !== "Enter" || e.nativeEvent.isComposing || !(el instanceof HTMLInputElement)) return;
    if (el.type === "radio") return e.preventDefault(); // escolher Pix ou cartão pelo teclado não é tocar em pagar
    if (!el.classList.contains("field")) return;
    e.preventDefault();
    const fields = [...(el.closest("section")?.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".field") ?? [])].filter((f) => !f.disabled);
    const next = el.id === "document" ? undefined : fields[fields.indexOf(el) + 1];
    if (next) next.focus();
    else el.blur();
  }

  const primaryButton = "font-wide flex h-14 w-full items-center justify-center bg-btn text-sm font-bold tracking-[0.18em] text-btn-ink uppercase transition hover:opacity-90 disabled:opacity-50";
  // Preço à vista na tela: o da forma escolhida (Pix na loja) ou o do Pix, que a InfinitePay também cobra com desconto.
  const inPix = pixInStore ? method === "pix" : p.hasPix;
  const priceNow = formatBRL(inPix ? pixTotal : total);
  const priceNote = inPix ? "no Pix" : pixInStore ? "no cartão" : "";
  const payShort = !pixInStore ? "Ir para o pagamento" : method === "pix" ? "Pagar com Pix" : "Pagar com cartão";
  const busyLabel = pixInStore && method === "pix" && !detour ? "Gerando o código Pix…" : "Abrindo pagamento…";
  // Barra fixa: a outra forma de pagar fica à vista numa linha pequena (pedido do dono, 02/01: a barra só falava em Pix, e quem não
  // rolasse até o fim não sabia do cartão). Com o Pix na loja, o toque troca a escolha ali mesmo.
  const noCartao = p.installments > 1 ? `${p.installments}x de ${formatBRL(Math.ceil(total / p.installments))} sem juros` : formatBRL(total);
  const outraForma = inPix
    ? { antes: "ou no cartão:", valor: noCartao }
    : { antes: "ou no Pix:", valor: `${formatBRL(pixTotal)}${p.hasPix ? `, com ${pricing.pixDiscountPercent}% OFF` : ""}` };
  const addressReady = STEP_FIELDS[2].every((k) => !localErrors[k]);
  /** O botão da própria etapa está à vista, ou o teclado está aberto: a barra fixa sai do caminho. */
  const hideBar = (mainButtonVisible && (step === 1 || showAddress)) || typing;

  if (abrindoPedido)
    return (
      <p role="status" className="px-4 py-16 text-center text-[16px] text-neutral-700">
        Abrindo seu pedido…
      </p>
    );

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
        {hydrated && pressa && <PressaNoCheckout v={pressa} cents={q.pressaCents} className="-mx-4 -mt-5 lg:mx-0 lg:mt-0" />}
        <h1 className="font-wide text-lg font-extrabold tracking-[0.1em] uppercase lg:text-2xl">Finalizar compra</h1>
        {guardado && (
          <div role="status" className="flex items-center justify-between gap-4 border-2 border-neutral-900 bg-neutral-50 px-4 py-2">
            <p className="text-[15px] leading-snug">
              <strong>Seu pedido está guardado.</strong> Não precisa fazer outro.
            </p>
            <Link href={paginaDoAviso(guardado)} className="inline-flex min-h-11 shrink-0 items-center text-[15px] font-semibold underline underline-offset-4">
              Abrir o pedido
            </Link>
          </div>
        )}

        {/* Resumo do pedido no celular: fechado, com o valor no Pix; abre para ver as peças e o desconto progressivo. */}
        {hydrated && lines.length > 0 && (
          <details className="border border-neutral-200 lg:hidden">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
              <span className="text-[15px]">
                Seu pedido · {itemCount} {itemCount === 1 ? "peça" : "peças"} <span className="text-[14px] text-neutral-600 underline underline-offset-2">ver</span>
              </span>
              <span className="text-right leading-tight">
                <strong className="text-[17px]">{priceNow}</strong>
                {priceNote && <span className={cn("block text-[13px]", inPix ? "text-emerald-800" : "text-neutral-600")}>{priceNote}</span>}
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
                    <SaleNote slug={l.slug} className="text-[12px]" />
                  </span>
                  <span>{formatBRL(l.unitPriceCents * l.quantity)}</span>
                </li>
              ))}
              {q.pressaCents > 0 && (
                <li className="flex justify-between gap-3 py-2.5 text-[15px] font-semibold text-brand">
                  <span>{PRESSA.label}</span>
                  <span className="whitespace-nowrap">− {formatBRL(q.pressaCents)}</span>
                </li>
              )}
            </ul>
            {promo?.bundle && (
              <div className="border-t px-4 py-3">
                <BundleProgress label={promo.label} rule={promo.bundle} bundle={q.bundle} />
              </div>
            )}
          </details>
        )}
        {/* Celular: o brinde fica à vista (fora do resumo recolhido), com a escolha da ecobag */}
        <GiftNote lines={lines} options={giftOptions} className="lg:hidden" />

        {/* ── Etapa 1: seus dados ─────────────────────────────────────────────── */}
        <section id="etapa-1" aria-label="1. Seus dados" className="scroll-mt-4 border-t border-neutral-200 pt-4">
          <StepTitle n={1} title="Seus dados" state={stateOf(1)} onEdit={() => showStep(1)} />
          {step === 1 ? (
            <div className="mt-4 space-y-4">
              {/* CPF primeiro e em destaque (pedido do dono, 18/12): é o dado que mais trava, então vem antes, com o porquê.
                  Sem código padrão de preenchimento automático: "off" evita que o navegador ponha ali o telefone (e que o CPF
                  fique no histórico do aparelho). Com o CPF completo e válido, e-mail, nome e celular aparecem logo abaixo
                  (e o preenchimento automático do celular age neles ao tocar no e-mail). */}
              <div className="border-2 border-neutral-900 p-3">
                {input(
                  "document",
                  "CPF",
                  { inputMode: "numeric", autoComplete: "off", enterKeyHint: "next", required: true, placeholder: "000.000.000-00", maxLength: 14 },
                  { hint: "Para a nota fiscal e o envio." },
                )}
              </div>
              {showContact && (
              <>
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
              {input("phone", "Celular com WhatsApp", { type: "tel", autoComplete: "tel", inputMode: "tel", required: true, placeholder: "(11) 99999-9999" }, { hint: pixInStore ? "Para o aviso da entrega." : "Para o código do Pix e o aviso da entrega." })}
              </>
              )}
              <button ref={mainButtonRef} type="button" onClick={continueToDelivery} className={primaryButton}>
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
              {cepDigits.length !== 8 && freeShipping && (
                <p className="text-[15px] text-neutral-700">
                  <strong>Frete grátis para todo o Brasil</strong>
                  {delivery ? `, chega em ${delivery}` : ""}.
                </p>
              )}
              {showAddress && (
                <>
                  {/* Entrega em um aviso só: frete, prazo e, na pausa de fim de ano, de quando ele conta. */}
                  {quoteState.loading ? (
                    <p className="text-[15px] text-neutral-600">Calculando o frete…</p>
                  ) : quoteState.error ? (
                    <p className="text-[15px] text-red-700">{quoteState.error}</p>
                  ) : quote ? (
                    <div className="flex items-start gap-2 border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-[15px] leading-snug text-emerald-900 sm:px-4">
                      <span className="mt-0.5 text-emerald-700">{check}</span>
                      <div>
                        <p>
                          <strong>{shippingLabel}</strong>
                          {deliveryLine && <> · {deliveryLine}</>}
                        </p>
                        <RecessNote short className="text-[13px] text-emerald-900!" />
                      </div>
                    </div>
                  ) : null}

                  {/* Pagamento junto com a entrega, com o botão logo abaixo: a escolha, o valor e mais nada no caminho. */}
                  <div className="border-t border-neutral-200 pt-4">
                    {pixInStore ? (
                      <fieldset>
                        <legend className="font-wide text-[15px] font-bold tracking-[0.12em] uppercase">Como você quer pagar?</legend>
                        {q.bundleCents > 0 && promo?.bundle && (
                          <p className="mt-1 text-[14px] text-neutral-700">
                            Valores já com {q.bundle.percent}% OFF do {promo.label}.
                          </p>
                        )}
                        <div className="mt-3 space-y-2">
                          <PayOption
                            value="pix"
                            checked={method === "pix"}
                            onSelect={() => setMethod("pix")}
                            title="Pix"
                            tag={p.hasPix ? `${pricing.pixDiscountPercent}% OFF` : undefined}
                            detail="Aprovação na hora"
                            cents={pixTotal}
                          />
                          <PayOption
                            value="card"
                            checked={method === "card"}
                            onSelect={() => setMethod("card")}
                            title={
                              <span className="flex items-center gap-1.5">
                                Cartão ou
                                {/* Marca oficial do Apple Pay (developer.apple.com/apple-pay/marketing), sem alterar: quem usa reconhece de longe. */}
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src="/pagamentos/apple-pay-mark.svg" alt="Apple Pay" width={36} height={23} className="h-[21px] w-auto" />
                              </span>
                            }
                            detail={p.installments > 1 ? `${p.installments}x de ${formatBRL(Math.ceil(total / p.installments))} sem juros` : "À vista"}
                            cents={total}
                          />
                        </div>
                      </fieldset>
                    ) : (
                      <>
                        {p.hasPix ? (
                          <div className="flex items-baseline justify-between gap-3 border-2 border-emerald-600 bg-emerald-50 px-4 py-3 text-emerald-950">
                            <span className="text-[15px] font-semibold">
                              Total no Pix
                              <span className="block text-[13px] font-normal">{pricing.pixDiscountPercent}% OFF no Pix</span>
                            </span>
                            <span className="text-[26px] leading-tight font-extrabold tabular-nums">{formatBRL(pixTotal)}</span>
                          </div>
                        ) : (
                          <div className="flex items-baseline justify-between">
                            <span className="text-[17px] font-bold">Total</span>
                            <span className="text-[24px] font-extrabold tabular-nums">{formatBRL(total)}</span>
                          </div>
                        )}
                        <p className="mt-2 text-[15px] text-neutral-700">
                          {p.hasPix ? <>ou {formatBRL(total)} no cartão ou Apple Pay</> : "No cartão ou Apple Pay"}
                          {cardInstallments && <>, {cardInstallments}</>}
                          {q.bundleCents > 0 && promo?.bundle && <> · já com {q.bundle.percent}% OFF do {promo.label}</>}
                        </p>
                      </>
                    )}

                    {testMode && (
                      <p className="mt-3 border border-amber-300 bg-amber-50 p-2 text-[14px] text-amber-900">
                        Modo de teste: a InfinitePay ainda não está configurada. O pagamento será simulado.
                      </p>
                    )}
                    {detour && (
                      <p role="status" className="mt-4 border-l-4 border-sky-700 bg-sky-50 px-3 py-3 text-[15px] leading-snug text-sky-950">
                        {FAILURE_TEXT.detour}
                      </p>
                    )}
                    {failure && <SubmitFailure ref={failureRef} failure={failure} waHref={waHref} busy={submitting} onRetry={() => void send()} />}
                    {!pixInStore && !testMode && (
                      <p className="mt-3 text-[15px] leading-snug text-neutral-700">
                        Você paga na página segura da InfinitePay.{p.hasPix && " No Pix, ela manda um código no seu WhatsApp para confirmar."}
                      </p>
                    )}
                    <button
                      ref={mainButtonRef}
                      type="submit"
                      disabled={submitting || !hydrated || !lines.length}
                      className={cn(primaryButton, "mt-4", pixInStore && "px-2 text-[14px]! tracking-[0.08em]!")}
                    >
                      {submitting ? busyLabel : pixInStore ? `${payShort} · ${priceNow}` : payShort}
                    </button>
                    {submitting && slowNotice && (
                      <p role="status" className="mt-2 text-center text-[15px] font-medium text-neutral-800">
                        Está demorando um pouco mais. Aguarde só mais um instante.
                      </p>
                    )}
                    {pixInStore && !(submitting && slowNotice) && (
                      <p className="mt-2 text-center text-[14px] text-neutral-600">
                        {method === "pix" ? "O código aparece na próxima tela, para colar no app do seu banco." : "Abre a página segura da InfinitePay."}
                      </p>
                    )}

                    {/* Cupom recolhido e depois do botão: campo sempre aberto convida a sair para procurar código. */}
                    <div className="mt-2">
                      {coupon ? (
                        <div className="mt-3">
                          <div className="flex items-center justify-between border border-emerald-300 bg-emerald-50 px-3 py-2 text-[15px]">
                            <span>
                              Cupom <strong>{coupon.code}</strong> {q.couponDropped ? "guardado" : "aplicado"}
                            </span>
                            <button type="button" onClick={() => setCoupon(null)} className="h-11 px-1 text-[15px] underline">
                              Remover
                            </button>
                          </div>
                          {q.stackLimit && (
                            <p className="mt-1.5 text-[14px] text-neutral-600">
                              O cupom {coupon.code} vale para até 2 camisetas. Com 3 ou mais você já tem a faixa da promoção e a ecobag.
                            </p>
                          )}
                          {q.pressaCents > 0 && q.couponDropped && (
                            <p className="mt-1.5 text-[14px] text-neutral-600">O cupom não soma com o {PRESSA.label}: vale o maior, e o seu já é ele.</p>
                          )}
                          {promo && q.pressaCents === 0 && q.couponDropped && (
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
                        <div className="mt-3">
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
                        <button type="button" onClick={() => setCouponOpen(true)} className="mx-auto block h-11 text-[15px] underline underline-offset-4">
                          Tem cupom de desconto?
                        </button>
                      )}
                    </div>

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
                      . Quem compra entra no{" "}
                      <Link href="/p/politica-de-privacidade" className="underline">
                        clube LENTO
                      </Link>{" "}
                      e recebe novidades por e-mail. Dá para sair quando quiser.
                    </p>
                  </div>
                </>
              )}
            </div>
          ) : null}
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
                  <SaleNote slug={l.slug} className="mt-0.5 text-[11px]" />
                </div>
                <p className="text-sm font-medium">{formatBRL(l.unitPriceCents * l.quantity)}</p>
              </li>
            ))}
          </ul>
          <GiftNote lines={lines} options={giftOptions} className="border-t py-3" />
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
            {q.pressaCents > 0 && (
              <div className="flex justify-between font-semibold text-brand">
                <dt>{PRESSA.label}</dt>
                <dd>− {formatBRL(q.pressaCents)}</dd>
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
          {p.hasPix && <PixHighlight pixCents={pixTotal} savingsCents={Math.max(0, total + q.pressaCents - pixTotal)} percent={pricing.pixDiscountPercent} className="mt-4" />}
          {quote?.days && cepDigits.length === 8 && <p className="mt-3 text-center text-[13px] font-semibold">Chega em até {daysText(quote.days)}</p>}
        </div>
      </aside>

      {/* Celular: barra fixa com o valor e o botão da etapa. Some com o teclado aberto (no iPhone ela subia por cima do campo)
          e quando o botão da própria etapa já está na tela. */}
      {hydrated && lines.length > 0 && (
        <div
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] transition-transform lg:hidden",
            hideBar && "pointer-events-none translate-y-full",
          )}
          aria-hidden={hideBar}
        >
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 leading-tight whitespace-nowrap">
              <strong className="block text-[17px]">{priceNow}</strong>
              {priceNote && <span className={cn("block text-[13px] font-semibold", inPix ? "text-emerald-800" : "text-neutral-600")}>{priceNote}</span>}
            </p>
            {step === 2 ? (
              <button type="submit" tabIndex={hideBar ? -1 : 0} disabled={submitting || !hydrated || !lines.length} className="font-wide h-12 shrink-0 bg-btn px-4 text-[12px] font-bold tracking-[0.1em] text-btn-ink uppercase disabled:opacity-50">
                {submitting ? "Abrindo…" : addressReady ? payShort : "Continuar"}
              </button>
            ) : (
              <button type="button" tabIndex={hideBar ? -1 : 0} onClick={continueToDelivery} className="font-wide h-12 shrink-0 bg-btn px-6 text-[12px] font-bold tracking-[0.1em] text-btn-ink uppercase">
                Continuar
              </button>
            )}
          </div>
          {!AJUSTES_NO_AR ? null : pixInStore ? (
            <button
              type="button"
              tabIndex={hideBar ? -1 : 0}
              disabled={submitting}
              onClick={() => setMethod(method === "pix" ? "card" : "pix")}
              className="mt-1 -mb-1 flex min-h-9 w-full items-center justify-center gap-1 text-[14px] text-neutral-700"
            >
              {outraForma.antes} <span className="font-semibold text-black underline underline-offset-4">{outraForma.valor}</span>
            </button>
          ) : (
            p.hasPix && (
              <p className="mt-2 text-center text-[14px] text-neutral-700">
                {outraForma.antes} <span className="font-semibold text-black">{outraForma.valor}</span>
              </p>
            )
          )}
        </div>
      )}
    </form>
  );
}
