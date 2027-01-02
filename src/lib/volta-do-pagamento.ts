import { safeSession } from "./safe-storage";

/**
 * Quem sai do checkout para a página de pagamento (InfinitePay) e volta sem passar pela página do pedido: pelo botão do navegador ou
 * digitando a loja de novo. O cartão pode não ter passado, e a InfinitePay não conta à loja. Sem isto a pessoa caía no checkout de
 * novo, sem saber que o pedido estava guardado, e refazer a compra criava outro pedido. Fica só nesta aba: o código do pedido e a hora.
 */
/** Trava: `false` deixa tudo como era. Só liga com o ok do dono. Fora de produção, `NEXT_PUBLIC_VOLTA=1` no build mostra a tela. */
const APROVADA = false;
export const VOLTA_NO_AR: boolean = APROVADA || process.env.NEXT_PUBLIC_VOLTA === "1";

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
