import type { OrderItem } from "@/db/schema";
import { CopyCode } from "@/components/store/copy-code";
import { caminhoDoPacote, dividirPecas, nomeDasPecas, SITUACAO_LABEL, situacaoDoPacote, type Pacote, type PecaDoPacote, type SituacaoPacote } from "@/lib/envio";
import { cn, formatDateTime } from "@/lib/format";
import { canonicalTrackingUrl, isJtTracking } from "@/lib/tracking-url";

/** "31/12 às 09:21", no horário de Brasília. */
const quando = (iso: string | null) => {
  if (!iso) return "";
  const [dia, hora] = formatDateTime(iso).split(", ");
  return `${dia.slice(0, 5)} às ${hora}`;
};

const COR: Record<SituacaoPacote, string> = {
  etiqueta: "bg-neutral-200 text-neutral-800",
  caminho: "bg-black text-white",
  saiu: "bg-brand text-white",
  entregue: "bg-emerald-700 text-white",
  problema: "bg-red-100 text-red-900",
};

function Pecas({ pecas }: { pecas: PecaDoPacote<OrderItem>[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {pecas.map(({ item, quantity }) => (
        <li key={item.id} className="relative w-14 bg-neutral-100">
          {item.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt={item.title} className="aspect-[3/4] w-full bg-white object-contain" />
          )}
          {quantity > 1 && <span className="absolute right-0 bottom-0 bg-black px-1.5 text-[11px] font-bold text-white">{quantity}x</span>}
        </li>
      ))}
    </ul>
  );
}

/** Cada pacote do pedido: o que tem dentro, onde está agora e o caminho inteiro, sem sair da loja (dados em src/lib/envio.ts). */
export function Pacotes({ pacotes, items }: { pacotes: Pacote[]; items: OrderItem[] }) {
  const { porPacote, faltam } = dividirPecas(pacotes, items);
  const varios = pacotes.length > 1 || faltam.length > 0;
  return (
    <section aria-label="Onde está o seu pedido" className="mt-8 space-y-4">
      {pacotes.map((p, i) => {
        const s = situacaoDoPacote(p);
        const caminho = caminhoDoPacote(p);
        const [agora, ...antes] = caminho;
        const link = canonicalTrackingUrl(p.url);
        return (
          <article key={p.codigo} className="border-2 border-black p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-wide text-xs font-bold tracking-[0.14em] uppercase">{varios ? `Pacote ${i + 1}${faltam.length ? "" : ` de ${pacotes.length}`}` : "Sua entrega"}</h2>
              <span className={cn("px-2.5 py-1 text-xs font-bold", COR[s])}>{SITUACAO_LABEL[s]}</span>
            </div>
            {varios && porPacote[i].length > 0 && (
              <>
                <p className="mt-3 text-[15px] font-medium">{nomeDasPecas(porPacote[i])}</p>
                <Pecas pecas={porPacote[i]} />
              </>
            )}
            {agora ? (
              <div className="mt-4 bg-neutral-100 px-4 py-3">
                <p className="text-base font-bold">{agora.texto}</p>
                <p className="mt-0.5 text-sm text-neutral-600">{quando(agora.em)}</p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-neutral-600">A transportadora ainda não fez a primeira leitura. Ela costuma aparecer em até 1 dia útil.</p>
            )}
            {antes.length > 0 && (
              <details className="group mt-3" open={!varios && s !== "entregue"}>
                <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-sm font-medium underline [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">Ver o caminho completo</span>
                  <span className="hidden group-open:inline">Esconder o caminho</span>
                </summary>
                <ol className="mt-1 ml-1.5 border-l-2 border-neutral-200">
                  {antes.map((l, k) => (
                    <li key={k} className="relative pb-4 pl-5 last:pb-0">
                      <span className="absolute top-1.5 -left-[5px] h-2 w-2 rounded-full bg-neutral-400" aria-hidden />
                      <p className="text-sm">{l.texto}</p>
                      <p className="text-xs text-neutral-500">{quando(l.em)}</p>
                    </li>
                  ))}
                </ol>
              </details>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
              <div className="min-w-0">
                <p className="text-xs text-neutral-500">{p.transportadora ?? "Código de rastreio"}</p>
                <p className="font-bold tracking-wider break-all select-all">{p.codigo}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <CopyCode code={p.codigo} className="min-h-11 border-2 border-black px-3 text-xs font-bold" />
                {link && !isJtTracking(link, p.transportadora) && (
                  <a href={link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm underline">
                    Site da transportadora
                  </a>
                )}
              </div>
            </div>
          </article>
        );
      })}
      {faltam.length > 0 && (
        <article className="border-2 border-dashed border-neutral-400 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-wide text-xs font-bold tracking-[0.14em] uppercase">Próximo pacote</h2>
            <span className="bg-neutral-200 px-2.5 py-1 text-xs font-bold text-neutral-800">Em preparo</span>
          </div>
          <p className="mt-3 text-[15px] font-medium">{nomeDasPecas(faltam)}</p>
          <Pecas pecas={faltam} />
          <p className="mt-3 text-sm text-neutral-600">Sai em outro pacote. O rastreio aparece aqui assim que ele for enviado.</p>
        </article>
      )}
    </section>
  );
}
