import { cn } from "@/lib/format";

type Props = {
  src: string;
  alt: string;
  /** Largura ocupada na tela (atributo `sizes`), para o navegador baixar só o necessário. */
  sizes: string;
  eager?: boolean;
  className?: string;
  decorative?: boolean;
  /** Só em Client Components (função não atravessa a fronteira do servidor). */
  onLoad?: () => void;
};

/**
 * As fotos da loja têm uma versão de 640 px feita no build (scripts/fotos-640.mjs) ao lado do original de ~1500 px. Em `next dev`
 * ela pode não existir: vai só o original. Fotos enviadas pelo painel (/media) e da YouDraw têm um tamanho só.
 */
function srcSetOf(src: string): string | undefined {
  if (process.env.NODE_ENV !== "production" || !/^\/products\/[^?\s,]+\.webp$/.test(src)) return undefined;
  return `${src.replace("/products/", "/products-640/")} 640w, ${src} 1500w`;
}

/** Foto de produto: ocupa o quadro inteiro sem cortar (contain sobre o fundo da galeria), no tamanho certo para cada tela. */
export function ProductImage({ src, alt, sizes, eager = false, className, decorative = false, onLoad }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- o otimizador da Vercel fica desligado (limite grátis, 24/12)
    <img
      alt={decorative ? "" : alt}
      aria-hidden={decorative || undefined}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
      className={cn("absolute inset-0 h-full w-full object-contain text-transparent", className)}
      // nesta ordem: o Safari começa a baixar assim que recebe o src, antes de conhecer os tamanhos
      sizes={sizes}
      srcSet={srcSetOf(src)}
      src={src}
      onLoad={onLoad}
    />
  );
}
