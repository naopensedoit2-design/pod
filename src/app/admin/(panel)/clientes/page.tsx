import type { Metadata } from "next";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { Card, LinkButton, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { CLUB_PURCHASE_SOURCE, clubSourceLabel } from "@/lib/clube-origem";
import { formatBRL, formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Clientes e leads" };

export default async function CustomersPage() {
  await requireAdmin();
  const [customers, leads, [club]] = await Promise.all([
    db.execute<{ email: string; name: string; phone: string; orders: number; spent: number; last: string }>(sql`
      select lower(email) as email, max(name) as name, max(phone) as phone,
        count(*) filter (where payment_status = 'paid')::int as orders,
        coalesce(sum(coalesce(paid_amount_cents, total_cents)) filter (where payment_status = 'paid'), 0)::int as spent,
        max(created_at) as last
      from orders group by lower(email) order by spent desc, last desc limit 300`),
    db.execute<{ id: number; email: string; name: string; source: string; created_at: string; saiu: boolean }>(sql`
      select s.id, s.email, s.name, s.source, s.created_at,
        exists (select 1 from data_patches d where d.id = 'newsletter-unsub:' || lower(s.email)) as saiu
      from subscribers s order by s.created_at desc, s.id desc limit 300`),
    db.execute<{ total: number; compra: number }>(sql`
      select count(*)::int as total, count(*) filter (where source = ${CLUB_PURCHASE_SOURCE})::int as compra from subscribers`),
  ]);
  const buyers = [...customers];
  const repeat = buyers.filter((c) => c.orders > 1).length;
  const abandoned = buyers.filter((c) => c.orders === 0).length;

  return (
    <>
      <PageHeader
        title="Clientes e leads"
        description={`${buyers.length} cliente(s) · ${repeat} recompraram · ${abandoned} só iniciaram o checkout · ${club.total} no clube`}
        actions={
          <>
            <LinkButton href="/admin/clientes/exportar?tipo=clientes" variant="secondary" size="sm" external>
              Exportar clientes (CSV)
            </LinkButton>
            <LinkButton href="/admin/clientes/exportar?tipo=leads" variant="secondary" size="sm" external>
              Exportar clube (CSV)
            </LinkButton>
          </>
        }
      />
      <p className="mb-4 text-sm text-neutral-500">
        Dica de retenção: quem iniciou o checkout e não pagou aparece com 0 pedidos. Chame no WhatsApp pelo detalhe do pedido em{" "}
        <Link href="/admin/pedidos?status=pending_payment" className="underline">
          Aguardando pagamento
        </Link>
        . Exporte os CSVs para criar públicos no Meta/TikTok Ads.
      </p>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Clientes">
          <div className="-m-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-neutral-50 text-left text-xs text-neutral-500">
                <tr>
                  <th className="px-5 py-2 font-medium">Cliente</th>
                  <th className="px-2 py-2 font-medium">Pedidos pagos</th>
                  <th className="px-2 py-2 font-medium">Total</th>
                  <th className="px-5 py-2 font-medium">Último</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {buyers.map((c) => (
                  <tr key={c.email}>
                    <td className="px-5 py-2">
                      <Link href={`/admin/pedidos?q=${encodeURIComponent(c.email)}`} className="font-medium hover:underline">
                        {c.name}
                      </Link>
                      <p className="text-xs text-neutral-500">{c.email}</p>
                    </td>
                    <td className="px-2 py-2 tabular-nums">{c.orders}</td>
                    <td className="px-2 py-2 tabular-nums">{formatBRL(c.spent)}</td>
                    <td className="px-5 py-2 text-xs text-neutral-500">{formatDate(c.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title={`Clube (${club.total})`}>
          <p className="mb-3 text-xs text-neutral-500">
            Quem deixou o e-mail no site e quem comprou ({club.compra} {club.compra === 1 ? "entrou" : "entraram"} pela compra). Entra sozinho quando o pagamento é confirmado.
          </p>
          <ul className="-my-2 divide-y text-sm">
            {leads.map((l) => (
              <li key={l.id} className="flex justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate">{l.email}</span>
                  <span className="block truncate text-xs text-neutral-500">
                    {clubSourceLabel(l.source)}
                    {l.name && ` · ${l.name}`}
                    {l.saiu && " · saiu da lista"}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-neutral-400">{formatDate(l.created_at)}</span>
              </li>
            ))}
            {leads.length === 0 && <li className="py-2 text-neutral-500">Ninguém na lista ainda.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
