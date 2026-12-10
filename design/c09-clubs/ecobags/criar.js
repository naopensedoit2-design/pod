#!/usr/bin/env node
// Ecobags Low Cortisol e Run Club (dono, 10/12: "cria a ecobag da Low Cortisol e da Run Club"). Base 28 Ecobag
// Classic, bege, DTG, área máx. 26 × 26 cm. Posições normalizadas medidas no mockup da YouDraw (corpo da sacola
// x 0,215–0,764, y 0,334–0,953; 1 unidade ≈ 52 cm). Só frente. Uso: node criar.js [--create]
const path = require("path");
const { uploadArtwork, createProduct, keyStore } = require("../../tools/produce.js");
const create = process.argv.includes("--create");
const bags = [
  { slug: "ecobag-low-cortisol-club", name: "Ecobag Low Cortisol Club — LENTO", art: "ecobag-low-cortisol.png", placement: { x: 0.2597, y: 0.457, width: 0.46, height: 0.326 } },
  { slug: "ecobag-lento-run-club", name: "Ecobag Lento Run Club — Depto. de Atletismo", art: "ecobag-run-club.png", placement: { x: 0.33, y: 0.40, width: 0.32, height: 0.479 } },
];
(async () => {
  const idem = keyStore(__dirname);
  for (const b of bags) {
    console.log(b.slug, JSON.stringify(b.placement));
    if (!create) continue;
    const art = await uploadArtwork(path.join(__dirname, b.art), `LENTO C09 ${b.name}`, idem);
    const p = await createProduct({
      external_reference: `lento-c09-${b.slug}-28`, catalog_product_id: 28, name: b.name,
      description: "Ecobag LENTO, 100% algodão, bege. Edição limitada.", technique: "DTG",
      colors: ["Bege"], sizes: ["Único"], designs: [{ side: "front", artwork_id: +art.id, placement: b.placement }],
    }, idem);
    console.log("criada", b.slug, p.id);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
