import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getAdmin } from "@/lib/auth";
import { clubSourceLabel } from "@/lib/clube-origem";

/** Texto que começa com = + - @ vira fórmula no Excel: o apóstrofo desliga (telefone e número continuam como estão). */
const celula = (v: string | number | null) => String(v ?? "").replace(/^(?=[=+\-@\t\r])(?![+-]?[\d\s().,-]+$)/, "'");
const csv = (rows: (string | number | null)[][]) =>
  "﻿" + rows.map((r) => r.map((v) => `"${celula(v).replace(/"/g, '""')}"`).join(";")).join("\n");

export async function GET(req: Request) {
  if (!(await getAdmin())) return new Response("Não autorizado", { status: 401 });
  const tipo = new URL(req.url).searchParams.get("tipo");
  let body: string;
  if (tipo === "leads") {
    // Quem pediu para sair vai marcado: não pode entrar em nenhum envio.
    const rows = await db.execute<{ email: string; name: string; source: string; created_at: string | Date; saiu: boolean }>(sql`
      select s.email, s.name, s.source, s.created_at,
        exists (select 1 from data_patches d where d.id = 'newsletter-unsub:' || lower(s.email)) as saiu
      from subscribers s order by s.created_at desc, s.id desc`);
    body = csv([
      ["email", "nome", "origem", "data", "situacao"],
      ...[...rows].map((r) => [r.email, r.name, clubSourceLabel(r.source), new Date(r.created_at).toISOString(), r.saiu ? "saiu da lista" : "ativo"]),
    ]);
  } else {
    const rows = await db.execute<{ email: string; name: string; phone: string; city: string; state: string; orders: number; spent: number }>(sql`
      select lower(email) as email, max(name) as name, max(phone) as phone, max(city) as city, max(state) as state,
        count(*) filter (where payment_status = 'paid')::int as orders,
        coalesce(sum(coalesce(paid_amount_cents, total_cents)) filter (where payment_status = 'paid'), 0)::int as spent
      from orders group by lower(email) order by spent desc`);
    body = csv([
      ["email", "nome", "telefone", "cidade", "uf", "pedidos_pagos", "total_gasto"],
      ...[...rows].map((r) => [r.email, r.name, r.phone, r.city, r.state, r.orders, (r.spent / 100).toFixed(2).replace(".", ",")]),
    ]);
  }
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${tipo === "leads" ? "clube" : "clientes"}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
