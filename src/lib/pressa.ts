import type { PromoSlide } from "./promo";
import { isSaleSlug } from "./sale";

/**
 * "Desconto com pressa" (dono, 01/01/2027): a camiseta entra no carrinho com R$ 20 de desconto, que derretem R$ 1 por minuto.
 * Tocar em "Finalizar compra" congela o valor por 30 minutos. Com o pedido feito, são mais 30 minutos para pagar; depois, o
 * pedido volta ao preço normal. Fonte única das contas, igual no servidor e no navegador. Sem banco e sem rede.
 *
 * O relógio que vale é o do servidor (src/lib/pressa-server.ts): o navegador só desenha.
 */
export const PRESSA = {
  /** Trava de publicação: com false, nada aparece na loja e o servidor não dá desconto. Aprovada pelo dono em 01/01/2027. */
  aprovada: true,
  /** Banner da home (PRESSA_SLIDE). Arte aprovada pelo dono em 01/01/2027. */
  banner: true as boolean,
  /** Um desconto novo por dia para quem viu o dele derreter. Só liga com o ok do dono; fora de produção, NEXT_PUBLIC_PORDIA=1 no build. */
  porDia: false as boolean,
  id: "pressa",
  label: "Desconto com pressa",
  startsAt: Date.parse("2027-01-02T00:00:00-03:00"),
  /** Quem pôs no carrinho antes do fim termina a compra com o desconto que tinha. */
  endsAt: Date.parse("2027-01-19T00:00:00-03:00"),
  maxCents: 2000,
  stepCents: 100,
  stepMs: 60_000,
  freezeMs: 30 * 60_000,
  /** Prazo para pagar depois do pedido feito (30 min é o mínimo de um código Pix no Mercado Pago). */
  payMs: 30 * 60_000,
} as const;

/** 1º banner da home enquanto a campanha recebe gente nova (arte: design/campanhas/pressa/kit.js). Entra e sai sozinho. */
export const PRESSA_SLIDE: PromoSlide = {
  id: -20,
  eyebrow: "Até 18 de janeiro",
  title: "A gente não tem pressa. Esse desconto tem. R$ 20 OFF por camiseta. No carrinho, derrete R$ 1 por minuto. Até 18 de janeiro",
  subtitle: "",
  ctaLabel: "Escolher a minha",
  href: "/colecao/camisetas",
  imageDesktop: "/banners/hero-6-pressa-desktop.jpg",
  imageMobile: "/banners/hero-6-pressa-mobile.jpg",
  bgColor: "#F4C93B",
  textColor: "#111111",
};

/** Por quanto tempo o carrinho mostra "Derreteu tudo" depois do fim. Passado isso, volta a ser um carrinho comum. */
export const PRESSA_FIM_MS = 2 * 3600_000;

/** O que o banco guarda de cada pessoa (e o que o navegador recebe). Horas em ms. */
export type PressaState = { startedAt: number; frozenAt: number | null; frozenCents: number | null };

export type PressaNow = {
  /** Desconto por camiseta agora, em centavos. */
  unitCents: number;
  phase: "derretendo" | "congelado" | "fim";
  /** Até quando fica congelado (ms); só com phase "congelado". */
  frozenUntil: number | null;
  /** Ainda dá para congelar (uma vez por pessoa). */
  canFreeze: boolean;
  /** Quando o valor muda de novo (ms); null = não muda mais. */
  nextAt: number | null;
  /** Quando chegou a zero (ms); só com phase "fim". */
  endedAt: number | null;
};

/** Simulação fora de produção: NEXT_PUBLIC_PRESSA=1 liga a campanha no ambiente local, sem mexer na trava. */
const ligadaNoTeste = process.env.NEXT_PUBLIC_PRESSA === "1" && process.env.NEXT_PUBLIC_VERCEL_ENV !== "production" && process.env.VERCEL_ENV !== "production";

/** A campanha aceita gente nova agora? */
export function pressaAberta(now: number): boolean {
  if (ligadaNoTeste) return true;
  return PRESSA.aprovada && now >= PRESSA.startsAt && now < PRESSA.endsAt;
}

/** Próxima virada (começo ou fim); null = nenhuma marcada. */
export function pressaProximaVirada(now: number): number | null {
  if (!PRESSA.aprovada) return null;
  return [PRESSA.startsAt, PRESSA.endsAt].find((t) => t > now) ?? null;
}

function derretendo(from: number, cents: number, now: number) {
  const passos = Math.max(0, Math.floor((now - from) / PRESSA.stepMs));
  const unitCents = Math.max(0, cents - passos * PRESSA.stepCents);
  const fim = from + Math.ceil(cents / PRESSA.stepCents) * PRESSA.stepMs;
  return { unitCents, nextAt: unitCents > 0 ? from + (passos + 1) * PRESSA.stepMs : null, endedAt: unitCents > 0 ? null : fim };
}

/** Quanto vale o desconto de uma pessoa num instante. */
export function pressaAt(s: PressaState, now: number): PressaNow {
  const congelado = s.frozenAt != null && s.frozenCents != null;
  if (congelado && now < s.frozenAt! + PRESSA.freezeMs) {
    const until = s.frozenAt! + PRESSA.freezeMs;
    return s.frozenCents! > 0
      ? { unitCents: s.frozenCents!, phase: "congelado", frozenUntil: until, canFreeze: false, nextAt: until, endedAt: null }
      : { unitCents: 0, phase: "fim", frozenUntil: null, canFreeze: false, nextAt: null, endedAt: s.frozenAt };
  }
  // Os 30 minutos passaram sem pedido: volta a derreter de onde parou.
  const d = congelado ? derretendo(s.frozenAt! + PRESSA.freezeMs, s.frozenCents!, now) : derretendo(s.startedAt, PRESSA.maxCents, now);
  return { ...d, phase: d.unitCents > 0 ? "derretendo" : "fim", frozenUntil: null, canFreeze: !congelado && d.unitCents > 0 };
}

const DIA_MS = 86_400_000;
/** O Brasil não tem horário de verão: Brasília é sempre UTC−3. */
const BRASILIA_MS = 3 * 3600_000;
const diaDe = (t: number) => Math.floor((t - BRASILIA_MS) / DIA_MS);
const porDia = PRESSA.porDia || process.env.NEXT_PUBLIC_PORDIA === "1";
/** A próxima meia-noite em Brasília. */
export const amanha = (now: number): number => (diaDe(now) + 1) * DIA_MS + BRASILIA_MS;

/**
 * Um desconto por dia (02/01/2027): o que derreteu ontem, ou antes, dá lugar a um novo; o de hoje, não. Sem isto, quem pôs a camiseta no
 * carrinho e saiu ficava sem banner e sem desconto até o fim da campanha. Quem já comprou com ele não ganha outro (uma vez por CPF).
 */
export function pressaRenova(s: PressaState, now: number): boolean {
  const { phase, endedAt } = pressaAt(s, now);
  return porDia && phase === "fim" && endedAt != null && diaDe(endedAt) < diaDe(now);
}

/** Algo feito em `antes` ficou para trás por causa do desconto novo de hoje? O pedido de ontem já voltou ao preço normal, e refazer sai por menos. */
export const descontoNovoDesde = (antes: number, now: number): boolean => porDia && pressaAberta(now) && diaDe(antes) < diaDe(now);

/** Para quem viu derreter hoje: a campanha ainda vai estar no ar amanhã? No último dia, não se promete outro. */
export const temOutroAmanha = (now: number): boolean => porDia && pressaAberta(now) && pressaAberta(amanha(now));

/**
 * Camiseta com preço especial, sem folga para os R$ 20: só entra quando o preço cheio passa do piso. Pelo preço, e não pela
 * data, para valer igual no servidor e no navegador. A E01 300G passa de R$ 149,90 para R$ 219,90 no dia em que o
 * desconto começa (src/lib/lancamentos.ts); se a troca atrasar alguns minutos, ela espera do
 * lado de fora: peça em preço especial não soma com outro desconto.
 */
const PISO_CENTS: Readonly<Record<string, number>> = { "camiseta-e01-social-club-oversized-texture": 20000 };

type Peca = { title: string; slug?: string | null; unitPriceCents: number };
const ehCamiseta = (l: Peca) => /^(camiseta|baby look)/i.test(l.title.trim()) && !isSaleSlug(l.slug);

/** Só camiseta conta (a Baby Look também é): moletom, ecobag, peça SALE e camiseta com preço especial ficam de fora. */
export function contaNaPressa(l: Peca): boolean {
  return ehCamiseta(l) && l.unitPriceCents >= (PISO_CENTS[l.slug ?? ""] ?? 0);
}

/** É camiseta, mas ficou de fora por já estar com preço especial: a loja diz isso na página e na linha do carrinho. */
export function foraPeloPreco(l: Peca): boolean {
  return ehCamiseta(l) && !contaNaPressa(l);
}
export const FORA_PELO_PRECO = "Já está com preço especial: fica fora do desconto que derrete.";

/** A regra inteira numa linha, para a pessoa ler antes de comprar (e não como erro no fim). */
export const PRESSA_REGRA = `R$\u00a0${PRESSA.maxCents / 100} por camiseta, uma vez por CPF, até ${new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }).format(PRESSA.endsAt - 1)}. Não vale para moletom, ecobag e SALE, nem soma com cupom.`;

/** "14h35" no horário de Brasília; com `fuso` null, no horário do aparelho (só no navegador: é a hora que a pessoa vê no celular). */
export function horaCurta(t: number | Date, fuso: string | null = "America/Sao_Paulo"): string {
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false, ...(fuso ? { timeZone: fuso } : {}) }).format(t).replace(":", "h");
}

/** Até quando vale, para ler na tela: "14h35" se é hoje, "03/01 às 07h05" se cai em outro dia. */
export function prazoCurto(t: number | Date, fuso: string | null = "America/Sao_Paulo", agora: number = Date.now()): string {
  const dia = (x: number | Date) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", ...(fuso ? { timeZone: fuso } : {}) }).format(x);
  return dia(t) === dia(agora) ? horaCurta(t, fuso) : `${dia(t)} às ${horaCurta(t, fuso)}`;
}

/** Estados com relógio diferente do de Brasília: no e-mail, a hora vai com "(horário de Brasília)". */
const OUTRO_FUSO = ["AC", "AM", "MS", "MT", "RO", "RR"];
export function horaNoEmail(t: number | Date, uf: string): string {
  return `${horaCurta(t)}${OUTRO_FUSO.includes(uf.trim().toUpperCase()) ? " (horário de Brasília)" : ""}`;
}

/** "R$ 18" (o desconto anda de real em real), sem quebrar entre o R$ e o número. */
export function reaisCurto(cents: number): string {
  return `R$\u00a0${cents % 100 ? (cents / 100).toFixed(2).replace(".", ",") : cents / 100}`;
}

// ----------------------------------------------------------------------------- pedido

type PedidoPressa = { paymentStatus: string; subtotalCents: number; discountCents: number; totalCents: number; promo: string | null; pressaCents: number; pressaUntil: Date | null; pressaExpiredAt: Date | null };

/** O desconto do pedido ainda está de pé (pago com ele, ou dentro do prazo)? */
export function pressaNoPedido(o: Pick<PedidoPressa, "pressaCents" | "pressaExpiredAt">): boolean {
  return o.pressaCents > 0 && o.pressaExpiredAt == null;
}

/** Quantas horas o pagamento fica aberto: até o prazo do desconto no pedido, entre `min` (o Pix pede 30 min; o link do cartão, 1 h) e `max`. */
export function horasDoPrazo(ate: Date | null | undefined, min: number, max: number, now: number = Date.now()): number {
  return Math.min(max, Math.max(min, ate ? (ate.getTime() - now) / 3600_000 : min));
}

/** Folga da volta ao preço normal feita em lote, longe da tela de quem está pagando. */
export const PRESSA_FOLGA_MS = 60_000;

/** Passou do prazo sem pagamento: o pedido tem de voltar ao preço normal. */
export function pressaVenceu(o: Pick<PedidoPressa, "paymentStatus" | "pressaCents" | "pressaUntil" | "pressaExpiredAt">, now: number = Date.now()): boolean {
  return pressaNoPedido(o) && o.paymentStatus === "pending" && o.pressaUntil != null && now >= o.pressaUntil.getTime();
}

/** Menor total que ainda paga este pedido: quem abriu o pagamento no prazo paga o valor que viu, mesmo se a notícia chega depois. */
export function totalAceito(o: Pick<PedidoPressa, "totalCents" | "pressaCents" | "pressaExpiredAt">): number {
  return o.pressaCents > 0 && o.pressaExpiredAt != null ? o.totalCents - o.pressaCents : o.totalCents;
}
