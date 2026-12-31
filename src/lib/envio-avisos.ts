import "server-only";
import { and, asc, eq, gt, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { orderEvents, orders } from "@/db/schema";
import { sendEmail } from "./email";
import { deliveredPackageEmail, outForDeliveryEmail, splitShipmentEmail } from "./email-templates";
import { AVISOS_DE_ENTREGA, dividirPecas, nomeDasPecas, pacotesDaYouDraw, situacaoDoPacote, type Pacote } from "./envio";
import { addEvent, addEventOnce, getOrderWithItems, notifyAdmin, syncOrderFromYouDraw } from "./fulfillment";
import { EVENTO_A_CAMINHO } from "./pos-venda";
import { getSettingsFresh } from "./settings";
import { isYouDrawConfigured, youdraw } from "./youdraw";

const HORA = 3600_000;
const ABERTOS = ["paid", "in_production", "shipped"];

/**
 * Busca os pacotes na YouDraw e guarda no pedido, no máximo uma vez a cada `minutos`. A YouDraw só avisa quando nasce um código ou o status
 * geral muda; as leituras do caminho a loja precisa buscar. Não manda e-mail. Devolve os pacotes novos, ou null (não era hora, ou falhou).
 */
export async function buscarPacotes(orderId: number, minutos = 15): Promise<Pacote[] | null> {
  if (!isYouDrawConfigured()) return null;
  // marca antes de buscar: várias visitas ao mesmo tempo fazem uma busca só
  const [o] = await db
    .update(orders)
    .set({ shipmentsAt: new Date() })
    .where(and(eq(orders.id, orderId), isNotNull(orders.ydOrderId), or(isNull(orders.shipmentsAt), lt(orders.shipmentsAt, new Date(Date.now() - minutos * 60_000)))))
    .returning({ code: orders.ydPublicCode, ydId: orders.ydOrderId });
  if (!o) return null;
  try {
    const yd = await youdraw.getOrder(o.code ?? o.ydId!);
    const pacotes = pacotesDaYouDraw(yd.shipments);
    await db.update(orders).set({ shipments: pacotes }).where(eq(orders.id, orderId));
    return pacotes;
  } catch (err) {
    console.error(`[envio] pedido ${orderId}: não deu para buscar os pacotes:`, (err as Error).message?.slice(0, 160));
    return null;
  }
}

/** Avisa o que mudou desde a última vez. Cada aviso sai uma vez só (evento gravado antes do envio), e nada velho é avisado. */
export async function avisarEntrega(orderId: number, baseUrl: string): Promise<void> {
  const order = await getOrderWithItems(orderId);
  const pacotes = order?.shipments ?? [];
  if (!order || order.paymentStatus !== "paid" || order.status === "canceled" || order.status === "refunded" || !pacotes.length) return;
  const agora = Date.now();
  const { porPacote, faltam } = dividirPecas(pacotes, order.items);

  for (const [i, p] of pacotes.entries()) {
    const qual = `Pacote ${i + 1} de ${pacotes.length} (${p.transportadora ?? "transportadora"}, ${p.codigo})${porPacote[i].length ? `: ${nomeDasPecas(porPacote[i])}` : ""}.`;
    const s = situacaoDoPacote(p);
    const ultima = Date.parse(p.leituras.at(-1)?.em ?? "") || 0;
    if (s === "problema" && (await addEventOnce(order.id, `envio_problema:${p.codigo}`, `Problema na entrega. ${qual}`)))
      await notifyAdmin(order.id, baseUrl, "Problema na entrega", `${qual} A transportadora registrou problema ou devolução. Fale com o cliente antes que ele pergunte.`);
    if ((s === "caminho" || s === "saiu") && ultima && agora - ultima > 6 * 24 * HORA && (await addEventOnce(order.id, `envio_parado:${p.codigo}`, `Pacote sem movimento há 6 dias. ${qual}`)))
      await notifyAdmin(order.id, baseUrl, "Pacote parado há 6 dias", `${qual} A última leitura foi há mais de 6 dias. Vale abrir um chamado na YouDraw e avisar o cliente.`);
  }
  if (!AVISOS_DE_ENTREGA) return;

  const settings = await getSettingsFresh();
  type Mail = { subject: string; html: string };
  const mandar = async (rotulo: string, mail: Mail) => {
    const r = await sendEmail({ to: order.email, ...mail, replyTo: settings.company.email || undefined });
    await addEvent(order.id, "email", r.ok ? `E-mail "${rotulo}" enviado ao cliente (${r.provider}).` : `Falha no e-mail "${rotulo}": ${r.error}`);
  };
  const enviar = async (tipo: string, rotulo: string, mail: Mail) => {
    if (await addEventOnce(order.id, tipo, `Aviso de entrega: ${rotulo}.`)) await mandar(rotulo, mail);
  };
  const envio = { pacotes, porPacote, faltam };

  // Entregue: até 2 dias depois. Pacotes que chegam juntos viram um e-mail só; quando não falta nada, é o do pedido inteiro
  const recentes = pacotes.filter((p) => situacaoDoPacote(p) === "entregue" && agora - (Date.parse(p.entregueEm ?? "") || 0) <= 48 * HORA);
  const novos: string[] = [];
  for (const p of recentes) if (await addEventOnce(order.id, `entregue:${p.codigo}`, `Pacote entregue (${p.transportadora ?? "transportadora"}, ${p.codigo}).`)) novos.push(p.codigo);
  if (novos.length) {
    const tudo = !faltam.length && pacotes.every((p) => situacaoDoPacote(p) === "entregue");
    await mandar(tudo ? "pedido entregue" : "chegou uma parte do pedido", deliveredPackageEmail(settings, baseUrl, order, envio));
  }
  // Saiu para entrega: só no mesmo dia (até 10 h depois da leitura)
  for (const [i, p] of pacotes.entries()) {
    if (situacaoDoPacote(p) === "saiu" && agora - (Date.parse(p.leituras.at(-1)?.em ?? "") || 0) < 10 * HORA)
      await enviar(`saiu:${p.codigo}`, "saiu para entrega", outForDeliveryEmail(settings, baseUrl, order, envio, i));
  }
  // Mais de um pacote: avisa quando o seguinte aparece, se o "a caminho" já tinha ido com menos pacotes
  if (pacotes.length > 1 && !recentes.length && pacotes.some((p) => situacaoDoPacote(p) !== "entregue")) {
    const [ev] = await db
      .select({ data: orderEvents.data })
      .from(orderEvents)
      .where(and(eq(orderEvents.orderId, order.id), eq(orderEvents.type, EVENTO_A_CAMINHO)))
      .orderBy(asc(orderEvents.id))
      .limit(1);
    const jaDito = Number((ev?.data as { pacotes?: unknown } | null)?.pacotes ?? 1);
    if (ev && pacotes.length > jaDito) await enviar(`pacotes:${pacotes.length}`, `pedido em ${pacotes.length} pacotes`, splitShipmentEmail(settings, baseUrl, order, envio));
  }
}

let ultimaRodada = 0;

/** "De carona" nas visitas da loja: atualiza até 3 pedidos a caminho por vez, cada um no máximo a cada 40 min. O cron diário cobre o resto. */
export async function maybeAtualizarEnvios(baseUrl: string): Promise<void> {
  if (!isYouDrawConfigured() || Date.now() - ultimaRodada < 5 * 60_000) return;
  ultimaRodada = Date.now();
  try {
    const lista = await db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          isNotNull(orders.ydOrderId),
          eq(orders.paymentStatus, "paid"),
          inArray(orders.status, ABERTOS),
          gt(orders.createdAt, new Date(Date.now() - 45 * 24 * HORA)),
          or(isNull(orders.shipmentsAt), lt(orders.shipmentsAt, new Date(Date.now() - 40 * 60_000))),
        ),
      )
      .orderBy(sql`${orders.shipmentsAt} asc nulls first`)
      .limit(3);
    for (const o of lista) await atualizarEnvio(o.id, baseUrl);
  } catch (err) {
    console.error("[envio] atualização de carona falhou:", (err as Error).message?.slice(0, 160));
  }
}

/** Status, pacotes e avisos de um pedido (cron, carona e webhook). */
export async function atualizarEnvio(orderId: number, baseUrl: string) {
  const r = await syncOrderFromYouDraw(orderId, baseUrl);
  if (r.ok) await avisarEntrega(orderId, baseUrl);
  return r;
}
