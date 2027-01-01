import { sql } from "drizzle-orm";
import { db } from "@/db";
import { Card } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { formatBRL, formatDateTime } from "@/lib/format";
import { PRESSA } from "@/lib/pressa";

/** Desconto com pressa: quantas pessoas começaram, congelaram, pediram e pagaram. Some do painel quando não há campanha nem dados. */
export async function PressaAgora() {
  await requireAdmin();
  const rows = await db.execute(sql`
    select
      (select count(*) from pressa)::int as comecaram,
      (select count(*) from pressa where frozen_at is not null)::int as congelaram,
      (select count(*) from orders where pressa_cents > 0 and payment_provider <> 'teste')::int as pediram,
      (select count(*) from orders where pressa_cents > 0 and payment_status = 'paid' and payment_provider <> 'teste')::int as pagaram,
      (select coalesce(sum(coalesce(paid_amount_cents, total_cents)), 0) from orders where pressa_cents > 0 and payment_status = 'paid' and payment_provider <> 'teste')::int as receita,
      (select coalesce(sum(pressa_cents), 0) from orders where pressa_cents > 0 and pressa_expired_at is null and payment_status = 'paid' and payment_provider <> 'teste')::int as desconto`);
  const r = rows[0] as Record<"comecaram" | "congelaram" | "pediram" | "pagaram" | "receita" | "desconto", number>;
  if (!PRESSA.aprovada && !r.comecaram) return null;
  const passos = [
    ["Puseram no carrinho", r.comecaram],
    ["Tocaram em Finalizar", r.congelaram],
    ["Fizeram o pedido", r.pediram],
    ["Pagaram", r.pagaram],
  ] as const;
  return (
    <div className="mt-6">
      <Card title={PRESSA.label}>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {passos.map(([nome, n], i) => (
            <div key={nome}>
              <dt className="text-xs text-neutral-500">{nome}</dt>
              <dd className="mt-0.5 text-2xl font-semibold tabular-nums">
                {n}
                {i > 0 && passos[i - 1][1] > 0 && <span className="ml-1.5 text-sm font-normal text-neutral-500">{Math.round((100 * n) / passos[i - 1][1])}%</span>}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-neutral-600">
          Vendeu {formatBRL(r.receita)} e deu {formatBRL(r.desconto)} de desconto. Vale de {formatDateTime(new Date(PRESSA.startsAt)).slice(0, 5)} a {formatDateTime(new Date(PRESSA.endsAt - 1)).slice(0, 5)} e sai sozinho.
        </p>
      </Card>
    </div>
  );
}
