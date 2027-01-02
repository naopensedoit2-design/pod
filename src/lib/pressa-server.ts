import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, pressa } from "@/db/schema";
import { onlyDigits } from "./format";
import { addEvent } from "./fulfillment";
import { ipDentroDoLimite } from "./limites";
import { formatBRL } from "./format";
import { PRESSA, PRESSA_FOLGA_MS, pressaAberta, pressaAt, pressaRenova, type PressaState } from "./pressa";
import { promoNowServer } from "./promo-server";

/**
 * Desconto com pressa no servidor: quando começou, com quanto congelou e quando o pedido volta ao preço normal. O navegador só
 * tem o número da linha, num cookie que a página não lê nem escreve: mudar a hora do celular ou o valor na tela não muda nada aqui.
 */
const COOKIE = "lento_pressa";
const COOKIE_DIAS = 30;

type Linha = typeof pressa.$inferSelect;
const estado = (l: Linha | null | undefined): PressaState | null =>
  l && !l.closedAt ? { startedAt: l.startedAt.getTime(), frozenAt: l.frozenAt?.getTime() ?? null, frozenCents: l.frozenCents } : null;

/** `chave`: o mesmo número do cookie, devolvido à página. Só serve quando o navegador recusa cookies; o cookie manda. */
async function minhaLinha(chave = ""): Promise<Linha | null> {
  for (const token of new Set([(await cookies()).get(COOKIE)?.value ?? "", chave])) {
    if (!/^[\w-]{20,40}$/.test(token)) continue;
    const l = await db.query.pressa.findFirst({ where: eq(pressa.token, token) });
    if (l) return l;
  }
  return null;
}

/** O que a página recebe: o estado, a chave de reserva e se a pessoa já comprou com o desconto (a loja para de oferecer). */
export type PressaResposta = { state: PressaState | null; chave: string; usada: boolean };
const resposta = (l: Linha | null): PressaResposta => ({ state: estado(l), chave: l?.token ?? "", usada: Boolean(l?.closedAt) });

/** Começa o desconto desta pessoa, ou devolve o que ela já tem (recarregar a página não recomeça; no dia seguinte, sim). null = não há. */
export async function comecarPressa(chave?: string): Promise<PressaResposta> {
  return resposta(await comecar(chave));
}

async function comecar(chave?: string): Promise<Linha | null> {
  const minha = await minhaLinha(chave);
  if (minha) {
    const s = estado(minha);
    if (!s || !pressaRenova(s, Date.now()) || !pressaAberta(promoNowServer())) return minha;
    if (await pagouComEle(minha)) return (await db.update(pressa).set({ closedAt: new Date() }).where(eq(pressa.id, minha.id)).returning())[0] ?? minha;
  }
  if (!pressaAberta(promoNowServer()) || !(await ipDentroDoLimite("pressa"))) return null;
  const token = randomBytes(18).toString("base64url");
  const [nova] = await db.insert(pressa).values({ token, startedAt: new Date() }).returning();
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: COOKIE_DIAS * 86_400 });
  return nova;
}

/** A última compra feita com este desconto foi paga? É uma vez por CPF: no dia seguinte não vem outro. */
async function pagouComEle(l: Linha): Promise<boolean> {
  if (!l.orderId) return false;
  const pago = and(eq(orders.id, l.orderId), eq(orders.paymentStatus, "paid"), sql`${orders.pressaCents} > 0`, isNull(orders.pressaExpiredAt));
  return Boolean(await db.query.orders.findFirst({ columns: { id: true }, where: pago }));
}

/** Congela o valor de agora, uma vez só. Quem chega direto ao checkout, sem passar pelo carrinho, começa e congela na hora. */
export async function congelarPressa(chave?: string, visto?: number): Promise<PressaResposta> {
  const minha = await comecar(chave);
  const atual = estado(minha);
  if (!minha || !atual || atual.frozenAt != null) return resposta(minha);
  const agora = Date.now();
  // Entre o toque e a chegada aqui, o valor pode ter virado: vale o que a pessoa viu, se era o de até 5 segundos atrás.
  const certo = pressaAt(atual, agora).unitCents;
  const unitCents = visto != null && visto === pressaAt(atual, agora - 5_000).unitCents ? visto : certo;
  if (unitCents <= 0) return resposta(minha);
  const [l] = await db
    .update(pressa)
    .set({ frozenAt: new Date(agora), frozenCents: unitCents })
    .where(and(eq(pressa.id, minha.id), isNull(pressa.frozenAt)))
    .returning();
  // dois toques ao mesmo tempo: vale o primeiro
  return resposta(l ?? (await db.query.pressa.findFirst({ where: eq(pressa.id, minha.id) })) ?? minha);
}

/** O CPF (ou o e-mail) já tem um pedido pago com este desconto? */
async function jaUsou(who: { document: string; email: string }): Promise<boolean> {
  const row = await db.query.orders.findFirst({
    columns: { id: true },
    where: and(
      eq(orders.paymentStatus, "paid"),
      sql`${orders.pressaCents} > 0`,
      isNull(orders.pressaExpiredAt),
      or(eq(sql`lower(${orders.email})`, who.email.trim().toLowerCase()), eq(sql`regexp_replace(${orders.document}, '\\D', '', 'g')`, onlyDigits(who.document))),
    ),
  });
  return Boolean(row);
}

/** O desconto de quem está comprando agora. `usada`: o CPF já comprou com ele, e a linha fecha aqui. */
export async function pressaDaCompra(who: { document: string; email: string; chave?: string }): Promise<{ id: number; state: PressaState } | { usada: true } | null> {
  const l = await minhaLinha(who.chave);
  const state = estado(l);
  if (!l || !state) return null;
  if (await jaUsou(who)) {
    await db.update(pressa).set({ closedAt: new Date() }).where(eq(pressa.id, l.id));
    return { usada: true };
  }
  return { id: l.id, state };
}

export async function ligarPedidoNaPressa(id: number, orderId: number) {
  await db.update(pressa).set({ orderId }).where(eq(pressa.id, id));
}

/**
 * Passou o prazo sem pagamento: o pedido volta ao preço normal (e o link do cartão é refeito no próximo toque). Com um código
 * Pix ainda valendo, espera ele vencer. Um pedido (na hora de pagar ou de abrir a página) ou todos (junto dos lembretes).
 */
export async function vencerPressa(orderId?: number, folgaMs: number = PRESSA_FOLGA_MS): Promise<number> {
  try {
    return await vencer(orderId, folgaMs);
  } catch (err) {
    console.error("[pressa] volta ao preço normal não feita:", (err as Error).name); // nunca impede de pagar: a próxima chamada tenta de novo
    return 0;
  }
}

async function vencer(orderId: number | undefined, folgaMs: number): Promise<number> {
  const voltou = await db
    .update(orders)
    .set({
      discountCents: sql`${orders.discountCents} - ${orders.pressaCents}`,
      totalCents: sql`${orders.totalCents} + ${orders.pressaCents}`,
      pressaExpiredAt: new Date(),
      checkoutUrl: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        orderId == null ? undefined : eq(orders.id, orderId),
        sql`${orders.pressaCents} > 0`,
        isNull(orders.pressaExpiredAt),
        eq(orders.paymentStatus, "pending"),
        eq(orders.status, "pending_payment"),
        sql`${orders.pressaUntil} < now() - make_interval(secs => ${folgaMs / 1000}::float8)`,
        sql`not exists (select 1 from pix_charges c where c.order_id = ${orders.id} and c.status in ('creating', 'pending') and (c.expires_at > now() or (c.expires_at is null and c.created_at > now() - interval '30 seconds')))`,
      ),
    )
    .returning({ id: orders.id, pressaCents: orders.pressaCents, totalCents: orders.totalCents });
  for (const o of voltou) await addEvent(o.id, "pressa_venceu", `${PRESSA.label}: o prazo para pagar passou. Saiu o desconto de ${formatBRL(o.pressaCents)} e o pedido voltou a ${formatBRL(o.totalCents)}.`);
  return voltou.length;
}

/** Entrou um pagamento feito no prazo, com a notícia chegando depois: o pedido fica com o valor que a pessoa viu e pagou. */
export async function devolverPressa(orderId: number) {
  const [o] = await db
    .update(orders)
    .set({ discountCents: sql`${orders.discountCents} + ${orders.pressaCents}`, totalCents: sql`${orders.totalCents} - ${orders.pressaCents}`, pressaExpiredAt: null, updatedAt: new Date() })
    .where(and(eq(orders.id, orderId), sql`${orders.pressaCents} > 0`, sql`${orders.pressaExpiredAt} is not null`))
    .returning({ cents: orders.pressaCents });
  if (o) await addEvent(orderId, "pressa_paga", `${PRESSA.label}: o pagamento foi feito no valor com desconto (${formatBRL(o.cents)}), que voltou ao pedido.`);
}
