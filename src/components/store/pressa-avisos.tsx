"use client";

import { cn, formatBRL } from "@/lib/format";
import { contaNaPressa, FORA_PELO_PRECO, foraPeloPreco, PRESSA, PRESSA_REGRA, reaisCurto } from "@/lib/pressa";
import { Picole } from "./picole";
import { usePressa, usePressaAberta, type PressaView } from "./pressa-client";

export const reais = reaisCurto;

/** Cada passo de R$ 5 é dito ao leitor de tela; os outros não, para não falar por cima da compra. */
function Voz({ v, cents }: { v: PressaView; cents: number }) {
  const passo = Math.ceil(v.unitCents / 500) * 500;
  const exato = v.unitCents === passo;
  return (
    <p role="status" className="sr-only">
      {v.phase === "fim" ? `O desconto acabou.${v.outro ? " Amanhã tem outro desconto." : ""} A camiseta continua no carrinho.` : v.phase === "derretendo" && exato ? `Seu desconto agora é de ${reais(cents)}. ${v.canFreeze ? "Finalize a compra para congelar." : "Faça o pedido para garantir."}` : ""}
    </p>
  );
}

/** Faixa do carrinho: compacta, para as peças ficarem à vista. `units`: camisetas no carrinho; `cents`: desconto total agora. */
export function PressaNoCarrinho({ v, units, cents, pixSavings }: { v: PressaView; units: number; cents: number; pixSavings: number }) {
  if (v.phase === "congelado")
    return (
      <div className="flex shrink-0 items-center gap-3 bg-[#d9f0ff] py-1.5 pr-5 pl-4 text-black">
        <Picole p={Math.max(0.3, v.unitCents / PRESSA.maxCents)} gelo className="h-[58px] w-[41px] shrink-0" />
        <p className="text-[14px] leading-snug">
          <strong>
            {reais(cents)} congelados até {v.ate}.
          </strong>{" "}
          Agora pode ir sem pressa.
        </p>
      </div>
    );
  const fim = v.phase === "fim";
  return (
    <div className={cn("relative flex h-[116px] shrink-0 items-center gap-2 overflow-hidden pr-4 pl-2 text-black transition-colors duration-700 [@media(max-height:620px)]:h-[96px]", fim ? "bg-[#f6e7b6]" : "bg-[#F4C93B]")}>
      <Picole p={v.unitCents / PRESSA.maxCents} vivo className="h-full w-[82px] shrink-0 py-1 [@media(max-height:620px)]:w-[68px]" />
      {fim ? (
        <div className="min-w-0">
          <p className="font-display text-[22px] leading-tight font-black tracking-tight">Derreteu tudo.</p>
          <p className="mt-1 text-[14px] leading-snug">
            {v.outro && <strong>Amanhã tem outro desconto. </strong>}
            {units > 1 ? "As camisetas continuam" : "A camiseta continua"} aqui{pixSavings > 0 ? <>, e no Pix você ainda economiza <span className="whitespace-nowrap">{formatBRL(pixSavings)}</span></> : null}.
          </p>
        </div>
      ) : (
        <div className="min-w-0">
          <p className="text-[14px] leading-tight font-bold">Seu desconto está derretendo</p>
          <p key={cents} className="font-display animate-pressa-cai text-[44px] leading-[1.05] font-black tracking-tight tabular-nums [@media(max-height:620px)]:text-[36px]">
            {reais(cents)}
          </p>
          <p className="text-[13px] leading-tight">
            Cai {reais(units * PRESSA.stepCents)}
            <span className="max-[375px]:hidden"> por minuto</span>
            <span className="hidden max-[375px]:inline">/min</span>.{v.canFreeze ? " Finalize para congelar." : " Faça o pedido para garantir."}
          </p>
        </div>
      )}
      <Voz v={v} cents={cents} />
    </div>
  );
}

/** Faixa fina do checkout. */
export function PressaNoCheckout({ cents, v, className }: { cents: number; v: PressaView; className?: string }) {
  if (cents <= 0) return null;
  return v.phase === "congelado" ? (
    <div role="status" className={cn("flex items-center gap-3 bg-[#d9f0ff] px-4 py-2 text-[15px] leading-snug text-black", className)}>
      <Picole p={Math.max(0.3, v.unitCents / PRESSA.maxCents)} gelo className="h-[46px] w-[33px] shrink-0" />
      <p>
        <strong>
          {reais(cents)} congelados até {v.ate}.
        </strong>{" "}
        Agora pode ir sem pressa.
      </p>
    </div>
  ) : (
    <p className={cn("bg-[#F4C93B] px-4 py-3 text-[15px] leading-snug text-black", className)}>
      <strong>Seu desconto voltou a derreter: {reais(cents)}.</strong> Termine a compra para garantir.
    </p>
  );
}

/** A oferta na página da camiseta: o convite, ou quanto ela já ganha com o desconto que a pessoa tem. */
export function PressaNoProduto({ title, slug, priceCents, pixPercent, curta = false, className }: { title: string; slug: string; priceCents: number; pixPercent: number; curta?: boolean; className?: string }) {
  const aberta = usePressaAberta();
  const v = usePressa();
  const peca = { title, slug, unitPriceCents: priceCents };
  if (foraPeloPreco(peca)) return (aberta || v?.unitCents) && !curta ? <p className={cn("text-[13px] leading-snug text-neutral-600", className)}>{FORA_PELO_PRECO}</p> : null;
  if (!contaNaPressa(peca)) return null;
  const ativo = v && v.unitCents > 0 ? v : null;
  if (v?.outro && !curta)
    return (
      <div className={cn("flex items-center gap-3 bg-[#f6e7b6] py-1.5 pr-3 pl-2 text-[14px] leading-snug text-black", className)}>
        <Picole p={0} className="h-[62px] w-[44px] shrink-0" />
        <p>
          <strong>Seu desconto de hoje derreteu.</strong> Amanhã tem outro.
        </p>
      </div>
    );
  if (!ativo && (v || !aberta)) return null;
  const unit = ativo ? ativo.unitCents : PRESSA.maxCents;
  const final = Math.round(((priceCents - unit) * (100 - pixPercent)) / 100);
  const preco = `${formatBRL(final)}${pixPercent > 0 ? " no Pix" : ""}`;
  if (curta)
    return (
      <p className={cn("bg-[#F4C93B] px-4 py-1.5 text-center text-[13px] leading-tight text-black", className)}>
        No carrinho: <strong>{preco}</strong>
      </p>
    );
  return (
    <div className={cn("flex items-center gap-3 bg-[#F4C93B] py-1.5 pr-3 pl-2 text-[14px] leading-snug text-black", className)}>
      <Picole p={ativo ? Math.max(0.15, unit / PRESSA.maxCents) : 0.9} gelo={ativo?.phase === "congelado"} className="h-[62px] w-[44px] shrink-0" />
      <p>
        {ativo ? (
          <>
            <strong>Menos {reais(unit)} nesta também: {preco}.</strong>{" "}
            {ativo.phase === "congelado" ? `Congelado até ${ativo.ate}.` : "Seu desconto está derretendo."}
          </>
        ) : (
          <>
            Pôs no carrinho, ganhou {reais(unit)}: <strong>{preco}</strong>. Só que ele derrete.
          </>
        )}
      </p>
    </div>
  );
}

/** A regra por escrito, embaixo do Comprar e no fim da lista do carrinho. Só com a campanha no ar ou o desconto em uso. */
export function PressaRegra({ peca, className }: { peca?: { title: string; slug: string; unitPriceCents: number }; className?: string }) {
  const aberta = usePressaAberta();
  const v = usePressa();
  if (peca && !contaNaPressa(peca)) return null;
  if (v ? v.unitCents <= 0 : !aberta) return null;
  return <p className={cn("text-[13px] leading-snug text-neutral-600", className)}>{PRESSA_REGRA}</p>;
}
