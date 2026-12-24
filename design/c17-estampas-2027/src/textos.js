// Lista o texto exato de cada estampa (costas e peito), na ordem em que é desenhado, para revisão de português.
// Uso: node textos.js > ../textos.md
const fs = require("fs");
const K = require("./kit.js");
K.LOG.on = true;
const mods = fs.readdirSync(__dirname).filter((f) => /^conceitos-\d+\.js$/.test(f)).sort();
const all = mods.flatMap((m) => require("./" + m));
const meta = require("./meta.js");
const uniq = (a) => a.filter((x, i) => a.indexOf(x) === i);
let out = "# Textos exatos das 26 estampas\n\nPara conferir ortografia, acento e pontuação letra por letra. Gerado do código (`src/textos.js`); o texto que está na arte é este.\n";
for (const c of all) {
  K.LOG.items = []; c.back(); const b = uniq(K.LOG.items.map((x) => x.s));
  K.LOG.items = []; c.chest(); const p = uniq(K.LOG.items.map((x) => x.s));
  const n = c.id.replace("S27-", "");
  out += `\n## ${n} · ${c.nome}\n\n`;
  out += `**Costas:** ${b.join(" | ")}\n\n`;
  out += `**Peito:** ${p.join(" | ")}\n`;
}
process.stdout.write(out);
