import type { Metadata } from "next";
import { Suspense } from "react";
import { getActiveProductSlugs } from "@/lib/catalog";
import { PdpSkeleton, ProductContent, productMetadata } from "./product-content";

export async function generateStaticParams() {
  const slugs = await getActiveProductSlugs(40);
  return slugs.length ? slugs.map((slug) => ({ slug })) : [{ slug: "produto" }];
}

export async function generateMetadata({ params }: PageProps<"/produto/[slug]">): Promise<Metadata> {
  return productMetadata((await params).slug);
}

export default function ProductPage(props: PageProps<"/produto/[slug]">) {
  return (
    <Suspense fallback={<PdpSkeleton />}>
      <ProductContent params={props.params} />
    </Suspense>
  );
}
