/** Contas do "Desconto com pressa" (src/lib/pressa.ts e quoteCart). Rode: npm run test:pressa */
import { chargeIsLive } from "../src/lib/pix-view";
import { pixDuration } from "../src/lib/mercadopago-order";
import { cobreOPedido } from "../src/lib/pagamento-valor";
import { amanha, contaNaPressa, foraPeloPreco, horaCurta, horaNoEmail, horasDoPrazo, prazoCurto, PRESSA, pressaAberta, pressaAt, pressaNoPedido, pressaRenova, pressaVenceu, temOutroAmanha, totalAceito } from "../src/lib/pressa";
import { promoOrderLabel, quoteCart, type QuoteCoupon } from "../src/lib/promo";

let ok = 0;
let falhas = 0;
function check(nome: string, veio: unknown, esperado: unknown) {
  const a = JSON.stringify(veio);
  const b = JSON.stringify(esperado);
  if (a === b) {
    ok++;
    console.log(`ok  ${nome}: ${a}`);
  } else {
    falhas++;
    console.error(`ERRO ${nome}: veio ${a}, esperado ${b}`);
  }
}
const MIN = 60_000;
const T = Date.parse("2027-01-06T20:00:00-03:00");
const novo = { startedAt: T, frozenAt: null, frozenCents: null };
const em = (s: Parameters<typeof pressaAt>[0], min: number) => pressaAt(s, T + min * MIN);

check("minuto 0", em(novo, 0).unitCents, 2000);
check("59 segundos: ainda inteiro", em(novo, 59 / 60).unitCents, 2000);
check("1 minuto", em(novo, 1).unitCents, 1900);
check("13 minutos", em(novo, 13).unitCents, 700);
check("19 min e 59 s", em(novo, 19.98).unitCents, 100);
check("20 minutos: acabou", [em(novo, 20).unitCents, em(novo, 20).phase, em(novo, 20).endedAt === T + 20 * MIN], [0, "fim", true]);
check("3 dias depois: nunca fica negativo", em(novo, 4320).unitCents, 0);
check("relógio atrasado: nunca passa de R$ 20", pressaAt(novo, T - 3600_000).unitCents, 2000);
check("próxima virada", em(novo, 2.5).nextAt, T + 3 * MIN);

const frio = { startedAt: T, frozenAt: T + 2 * MIN, frozenCents: 1800 };
check("congelado: não cai", [em(frio, 3).unitCents, em(frio, 31.9).unitCents, em(frio, 20).phase, em(frio, 20).canFreeze], [1800, 1800, "congelado", false]);
check("congelado até", horaCurta(em(frio, 5).frozenUntil!), "20h32");
{
  const t = (s: string) => Date.parse(`2027-01-0${s}:00-03:00`);
  check("prazo na tela: só a hora se é hoje; com o dia se é outro", [prazoCurto(t("2T07:30"), undefined, t("2T07:00")), prazoCurto(t("3T07:05"), undefined, t("2T07:05")), prazoCurto(t("3T00:20"), undefined, t("2T23:50"))], ["07h30", "03/01 às 07h05", "03/01 às 00h20"]);
  check("o Pix e o cartão valem até o prazo: 30 min na compra, 24 h no desconto devolvido, nunca menos que o mínimo", [
    horasDoPrazo(new Date(t("2T07:30") - 5), 0.5, 24, t("2T07:00")), horasDoPrazo(new Date(t("3T07:00")), 0.5, 24, t("2T07:00")), horasDoPrazo(new Date(t("3T07:00")), 1, 48, t("2T19:00")), horasDoPrazo(new Date(t("2T07:05")), 1, 48, t("2T07:00")), horasDoPrazo(null, 1, 48),
  ], [0.5, 24, 12, 1, 1]);
}
check("30 min sem pedido: volta a derreter de onde parou", [em(frio, 32).unitCents, em(frio, 33).unitCents, em(frio, 33).phase, em(frio, 33).canFreeze], [1800, 1700, "derretendo", false]);
check("e termina", [em(frio, 50).unitCents, em(frio, 50).phase], [0, "fim"]);

const c = (title: string, slug = "x", unitPriceCents = 11990) => contaNaPressa({ title, slug, unitPriceCents });
check("conta: camiseta sim; moletom, ecobag e SALE não", [c("Camiseta Go Slow"), c("Moletom E01"), c("Ecobag Sabadin")], [true, false, false]);

check("Baby Look é camiseta; SALE não entra", [c("Baby Look Manga Rosa"), c("Camiseta X", "moletom-e07-chess-dept-careca")], [true, false]);
const E01 = "camiseta-e01-social-club-oversized-texture";
check("E01 300G: fora a R$ 149,90, dentro a R$ 219,90", [c("Camiseta E01 Social Club — 300G", E01, 14990), c("Camiseta E01 Social Club — 300G", E01, 21990)], [false, true]);
check("e a loja avisa por que ficou de fora", [foraPeloPreco({ title: "Camiseta E01", slug: E01, unitPriceCents: 14990 }), foraPeloPreco({ title: "Moletom", slug: "m", unitPriceCents: 14990 })], [true, false]);
check("hora no e-mail: Manaus sabe que é de Brasília", [horaNoEmail(Date.parse("2027-01-06T14:35:00-03:00"), "SP"), horaNoEmail(Date.parse("2027-01-06T14:35:00-03:00"), "AM")], ["14h35", "14h35 (horário de Brasília)"]);
const linha = (key: number, title: string, unitPriceCents: number, quantity = 1) => ({ key, title, unitPriceCents, quantity, slug: `x${key}` });
const cam = linha(1, "Camiseta E02", 11990);
const q = (lines: ReturnType<typeof linha>[], unit: number, coupon: QuoteCoupon | null = null) => quoteCart({ lines, promo: null, coupon, pixPercent: 10, pressaUnitCents: unit });
check("1 camiseta, R$ 20", [q([cam], 2000).itemsCents, q([cam], 2000).pixItemsCents], [9990, 8991]);
check("2 camisetas de preços diferentes", q([cam, linha(2, "Camiseta E01", 21990)], 1800).pressaCents, 3600);
check("3 da mesma", q([linha(1, "Camiseta", 11990, 3)], 500).pressaCents, 1500);
check("ecobag não entra", [q([cam, linha(3, "Ecobag", 5990)], 2000).pressaCents, q([linha(3, "Ecobag", 5990)], 2000).discountCents], [2000, 0]);
check("sem desconto: nada muda", q([cam], 0).discountCents, 0);
const cupom = (discountCents: number, freeShipping = false): QuoteCoupon => ({ code: "VOLTA10", label: "", discountCents, freeShipping });
const maior = q([cam], 2000, cupom(1199));
check("cupom menor: vale a pressa, sem somar", [maior.discountCents, maior.couponDropped, maior.couponCents], [2000, true, 0]);
const menor = q([cam], 500, cupom(1199));
check("cupom maior: vale o cupom, sem somar", [menor.discountCents, menor.pressaCents, menor.couponDropped], [1199, 0, false]);
check("cupom de frete grátis continua", [q([cam], 2000, cupom(0, true)).freeShippingCoupon, q([cam], 2000, cupom(0, true)).discountCents], [true, 2000]);

const pedido = { paymentStatus: "pending", totalCents: 9990, pressaCents: 2000, pressaUntil: new Date(T + 30 * MIN), pressaExpiredAt: null as Date | null };
check("pedido dentro do prazo", [pressaNoPedido(pedido), pressaVenceu(pedido, T + 29 * MIN)], [true, false]);
check("pedido fora do prazo", pressaVenceu(pedido, T + 30 * MIN), true);
check("pago nunca vence", pressaVenceu({ ...pedido, paymentStatus: "paid" }, T + 99 * MIN), false);
const voltou = { ...pedido, totalCents: 11990, pressaExpiredAt: new Date(T + 31 * MIN) };
check("voltou ao normal: aceita quem pagou no prazo", [totalAceito(voltou), cobreOPedido({ amount: 9990 }, totalAceito(voltou)), cobreOPedido({ amount: 9890 }, totalAceito(voltou))], [9990, true, false]);
check("pedido sem pressa: o total de sempre", totalAceito({ totalCents: 11990, pressaCents: 0, pressaExpiredAt: null }), 11990);

check("Pix de 30 minutos", [pixDuration(0.5), pixDuration(24)], ["PT30M", "P1D"]);
const codigo = { status: "pending", code: "x", createdAt: new Date(T), expiresAt: new Date(T + 30 * MIN), amountCents: 1 };
check("código com 5 min: na pressa é o mesmo; fora dela ganha um novo", [chargeIsLive(codigo, T + 25 * MIN, 0), chargeIsLive(codigo, T + 25 * MIN), chargeIsLive(codigo, T + 31 * MIN, 0)], [true, false, false]);
check("nome no pedido", promoOrderLabel("pressa"), "Desconto com pressa");

{
  // um desconto por dia (trava PRESSA.porDia; NEXT_PUBLIC_PORDIA=1 liga só no teste)
  const sim = PRESSA.porDia || process.env.NEXT_PUBLIC_PORDIA === "1";
  const d = (s: string) => Date.parse(`2027-01-${s}:00-03:00`);
  const r = (s: Parameters<typeof pressaAt>[0], quando: string) => pressaRenova(s, d(quando));
  check("por dia: derreteu às 20h20, hoje não tem outro; à meia-noite tem", [r(novo, "06T20:10"), r(novo, "06T20:21"), r(novo, "06T23:59"), r(novo, "07T00:00"), r(novo, "12T09:00")], [false, false, false, sim, sim]);
  const virada = { startedAt: d("06T23:50"), frozenAt: null, frozenCents: null };
  check("por dia: acabou de madrugada, o próximo é só no outro dia", [r(virada, "07T00:05"), r(virada, "07T12:00"), r(virada, "08T00:00")], [false, false, sim]);
  const gelo = { startedAt: d("06T23:30"), frozenAt: d("06T23:45"), frozenCents: 1500 };
  check("por dia: congelado ou ainda derretendo na virada não recomeça", [r(gelo, "07T00:10"), r(gelo, "07T00:20"), r(gelo, "07T00:31"), r(gelo, "08T00:00")], [false, false, false, sim]);
  check("por dia: só se promete outro com a campanha no ar amanhã", [temOutroAmanha(d("01T20:00")), temOutroAmanha(d("02T10:00")), temOutroAmanha(d("17T23:59")), temOutroAmanha(d("18T00:00")), temOutroAmanha(d("18T22:00"))], [false, sim, sim, false, false]);
  check("meia-noite de Brasília", [amanha(d("06T23:59")), amanha(d("07T00:00"))], [d("07T00:00"), d("08T00:00")]);
}

const dentro = pressaAberta(T);
check("trava: sem aprovação a campanha não abre em data nenhuma", dentro, PRESSA.aprovada);
check("fora das datas", [pressaAberta(PRESSA.startsAt - 1), pressaAberta(PRESSA.endsAt)], [false, false]);

console.log(falhas ? `\n${falhas} falha(s), ${ok} ok.` : `\n${ok} conferências ok.`);
process.exit(falhas ? 1 : 0);
