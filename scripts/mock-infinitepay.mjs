// InfinitePay de mentira, só para testar a loja no computador (nunca fala com a InfinitePay de verdade).
//
// Uso:
//   node scripts/mock-infinitepay.mjs [porta]          (padrão 4010)
// e, ao subir a loja (next dev), aponte para ele:
//   INFINITEPAY_HANDLE=teste-local INFINITEPAY_API_KEY=inchk_falsa INFINITEPAY_API_URL=http://localhost:4010 npm run dev
// (INFINITEPAY_API_URL só vale fora da produção da Vercel.)
//
// O que ele responde:
//   POST /links          cria um "link": devolve { url: "https://checkout.exemplo.test/pagar/<n>" } e guarda o corpo recebido.
//                        Com falhas armadas (abaixo), responde 500 no lugar.
//   POST /payment_check  { success: true, paid: false } (nada é pago aqui)
// Controle (só para o teste):
//   POST /__falhar?proximas=N   as próximas N criações de link falham com 500
//   GET  /__log                 tudo que chegou em /links, em ordem (JSON)
//   POST /__limpar              zera o log e as falhas armadas
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? process.env.PORT ?? 4010);
let falhar = 0;
let n = 0;
/** @type {{ n: number, at: string, ok: boolean, body: unknown }[]} */
const log = [];

function lerCorpo(req) {
  return new Promise((resolve) => {
    let txt = "";
    req.on("data", (c) => (txt += c));
    req.on("end", () => {
      try {
        resolve(txt ? JSON.parse(txt) : null);
      } catch {
        resolve(null);
      }
    });
  });
}

const json = (res, status, obj) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(obj));
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  if (req.method === "POST" && url.pathname === "/__falhar") {
    falhar = Number(url.searchParams.get("proximas") ?? 1);
    return json(res, 200, { falharProximas: falhar });
  }
  if (req.method === "POST" && url.pathname === "/__limpar") {
    falhar = 0;
    n = 0;
    log.length = 0;
    return json(res, 200, { ok: true });
  }
  if (req.method === "GET" && url.pathname === "/__log") return json(res, 200, log);
  if (req.method === "POST" && url.pathname === "/links") {
    const body = await lerCorpo(req);
    n++;
    if (falhar > 0) {
      falhar--;
      log.push({ n, at: new Date().toISOString(), ok: false, body });
      return json(res, 500, { message: "falha simulada pelo servidor de teste" });
    }
    log.push({ n, at: new Date().toISOString(), ok: true, body });
    return json(res, 200, { url: `https://checkout.exemplo.test/pagar/${n}` });
  }
  if (req.method === "POST" && url.pathname === "/payment_check") return json(res, 200, { success: true, paid: false });
  json(res, 404, { message: "não existe neste servidor de teste" });
}).listen(port, "127.0.0.1", () => console.log(`InfinitePay de teste em http://127.0.0.1:${port} (POST /__falhar?proximas=N, GET /__log, POST /__limpar)`));
