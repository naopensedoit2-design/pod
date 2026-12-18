/**
 * "Pedidos de hoje chegam no início de janeiro": o prazo prometido (até N dias úteis, Configurações → Vendas e frete) virado
 * em época do mês, sem data exata. Conta dias úteis a partir do dia seguinte, em horário de Brasília (UTC−3, sem horário de
 * verão), pulando sábados, domingos e os feriados nacionais de data fixa. Sem dependência de servidor: roda no navegador.
 */
const FERIADOS = new Set(["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"]);
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const BRT_MS = 3 * 3600_000;

const mmdd = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

/** Dia (em Brasília, como data UTC à meia-noite) em que vence o prazo de `days` dias úteis contados de `nowMs`. */
export function arrivalDate(nowMs: number, days: number): Date {
  const brt = new Date(nowMs - BRT_MS);
  const d = new Date(Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate()));
  let left = Math.max(0, Math.round(days));
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6 && !FERIADOS.has(mmdd(d))) left--;
  }
  return d;
}

/** "no início de janeiro" (dia 1 a 10), "em meados de janeiro" (11 a 20), "no fim de janeiro" (21 em diante). */
export function monthPart(d: Date): string {
  const day = d.getUTCDate();
  const mes = MESES[d.getUTCMonth()];
  return day <= 10 ? `no início de ${mes}` : day <= 20 ? `em meados de ${mes}` : `no fim de ${mes}`;
}

/** "Pedidos de hoje chegam no início de janeiro" (null sem prazo configurado). */
export function arrivalText(nowMs: number, maxDays: number | null | undefined): string | null {
  if (!maxDays || maxDays <= 0) return null;
  return `Pedidos de hoje chegam ${monthPart(arrivalDate(nowMs, maxDays))}`;
}
