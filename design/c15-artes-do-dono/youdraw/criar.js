#!/usr/bin/env node
// Cria na YouDraw os 5 produtos da C15 (dono, 15/12/2026). Oversized Classic (base 40), Off-White e Branca, P a G2,
// arte só nas costas (frente lisa, sem logo), centralizada, topo em y = 0,173 (padrão da c13), tamanho real do PNG.
// Uso (da raiz): node design/c15-artes-do-dono/youdraw/criar.js [--create]
const fs = require("fs");
const path = require("path");
const { uploadArtwork, createProduct, keyStore } = require("../../tools/produce.js");
const M = require("../../tools/mockup.js");
const create = process.argv.includes("--create");
const FINAL = path.join(__dirname, "../final");
const PRODUTOS = [
  { id: "enduro-125", nome: "Camiseta Enduro 125 · Classic Motor Club",
    desc: "Enduro 125: uma trail clássica levantando poeira, em ilustração pintada à mão, com o Lento Classic Motor Club nas costas." },
  { id: "moto-125", nome: "Camiseta 125 Dual-Sport · Classic Motor Club",
    desc: "125 Dual-Sport: o número gigante e a trail amarela dos anos 80 com as faixas de cor, estilo pôster de oficina." },
  { id: "moto-lt350", nome: "Camiseta LT350 · Classic Enduro",
    desc: "LT350: a enduro vermelha sob o sol, com a serra e os pinheiros em bico de pena e a ficha técnica do clube." },
  { id: "run-club-varsity", nome: "Camiseta Lento Run Club Varsity",
    desc: "Run Club Varsity: as raias da pista em diagonal e letra de uniforme universitário, com \"pace: dá pra conversar\"." },
  { id: "run-club-pista-cafe", nome: "Camiseta Lento Run Club Pista",
    desc: "Run Club Pista: a curva da pista vista de cima, com notas à mão (\"estimated finish: never\") e o café na raia." },
];
const S = M.BASES["40"].cm_per_px, CX = M.BASES["40"].colors["Off-White"].back.cx;
const r4 = (v) => Math.round(v * 10000) / 10000;
(async () => {
  const idem = keyStore(__dirname);
  const resFile = path.join(__dirname, "yd_results.json");
  const res = fs.existsSync(resFile) ? JSON.parse(fs.readFileSync(resFile, "utf8")) : {};
  for (const p of PRODUTOS) {
    const file = path.join(FINAL, `${p.id}.png`);
    const a = await M.artCm(file);
    const w = a.w / S / 1000, h = a.h / S / 1000;
    const pl = { x: r4(CX / 1000 - w / 2), y: 0.173, width: r4(w), height: r4(h) };
    if (pl.y + pl.height > 1 || a.w > 39.75 || a.h > 49.7) throw new Error(`${p.id}: fora do limite`);
    console.log(p.id, JSON.stringify(pl), a.w.toFixed(1), "x", a.h.toFixed(1), "cm", a.dpi, "dpi");
    if (!create || res[p.id]?.productId) continue;
    const art = res[p.id]?.artworkId ? { id: res[p.id].artworkId } : await uploadArtwork(file, `LENTO C15 ${p.nome} - costas`, idem);
    res[p.id] = { nome: p.nome, artworkId: +art.id, placement: pl, cm: [+a.w.toFixed(2), +a.h.toFixed(2)] };
    fs.writeFileSync(resFile, JSON.stringify(res, null, 1));
    const prod = await createProduct({
      external_reference: `lento-c15-${p.id}-40`,
      catalog_product_id: 40,
      name: `${p.nome} — ${M.BASES["40"].label}`,
      description: `${p.desc} Camiseta oversized LENTO, 100% algodão, estampa DTF nas costas. Edição limitada.`,
      technique: "DTF",
      colors: ["Off-White", "Branca"],
      sizes: M.BASES["40"].sizes,
      designs: [{ side: "back", artwork_id: +art.id, placement: pl }],
    }, idem);
    res[p.id].productId = prod.id;
    fs.writeFileSync(resFile, JSON.stringify(res, null, 1));
    console.log("  criado", prod.id);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
