#!/usr/bin/env node
// Recria na YouDraw os produtos da Oversized Classic com o peito no padrão novo (13 cm do meio, topo 8,3 cm da gola).
// Costas idênticas às de hoje (mesma arte, mesmo placement). Nunca cria pedidos nem cobranças.
//
// Uso (raiz do repositório):
//   node design/peito-13cm/criar.js                      -> só mostra o que seria criado (nada é enviado)
//   node design/peito-13cm/criar.js --create             -> cria os itens do plano.json com "criar": true
//   node design/peito-13cm/criar.js --create --only=<old_id>,<old_id>   -> só esses (inclui os de "criar": false)
//   node design/peito-13cm/criar.js --check              -> espera mockups prontos e grava mapa.json (SKUs antigo -> novo)
//
// A chave é injetada pelo proxy: o cabeçalho usa o marcador "proxy-injected".
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

if (require.main === module && !process.env.NODE_USE_ENV_PROXY && (process.env.HTTPS_PROXY || process.env.https_proxy)) {
  const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1", NODE_NO_WARNINGS: "1" } });
  process.exit(r.status ?? 1);
}

const DIR = __dirname;
const YD = "https://api.youdraw.com.br/api/v1";
const PLAN = JSON.parse(fs.readFileSync(path.join(DIR, "plano.json"), "utf8"));
const RES_FILE = path.join(DIR, "yd_results.json");
const results = fs.existsSync(RES_FILE) ? JSON.parse(fs.readFileSync(RES_FILE, "utf8")) : {};
const save = () => fs.writeFileSync(RES_FILE, JSON.stringify(results, null, 1));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function yd(p, { method = "GET", body, headers = {} } = {}) {
  for (let i = 0; i < 6; i++) {
    const res = await fetch(YD + p, { method, body, headers: { Authorization: "Bearer proxy-injected", Accept: "application/json", ...headers } });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 300) }; }
    if (res.status === 429 || res.status >= 500) { await sleep(4000 * (i + 1)); continue; }
    if (!res.ok) throw new Error(`${method} ${p} -> ${res.status} ${JSON.stringify(json).slice(0, 600)}`);
    return json.data ?? json;
  }
  throw new Error(`${method} ${p}: falhou após novas tentativas`);
}

function body(it) {
  return {
    external_reference: it.external_reference,
    catalog_product_id: 40,
    name: it.name,
    description: it.description,
    technique: "DTF",
    colors: it.colors,
    sizes: it.sizes,
    designs: [
      { side: "front", artwork_id: +it.front.artwork_id, placement: it.front.placement_novo },
      { side: "back", artwork_id: +it.back.artwork_id, placement: it.back.placement },
    ],
  };
}

async function create(only) {
  for (const it of PLAN) {
    if (only ? !only.includes(it.old_id) : !it.criar) continue;
    const b = body(it);
    if (results[it.old_id]?.new_id) { console.log("já criado", it.old_id, "->", results[it.old_id].new_id); continue; }
    const r = await yd("/products", { method: "POST", body: JSON.stringify(b), headers: { "Content-Type": "application/json", "Idempotency-Key": it.idempotency_key } });
    results[it.old_id] = { new_id: r.id, external_reference: b.external_reference, created_at: new Date().toISOString(), body: b };
    save();
    console.log("criado", it.old_id, "->", r.id, it.name);
  }
}

async function check() {
  const mapa = [];
  for (const it of PLAN) {
    const r = results[it.old_id];
    if (!r?.new_id) continue;
    let np;
    for (let i = 0; i < 40; i++) {
      np = await yd(`/products/${r.new_id}`);
      const want = it.colors.length * it.sizes.length;
      if (np.media?.status === "ready" && (np.variants?.length ?? 0) >= want) break;
      await sleep(8000);
    }
    const op = await yd(`/products/${it.old_id}`);
    const key = (v) => `${v.color.name}|${v.size}`;
    const newBy = Object.fromEntries(np.variants.map((v) => [key(v), v]));
    const pares = op.variants.map((v) => ({ old_sku: v.sku, new_sku: newBy[key(v)]?.sku ?? null, color: v.color.name, size: v.size }));
    const order = (s) => it.sizes.indexOf(s);
    pares.sort((a, b) => it.colors.indexOf(a.color) - it.colors.indexOf(b.color) || order(a.size) - order(b.size));
    const costs = [...new Set(np.variants.map((v) => v.production_cost.amount_cents))];
    r.check = { status: np.status, media: np.media?.status, variants: np.variants.length, costs, images: Object.fromEntries(np.variants.map((v) => [v.color.name, v.images])) };
    save();
    mapa.push({
      old_id: it.old_id,
      new_id: r.new_id,
      name: it.name,
      external_reference: r.external_reference,
      status: np.status,
      media_status: np.media?.status,
      production_cost_cents: costs,
      artworks: { front: +it.front.artwork_id, back: +it.back.artwork_id },
      placements: { front_antigo: it.front.placement_atual, front: it.front.placement_novo, back: it.back.placement },
      skus: pares,
    });
    console.log(it.old_id.slice(0, 8), "->", r.new_id.slice(0, 8), np.status, np.media?.status, np.variants.length, "variantes", costs.join(","), pares.filter((p) => !p.new_sku).length ? "FALTA SKU" : "SKUs ok");
  }
  const pendentes = PLAN.filter((it) => !results[it.old_id]?.new_id).map((it) => ({
    old_id: it.old_id,
    name: it.name,
    motivo: "peito aplicado à mão pelo dono em 10/12, fora do padrão antigo (10 cm / 7,8 cm): o padrão novo o move para DENTRO e para CIMA, não para fora e 0,5 cm abaixo. Aguarda decisão do dono.",
    peito_hoje_cm: it.front.cm_atual,
    artworks: { front: +it.front.artwork_id, back: +it.back.artwork_id },
    placements: { front_atual: it.front.placement_atual, front_proposto_13_8_3: it.front.placement_novo, back: it.back.placement },
  }));
  const out = { data: new Date().toISOString().slice(0, 10), padrao_peito: "centro a 13 cm do meio, topo a 8,3 cm da costura da gola (base 40)", produtos: mapa, pendentes };
  fs.writeFileSync(path.join(DIR, "mapa.json"), JSON.stringify(out, null, 1));
}

(async () => {
  const a = process.argv.slice(2);
  const onlyArg = a.find((x) => x.startsWith("--only="));
  const only = onlyArg ? onlyArg.split("=")[1].split(",") : null;
  if (a.includes("--create")) await create(only);
  else if (a.includes("--check")) await check();
  else for (const it of PLAN) if (only ? only.includes(it.old_id) : it.criar) console.log(JSON.stringify({ old_id: it.old_id, idempotency_key: it.idempotency_key, ...body(it) }));
})().catch((e) => { console.error("ERRO:", e.message); process.exit(1); });
