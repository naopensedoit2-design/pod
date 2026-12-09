// Versão AVIF (≈ 4x menor, mesma nitidez nas letras) de cada banner em public/banners/, mais o manifesto
// src/data/banner-avif.json ({ "/banners/x.jpg": "hash" }) que o carrossel da home usa para oferecer o AVIF com o
// JPG de reserva. Roda no build (package.json) e só refaz o AVIF quando o conteúdo do JPG muda (hash), então um
// banner trocado no mesmo endereço nunca aparece velho. Nunca derruba o build: se falhar, o banner fica só em JPG.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve("public/banners");
const manifestPath = path.resolve("src/data/banner-avif.json");
let old = {};
try {
  old = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (Array.isArray(old)) old = {};
} catch {}

const out = {};
let made = 0;
try {
  const sharp = (await import("sharp")).default;
  for (const f of fs.readdirSync(dir).sort()) {
    if (!/\.(jpe?g|png)$/i.test(f)) continue;
    const src = path.join(dir, f);
    const dst = src.replace(/\.(jpe?g|png)$/i, ".avif");
    const hash = crypto.createHash("sha1").update(fs.readFileSync(src)).digest("hex").slice(0, 12);
    const key = `/banners/${f}`;
    try {
      if (old[key] !== hash || !fs.existsSync(dst)) {
        await sharp(src).avif({ quality: 62, chromaSubsampling: "4:4:4", effort: 6 }).toFile(dst);
        made++;
      }
      out[key] = hash;
    } catch (e) {
      console.warn(`[banners-avif] ${f}: ${e.message} (fica só em JPG)`);
    }
  }
} catch (e) {
  console.warn(`[banners-avif] sem AVIF neste build: ${e.message}`);
}
fs.writeFileSync(manifestPath, JSON.stringify(out, null, 2) + "\n");
console.log(`[banners-avif] ${Object.keys(out).length} banners com AVIF (${made} refeitos).`);
