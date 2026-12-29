// Versão de 640 px de cada foto de public/products (os originais têm ~1500 px), em public/products-640, para os cartões e a sacola:
// no celular o cartão ocupa meia tela, e baixar a foto inteira custava de 3 a 5 vezes mais. src/components/store/product-image.tsx
// oferece as duas e o navegador escolhe. Roda no build (package.json) e fica fora do git: o resultado mora em .next/cache/fotos-640,
// com o hash do original no nome, e a Vercel guarda essa pasta entre as publicações, então só foto nova é refeita.
// Nunca derruba o build nem deixa foto quebrada: o que falhar vira cópia do original.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const from = path.resolve("public/products");
const to = path.resolve("public/products-640");
const cache = path.resolve(".next/cache/fotos-640");
const RECIPE = "640-q80-v1"; // mudou a receita, muda o nome no cache

fs.rmSync(to, { recursive: true, force: true });
fs.mkdirSync(cache, { recursive: true });
let sharp = null;
try {
  sharp = (await import("sharp")).default;
} catch (e) {
  console.warn(`[fotos-640] sem o conversor neste build, vão os originais: ${e.message}`);
}

const files = fs.readdirSync(from, { recursive: true }).map(String).filter((f) => f.endsWith(".webp"));
const used = new Set();
let made = 0;
let copied = 0;
let before = 0;
let after = 0;
async function one(f) {
  const src = path.join(from, f);
  const dst = path.join(to, f);
  const buf = fs.readFileSync(src);
  const name = `${RECIPE}-${crypto.createHash("sha1").update(buf).digest("hex").slice(0, 16)}.webp`;
  const kept = path.join(cache, name);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  try {
    if (!fs.existsSync(kept)) {
      if (!sharp) throw new Error("sem conversor");
      const small = await sharp(buf).resize({ width: 640, withoutEnlargement: true }).webp({ quality: 80, effort: 5 }).toBuffer();
      fs.writeFileSync(`${kept}.tmp`, small);
      fs.renameSync(`${kept}.tmp`, kept);
      made++;
    }
    used.add(name);
    fs.copyFileSync(kept, dst);
  } catch (e) {
    if (sharp) console.warn(`[fotos-640] ${f}: ${e.message} (vai o original)`);
    fs.copyFileSync(src, dst);
    copied++;
  }
  before += buf.length;
  after += fs.statSync(dst).size;
}
const queue = [...files];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.pop()); }));
for (const f of fs.readdirSync(cache)) if (!used.has(f)) fs.rmSync(path.join(cache, f), { force: true });
const mb = (n) => (n / 1e6).toFixed(1).replace(".", ",");
console.log(`[fotos-640] ${files.length} fotos (${made} novas, ${copied} originais): ${mb(before)} MB viraram ${mb(after)} MB.`);
