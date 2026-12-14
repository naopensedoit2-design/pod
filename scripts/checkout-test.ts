// Conferências do checkout que não precisam de banco nem de navegador: a frase do prazo e o armazenamento seguro.
// Uso: npm run test:checkout   (sai com erro se alguma conta não bater)
import { strict as assert } from "node:assert";
import { daysText, deliveryPromiseText } from "../src/lib/format";
import { createSafeStorage } from "../src/lib/safe-storage";

let n = 0;
function check(name: string, got: unknown, want: unknown) {
  assert.deepEqual(got, want, `${name}: veio ${JSON.stringify(got)}, esperado ${JSON.stringify(want)}`);
  n++;
  console.log(`ok  ${name}: ${JSON.stringify(got)}`);
}

// --- prazo prometido: "chega em {texto}"
check("início 0 → só o teto", deliveryPromiseText(0, 12), "até 12 dias úteis");
check("início igual ao fim → só o teto", deliveryPromiseText(12, 12), "até 12 dias úteis");
check("intervalo", deliveryPromiseText(10, 15), "10 a 15 dias úteis");
check("início maior que o fim → teto", deliveryPromiseText(20, 15), "até 15 dias úteis");
check("máximo 0 → sem prazo", deliveryPromiseText(10, 0), null);
check("tudo 0 → sem prazo", deliveryPromiseText(0, 0), null);
check("1 dia no singular", deliveryPromiseText(0, 1), "até 1 dia útil");
check("arredonda", deliveryPromiseText(0, 11.6), "até 12 dias úteis");
check("daysText 1 e 12", [daysText(1), daysText(12)], ["1 dia útil", "12 dias úteis"]);
check("a frase não leva 'cerca de'", /cerca de/i.test(deliveryPromiseText(10, 15) ?? ""), false);

// --- armazenamento seguro: nunca lança e cai para a memória
function fakeStorage(opts: { failRead?: boolean; failWrite?: boolean } = {}): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem(k: string) {
      if (opts.failRead) throw new DOMException("bloqueado", "SecurityError");
      return data.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      if (opts.failWrite) throw new DOMException("cheio", "QuotaExceededError");
      data.set(k, v);
    },
    removeItem(k: string) {
      data.delete(k);
    },
  };
}

{
  const real = fakeStorage();
  const s = createSafeStorage(() => real);
  s.setItem("a", "1");
  check("armazenamento normal grava no navegador", [real.data.get("a"), s.getItem("a")], ["1", "1"]);
  s.removeItem("a");
  check("remove do navegador", [real.data.has("a"), s.getItem("a")], [false, null]);
  check("chave que não existe", s.getItem("nada"), null);
}
{
  // só abrir o localStorage já lança (SecurityError em navegador embutido): tudo cai para a memória
  const s = createSafeStorage(() => {
    throw new DOMException("bloqueado", "SecurityError");
  });
  s.setItem("loja-checkout", '{"email":"a@b.co"}');
  check("navegador recusa abrir: lê da memória", s.getItem("loja-checkout"), '{"email":"a@b.co"}');
  s.removeItem("loja-checkout");
  check("navegador recusa abrir: remove da memória", s.getItem("loja-checkout"), null);
}
{
  // sem armazenamento (null): também vira memória
  const s = createSafeStorage(() => null);
  s.setItem("k", "v");
  check("sem armazenamento: memória", s.getItem("k"), "v");
}
{
  // cota cheia: o valor novo vale (memória) e vence o antigo que ficou no navegador
  const real = fakeStorage({ failWrite: true });
  real.data.set("k", "antigo");
  const s = createSafeStorage(() => real);
  s.setItem("k", "novo");
  check("cota cheia: o valor novo vence o antigo", [s.getItem("k"), real.data.get("k")], ["novo", "antigo"]);
  s.removeItem("k");
  check("cota cheia: remover limpa os dois", [s.getItem("k"), real.data.has("k")], [null, false]);
}
{
  // leitura bloqueada, escrita boa: não lança
  const s = createSafeStorage(() => fakeStorage({ failRead: true }));
  check("leitura bloqueada devolve null", s.getItem("k"), null);
}
{
  // servidor: sem plano B em memória (o valor de um visitante nunca vaza para outro)
  const s = createSafeStorage(() => null, false);
  s.setItem("k", "v");
  check("servidor: não guarda nada", s.getItem("k"), null);
}

console.log(`\n${n} conferências ok.`);
