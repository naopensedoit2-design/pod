import type { YdShipment } from "./youdraw";

/**
 * Pacotes de um pedido, do jeito que o cliente entende (página do pedido, e-mails e painel). Um pedido pode sair em mais de um pacote, de
 * lugares e transportadoras diferentes (a ecobag, por exemplo). A YouDraw manda as peças e as leituras de cada um no detalhe do pedido;
 * o texto delas é o da transportadora ("[Franca] Saída da encomenda expressa [FRC-SP]…"), traduzido aqui na hora de mostrar.
 */
export type Leitura = { em: string | null; status: string; descricao: string; lugar: string | null };
export type Pacote = {
  codigo: string;
  transportadora: string | null;
  url: string | null;
  status: string;
  postadoEm: string | null;
  entregueEm: string | null;
  itens: { sku: string; quantity: number }[];
  leituras: Leitura[];
};
export type SituacaoPacote = "etiqueta" | "caminho" | "saiu" | "entregue" | "problema";

/**
 * E-mails de entrega ao cliente ("a caminho" por pacote, 2 pacotes, saiu para entrega, entregue). DESLIGADOS até o dono aprovar os textos: e-mail a cliente só com
 * o ok dele. Os avisos ao dono (problema na entrega, pacote parado) não dependem disto.
 */
const APROVADO_PELO_DONO = false;
export const AVISOS_DE_ENTREGA = APROVADO_PELO_DONO || (process.env.VERCEL_ENV !== "production" && process.env.AVISOS_DE_ENTREGA === "1");

const semFuso = (s: string) => s.slice(0, 19);

/**
 * Algumas transportadoras chegam com a hora de Brasília marcada como se fosse UTC. Dá para saber: a postagem ou a entrega do mesmo pacote vem
 * com "-03:00" e o mesmo relógio da leitura. Se a YouDraw corrigir, a comparação deixa de bater e nada muda.
 */
function leiturasNoFusoCerto(s: YdShipment): Leitura[] {
  const locais = [s.shipped_at, s.delivered_at].filter((d): d is string => Boolean(d?.endsWith("-03:00"))).map(semFuso);
  const evs = s.tracking_events ?? [];
  const erradas = evs.some((e) => e.occurred_at && /(\+00:00|Z)$/.test(e.occurred_at) && locais.includes(semFuso(e.occurred_at)));
  return evs
    .map((e) => ({
      em: e.occurred_at ? (erradas ? `${semFuso(e.occurred_at)}-03:00` : e.occurred_at) : null,
      status: e.status ?? "other",
      descricao: e.description ?? "",
      lugar: e.location?.trim() || null,
    }))
    .sort((a, b) => (Date.parse(a.em ?? "") || 0) - (Date.parse(b.em ?? "") || 0));
}

/** Do formato da YouDraw para o da loja, na ordem em que os pacotes saíram. Etiqueta cancelada não aparece. */
export function pacotesDaYouDraw(shipments: YdShipment[] | undefined): Pacote[] {
  return (shipments ?? [])
    .filter((s) => s.tracking_code && s.status !== "canceled")
    .map((s) => {
      const leituras = leiturasNoFusoCerto(s);
      return {
        codigo: s.tracking_code,
        transportadora: s.carrier ?? null,
        url: s.tracking_url ?? null,
        status: s.status ?? "other",
        postadoEm: leituras[0]?.em ?? s.shipped_at ?? null,
        // a hora da leitura "entregue" é mais certa que a do resumo
        entregueEm: s.status === "delivered" ? (leituras.findLast((l) => l.status === "delivered")?.em ?? s.delivered_at ?? null) : null,
        itens: s.items ?? [],
        leituras,
      };
    })
    .sort((a, b) => (Date.parse(a.postadoEm ?? "") || Infinity) - (Date.parse(b.postadoEm ?? "") || Infinity));
}

const em = (lugar: string | null) => (lugar ? ` em ${lugar}` : "");

/** O que a leitura quer dizer, em português de gente. Sem regra para ela, vai o texto da transportadora sem as siglas. */
export function textoDaLeitura(ls: Leitura[], i: number): string {
  const l = ls[i];
  const d = l.descricao;
  if (l.status === "returned") return "Voltou para o remetente";
  if (l.status === "delivery_issue") return "Houve um problema na entrega";
  if (l.status === "delivered" || /entregue ao destinat|^\s*(encomenda|pedido|objeto) entregue\.?\s*$/i.test(d)) return "Entregue";
  if (/saiu para (a )?entrega/i.test(d)) return `Saiu para entrega${em(l.lugar)}`;
  if (/separad[oa] para (a )?(rota|entrega)/i.test(d)) return "Separado para entrega";
  if (/transfer[êe]ncia|sa[íi]da/i.test(d)) {
    const proximo = ls.slice(i + 1).find((x) => x.lugar && x.lugar !== l.lugar)?.lugar;
    if (l.lugar) return `Saiu de ${l.lugar} para ${proximo ?? "a próxima unidade"}`;
    return /para (a|o) base de entrega/i.test(d) ? "A caminho da base de entrega da sua região" : "Em viagem para a próxima unidade da transportadora";
  }
  if (/chegada|chegou/i.test(d)) {
    if (l.lugar) return `Chegou em ${l.lugar}`;
    return /base de entrega/i.test(d) ? "Chegou na base de entrega da sua região" : "Chegou em uma unidade da transportadora";
  }
  if (/pelo entregador|coletad|ao transportador/i.test(d)) return `Coletado pela transportadora${em(l.lugar)}`;
  if (/recebid/i.test(d)) return `Recebido pela transportadora${em(l.lugar)}`;
  const limpo = d.replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  return !limpo || /produ[çc][ãa]o|sob demanda/i.test(limpo) ? "Em andamento" : limpo;
}

/** O caminho do pacote, do mais novo para o mais antigo, sem leituras repetidas em seguida. */
export function caminhoDoPacote(p: Pacote): { texto: string; em: string | null }[] {
  const linhas = p.leituras.map((l, i) => ({ texto: textoDaLeitura(p.leituras, i), em: l.em }));
  return linhas.filter((l, i) => i === 0 || l.texto !== linhas[i - 1].texto).reverse();
}

export function situacaoDoPacote(p: Pacote): SituacaoPacote {
  if (p.status === "delivered") return "entregue";
  if (p.status === "delivery_issue" || p.status === "returned") return "problema";
  const ultima = p.leituras.length - 1;
  if (ultima < 0) return p.status === "in_transit" ? "caminho" : "etiqueta";
  return textoDaLeitura(p.leituras, ultima).startsWith("Saiu para entrega") ? "saiu" : "caminho";
}

export const SITUACAO_LABEL: Record<SituacaoPacote, string> = {
  etiqueta: "Pronto para envio",
  caminho: "A caminho",
  saiu: "Saiu para entrega",
  entregue: "Entregue",
  problema: "Problema na entrega",
};

type Item = { id: number; title: string; sku: string; ydSku: string | null; quantity: number };
export type PecaDoPacote<T extends Item> = { item: T; quantity: number };

/** Quais peças do pedido estão em cada pacote, e quais ainda não saíram. Se algum SKU não bater, não arrisca: `faltam` vem vazio. */
export function dividirPecas<T extends Item>(pacotes: Pacote[], itens: T[]): { porPacote: PecaDoPacote<T>[][]; faltam: PecaDoPacote<T>[] } {
  const resta = new Map(itens.map((i) => [i.id, i.quantity]));
  let tudoBate = pacotes.length > 0;
  const porPacote = pacotes.map((p) => {
    const pecas: PecaDoPacote<T>[] = [];
    if (!p.itens.length) tudoBate = false;
    for (const x of p.itens) {
      let q = x.quantity;
      for (const item of itens.filter((i) => i.ydSku === x.sku || i.sku === x.sku)) {
        const n = Math.min(q, resta.get(item.id) ?? 0);
        if (n <= 0) continue;
        pecas.push({ item, quantity: n });
        resta.set(item.id, (resta.get(item.id) ?? 0) - n);
        q -= n;
      }
      if (q > 0) tudoBate = false;
    }
    return pecas;
  });
  const faltam = itens.flatMap((item) => ((resta.get(item.id) ?? 0) > 0 ? [{ item, quantity: resta.get(item.id)! }] : []));
  return { porPacote, faltam: tudoBate ? faltam : [] };
}

/** "Camiseta Go Slow — Oversized Classic" → "Camiseta Go Slow". */
export const nomeCurto = (titulo: string) => titulo.split(" — ")[0].replace(/\s*\(brinde\)\s*$/i, "").trim();
/** "Ecobag Sabadin", "3 camisetas" ou "Camiseta X e Camiseta Y". */
export function nomeDasPecas(pecas: PecaDoPacote<Item>[]): string {
  const total = pecas.reduce((n, p) => n + p.quantity, 0);
  if (total > 2 && pecas.every((p) => /^camiseta/i.test(p.item.title))) return `${total} camisetas`;
  const nomes = pecas.map((p) => `${p.quantity > 1 ? `${p.quantity}x ` : ""}${nomeCurto(p.item.title)}`);
  return nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}` : (nomes[0] ?? "");
}

/** Frase do topo da página do pedido enviado. */
export function resumoDoEnvio(pacotes: Pacote[], faltam: number): string {
  const s = pacotes.map(situacaoDoPacote);
  const chegaram = s.filter((x) => x === "entregue").length;
  if (pacotes.length === 1 && !faltam)
    return { etiqueta: "Seu pedido está pronto para sair.", caminho: "Seu pedido está a caminho.", saiu: "Seu pedido saiu para entrega.", entregue: "Seu pedido foi entregue.", problema: "A transportadora registrou um problema na entrega. Já estamos de olho; se quiser, fale com a gente." }[s[0]];
  if (chegaram === pacotes.length && !faltam) return `Os ${pacotes.length} pacotes foram entregues.`;
  const base = faltam ? "Seu pedido sai em mais de um pacote" : `Seu pedido vem em ${pacotes.length} pacotes`;
  const abre = `${base}, porque as peças saem de lugares diferentes. Está tudo certo: eles podem chegar em dias diferentes.`;
  if (!chegaram) return abre;
  const aindaVem = pacotes.length - chegaram;
  return `${abre} ${chegaram === 1 ? "Um já foi entregue" : `${chegaram} já foram entregues`}${aindaVem ? (aindaVem === 1 ? " e o outro está a caminho." : ` e ${aindaVem} estão a caminho.`) : "."}`;
}
