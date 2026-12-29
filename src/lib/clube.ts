import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { CLUB_PURCHASE_SOURCE } from "./clube-origem";

/**
 * Quem compra entra no clube (dono, 29/12/2026): o pagamento confirmado grava o cliente na lista (`subscribers`), com a origem
 * "compra". Só grava: nenhum e-mail sai daqui (o de boas-vindas traz cupom de 1ª compra, que não serve para quem já comprou).
 * Ficam de fora os pedidos de teste e quem já pediu para sair da lista (`newsletter-unsub:` em data_patches, src/lib/newsletter.ts).
 * Quem já estava na lista continua com a origem e a data de quando entrou; só ganha o nome, se faltava.
 * Os clientes de antes desta data entram uma vez, na publicação (applyClubeCompradores em scripts/migrate.mjs, mesma regra).
 */
export async function joinClubFromOrder(orderId: number): Promise<boolean> {
  const rows = await db.execute<{ novo: boolean }>(sql`
    insert into subscribers (email, name, source)
    select lower(trim(o.email)), trim(o.name), ${CLUB_PURCHASE_SOURCE}
    from orders o
    where o.id = ${orderId} and o.payment_status = 'paid' and trim(o.email) <> ''
      and o.payment_provider is distinct from 'teste' and lower(trim(coalesce(o.utm->>'utm_source', ''))) <> 'teste'
      and not exists (select 1 from data_patches d where d.id = 'newsletter-unsub:' || lower(trim(o.email)))
    on conflict (email) do update set name = excluded.name where subscribers.name = '' and excluded.name <> ''
    returning (xmax = 0) as novo`);
  return Boolean(rows[0]?.novo);
}
