// Mosaico numerado das 26 fichas (1 imagem, para ver tudo de uma vez no celular) + miniaturas para a galeria.
// Uso: node src/mosaico.js [pasta-de-saida]   (lê fichas/*.jpg; escreve mosaico.jpg e t/NN.jpg)
const path = require("path");
const fs = require("fs");
const { sharp } = require("../../tools/lib.js");
const K = require("./kit.js");
const meta = require("./meta.js");
const FICHAS = path.join(__dirname, "..", "fichas");
const OUT = process.argv[2] || path.join(__dirname, "..", "galeria");
fs.mkdirSync(path.join(OUT, "t"), { recursive: true });
const ids = Array.from({ length: 26 }, (_, i) => "S27-" + String(i + 1).padStart(2, "0"));
const picks = meta.primeiras.map((p) => p[0]);
(async () => {
  const W = 1080, M = 24, G = 16, cols = 4, tw_ = Math.floor((W - 2 * M - (cols - 1) * G) / cols), th_ = Math.round(tw_ * 1.25);
  const rows = Math.ceil(ids.length / cols), top = 168;
  const H = top + rows * (th_ + G) + M;
  const comps = []; let t = "";
  t += K.tx("LENTO · COLEÇÃO 2027", { font: "anton", x: M, y: 92, size: 64, fill: "#F4ECD8" });
  t += K.tx("26 ESTAMPAS · ARTE PLANA · COSTAS E PEITO", { font: "space-grotesk", w: 600, x: M, y: 132, size: 20, track: 150, fill: "#F4ECD8", opacity: 0.8 });
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i], r = Math.floor(i / cols), c = i % cols;
    const x = M + c * (tw_ + G), y = top + r * (th_ + G);
    const th = await sharp(path.join(FICHAS, id + ".jpg")).resize(tw_, th_, { fit: "cover" }).jpeg({ quality: 88 }).toBuffer();
    comps.push({ input: th, left: x, top: y });
    // miniatura da galeria
    await sharp(path.join(FICHAS, id + ".jpg")).resize(360, 450, { fit: "cover" }).jpeg({ quality: 80 }).toFile(path.join(OUT, "t", id.slice(-2) + ".jpg"));
    if (picks.includes(id)) {
      t += K.circ(x + tw_ - 22, y + 22, 15, "#F26B2B");
      t += `<path d="${K.starN(x + tw_ - 22, y + 22, 9.5, 5, 0.42)}" fill="#1A1612"/>`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${t}</svg>`;
  await sharp({ create: { width: W, height: H, channels: 3, background: "#1A1612" } })
    .composite([...comps, { input: await sharp(Buffer.from(svg)).png().toBuffer(), left: 0, top: 0 }])
    .jpeg({ quality: 88 }).toBuffer().then((b) => { fs.writeFileSync(path.join(OUT, "mosaico.jpg"), b); fs.writeFileSync(path.join(FICHAS, "mosaico.jpg"), b); });
  console.log("mosaico", W, H, "→", OUT);
})();
