"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/components/store/cart-store";
import { ProductBadges } from "@/components/store/product-card";
import { ProductImage } from "@/components/store/product-image";
import { ZoomGallery } from "@/components/store/zoom-gallery";
import { installmentsFor, paymentCredit, priceLines, type PricingConfig } from "@/components/store/pricing";
import { track } from "@/components/store/tracking";
import type { ProductDetail } from "@/lib/catalog";
import { RatingSummary } from "@/components/store/reviews";
import { StoreRatingLink } from "@/components/store/store-reviews";
import { PromoLine } from "@/components/store/promo-bar";
import { usePricing } from "@/components/store/promo-client";
import { WhatsAppHelp } from "@/components/store/whatsapp-help";
import { cn, daysText, formatBRL, formatCep, pixPrice, variantLabel, whatsappHref } from "@/lib/format";
import { GIFT, isShirt } from "@/lib/promo";
import { isSaleSlug } from "@/lib/sale";
import { SaleNote } from "@/components/store/sale-note";
import { RecessNote } from "@/components/store/recess-note";
import { PressaNoProduto, PressaRegra } from "@/components/store/pressa-avisos";

const SIZE_ERROR = "Selecione um tamanho.";

type Props = {
  product: ProductDetail;
  colors: { name: string; hex: string | null }[];
  /** Cor pedida pelo endereço (/produto/<peça>/<cor>); null = a da foto de capa. */
  initialColor?: string | null;
  sizes: string[];
  pricing: PricingConfig;
  sizeChart: string;
  rating?: { average: number; count: number };
  storeRating?: { average: number; count: number };
  /** WhatsApp da loja (Configurações → Empresa); vazio = sem o link de dúvida. */
  whatsapp?: string;
  /** Prazo prometido ("até 12 dias úteis" ou "10 a 15 dias úteis"), das Configurações → Vendas e frete; null = não mostra. */
  delivery?: string | null;
  /** Teto do prazo em dias úteis: sem uso aqui desde 19/12 (a página mostra "Chega em até N dias úteis"). */
  deliveryDaysMax?: number;
};

export function ProductView({ product, colors, initialColor = null, sizes, pricing: basePricing, sizeChart, rating, storeRating, whatsapp = "", delivery = null }: Props) {
  // Pix da promoção em vigor (src/lib/promo.ts); troca sozinho na virada da fase.
  const pricing = usePricing(basePricing);
  const hasColor = colors.length > 0;
  const hasSize = sizes.length > 0;
  const isAvailable = (v?: ProductDetail["variants"][number]) => Boolean(v && (v.stock === null || v.stock > 0));
  const find = (c: string, s: string) =>
    product.variants.find((v) => (!hasColor || v.option1 === c) && (!hasSize || v.option2 === s));

  // abre na cor pedida pelo endereço (cartão do catálogo) ou na da foto de capa (a mesma do card da vitrine), se disponível
  const firstColor =
    [initialColor, product.images[0]?.color].find(
      (cor) => cor && colors.some((c) => c.name === cor) && product.variants.some((v) => v.option1 === cor && isAvailable(v)),
    ) ??
    colors.find((c) => product.variants.some((v) => v.option1 === c.name && isAvailable(v)))?.name ??
    colors[0]?.name ??
    "";
  const [color, setColor] = useState(firstColor);
  const [size, setSize] = useState(sizes.length === 1 ? sizes[0] : "");
  const [error, setError] = useState("");
  const [zoomAt, setZoomAt] = useState<number | null>(null);
  const [modal, setModal] = useState<null | "sizes" | "payments">(null);
  const add = useCart((s) => s.add);
  const buyRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef<HTMLDivElement>(null);
  const [buyVisible, setBuyVisible] = useState(true);
  const [footerVisible, setFooterVisible] = useState(false);

  const selected = hasSize && !size ? undefined : find(color, size);
  const price = selected?.priceCents ?? product.priceCents;
  const p = priceLines(price, pricing);
  const soldOut = !product.variants.some(isAvailable);
  const needSize = error === SIZE_ERROR;
  // dúvida no WhatsApp já com o nome da peça (e a cor/tamanho escolhidos)
  const escolha = [hasColor ? color : "", size].filter(Boolean).join(" / ");
  const waHref = whatsappHref(whatsapp, `Oi! Vim pelo site da LENTO e tenho uma dúvida sobre esta peça: ${product.title}${escolha ? ` (${escolha})` : ""}.`);

  const images = useMemo(() => {
    const own = product.images.filter((i) => !i.color || i.color === color);
    return own.length ? own : product.images;
  }, [product.images, color]);

  useEffect(() => {
    track("ViewContent", { value: product.priceCents, contentIds: [product.slug], contentType: "product_group", contentName: product.title, items: [{ productId: product.id }] }); // slug = item_group_id do catálogo da Meta
  }, [product.id, product.slug, product.priceCents, product.title]);

  // Barra "Comprar" fixa no celular: aparece quando o botão principal sai da tela e some junto do rodapé.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const watch: [Element | null, (v: boolean) => void][] = [
      [buyRef.current, setBuyVisible],
      [document.querySelector("footer"), setFooterVisible],
    ];
    const observers = watch.flatMap(([el, set]) => {
      if (!el) return [];
      const io = new IntersectionObserver(([e]) => set(e.isIntersecting));
      io.observe(el);
      return [io];
    });
    return () => observers.forEach((io) => io.disconnect());
  }, []);
  const stickyOn = !buyVisible && !footerVisible;

  // Avisa o botão "Ajuda" (flutuante, no layout) para subir acima da barra.
  useEffect(() => {
    if (!stickyOn) return;
    document.body.dataset.stickyBuy = "on";
    return () => {
      delete document.body.dataset.stickyBuy;
    };
  }, [stickyOn]);

  function buyFromBar() {
    if (hasSize && !size) {
      setError(SIZE_ERROR);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      sizeRef.current?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      return;
    }
    buy();
  }

  function buy() {
    if (hasSize && !size) {
      setError(SIZE_ERROR);
      return;
    }
    const v = find(color, size);
    if (!v || !isAvailable(v)) {
      setError("Esta combinação está esgotada.");
      return;
    }
    setError("");
    add({
      variantId: v.id,
      productId: product.id,
      slug: product.slug,
      title: product.title,
      variantLabel: variantLabel(v.option1, v.option2),
      image: images[0]?.url ?? null,
      unitPriceCents: v.priceCents,
      quantity: 1,
      maxQuantity: v.stock,
    });
    track("AddToCart", {
      value: v.priceCents,
      contentIds: [product.slug],
      contentType: "product_group",
      contentName: product.title,
      items: [{ productId: product.id, variantId: v.id }],
    });
  }

  return (
    <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-6 pt-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(360px,1fr)] lg:gap-8 lg:px-8">
      {/* Galeria */}
      <div>
        <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto lg:hidden">
          {images.map((img, i) => (
            <div key={img.id} className="relative aspect-[3/4] w-full shrink-0 snap-start cursor-zoom-in bg-white" onClick={() => setZoomAt(i)}>
              <ProductImage src={img.url} alt={img.alt || product.title} sizes="100vw" eager={i === 0} />
              <span className="absolute right-3 bottom-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium tabular-nums">
                {i + 1}/{images.length}
              </span>
            </div>
          ))}
        </div>
        <div className="hidden grid-cols-2 gap-1.5 lg:grid">
          {images.map((img, i) => (
            <div key={img.id} className="relative aspect-[3/4] w-full cursor-zoom-in bg-white" onClick={() => setZoomAt(i)}>
              <ProductImage src={img.url} alt={img.alt || product.title} sizes="(min-width: 1024px) 32vw, 100vw" eager={i === 0} />
            </div>
          ))}
        </div>
      </div>

      {zoomAt !== null && (
        <ZoomGallery images={images.map((x) => ({ id: x.id, url: x.url, alt: x.alt || product.title }))} start={zoomAt} onClose={() => setZoomAt(null)} />
      )}

      {/* Informações */}
      <div className="px-4 lg:sticky lg:top-[96px] lg:self-start lg:px-0">
        <h1 className="font-wide text-[15px] leading-snug font-extrabold tracking-[0.14em] uppercase lg:text-[16px]">{product.title}</h1>
        <div className="mt-4">
          <ProductBadges size="pdp" product={{ ...product, soldOut }} />
        </div>

        <div className="mt-5 border-t pt-5">
          {product.compareAtCents && product.compareAtCents > price && (
            <s className="text-sm text-neutral-500">{formatBRL(product.compareAtCents)}</s>
          )}
          <p className="text-[24px] leading-tight font-medium">
            {formatBRL(p.hasPix ? p.pix : price)}
            {p.hasPix && <span> no pix</span>}
          </p>
          <p className="mt-1 text-[13px] text-neutral-500">
            {p.hasPix && <>{formatBRL(price)} no cartão · </>}
            {p.installmentLabel}
          </p>
          {rating && rating.count > 0 ? (
            <RatingSummary average={rating.average} count={rating.count} />
          ) : (
            storeRating && <StoreRatingLink average={storeRating.average} count={storeRating.count} />
          )}
        </div>

        <div className="mt-5 space-y-5 border-t pt-5">
          {hasColor && (
            <div>
              <p className="text-[13px] text-neutral-700">
                {product.option1Name}: <span className="font-semibold text-black">{color}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                {colors.map((c) => {
                  const any = product.variants.some((v) => v.option1 === c.name && isAvailable(v));
                  return (
                    <button
                      key={c.name}
                      type="button"
                      title={c.name}
                      aria-label={c.name}
                      aria-pressed={c.name === color}
                      onClick={() => {
                        setColor(c.name);
                        setError("");
                      }}
                      className={cn(
                        "relative h-9 w-9 rounded-full p-[3px] transition",
                        c.name === color ? "ring-2 ring-black" : "ring-1 ring-transparent hover:ring-neutral-300",
                        !any && "opacity-40",
                      )}
                    >
                      <span className="block h-full w-full rounded-full ring-1 ring-black/15" style={{ background: c.hex ?? "#ddd" }} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {hasSize && (
            <div ref={sizeRef} className="scroll-mt-24">
              <p className="text-[13px] text-neutral-700">
                {product.option2Name}: {size && <span className="font-semibold text-black">{size}</span>}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {sizes.map((s) => {
                  const v = find(color, s);
                  const ok = isAvailable(v);
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={!ok}
                      aria-pressed={s === size}
                      onClick={() => {
                        setSize(s);
                        setError("");
                      }}
                      className={cn(
                        "h-11 min-w-12 border px-3 text-sm font-medium transition",
                        s === size ? "border-black bg-black text-white" : needSize ? "border-red-500 hover:border-black" : "border-neutral-300 hover:border-black",
                        !ok && "cursor-not-allowed text-neutral-300 line-through hover:border-neutral-300",
                      )}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
              {needSize && (
                <p className="mt-2 text-sm font-medium text-red-600" role="alert">
                  {SIZE_ERROR}
                </p>
              )}
            </div>
          )}

          {sizeChart.trim() && (
            <button
              type="button"
              onClick={() => setModal("sizes")}
              className="h-11 w-full border border-black text-[13px] font-medium tracking-wide uppercase transition hover:bg-black hover:text-white sm:w-[300px]"
            >
              Tabela de medidas
            </button>
          )}

          <div ref={buyRef}>
            {!soldOut && <PressaNoProduto title={product.title} slug={product.slug} priceCents={price} pixPercent={p.hasPix ? pricing.pixDiscountPercent : 0} className="mb-2.5" />}
            <button
              type="button"
              onClick={buy}
              disabled={soldOut}
              className="font-wide h-[52px] w-full bg-btn text-[17px] tracking-[0.18em] text-btn-ink uppercase transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {soldOut ? "Esgotado" : "Comprar"}
            </button>
            {!soldOut && <PressaRegra peca={{ title: product.title, slug: product.slug, unitPriceCents: price }} className="mt-2" />}
            {error && !needSize && (
              <p className="mt-2 text-sm font-medium text-red-600" role="alert">
                {error}
              </p>
            )}
            {!soldOut && <PromoLine className="mt-2.5" shirt={isShirt(product.title) && !isSaleSlug(product.slug)} />}
            {!soldOut && <SaleNote slug={product.slug} className="mt-2.5 text-[12px]" />}
            <TrustLine pricing={pricing} price={price} />
            {delivery && !soldOut && (
              <p className="mt-3 flex items-center gap-2 text-[12px] leading-tight font-medium">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden>
                  <path d="M2.5 6.5h11v10h-11z" />
                  <path d="M13.5 10h4l3 3v3.5h-7" />
                  <circle cx="6.5" cy="17.5" r="1.8" />
                  <circle cx="17" cy="17.5" r="1.8" />
                </svg>
                <span>{`Chega em ${delivery}`}</span>
              </p>
            )}
            {!soldOut && <RecessNote className="mt-1.5 pl-6 text-[12px] leading-snug" />}
            {waHref && <WhatsAppHelp href={waHref} className="mt-3" />}
          </div>

          <button type="button" onClick={() => setModal("payments")} className="text-[11px] tracking-[0.12em] uppercase underline underline-offset-4">
            Mais formas de pagamento
          </button>

          {GIFT && isShirt(product.title) && !isSaleSlug(product.slug) && (
            <p className="my-4 bg-neutral-50 px-3 py-2 text-[13px]">
              🎁 Levando {GIFT.minUnits} camisetas, a <strong>{GIFT.title}</strong> vai de brinde. Pode chegar em um pacote separado.
            </p>
          )}
          <ShippingCalculator variantId={selected?.id ?? product.variants[0]?.id} freeAbove={pricing.freeShippingThresholdCents} priceCents={price} />

          {product.description && (
            <details open className="border-t pt-4">
              <summary className="font-wide cursor-pointer text-[12px] font-bold tracking-[0.14em] uppercase">Tecido e cuidados</summary>
              <ScannableText text={product.description} />
            </details>
          )}
        </div>
      </div>

      <div
        role="region"
        aria-label="Comprar"
        aria-hidden={!stickyOn}
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-10px_18px_-14px_rgba(0,0,0,0.35)] transition-transform duration-200 lg:hidden",
          stickyOn ? "translate-y-0" : "invisible translate-y-full",
        )}
      >
        {!soldOut && <PressaNoProduto curta title={product.title} slug={product.slug} priceCents={price} pixPercent={p.hasPix ? pricing.pixDiscountPercent : 0} className="-mx-4 -mt-3 mb-2.5" />}
        <div className="mx-auto flex max-w-[640px] items-center gap-3">
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[17px] font-bold">
              {formatBRL(p.hasPix ? p.pix : price)}
              {p.hasPix && <span className="text-[13px] font-semibold"> no pix</span>}
            </p>
            <p className="text-[12px] text-neutral-600">{p.installmentLabel.replace(/^ou /, "")}</p>
          </div>
          <button
            type="button"
            onClick={buyFromBar}
            disabled={soldOut}
            tabIndex={stickyOn ? 0 : -1}
            className="font-wide h-12 shrink-0 bg-btn px-6 text-[15px] font-bold tracking-[0.16em] text-btn-ink uppercase transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {soldOut ? "Esgotado" : "Comprar"}
          </button>
        </div>
      </div>

      {modal && (
        <Modal title={modal === "sizes" ? "Tabela de medidas" : "Formas de pagamento"} onClose={() => setModal(null)}>
          {modal === "sizes" ? <SizeTable text={sizeChart} /> : <Payments price={price} pricing={pricing} />}
        </Modal>
      )}
    </div>
  );
}

/** Linha de confiança sob o botão: tudo vem da configuração da loja (Pix e parcelas) ou do que a marca já promete. */
function TrustLine({ pricing, price }: { pricing: PricingConfig; price: number }) {
  const n = installmentsFor(price, pricing);
  const items = [
    pricing.pixDiscountPercent > 0 && `Pix com ${pricing.pixDiscountPercent}% off`,
    n > 1 && `Parcele em ${n}x sem juros`,
    "Troca de tamanho grátis",
    "Edição limitada",
  ].filter((t): t is string => Boolean(t));
  return (
    <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
      {items.map((t) => (
        <li key={t} className="flex items-center gap-2 text-[12px] leading-tight font-medium">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          {t}
        </li>
      ))}
    </ul>
  );
}

/**
 * Mostra a descrição do produto do jeito que foi escrita, só que fácil de varrer com o olho:
 * linha curta sozinha vira destaque e parágrafos de várias linhas viram lista.
 */
function ScannableText({ text }: { text: string }) {
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length);
  const withLabel = (line: string) => {
    const m = /^([^:]{2,28}):\s+(.+)$/.exec(line);
    return m ? (
      <>
        <strong className="font-semibold text-black">{m[1]}:</strong> {m[2]}
      </>
    ) : (
      line
    );
  };
  return (
    <div className="mt-3 space-y-3 text-sm leading-relaxed text-neutral-700">
      {blocks.map((lines, i) =>
        lines.length > 1 ? (
          <ul key={i} className="space-y-2">
            {lines.map((l, j) => (
              <li key={j} className="flex gap-2.5">
                <span aria-hidden className="mt-[0.62em] h-1 w-1 shrink-0 rounded-full bg-black" />
                <span>{withLabel(l)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={i} className={lines[0].length <= 40 ? "font-semibold text-black" : undefined}>
            {withLabel(lines[0])}
          </p>
        ),
      )}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-label={title} className="animate-fade-in max-h-[85vh] w-full max-w-lg overflow-y-auto bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-wide text-sm font-bold tracking-[0.14em] uppercase">{title}</h2>
          <button type="button" onClick={onClose} className="text-2xl leading-none" aria-label="Fechar">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SizeTable({ text }: { text: string }) {
  const rows = text
    .split("\n")
    .map((l) => l.split(/[|;\t]/).map((c) => c.trim()))
    .filter((r) => r.some(Boolean));
  if (!rows.length) return null;
  const [head, ...body] = rows;
  return (
    <div>
      <table className="w-full text-center text-sm">
        <thead>
          <tr className="bg-neutral-100">
            {head.map((h, i) => (
              <th key={i} className="px-2 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((r, i) => (
            <tr key={i} className="border-b">
              {r.map((c, j) => (
                <td key={j} className={cn("px-2 py-2", j === 0 && "font-semibold")}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-neutral-500">Medidas aproximadas da peça, com variação de até 2 cm.</p>
    </div>
  );
}

function Payments({ price, pricing }: { price: number; pricing: PricingConfig }) {
  const n = installmentsFor(price, pricing);
  return (
    <div className="text-sm">
      {pricing.pixDiscountPercent > 0 && (
        <p className="mb-4 bg-neutral-50 p-3">
          <strong>Pix:</strong> {formatBRL(pixPrice(price, pricing.pixDiscountPercent))} ({pricing.pixDiscountPercent}% de desconto)
        </p>
      )}
      <p className="mb-2 font-semibold">Cartão de crédito</p>
      <ul className="divide-y border">
        {Array.from({ length: pricing.maxInstallments }, (_, i) => i + 1).map((k) => (
          <li key={k} className="flex justify-between px-3 py-2">
            <span>{k}x</span>
            <span>{k <= n ? `${formatBRL(Math.ceil(price / k))} sem juros` : "com acréscimo da operadora"}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-neutral-500">{paymentCredit(pricing)}</p>
    </div>
  );
}

function ShippingCalculator({ variantId, freeAbove, priceCents }: { variantId?: number; freeAbove: number; priceCents: number }) {
  const [cep, setCep] = useState("");
  const [state, setState] = useState<{ loading: boolean; result?: string; error?: string }>({ loading: false });

  async function calc(e: React.FormEvent) {
    e.preventDefault();
    if (!variantId) return;
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) {
      setState({ loading: false, error: "Digite um CEP válido." });
      return;
    }
    setState({ loading: true });
    try {
      const res = await fetch("/api/shipping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cep: digits, items: [{ variantId, quantity: 1 }] }),
      });
      const data = await res.json();
      if (!data.ok) setState({ loading: false, error: data.error ?? "Não foi possível calcular." });
      else
        setState({
          loading: false,
          result: `${data.quote.name}: ${data.quote.free ? "Grátis" : formatBRL(data.quote.priceCents)}${data.quote.days ? ` · até ${daysText(data.quote.days)}` : ""}`,
        });
    } catch {
      setState({ loading: false, error: "Não foi possível calcular agora." });
    }
  }

  return (
    <div className="border-t pt-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[12px] tracking-[0.12em] uppercase">Frete e prazo de entrega</p>
        <a
          href="https://buscacepinter.correios.com.br/app/endereco/index.php"
          target="_blank"
          rel="noreferrer"
          className="text-[10px] tracking-[0.1em] uppercase underline"
        >
          Não sei meu CEP
        </a>
      </div>
      <form onSubmit={calc} className="flex">
        <input
          value={cep}
          onChange={(e) => setCep(formatCep(e.target.value))}
          inputMode="numeric"
          autoComplete="postal-code"
          enterKeyHint="go"
          placeholder="CEP DE ENTREGA"
          aria-label="CEP de entrega"
          // text-base (16 px): abaixo disso o iPhone dá zoom ao tocar. w-0 + flex-1: encolhe com a linha, sem empurrar a página
          // além da tela em celulares de 360 a 375 px. h-11: alvo de toque de 44 px.
          className="h-11 w-0 min-w-0 flex-1 border border-neutral-300 px-3 text-base tracking-wide outline-none focus:border-black"
        />
        <button type="submit" disabled={state.loading} className="h-11 bg-neutral-200 px-5 text-[12px] font-medium tracking-[0.12em] uppercase hover:bg-neutral-300">
          {state.loading ? "..." : "Calcular"}
        </button>
      </form>
      {state.result && <p className="mt-2 text-sm">{state.result}</p>}
      {state.error && <p className="mt-2 text-sm text-red-600">{state.error}</p>}
      {freeAbove > 0 && (
        <p className="mt-2 inline-block bg-neutral-200 px-3 py-1 text-[12px] tracking-wide">
          {/* a peça sozinha já passa do limite: diz logo que o frete é grátis */}
          {priceCents >= freeAbove ? "Frete grátis para todo o Brasil" : `Frete grátis acima de ${formatBRL(freeAbove)}`}
        </p>
      )}
    </div>
  );
}
