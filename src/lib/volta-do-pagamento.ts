import { descontoNovoDesde } from "./pressa";
import { safeLocal, safeSession } from "./safe-storage";

/**
 * Quem sai do checkout para a página de pagamento (InfinitePay) e volta sem passar pela página do pedido: pelo botão do navegador ou
 * digitando a loja de novo. O cartão pode não ter passado, e a InfinitePay não conta à loja. Sem isto a pessoa caía no checkout de
 * novo, sem saber que o pedido estava guardado, e refazer a compra criava outro pedido. Fica só nesta aba: o código do pedido e a hora.
 */
/** Trava: `false` deixa tudo como era. Ligada em 02/01 com o ok do dono. */
const APROVADA = true;
export const VOLTA_NO_AR: boolean = APROVADA || process.env.NEXT_PUBLIC_VOLTA === "1";

/**
 * Trava da segunda parte: a faixa "ou no cartão" na barra fixa, o aviso "Seu pedido está guardado" no checkout e a mesma compra no mesmo
 * pedido (src/lib/mesmo-pedido.ts). `false` deixa tudo como era. Ligada em 02/01 com o ok do dono.
 */
const AJUSTES_APROVADOS = true;
export const AJUSTES_NO_AR: boolean = AJUSTES_APROVADOS || process.env.NEXT_PUBLIC_AJUSTES === "1";

const CHAVE = "loja-foi-pagar";
const VALE_MS = 24 * 3600_000;

/** O código do pedido guardado, se ainda vale. */
export function pedidoDaVolta(cru: string | null, agora: number): string | null {
  try {
    const v = JSON.parse(cru ?? "null") as { token?: unknown; em?: unknown } | null;
    const vale = typeof v?.token === "string" && /^[\w-]{16,64}$/.test(v.token) && typeof v.em === "number" && agora - v.em >= 0 && agora - v.em < VALE_MS;
    return vale ? (v.token as string) : null;
  } catch {
    return null;
  }
}

export function foiPagar(token: string): void {
  if (!VOLTA_NO_AR) return;
  safeSession.setItem(CHAVE, JSON.stringify({ token, em: Date.now() }));
}

/** Uma vez só: quem volta ao checkout depois (para mudar os dados ou comprar outra coisa) encontra o checkout normal. */
export function voltouDoPagamento(): string | null {
  const token = pedidoDaVolta(safeSession.getItem(CHAVE), Date.now());
  safeSession.removeItem(CHAVE);
  return token;
}

/** Endereço da página do pedido para quem voltou sem pagar: ela diz que o pedido está guardado e oferece o Pix. */
export const paginaDaVolta = (token: string) => `/pedido/${token}?voltou=1`;

/**
 * O último pedido deste navegador e as peças dele. Quem chega ao checkout com as mesmas peças vê "Seu pedido está guardado" e volta a ele
 * com um toque, sem digitar nada (em 02/01 o dono saiu da tela do pedido sem querer, e o checkout fez outro igual).
 */
const CHAVE_GUARDADO = "loja-pedido-guardado";
type Peca = { variantId: number; quantity: number };
const pecasDe = (p: Peca[]) => p.map((l) => `${l.variantId}x${l.quantity}`).sort().join(" ");

/** O código guardado, se é destas mesmas peças e ainda vale. */
export function pedidoDestasPecas(cru: string | null, pecas: Peca[], agora: number): string | null {
  const token = pedidoDaVolta(cru, agora);
  if (!token || !pecas.length) return null;
  const g = JSON.parse(cru ?? "{}") as { pecas?: unknown; em: number };
  return g.pecas === pecasDe(pecas) && !descontoNovoDesde(g.em, agora) ? token : null;
}

export function guardarPedido(token: string, pecas: Peca[]): void {
  safeLocal.setItem(CHAVE_GUARDADO, JSON.stringify({ token, em: Date.now(), pecas: pecasDe(pecas) }));
}

export const pedidoGuardado = (pecas: Peca[]): string | null => (AJUSTES_NO_AR ? pedidoDestasPecas(safeLocal.getItem(CHAVE_GUARDADO), pecas, Date.now()) : null);

/** Pago ou cancelado: o checkout não fala mais dele. */
export function esquecerPedido(token: string): void {
  if (safeLocal.getItem(CHAVE_GUARDADO)?.includes(`"${token}"`)) safeLocal.removeItem(CHAVE_GUARDADO);
}

/** O mesmo que `paginaDaVolta`, para quem veio pelo aviso do checkout (não conta como volta do pagamento). */
export const paginaDoAviso = (token: string) => `/pedido/${token}?voltou=aviso`;
