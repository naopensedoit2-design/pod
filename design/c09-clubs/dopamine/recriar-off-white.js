#!/usr/bin/env node
// Dopamine Off White, letra azul-piscina, no tamanho novo (dono, 10/12: "Eu exclui a Dopamine Off-white com letra
// azul... Pode criar novamente, com o novo tamanho"). O tamanho e a altura são os que o dono deixou na versão de
// letra branca (4571a92e), medidos no mockup da YouDraw: 0,408 × 0,319 (27% maior que a 1ª versão), topo em 0,199.
// Centralizada na camiseta (centro do corpo em x ≈ 0,4995). Reaproveita a arte já enviada (95011).
// É um produto separado porque a cor da letra é outra (a YouDraw usa uma arte por produto).
// Uso: node recriar-off-white.js [--create]
const fs = require("fs");
const path = require("path");
const { createProduct, keyStore } = require("../../tools/produce.js");
const M = require("../../tools/mockup.js");
const { sharp } = require("../../tools/lib.js");

const ART = path.join(__dirname, "..", "artes-finais", "dopamine-v3-costas-letra-azul-piscina.png");
const ARTWORK_ID = 95011;
const RATIO = 3950 / 3094; // proporção da arte
const width = 0.408, height = Math.round((width / RATIO) * 10000) / 10000;
const placement = { x: Math.round((0.4995 - width / 2) * 10000) / 10000, y: 0.199, width, height };

(async () => {
  console.log("posição", JSON.stringify(placement));
  const prev = await M.previewOn("75", "Off White", "back", ART, placement);
  await sharp(prev).jpeg({ quality: 88 }).toFile(path.join(__dirname, "previa-off-white-v2.jpg"));
  if (!process.argv.includes("--create")) return;
  const idem = keyStore(path.join(__dirname, ".."));
  const p = await createProduct({
    external_reference: "lento-c09-dopamine-streetwear-letra-azul-v2-75",
    catalog_product_id: 75,
    name: "Camiseta Creativity Is My New Dopamine (Off White, letra azul) — Streetwear 30.1",
    description: "Camiseta oversized LENTO, linha Clubs. Edição limitada.",
    technique: "DTF",
    colors: ["Off White"],
    sizes: M.BASES["75"].sizes,
    designs: [{ side: "back", artwork_id: ARTWORK_ID, placement }],
  }, idem);
  const resFile = path.join(__dirname, "..", "yd_results.json");
  const r = JSON.parse(fs.readFileSync(resFile, "utf8"));
  r.DOPA2 = { name: "Camiseta Creativity Is My New Dopamine (Off White, letra azul)", bases: { 75: { placements: { back: placement }, productId: p.id } }, artworks: { back: ARTWORK_ID } };
  fs.writeFileSync(resFile, JSON.stringify(r, null, 1));
  console.log("criado", p.id);
})().catch((e) => { console.error(e.message); process.exit(1); });
