// Monta galeria/index.html: página única para ver as 26 fichas no celular, com as primeiras escolhas e o prompt para copiar.
// Uso: node src/mosaico.js && node src/galeria.js   (lê fichas/*.jpg, meta.js e PROMPT-NOVA-CONVERSA.md)
const path = require("path");
const fs = require("fs");
const meta = require("./meta.js");
const mods = fs.readdirSync(__dirname).filter((f) => /^conceitos-\d+\.js$/.test(f)).sort();
const all = mods.flatMap((m) => require("./" + m));
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "galeria");
fs.mkdirSync(path.join(OUT, "f"), { recursive: true });
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const byId = Object.fromEntries(all.map((c) => [c.id, c]));
const num = (id) => id.slice(-2);
for (const c of all) fs.copyFileSync(path.join(ROOT, "fichas", c.id + ".jpg"), path.join(OUT, "f", num(c.id) + ".jpg"));
const prompt = fs.readFileSync(path.join(ROOT, "PROMPT-NOVA-CONVERSA.md"), "utf8").split(/\n---\n/).slice(1).join("\n---\n").trim();
const card = ([id, why], i) => `<a class="pick" href="#e${num(id)}"><img src="t/${num(id)}.jpg" alt="Estampa ${num(id)}, ${esc(byId[id].nome)}" width="360" height="450" loading="lazy"><span class="t"><b>${esc(byId[id].nome)}</b>${esc(why)}</span></a>`;
const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LENTO · Coleção 2027 · 26 estampas</title>
<meta name="claude:search" content="Galeria para celular com 26 fichas de estampas de camiseta, arte plana de costas e peito, numeradas de 01 a 26. Tem as seis escolhas principais no topo, um mosaico para tocar e abrir cada ficha, e o texto de um prompt para copiar e abrir outra conversa de design. Fundo escuro, tipografia grande, estilo catálogo de clube esportivo.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Instrument+Serif:ital@0;1&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet">
<style>
  :root { --bg:#1a1612; --ink:#f4ecd8; --soft:#c9bfa8; --org:#f26b2b; --line:#3a3128; }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body { margin:0; background:var(--bg); color:var(--ink); font:16px/1.5 "Space Grotesk", system-ui, sans-serif; -webkit-text-size-adjust:100%; }
  header, section { max-width: 720px; margin: 0 auto; padding: 0 18px; }
  header { padding-top: 34px; }
  h1 { font: 400 clamp(44px, 13vw, 76px)/0.95 "Anton", Impact, sans-serif; margin: 0 0 10px; letter-spacing: .01em; }
  h2 { font: 400 clamp(30px, 8vw, 40px)/1 "Anton", Impact, sans-serif; margin: 46px 0 6px; letter-spacing: .01em; }
  p { margin: 0 0 12px; color: var(--soft); }
  .lead { font-size: 18px; color: var(--ink); }
  .badge { display:inline-block; border:1px solid var(--line); border-radius:99px; padding:4px 12px; font-size:13px; color:var(--soft); margin:0 6px 6px 0; }
  .picks { display:grid; gap:12px; margin-top:14px; }
  .pick { display:grid; grid-template-columns: 112px 1fr; gap:14px; align-items:center; text-decoration:none; color:inherit; background:#221c16; border:1px solid var(--line); border-radius:14px; padding:10px; position:relative; }
  .pick img { width:112px; aspect-ratio: 4/5; object-fit:cover; border-radius:8px; display:block; }
  .pick .t { font-size:14px; color:var(--soft); }
  .pick .t b { display:block; font:400 26px/1.05 "Instrument Serif", Georgia, serif; font-style: italic; color:var(--ink); margin-bottom:4px; }
  .grid { display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; margin-top:14px; }
  .grid a { position:relative; display:block; }
  .grid img { width:100%; aspect-ratio:4/5; object-fit:cover; border-radius:8px; display:block; background:#221c16; }
  .star { position:absolute; top:5px; right:5px; width:20px; height:20px; border-radius:50%; background:var(--org); color:#1a1612; font-size:12px; line-height:20px; text-align:center; font-weight:700; }
  .fichas { display:grid; gap:34px; margin-top:18px; }
  .ficha img { width:100%; height:auto; display:block; border-radius:10px; background:#221c16; }
  .ficha .bar { display:flex; justify-content:space-between; align-items:center; padding:8px 2px 0; font-size:13px; color:var(--soft); }
  .ficha .bar a { color:var(--org); text-decoration:none; font-weight:700; }
  pre { white-space: pre-wrap; word-wrap: break-word; background:#221c16; border:1px solid var(--line); border-radius:12px; padding:14px; font: 13px/1.5 ui-monospace, Menlo, monospace; color:var(--ink); max-height: 420px; overflow:auto; }
  button { appearance:none; border:0; background:var(--org); color:#1a1612; font:700 16px "Space Grotesk", sans-serif; padding:13px 20px; border-radius:12px; margin: 4px 0 8px; width:100%; }
  .ok { color:#9bd38a; font-size:14px; min-height:20px; }
  footer { max-width:720px; margin:40px auto 60px; padding:0 18px; font-size:13px; color:var(--soft); }
  a.top { display:inline-block; margin-top:6px; color:var(--org); font-weight:700; text-decoration:none; }
</style>
</head>
<body>
<header>
  <h1>LENTO<br>COLEÇÃO 2027</h1>
  <p class="lead">26 estampas prontas, só arte plana: uma grande nas costas e uma pequena no peito. Cada uma tem a cor de fundo da malha.</p>
  <span class="badge">nada gasto</span><span class="badge">nada publicado</span><span class="badge">nada criado na YouDraw</span>
</header>

<section id="primeiras">
  <h2>Eu faria primeiro</h2>
  <p>Toque numa para ver a ficha inteira.</p>
  <div class="picks">${meta.primeiras.map(card).join("\n")}</div>
  <h2 style="font-size:26px;margin-top:30px">Depois</h2>
  <div class="picks">${meta.depois.map(card).join("\n")}</div>
</section>

<section id="todas">
  <h2>As 26 de uma vez</h2>
  <p>A bolinha laranja marca as seis primeiras. Toque para abrir.</p>
  <div class="grid">
${all.map((c) => `    <a href="#e${num(c.id)}"><img src="t/${num(c.id)}.jpg" alt="Estampa ${num(c.id)}, ${esc(c.nome)}" width="360" height="450" loading="lazy">${meta.primeiras.some((p) => p[0] === c.id) ? '<span class="star">★</span>' : ""}</a>`).join("\n")}
  </div>
</section>

<section id="fichas">
  <h2>As fichas</h2>
  <p>Costas em cima, peito (ampliado) embaixo, a ideia em uma frase e a malha mais próxima da YouDraw.</p>
  <div class="fichas">
${all.map((c) => `    <div class="ficha" id="e${num(c.id)}"><img src="f/${num(c.id)}.jpg" alt="Ficha ${num(c.id)}: ${esc(c.nome)}" width="1080" height="1350" loading="lazy"><div class="bar"><span>${num(c.id)} · ${esc(c.nome)}</span><a href="#todas">↑ voltar</a></div></div>`).join("\n")}
  </div>
</section>

<section id="prompt">
  <h2>Prompt para abrir outra conversa</h2>
  <p>Copie, cole numa conversa nova do Claude Code e troque só o que está entre colchetes.</p>
  <button id="copiar" type="button">Copiar o prompt</button>
  <div class="ok" id="ok" aria-live="polite"></div>
  <pre id="txt">${esc(prompt)}</pre>
</section>

<footer>
  Arquivos de impressão (PNG 300 DPI e SVG): repositório <code>pod</code>, pasta <code>design/c17-estampas-2027/arte</code>. Estampa 26: placa de Eadweard Muybridge (1887), domínio público. As cores na tela são aproximadas; a malha é a cor real mais próxima da YouDraw e deve ser conferida ao criar o produto.
</footer>
<script>
  (function () {
    var b = document.getElementById("copiar"), ok = document.getElementById("ok"), t = document.getElementById("txt");
    function sel() { var r = document.createRange(); r.selectNodeContents(t); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
    b.addEventListener("click", function () {
      var text = t.textContent;
      var done = function () { ok.textContent = "Copiado. Agora é só colar na conversa nova."; };
      var fail = function () { sel(); ok.textContent = "Texto selecionado: use Copiar do celular."; };
      try { navigator.clipboard.writeText(text).then(done, fail); } catch (e) { fail(); }
    });
  })();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, "index.html"), html);
console.log("galeria", html.length, "bytes");
