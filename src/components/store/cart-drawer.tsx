"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { QuickAddOption } from "@/lib/catalog";
import { track } from "./tracking";
import { cn, daysText, formatBRL } from "@/lib/format";
import { quoteCart, type GiftOption } from "@/lib/promo";
import { cartCount, cartSubtotal, promoLines, useCart } from "./cart-store";
import { priceLines, type PricingConfig } from "./pricing";
import { BundleProgress, PromoLine } from "./promo-bar";
import { usePricing, usePromo } from "./promo-client";
import { SaleNote } from "./sale-note";
import { CardPhoto } from "./card-photo";
import { GiftNote } from "./gift-note";
import { ProductImage } from "./product-image";
import { PixHighlight, TrustSeals } from "./trust-seals";
import { RecessNote } from "@/components/store/recess-note";

/** Produto sugerido no carrinho (só o que a gaveta mostra: foto de capa = costas, nome e preço). */
export type CartSuggestion = {
  id: number;
  slug: string;
  title: string;
  priceCents: number;
  compareAtCents: number | null;
  image: string;
  /** Foto com modelo (costas, mesma cor): troca no hover ou alterna sozinha no toque. */
  modelImage: string | null;
  /** Compra rápida pelo "+": tamanhos com estoque da primeira cor (um só = adiciona direto, ex.: ecobag). */
  options?: QuickAddOption[];
};

const SUGGESTIONS_SHOWN = 2;

export function CartDrawer({
  pricing: basePricing,
  suggestions = [],
  deliveryDaysMax,
  giftOptions = [],
}: {
  pricing: PricingConfig;
  suggestions?: CartSuggestion[];
  /** Ecobags que podem ir de brinde (escolha no cartão "Seu brinde"). */
  giftOptions?: GiftOption[];
  /** Teto do prazo em dias úteis: "Chega em até 12 dias úteis" embaixo do botão. */
  deliveryDaysMax?: number;
}) {
  const { lines, open, setOpen, setQuantity, remove, hydrated } = useCart();
  const promo = usePromo();
  const pricing = usePricing(basePricing);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    void useCart.persist.rehydrate();
  }, []);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      before?.focus?.({ preventScroll: true });
    };
  }, [open, setOpen]);

  const subtotal = cartSubtotal(lines);
  const count = cartCount(lines);
  // Mesmo cálculo do servidor (src/lib/promo.ts): regra da fase (Leve 2, progressivo) e Pix da promoção em vigor.
  const q = quoteCart({ lines: promoLines(lines), promo, pixPercent: pricing.pixDiscountPercent });
  const bundleOn = q.bundleCents > 0;
  const threshold = pricing.freeShippingThresholdCents;
  const missing = Math.max(0, threshold - subtotal);
  const progress = threshold > 0 ? Math.min(100, Math.round((subtotal / threshold) * 100)) : 0;
  const p = priceLines(q.itemsCents, pricing);
  const pixSavings = p.hasPix ? Math.max(0, q.itemsCents - p.pix) : 0;

  // Selos, prazo e "continuar": presos no rodapé quando há altura; em tela baixa, no fim da lista, para sobrar lugar para as peças.
  const extras = (
    <>
      <TrustSeals freeShipping={missing === 0} freeShippingFromCents={threshold} className="mt-2.5" />
      {(deliveryDaysMax ?? 0) > 0 && <p className="mt-1.5 text-center text-xs text-neutral-700">Chega em até {daysText(deliveryDaysMax ?? 0)}</p>}
      <RecessNote className="mt-1 text-center text-xs leading-snug text-balance" />
      <PromoLine compact bundle={false} className="mt-2 justify-center" />
      <button type="button" onClick={() => setOpen(false)} className="mt-1 h-11 w-full text-center text-xs tracking-wide text-neutral-600 underline">
        Continuar comprando
      </button>
    </>
  );

  const picks = suggestions.filter((s) => !lines.some((l) => l.productId === s.id)).slice(0, SUGGESTIONS_SHOWN);

  return (
    <div className={cn("fixed inset-0 z-[70]", open ? "visible" : "invisible")} aria-hidden={!open}>
      <div className={cn("absolute inset-0 bg-black/40 transition-opacity duration-300", open ? "opacity-100" : "opacity-0")} onClick={() => setOpen(false)} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Carrinho"
        className={cn(
          "absolute inset-y-0 right-0 flex h-dvh w-full max-w-[440px] flex-col bg-white shadow-2xl transition-transform duration-300",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b px-5">
          <h2 className="font-wide text-sm font-bold tracking-[0.18em] uppercase">Carrinho ({hydrated ? count : 0})</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            className="-mr-2.5 flex h-11 w-11 items-center justify-center text-3xl leading-none"
            aria-label="Fechar carrinho"
          >
            ×
          </button>
        </div>

        {promo?.bundle && lines.length > 0 ? (
          <div className="shrink-0 border-b bg-neutral-50 px-5 py-3">
            <BundleProgress label={promo.label} rule={promo.bundle} bundle={q.bundle} />
          </div>
        ) : threshold > 0 && lines.length > 0 && (
          <div className="shrink-0 border-b bg-neutral-50 px-5 py-3">
            <p className="text-[14px]">
              {missing > 0 ? (
                <>
                  Faltam <strong>{formatBRL(missing)}</strong> para <strong>FRETE GRÁTIS</strong>
                </>
              ) : (
                <>
                  Você ganhou <strong>FRETE GRÁTIS</strong> ✦
                </>
              )}
            </p>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-200"
              role="progressbar"
              aria-label="Progresso para o frete grátis"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 overflow-y-auto px-5 py-6 text-center">
            <p className="font-wide text-sm tracking-[0.14em] uppercase">Seu carrinho está vazio</p>
            <Link
              href="/produtos?novidades=1"
              onClick={() => setOpen(false)}
              className="font-wide bg-btn px-7 py-3 text-xs font-bold tracking-[0.2em] text-btn-ink uppercase"
            >
              Ver lançamentos
            </Link>
            {picks.length > 0 && (
              <Suggestions title="Mais vendidos" picks={picks} pricing={pricing} open={open} missing={0} onNavigate={() => setOpen(false)} className="w-full text-left" />
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-y-auto px-5 *:shrink-0">
            {/* tela baixa: primeiro o que a pessoa escolheu, depois o brinde (a barra de cima já avisa que ganhou) */}
            <GiftNote lines={lines} options={giftOptions} className="border-b py-3 [@media(max-height:820px)]:order-1 [@media(max-height:820px)]:border-t [@media(max-height:820px)]:border-b-0" />
            <ul className="divide-y">
              {lines.map((l) => {
                const off = bundleOn ? q.bundle.byLine[l.variantId] : undefined;
                return (
                  <li key={l.variantId} className="flex gap-4 py-4">
                    <Link href={`/produto/${l.slug}`} onClick={() => setOpen(false)} className="relative aspect-[3/4] w-[84px] shrink-0 bg-white">
                      {l.image && <ProductImage src={l.image} alt={l.title} sizes="84px" />}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{l.title}</p>
                          <p className="text-xs text-neutral-500">{l.variantLabel}</p>
                          <SaleNote slug={l.slug} className="mt-0.5 text-[11px]" />
                          {off && promo?.bundle && (
                            <p className="mt-1 text-[11px] font-semibold text-brand">
                              {promo.bundle.kind === "tiers"
                                ? `${promo.label}: ${q.bundle.percent}% OFF`
                                : `${promo.label}: ${off.units === 1 ? "1 peça" : `${off.units} peças`} com ${q.bundle.percent}% OFF`}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(l.variantId)}
                          className="-mt-3 -mr-2 inline-flex h-11 min-w-11 shrink-0 items-center justify-center px-2 text-xs text-neutral-500 underline hover:text-black"
                        >
                          Remover
                        </button>
                      </div>
                      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                        <div className="flex items-center border">
                          <button type="button" className="h-11 w-11 text-xl max-[340px]:w-8" onClick={() => setQuantity(l.variantId, l.quantity - 1)} aria-label="Diminuir">
                            −
                          </button>
                          <span className="w-6 text-center text-sm tabular-nums">{l.quantity}</span>
                          <button
                            type="button"
                            className="h-11 w-11 text-xl disabled:opacity-30 max-[340px]:w-8"
                            disabled={l.maxQuantity != null && l.quantity >= l.maxQuantity}
                            onClick={() => setQuantity(l.variantId, l.quantity + 1)}
                            aria-label="Aumentar"
                          >
                            +
                          </button>
                        </div>
                        {/* o preço antigo em cima do novo: lado a lado, o novo saía cortado em celular de 360 px */}
                        <span className="text-right text-sm leading-tight font-semibold">
                          {off ? (
                            <>
                              <s className="block text-xs font-normal whitespace-nowrap text-neutral-500">{formatBRL(l.unitPriceCents * l.quantity)}</s>
                              <span className="whitespace-nowrap">{formatBRL(l.unitPriceCents * l.quantity - off.discountCents)}</span>
                            </>
                          ) : (
                            <span className="whitespace-nowrap">{formatBRL(l.unitPriceCents * l.quantity)}</span>
                          )}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            {picks.length > 0 && (
              <Suggestions title="Complete o pedido" picks={picks} pricing={pricing} open={open} missing={missing} onNavigate={() => setOpen(false)} className="order-2 border-t py-5" />
            )}
            <div className="order-3 hidden border-t pt-1 pb-4 [@media(max-height:820px)]:block">{extras}</div>
          </div>
        )}

        {lines.length > 0 && (
          <div className="shrink-0 border-t bg-white px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] [@media(max-height:820px)]:pt-2.5 [@media(max-height:820px)]:pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-10px_18px_-14px_rgba(0,0,0,0.35)]">
            {bundleOn && promo?.bundle && (
              <dl className="mb-1.5 space-y-0.5 border-b pb-1.5 text-sm [@media(max-height:600px)]:hidden">
                <div className="flex justify-between text-neutral-600">
                  <dt>Subtotal</dt>
                  <dd>{formatBRL(subtotal)}</dd>
                </div>
                <div className="flex justify-between gap-3 font-semibold text-brand">
                  <dt>
                    {promo.label} · {q.bundle.percent}% OFF
                  </dt>
                  <dd className="whitespace-nowrap">− {formatBRL(q.bundleCents)}</dd>
                </div>
              </dl>
            )}
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-neutral-600">{bundleOn ? "Total" : "Subtotal"}</span>
              <span className="text-right">
                <span className="text-lg font-bold">{formatBRL(q.itemsCents)}</span>
                <span className="block text-xs text-neutral-600">{p.installmentLabel}</span>
              </span>
            </div>
            {p.hasPix && <PixHighlight pixCents={p.pix} savingsCents={pixSavings} percent={pricing.pixDiscountPercent} className="mt-2" />}
            <Link
              href="/checkout"
              onClick={() => setOpen(false)}
              className="font-wide mt-2.5 flex h-14 items-center justify-center bg-btn text-[15px] font-bold tracking-[0.22em] text-btn-ink uppercase transition hover:opacity-90"
            >
              Finalizar compra
            </Link>
            <div className="[@media(max-height:820px)]:hidden">{extras}</div>
          </div>
        )}
      </aside>
    </div>
  );
}

/**
 * "Complete o pedido": produtos da loja que ainda não estão no carrinho. Fotos só carregam com a gaveta aberta.
 * "+" adiciona direto quando há uma opção só (ecobag); com tamanhos, abre os tamanhos no próprio cartão. "Ver" continua.
 */
function Suggestions({
  title,
  picks,
  pricing,
  open,
  missing,
  onNavigate,
  className,
}: {
  title: string;
  picks: CartSuggestion[];
  pricing: PricingConfig;
  open: boolean;
  /** Quanto falta (em centavos) para o frete grátis; 0 quando já ganhou ou não há limite. */
  missing: number;
  onNavigate: () => void;
  className?: string;
}) {
  const add = useCart((st) => st.add);
  const [aberto, setAberto] = useState<number | null>(null);
  const [adicionado, setAdicionado] = useState("");
  useEffect(() => {
    if (!adicionado) return;
    const t = window.setTimeout(() => setAdicionado(""), 3000);
    return () => window.clearTimeout(t);
  }, [adicionado]);

  const adicionar = (s: CartSuggestion, o: QuickAddOption) => {
    // mesmo caminho do botão Comprar da página do produto (linha do carrinho + AddToCart)
    add({
      variantId: o.variantId,
      productId: s.id,
      slug: s.slug,
      title: s.title,
      variantLabel: o.label,
      image: s.image,
      unitPriceCents: o.priceCents,
      quantity: 1,
      maxQuantity: o.stock,
    });
    track("AddToCart", {
      value: o.priceCents,
      contentIds: [s.slug],
      contentType: "product_group",
      contentName: s.title,
      items: [{ productId: s.id, variantId: o.variantId }],
    });
    setAberto(null);
    setAdicionado(`${s.title.split(" — ")[0]}${o.size && o.size !== "Único" ? ` (${o.size})` : ""}`);
  };

  return (
    <section className={className} aria-label={title}>
      <h3 className="font-wide mb-3 text-[12px] font-bold tracking-[0.16em] uppercase">{title}</h3>
      {adicionado && (
        <p role="status" className="mb-3 flex items-center gap-2 border border-emerald-300 bg-emerald-50 px-3 py-2 text-[13px] font-semibold text-emerald-900">
          <span aria-hidden>✓</span> Adicionado: {adicionado}
        </p>
      )}
      <ul className="space-y-3">
        {picks.map((s) => {
          const sp = priceLines(s.priceCents, pricing);
          const completesShipping = missing > 0 && s.priceCents >= missing;
          const opcoes = s.options ?? [];
          const escolhendo = aberto === s.id;
          return (
            <li key={s.id} className="border transition hover:border-black">
              <div className="flex items-center gap-3 p-2">
                <Link href={`/produto/${s.slug}`} onClick={onNavigate} className="relative block aspect-[3/4] w-[64px] shrink-0 bg-white" tabIndex={-1} aria-hidden>
                  {open && <CardPhoto src={s.image} alt="" modelSrc={s.modelImage} sizes="64px" />}
                </Link>
                <Link href={`/produto/${s.slug}`} onClick={onNavigate} className="min-w-0 flex-1">
                  <span className="block text-[13px] leading-snug font-medium">{s.title}</span>
                  <span className="mt-0.5 block text-[13px]">
                    {s.compareAtCents && s.compareAtCents > s.priceCents && <s className="mr-1.5 text-neutral-500">{formatBRL(s.compareAtCents)}</s>}
                    <strong>
                      {formatBRL(sp.hasPix ? sp.pix : s.priceCents)}
                      {sp.hasPix && " no pix"}
                    </strong>
                  </span>
                  {completesShipping && <span className="mt-0.5 block text-[12px] font-semibold text-emerald-800">Com este, frete grátis</span>}
                </Link>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  {opcoes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => (opcoes.length === 1 ? adicionar(s, opcoes[0]) : setAberto(escolhendo ? null : s.id))}
                      aria-expanded={opcoes.length > 1 ? escolhendo : undefined}
                      aria-label={opcoes.length === 1 ? `Adicionar ${s.title} ao carrinho` : `Escolher o tamanho de ${s.title}`}
                      className={cn(
                        "flex h-10 w-10 items-center justify-center border text-xl leading-none font-bold transition",
                        escolhendo ? "border-black bg-black text-white" : "border-black bg-white hover:bg-black hover:text-white",
                      )}
                    >
                      {escolhendo ? "×" : "+"}
                    </button>
                  )}
                  <Link
                    href={`/produto/${s.slug}`}
                    onClick={onNavigate}
                    className="font-wide px-1 text-[11px] font-bold tracking-[0.14em] uppercase underline underline-offset-4"
                  >
                    Ver
                  </Link>
                </div>
              </div>
              {escolhendo && (
                <div className="border-t px-2 pt-2 pb-2.5">
                  <p className="mb-1.5 text-[12px] text-neutral-600">Escolha o tamanho ({opcoes[0]?.color}):</p>
                  <div className="flex flex-wrap gap-1.5">
                    {opcoes.map((o) => (
                      <button
                        key={o.variantId}
                        type="button"
                        onClick={() => adicionar(s, o)}
                        className="h-10 min-w-11 border border-neutral-300 px-2.5 text-sm font-medium hover:border-black"
                      >
                        {o.size || "Único"}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
