import type { Metadata } from "next";
import { Suspense } from "react";
import { colorSlug } from "@/lib/color-path";
import { getFeedProducts } from "@/lib/meta-feed";
import { PdpSkeleton, ProductContent, productMetadata } from "../product-content";

/** A mesma página do produto, já aberta numa cor (src/lib/color-path.ts). Pronta de antemão para as peças com várias cores. */
export async function generateStaticParams() {
  const paths = (await getFeedProducts()).flatMap((p) => {
    const colors = [...new Set(p.variants.map((v) => v.color).filter(Boolean))];
    return colors.length > 1 ? colors.map((c) => ({ slug: p.slug, cor: colorSlug(c) })) : [];
  });
  return paths.length ? paths : [{ slug: "produto", cor: "cor" }];
}

export async function generateMetadata({ params }: PageProps<"/produto/[slug]/[cor]">): Promise<Metadata> {
  const { slug } = await params;
  // para o Google, o endereço oficial continua sendo o da peça
  return { ...(await productMetadata(slug)), alternates: { canonical: `/produto/${slug}` } };
}

export default function ProductColorPage(props: PageProps<"/produto/[slug]/[cor]">) {
  return (
    <Suspense fallback={<PdpSkeleton />}>
      <ProductContent params={props.params} />
    </Suspense>
  );
}
