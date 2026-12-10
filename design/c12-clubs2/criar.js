#!/usr/bin/env node
// Cria na YouDraw os 5 produtos das estampas geradas no Nano Banana 3 (dono, 10/12/2026: "pode só criar os produtos
// na loja e na YouDraw"). Oversized Classic (base 40, a de melhor margem), Off-White e Branca, só costas, no tamanho
// máximo que o dono usou na Creative Juice. Uso: node criar.js [--create]
const fs = require("fs");
const path = require("path");
const { uploadArtwork, createProduct, keyStore } = require("../tools/produce.js");
const M = require("../tools/mockup.js");
const create = process.argv.includes("--create");
const P = JSON.parse(fs.readFileSync(path.join(__dirname, "artes/placements.json"), "utf8"));
const PRODUTOS = [
  { id: "running-late-club", nome: "Camiseta Running Late Club" },
  { id: "long-coffee-zero-hurry", nome: "Camiseta Long Coffee Zero Hurry" },
  { id: "low-endurance-culture", nome: "Camiseta Low Endurance Culture" },
  { id: "go-slow", nome: "Camiseta Go Slow" },
  { id: "espresso-yourself", nome: "Camiseta Espresso Yourself" },
];
(async () => {
  const idem = keyStore(__dirname);
  const resFile = path.join(__dirname, "yd_results.json");
  const res = fs.existsSync(resFile) ? JSON.parse(fs.readFileSync(resFile, "utf8")) : {};
  for (const p of PRODUTOS) {
    const pl = P[p.id].placement;
    console.log(p.id, JSON.stringify(pl), P[p.id].cm.join(" × "), "cm");
    if (!create || res[p.id]?.productId) continue;
    const art = await uploadArtwork(path.join(__dirname, P[p.id].arte), `LENTO C12 ${p.nome} - costas`, idem);
    const prod = await createProduct({
      external_reference: `lento-c12-${p.id}-40`,
      catalog_product_id: 40,
      name: `${p.nome} — ${M.BASES["40"].label}`,
      description: "Camiseta oversized LENTO, linha Clubs. Edição limitada.",
      technique: "DTF",
      colors: ["Off-White", "Branca"],
      sizes: M.BASES["40"].sizes,
      designs: [{ side: "back", artwork_id: +art.id, placement: pl }],
    }, idem);
    res[p.id] = { nome: p.nome, artworkId: +art.id, productId: prod.id, placement: pl };
    fs.writeFileSync(resFile, JSON.stringify(res, null, 1));
    console.log("  criado", prod.id);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
