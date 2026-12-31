/** Pacotes do pedido (src/lib/envio.ts): tradução das leituras, fuso, situação e divisão das peças. Sem banco nem rede. Uso: npm run test:envio */
import assert from "node:assert/strict";
import { caminhoDoPacote, dividirPecas, nomeDasPecas, pacotesDaYouDraw, resumoDoEnvio, situacaoDoPacote } from "../src/lib/envio";
import type { YdShipment } from "../src/lib/youdraw";

let ok = 0;
const check = (name: string, fn: () => void) => {
  try {
    fn();
    ok++;
  } catch (err) {
    console.error(`FALHOU  ${name}\n        ${(err as Error).message.split("\n").slice(0, 8).join("\n        ")}`);
    process.exitCode = 1;
  }
};
const ev = (occurred_at: string, description: string, location: string | null = null, status = "in_transit") => ({ occurred_at, description, location, status });

const camisetas: YdShipment = {
  tracking_code: "TESTE-JT-2", carrier: "J&T Express", provider: "youdraw_shipping", tracking_url: null, status: "in_transit",
  shipped_at: "2026-12-24T15:31:00+00:00", delivered_at: null, items: [{ sku: "A", quantity: 1 }, { sku: "B", quantity: 2 }],
  tracking_events: [
    ev("2026-12-24T15:31:00+00:00", "Encomenda retirada pelo entregador", "Franca"),
    ev("2026-12-27T10:55:14+00:00", "[Franca] Saída da encomenda expressa [F FRC-SP] enviada para [SP RBP]", "Franca"),
    ev("2026-12-27T15:12:52+00:00", "[Ribeirão Preto] Chegada da encomenda expressa [SP RBP]", "Ribeirão Preto"),
    ev("2026-12-27T15:40:00+00:00", "[Ribeirão Preto] Chegada da encomenda expressa [SP RBP]", "Ribeirão Preto"),
    ev("2026-12-27T22:50:24+00:00", "[Ribeirão Preto] Saída da encomenda expressa [SP RBP] enviada para [SC BNU]", "Ribeirão Preto"),
  ],
};
const ecobag: YdShipment = {
  tracking_code: "TESTE-IM-1", carrier: "iMile", provider: "smart_envios", tracking_url: null, status: "delivered",
  shipped_at: "2026-12-22T12:31:55-03:00", delivered_at: "2026-12-30T13:09:19-03:00", items: [{ sku: "BAG", quantity: 1 }],
  tracking_events: [
    ev("2026-12-22T12:31:55+00:00", "Pedido coletado para ser entregue a transportadora escolhida."),
    ev("2026-12-22T17:58:00+00:00", "Pedido recebido na Base."),
    ev("2026-12-24T02:27:12+00:00", "Pedido em transferência da unidade da iMile (CC SPW) para o centro de distribuição da iMile (CDC-SP)."),
    ev("2026-12-29T16:46:00+00:00", "Pedido em transferência do centro de distribuição regional da iMile (RDC) para a base de entrega da iMile (DS)."),
    ev("2026-12-30T02:08:31+00:00", "Pedido chegou à base de entrega da iMile (DS)."),
    ev("2026-12-30T03:30:07+00:00", "Pedido separado para a rota de entrega."),
    ev("2026-12-30T03:30:08+00:00", "Pedido saiu para entrega ao destinatário."),
    ev("2026-12-30T13:09:19+00:00", "Pedido entregue ao destinatário.", null, "delivered"),
  ],
};
const itens = [
  { id: 1, title: "Camiseta Go Slow — Oversized Classic", sku: "x", ydSku: "A", quantity: 1 },
  { id: 2, title: "Camiseta Caramelo — Oversized Classic", sku: "y", ydSku: "B", quantity: 2 },
  { id: 3, title: "Ecobag Sabadin — Lento Run Club (brinde)", sku: "z", ydSku: "BAG", quantity: 1 },
];
const dois = pacotesDaYouDraw([camisetas, ecobag]);

check("ordem: o que saiu primeiro é o pacote 1", () => assert.deepEqual(dois.map((p) => p.codigo), ["TESTE-IM-1", "TESTE-JT-2"]));
check("leituras com cidade, da mais nova para a mais antiga, sem repetir", () =>
  assert.deepEqual(caminhoDoPacote(dois[1]).map((l) => l.texto), ["Saiu de Ribeirão Preto para a próxima unidade", "Chegou em Ribeirão Preto", "Saiu de Franca para Ribeirão Preto", "Coletado pela transportadora em Franca"]));
check("leituras sem cidade viram frases, sem siglas", () =>
  assert.deepEqual(caminhoDoPacote(dois[0]).map((l) => l.texto), ["Entregue", "Saiu para entrega", "Separado para entrega", "Chegou na base de entrega da sua região", "A caminho da base de entrega da sua região", "Em viagem para a próxima unidade da transportadora", "Recebido pela transportadora", "Coletado pela transportadora"]));
check("hora de Brasília marcada como UTC é corrigida; a que está certa não muda", () => {
  assert.equal(dois[0].entregueEm, "2026-12-30T13:09:19-03:00");
  assert.equal(dois[1].leituras[0].em, "2026-12-24T15:31:00+00:00");
});
check("situação de cada pacote", () => {
  assert.deepEqual(dois.map(situacaoDoPacote), ["entregue", "caminho"]);
  const saiu = pacotesDaYouDraw([{ ...camisetas, tracking_events: [...camisetas.tracking_events!, ev("2026-12-31T10:00:00+00:00", "Encomenda saiu para entrega", "Niterói")] }]);
  assert.equal(situacaoDoPacote(saiu[0]), "saiu");
  assert.equal(caminhoDoPacote(saiu[0])[0].texto, "Saiu para entrega em Niterói");
  assert.equal(situacaoDoPacote(pacotesDaYouDraw([{ ...camisetas, status: "delivery_issue" }])[0]), "problema");
  assert.equal(situacaoDoPacote(pacotesDaYouDraw([{ ...camisetas, status: "label_created", tracking_events: [] }])[0]), "etiqueta");
});
check("etiqueta cancelada some; sem código também", () => assert.equal(pacotesDaYouDraw([{ ...camisetas, status: "canceled" }, { ...ecobag, tracking_code: "" }]).length, 0));
check("peças de cada pacote", () => {
  const d = dividirPecas(dois, itens);
  assert.deepEqual(d.porPacote.map(nomeDasPecas), ["Ecobag Sabadin", "3 camisetas"]);
  assert.equal(d.faltam.length, 0);
});
check("só a ecobag saiu: as camisetas aparecem em preparo", () => assert.equal(nomeDasPecas(dividirPecas([dois[0]], itens).faltam), "3 camisetas"));
check("SKU que não bate, ou pacote sem peças: não inventa o que falta", () => {
  assert.equal(dividirPecas([{ ...dois[0], itens: [{ sku: "OUTRO", quantity: 1 }] }], itens).faltam.length, 0);
  assert.equal(dividirPecas([{ ...dois[0], itens: [] }], itens).faltam.length, 0);
});
check("frase do topo", () => {
  assert.match(resumoDoEnvio(dois, 0), /vem em 2 pacotes.*Um já foi entregue e o outro está a caminho\.$/);
  assert.equal(resumoDoEnvio([dois[1]], 0), "Seu pedido está a caminho.");
  assert.match(resumoDoEnvio([dois[0]], 3), /sai em mais de um pacote.*Um já foi entregue\.$/);
  assert.equal(resumoDoEnvio([dois[0], { ...dois[1], status: "delivered" }], 0), "Os 2 pacotes foram entregues.");
});
check("texto desconhecido vai sem siglas, e nunca fala em produção", () => {
  const p = (d: string) => caminhoDoPacote(pacotesDaYouDraw([{ ...camisetas, tracking_events: [ev("2026-12-24T15:31:00+00:00", d)] }])[0])[0].texto;
  assert.equal(p("[Franca] Fiscalização na divisa (SEFAZ-MG)"), "Fiscalização na divisa");
  assert.equal(p("Em produção"), "Em andamento");
});
console.log(`${ok} conferências ok`);
