/**
 * O Pix de um pedido, do jeito que a tela precisa. Conta pura, sem banco e sem rede: serve ao servidor (página, rota e
 * ações), ao navegador (tipos) e ao teste (npm run test:pix).
 */
export type PixState =
  /** Não há código, ou o que havia não serve mais: a tela oferece gerar. */
  | "none"
  /** O Mercado Pago ainda está gerando o código. */
  | "generating"
  | "waiting"
  /** O código venceu sem pagamento: a tela oferece gerar outro. */
  | "expired"
  | "paid"
  /** O pedido foi cancelado ou devolvido: não se paga mais. */
  | "closed";

export type PixView = {
  state: PixState;
  amountCents: number;
  /** Pix copia e cola; só com state "waiting". */
  code: string | null;
  /** Desenho do QR code (caminho de um SVG de `size` por `size`); só com state "waiting". */
  qr: { size: number; d: string } | null;
  expiresAt: string | null;
};

type Charge = { status: string; code: string | null; expiresAt: Date | null; createdAt: Date; amountCents: number };

/** Outra chamada está criando agora (a criação leva no máximo uns 13 s): espera por ela em vez de fazer outro código. */
export const CREATING_MS = 25_000;
/** Criada, mas sem o código pronto: depois disso vale mais fazer outra. */
export const NO_CODE_MS = 90_000;
/** Código com menos de 10 minutos de vida: ninguém abre o banco e paga com calma; ganha um novo. */
export const MIN_LEFT_MS = 10 * 60_000;

/** O código que existe ainda serve para mostrar a quem vai pagar agora? */
export function chargeIsLive(c: Charge, now: number, minLeftMs = MIN_LEFT_MS): boolean {
  const age = now - c.createdAt.getTime();
  if (c.status === "creating") return age < CREATING_MS;
  if (c.status !== "pending") return false;
  if (!c.code) return age < NO_CODE_MS;
  return !c.expiresAt || c.expiresAt.getTime() - now > minLeftMs;
}

export function pixState(c: Charge | null, order: { paid: boolean; closed: boolean }, now: number): PixState {
  if (order.paid) return "paid";
  if (order.closed) return "closed";
  if (!c) return "none";
  if (c.status === "paid") return "paid";
  if (c.status === "creating" || (c.status === "pending" && !c.code)) return chargeIsLive(c, now) ? "generating" : "none";
  // Quem já está com o código na tela pode pagar até o último minuto: aqui vale o vencimento, não a folga de quem vai começar.
  if (c.status === "pending") return c.expiresAt && c.expiresAt.getTime() <= now ? "expired" : "waiting";
  if (c.status === "expired") return "expired";
  return "none";
}
