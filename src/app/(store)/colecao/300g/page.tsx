import type { Metadata } from "next";
import { BenefitsBar } from "@/components/store/benefits-bar";
import { CardPhoto } from "@/components/store/card-photo";
import { Breadcrumb } from "@/components/store/listing";
import { ProductCard } from "@/components/store/product-card";
import { listProducts } from "@/lib/catalog";
import { blueArrives, LINHA_300G_SLUGS } from "@/lib/lancamentos";
import { getPricing } from "@/lib/pricing-server";
import { getSettings } from "@/lib/settings";

const TECIDO = "Malhão 100% algodão, 300 g/m². Gola e barra de 4 cm.";

export const metadata: Metadata = {
  title: "Linha 300G",
  description: `Camisetas oversized em malhão 100% algodão, 300 g/m², com gola e barra de 4 cm.`,
  alternates: { canonical: "/colecao/300g" },
};

/** A camiseta azul do banner "Trezentos gramas", enquanto ela não está à venda. */
function BlueSoon({ day }: { day: string }) {
  return (
    <div>
      <div className="relative aspect-[3/4] overflow-hidden bg-white">
        <CardPhoto
          src="/products/c17/v1/ninguem-perguntou-o-pace-azul-mediterraneo-2-frente.webp"
          alt="Camiseta Azul Mediterrâneo de frente, com uma ânfora pequena no peito"
          modelSrc={null}
          sizes="(min-width: 1024px) 25vw, 50vw"
          eager
        />
      </div>
      <div className="px-2 pt-3 pb-6 text-center">
        <p className="text-[14px] font-medium sm:text-[15px]">A azul da foto</p>
        <p className="mt-1 text-sm font-bold">Chega na {day}</p>
      </div>
    </div>
  );
}

/** Só as camisetas de 300 g/m² (src/lib/lancamentos.ts). É para onde leva o banner "Trezentos gramas. Nenhuma pressa." */
export default async function Linha300gPage() {
  const [settings, found] = await Promise.all([getSettings(), listProducts({ slugs: [...LINHA_300G_SLUGS] })]);
  const products = LINHA_300G_SLUGS.flatMap((slug) => found.filter((p) => p.slug === slug));
  const day = blueArrives(products.map((p) => p.slug));
  const pricing = getPricing(settings);
  return (
    <>
      <BenefitsBar benefits={settings.bars.benefits} />
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Linha 300G" }]} />
      <div className="mx-auto max-w-[1600px] px-4 pt-6 pb-6 lg:px-12">
        <h1 className="font-wide text-2xl font-extrabold tracking-[0.1em] uppercase lg:text-3xl">Linha 300G</h1>
        <p className="mt-2 max-w-2xl text-[15px] text-neutral-700">{TECIDO}</p>
      </div>
      <div className="mx-auto max-w-[1600px] lg:px-12">
        <div className="grid grid-cols-2 gap-x-[3px] lg:grid-cols-4">
          {day && <BlueSoon day={day} />}
          {products.map((p) => (
            <ProductCard key={p.id} product={p} pricing={pricing} priority />
          ))}
        </div>
      </div>
    </>
  );
}
