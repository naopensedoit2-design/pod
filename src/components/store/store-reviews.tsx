import { Stars } from "@/components/store/reviews";
import type { ProductReviews } from "@/lib/reviews";

const fmt = (n: number) => n.toFixed(1).replace(".", ",");

/** Link discreto perto do preço quando o produto ainda não tem avaliações próprias. */
export function StoreRatingLink({ average, count }: { average: number; count: number }) {
  if (!count) return null;
  return (
    <a href="#quem-ja-veste" className="mt-3 inline-flex items-center gap-1 text-[13px] text-neutral-700 hover:underline">
      ★ {fmt(average)} · {count} avaliações da loja
    </a>
  );
}

/** "Quem já veste Lento": depoimentos da loja (antes do site). Sem selo de compra verificada e sem vínculo com produto. */
export function StoreReviews({ data }: { data: ProductReviews }) {
  if (!data.count) return null;
  return (
    <section id="quem-ja-veste" className="mt-14 scroll-mt-24 lg:mt-16">
      <div className="mx-auto max-w-[1600px] px-4 lg:px-12">
        <h2 className="font-wide text-lg font-extrabold tracking-[0.12em] uppercase lg:text-2xl">Quem já veste Lento</h2>
        <p className="mt-2 flex items-center gap-2 text-[14px]">
          <Stars value={data.average} size={16} />
          <span>
            ★ {fmt(data.average)} · {data.count} avaliações
          </span>
        </p>
        <p className="mt-1 text-[12px] text-neutral-500">Clientes atendidos pelo WhatsApp, antes do site novo · identidades preservadas</p>
      </div>
      <ul className="mx-auto mt-5 flex max-w-[1600px] snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 lg:px-12">
        {data.items.map((r) => (
          <li key={r.id} className="w-[82%] max-w-[340px] shrink-0 snap-start border p-4 sm:w-[300px]">
            <Stars value={r.rating} />
            <p className="mt-2 text-[14px] font-semibold">
              {r.name}
              {r.city && <span className="font-normal text-neutral-500"> · {r.city}</span>}
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-neutral-800">{r.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
