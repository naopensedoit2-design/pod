/** Limites do que o navegador guarda da origem da visita (tracking.tsx) e do que o checkout aceita (actions.ts). */
export const UTM_MAX = 200;
/** O fbclid passa de 200 caracteres e, cortado, não vale nada para a Meta. */
export const FBCLID_MAX = 500;

type FbcInput = { fbc?: string | null; utm?: Record<string, string> | null; createdAt: Date };

/**
 * Clique do anúncio no formato da Meta (fb.1.<hora do clique em ms>.<fbclid>). Vale o cookie _fbc do pixel; sem ele, o
 * fbclid guardado com a hora do clique (utm.at) ou, na falta dela, a do pedido. Nunca a hora do pagamento.
 */
export function resolveFbc({ fbc, utm, createdAt }: FbcInput): string | null {
  if (fbc) return fbc;
  const id = utm?.fbclid;
  // No limite exato, foi cortado (200 = visitas de antes de 24/12/2026): a Meta não reconhece um pedaço do código.
  if (!id || id.length === UTM_MAX || id.length >= FBCLID_MAX) return null;
  const at = Number(utm?.at);
  const click = Number.isInteger(at) && at > 1e12 && at <= createdAt.getTime() ? at : createdAt.getTime();
  return `fb.1.${click}.${id}`;
}

const FB_COOKIE = /^fb\.\d\.\d{10,16}\.[\w.-]+$/;

/** Cookie _fbp ou _fbc com o formato esperado; qualquer outra coisa é descartada. */
export function cleanFbCookie(v: string | undefined): string | null {
  return v && v.length <= FBCLID_MAX + 100 && FB_COOKIE.test(v) ? v : null;
}
