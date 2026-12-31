import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, asc, eq, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { Card, LinkButton, Notice, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { diaHora, textoDoBoletim } from "@/lib/boletim";
import { onlyDigits } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { getBaseUrl } from "@/lib/site-url";
import { TextoDoBoletim } from "./texto";

export const metadata: Metadata = { title: "Registro para boletim" };

/** Junta os pedidos não pagos do mesmo comprador (CPF ou e-mail) com o que a loja registrou: a base de um boletim de ocorrência. */
export default async function BoletimPage({ params }: PageProps<"/admin/pedidos/[id]/boletim">) {
  await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const pedido = await db.query.orders.findFirst({ where: eq(orders.id, id), columns: { id: true, number: true, document: true, email: true } });
  if (!pedido) notFound();
  const cpf = onlyDigits(pedido.document);
  const mesmoCpf = cpf ? eq(sql`regexp_replace(${orders.document}, '\\D', '', 'g')`, cpf) : undefined;
  const [pedidos, settings, site] = await Promise.all([
    db.query.orders.findMany({ where: and(ne(orders.paymentStatus, "paid"), or(mesmoCpf, eq(sql`lower(${orders.email})`, pedido.email.toLowerCase()))), orderBy: [asc(orders.createdAt)], limit: 100 }),
    getSettings(),
    getBaseUrl(),
  ]);
  const ips = [...new Set(pedidos.map((p) => p.clientIp).filter(Boolean))] as string[];
  return (
    <>
      <PageHeader
        title="Registro para boletim"
        description={`${pedidos.length} pedido(s) sem pagamento deste comprador`}
        actions={
          <LinkButton href={`/admin/pedidos/${pedido.id}`} variant="secondary" size="sm">
            ← Voltar
          </LinkButton>
        }
      />
      <div className="max-w-3xl space-y-6">
        <Notice tone="blue">Leia antes de enviar e mude o que quiser. O CPF e os e-mails podem ser de outra pessoa: registre o fato, sem acusar o dono do CPF.</Notice>
        {pedidos.length ? (
          <Card title="Texto do boletim">
            <TextoDoBoletim inicial={textoDoBoletim(pedidos, { nome: settings.brand.name, site })} />
          </Card>
        ) : (
          <Notice>Este comprador não tem pedido sem pagamento.</Notice>
        )}
        <Card title="IPs registrados">
          {ips.length ? (
            <ul className="space-y-3 text-sm">
              {ips.map((ip) => (
                <li key={ip}>
                  <p className="font-mono break-all">{ip}</p>
                  <p className="text-xs text-neutral-500">
                    {pedidos
                      .filter((p) => p.clientIp === ip)
                      .map((p) => `#${p.number}, ${diaHora(p.createdAt)}`)
                      .join(" · ")}
                  </p>
                  <a href={`https://registro.br/tecnologia/ferramentas/whois/?search=${encodeURIComponent(ip)}`} target="_blank" rel="noreferrer" className="text-xs underline">
                    Ver de qual provedor é
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-500">Nenhum IP guardado nestes pedidos. A loja apaga o IP 30 dias depois do pedido, menos o de compradores bloqueados.</p>
          )}
        </Card>
      </div>
    </>
  );
}
