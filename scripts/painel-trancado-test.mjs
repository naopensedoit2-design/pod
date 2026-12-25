// O painel está trancado? Confere no código e, com um endereço, também na loja rodando.
//   npm run test:painel                              só o código
//   npm run test:painel -- https://lentoclub.com.br  + pede cada página com sessão falsa: tem de ir para o login, sem corpo nenhum
//
// A porta (src/proxy.ts) confere a sessão, e cada página e ação confere de novo com `await requireAdmin()`. Página nova sem essa linha é
// erro aqui.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const PAINEL = join(process.cwd(), "src/app/admin");
const arquivos = (pasta) => readdirSync(pasta, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? arquivos(join(pasta, d.name)) : [join(pasta, d.name)]));
const curto = (f) => relative(process.cwd(), f);
let ok = 0;
const erros = [];
const confere = (nome, certo) => (certo ? ok++ : erros.push(nome));

/** O começo do corpo de uma função: depois dos argumentos e do tipo de retorno, sem comentários. */
function corpo(codigo, depoisDoParentese) {
  let i = depoisDoParentese;
  for (let d = 1; d; i++) d += codigo[i] === "(" ? 1 : codigo[i] === ")" ? -1 : 0;
  const abre = codigo.slice(i).search(/\{\s*\n/);
  return codigo
    .slice(i + abre + 1, i + abre + 600)
    .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")
    .trim();
}
const COMECA_TRANCADA = /^(?:const [\w{}\s,:]+ = )?await requireAdmin\(\)/;

const todos = [...arquivos(PAINEL), ...arquivos(join(process.cwd(), "src/app/api/admin"))].filter((f) => /\.tsx?$/.test(f));
const paginas = todos.filter((f) => f.endsWith(`${sep}page.tsx`) && !f.includes(`${sep}login${sep}`));
for (const f of paginas) {
  const codigo = readFileSync(f, "utf8");
  const m = /export default (async )?function \w*\s*\(/.exec(codigo);
  const inicio = m ? corpo(codigo, m.index + m[0].length) : "";
  // página que responde na hora e monta o miolo depois: quem confere é o miolo
  const miolo = /^return \(\s*<Suspense[^>]*(?:=>|\/>|[^>])*>\s*<(\w+)/.exec(inicio)?.[1];
  const n = miolo && new RegExp(`async function ${miolo}\\s*\\(`).exec(codigo);
  confere(`página sem requireAdmin() na 1ª linha: ${curto(f)}`, COMECA_TRANCADA.test(n ? corpo(codigo, n.index + n[0].length) : inicio));
}
for (const f of todos) {
  const codigo = readFileSync(f, "utf8");
  if (/^\s*["']use server["']/m.test(codigo) && !f.includes(`${sep}login${sep}`))
    for (const m of codigo.matchAll(/export async function (\w+)\s*\(/g)) confere(`ação sem requireAdmin() na 1ª linha: ${curto(f)} → ${m[1]}`, COMECA_TRANCADA.test(corpo(codigo, m.index + m[0].length)));
  if (f.endsWith(`${sep}route.ts`)) confere(`rota do painel sem checagem de sessão: ${curto(f)}`, /await (?:getAdmin|requireAdmin)\(\)|\bleituraDoPainel\(/.test(codigo));
}
console.log(`painel, código: ${paginas.length} páginas, ${ok} checagens certas, ${erros.length} com erro`);

const base = process.argv[2]?.replace(/\/$/, "");
if (base) {
  const antes = erros.length;
  await Promise.all(
    paginas.map(async (f) => {
      const rota = "/admin" + f.slice(PAINEL.length, -"/page.tsx".length).replace(/\/\([^)]+\)/g, "").replace(/\[\w+\]/g, "1");
      for (const [nome, headers] of [["sem cookie", {}], ["cookie falso", { cookie: "loja_admin=falso.falso.falso" }], ["cookie falso, só o miolo", { cookie: "loja_admin=falso.falso.falso", rsc: "1" }]]) {
        const r = await fetch(base + rota, { headers, redirect: "manual" });
        const destino = r.headers.get("location") ?? "";
        const bytes = (await r.arrayBuffer()).byteLength;
        confere(`${rota} (${nome}): respondeu ${r.status} com ${bytes} bytes`, r.status >= 300 && r.status < 400 && bytes < 200 && (destino.includes("/admin/login") || (nome.includes("miolo") && destino.includes("_rsc"))));
      }
    }),
  );
  console.log(`painel, ${base}: ${erros.length - antes} com erro`);
}
for (const e of erros) console.log("  ERRO:", e);
process.exitCode = erros.length ? 1 : 0;
