// Gera colecao.md: texto da coleção + um bloco por estampa (ideia, linguagem, malha, tamanhos medidos nos PNG finais, impressão).
// Uso: node src/colecao.js   (lê arte/*.png e meta.js; escreve colecao.md)
const path = require("path");
const fs = require("fs");
const { sharp } = require("../../tools/lib.js");
const meta = require("./meta.js");
const mods = fs.readdirSync(__dirname).filter((f) => /^conceitos-\d+\.js$/.test(f)).sort();
const all = mods.flatMap((m) => require("./" + m));
const ROOT = path.join(__dirname, "..");
const cm = (px) => (px / 300) * 2.54;
const br = (n, d = 1) => n.toFixed(d).replace(".", ",");
const limite = (opt) => (/Essential|Regular Classic|Cotton/.test(opt) ? [35, 50] : [40, 50]);
function impressao(w, h, malha) {
  const opts = malha.split(" ou ");
  const notas = [];
  for (const o of opts) {
    const [lw, lh] = limite(o);
    const k = Math.min(1, (lw * 0.994) / w, (lh * 0.994) / h);
    if (k < 1) notas.push(`em ${o.replace(/^.*\(|\)$/g, "")} (área ${lw}×${lh}) reduzir a ${Math.floor(k * 100)}%`);
  }
  return notas.length ? "DTF; " + notas.join("; ") : "DTF; cabe em todas as malhas sugeridas";
}
(async () => {
  const picks = meta.primeiras.map((p) => p[0]);
  let blocos = "";
  const linhas = [];
  for (const c of all) {
    const m = meta[c.id], n = c.id.slice(-2);
    const b = await sharp(path.join(ROOT, "arte", c.id + "-costas.png")).metadata();
    const p = await sharp(path.join(ROOT, "arte", c.id + "-peito.png")).metadata();
    const bw = cm(b.width), bh = cm(b.height), pw = cm(p.width), ph = cm(p.height);
    linhas.push({ n, nome: c.nome, bw, bh });
    blocos += `\n### ${n} · ${c.nome}${picks.includes(c.id) ? " ★" : ""}\n${m.ideia}\n\n- Linguagem: ${m.ling}\n- Fundo da arte: \`${c.bg}\` · malha mais próxima: ${m.malha}\n- Costas ${br(bw)} × ${br(bh)} cm · peito ${br(pw)} × ${br(ph)} cm\n- Impressão: ${impressao(bw, bh, m.malha)}\n`;
  }
  const maisAlta = linhas.reduce((a, x) => (x.bh > a.bh ? x : a));
  const md = `# Coleção 2027 · Lento Athletic Club, temporada 27

**Em uma frase:** um clube esportivo de verdade, com escudo, número de peito, estatuto e carteirinha, que só tem uma regra: não ter pressa. O humor está no formato (o documento sério), não no slogan.

**O que é isto:** 26 estampas de arte plana, cada uma com **costas grande** (até ${br(maisAlta.bh, 1)} cm de altura) e **peito pequeno** (7,5 a 9 cm, lado esquerdo de quem veste), sobre a cor de fundo escolhida para a malha. Sem mockup e sem modelo. Nada foi gasto, publicado nem criado na YouDraw ou na loja. Quem escolhe quais seguem é o Gestor.

## As 5 linguagens

1. **Clube de verdade** (objetos e emblemas): 02 Número de peito, 04 Estatuto, 05 Carteirinha, 06 Escudo, 12 Maratona, 15 Camisa 00, 18 Passaporte, 20 Clubes filiados.
2. **Tipografia como imagem**: 01 Ritmo oficial, 10 Escala de velocidade, 11 Lista de hoje, 14 Correr, conversar, comer, 21 Rápido demais, 25 Verbete.
3. **Sistemas e informação** (tabela, painel, mapa, calendário): 03 Resultado oficial, 09 Percurso oficial (metrô), 13 52 jogos em casa, 16 Painel de partidas, 17 Código de sinais, 22 Pressa × prazer.
4. **Cartaz, mostrador e cardápio**: 07 Pódio, 08 Horário de domingo, 19 A raia de fora, 23 Cardápio, 24 Line-up.
5. **Gravura histórica**: 26 Estudo do movimento lento (placa de Muybridge, 1887, em uma tinta).

## O que peguei das 11 referências

Nenhuma foi copiada; as estampas são originais. O que aprendi de cada grupo:
- **"Slowdown. Join the Self-Care Club." e "Offline is the new luxury":** lento como luxo, pouco texto, muito respiro. Viraram 21, 25 e 10. O corredor repetido em movimento virou o estudo de Muybridge (26).
- **"Unathletic Running Club" e "Wellness Running Society":** clube de corrida com humor, serifa ou script contra bloco de letra. Viraram 06, 14 e 20.
- **"ELLE RUN":** a pista em formato de estádio como moldura gráfica. Virou 19.
- **"Days like this" e "Rio":** cor chapada forte, vermelho com azul e amarelo, superfície de impressão com grão. Deu o tom de 15, 17 e 19 e o grão de gravura de 18 e 26.
- **"Más tequila por favor" e "I am a magnet for abundance":** letra à mão ou script vermelho sobre texto composto, como se alguém tivesse escrito agora. O bilhete à mão do "Offline" também entra aqui. Virou 11 (lista à mão) e a cursiva sobre bloco da 14.
- **"Saudade" e "Where wild thoughts":** amarelo e vermelho, cursiva. Deu 05 e 14.
- **Prancha "Fora do Ar" (a anterior, da LENTO):** eram cenas ilustradas. Aqui fui para o outro lado: sistema, objeto e documento, sem cenário.

## Tendência (pesquisa rápida)

Não achei previsão específica para 2027; usei o que está forte em 2026 como aproximação. As fontes são blogs de fornecedores e matérias de moda, então o peso delas é baixo: spreadshirt.com/custom/blog/2026-design-trends/, footyheadlines.com/pt/6266, Marie Claire (camiseta gráfica dos anos 80 em 2026) e Catraca Livre (camisas de time em 2026).

- **Saturado:** slogan motivacional de run club em fonte genérica, tênis em clip-art, "Social Club" só como nome, mapa de cidade com coordenadas.
- **Em alta:** tipografia como imagem; camisa de time e escudo de clube alternativo como moda urbana; objetos de prova e de clube; gravura e retícula em uma tinta; lento como luxo.
- **Espaço que não vi ocupado:** o clube que se leva a sério sendo lento, com os documentos oficiais (estatuto, resultado, passaporte, painel de partidas, linha de metrô).

## Eu faria primeiro

${meta.primeiras.map((p, i) => `${i + 1}. **${p[0].slice(-2)} ${all.find((c) => c.id === p[0]).nome}:** ${p[1]}.`).join("\n")}

Depois, se a primeira rodada funcionar:

${meta.depois.map((p) => `- **${p[0].slice(-2)} ${all.find((c) => c.id === p[0]).nome}:** ${p[1]}.`).join("\n")}

## Cuidados

- **26 (Muybridge):** a placa é de domínio público (Wikimedia Commons; crédito em \`fontes/creditos.json\`). A figura é um homem histórico quase sem roupa, em silhueta de uma tinta. Para anúncio na Meta, conferir a política antes de usar como imagem principal.
- **Altura:** a mais alta é a ${maisAlta.n} (${br(maisAlta.bh)} cm); o limite da área é 50 cm, com folga de 0,6%.
- **Largura 35 cm:** as bases Essential, Cotton e Regular Classic têm área de 35 × 50 cm. Onde a arte é mais larga, o bloco da estampa abaixo diz quanto reduzir (proporcional).
- **Rosa Bebê** só existe na Regular Classic (não é oversized). Se o Gestor preferir oversized, trocar a cor de fundo da 07.
- **Cores na tela são aproximadas.** A malha citada é a cor real mais próxima da YouDraw; confirmar ao criar o produto.
- **Texto:** nenhuma letra com menos de 2,5 mm de altura; traço abaixo de 0,4 mm em no máximo 0,5% de cada arquivo; QA da pasta \`design/tools\` sem alerta em nenhum dos 52 arquivos. O texto exato de cada estampa está em \`textos.md\`, para conferir ortografia.

## Arquivos

- \`arte/\`: PNG de impressão (300 DPI, alfa binário) e SVG (vetor) de cada costas e peito. \`*-previa.jpg\` é só uma prévia local.
- \`fichas/\`: uma ficha 4:5 por estampa, para ver no celular, e \`mosaico.jpg\` com as 26 numeradas. A página de galeria (\`galeria/\`) é gerada por \`src/galeria.js\` e não vai para o repositório.
- \`src/\`: o kit que desenha tudo (\`kit.js\`, \`build.js\`, \`conceitos-*.js\`, \`ficha.js\`, \`mosaico.js\`, \`galeria.js\`, \`colecao.js\`, \`textos.js\`). Leia \`src/LEIA-ME.md\` antes de mexer.
- \`PROMPT-NOVA-CONVERSA.md\`: o prompt para abrir uma conversa nova com o especialista de estampas.

## As 26 estampas
${blocos}`;
  fs.writeFileSync(path.join(ROOT, "colecao.md"), md);
  console.log("colecao.md", md.length, "bytes; mais alta:", maisAlta.n, br(maisAlta.bh));
})();
