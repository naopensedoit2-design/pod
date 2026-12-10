#!/usr/bin/env node
// CREATIVITY IS MY NEW DOPAMINE (costas): arte já aprovada pelo dono, refeita em vetor para impressão.
// Ajuste pedido: "enquadramento melhor". O original ia quase de manga a manga e a frase de baixo ficava solta
// lá embaixo. Aqui o bloco tem 32 cm, o D caligráfico entra na margem esquerda e "MAKE STUFF. TAKE NAPS."
// fica 15 cm abaixo, como pausa antes da piada (ajustes da crítica do diretor de arte em 09/12).
// Uso: node gerar.js [fonte-do-D]  (padrão: pinyon-script, o mais próximo do D original)
const path = require("path");
const { render, cm, T } = require("../../tools/lib.js");

const INK = process.env.TINTA ?? "#FFFFFF";
const WIDTH = cm(+(process.env.LARGURA ?? 33)); // largura de "CREATIVITY" (crítica 09/12: 26 → 32 cm)
const D_FONT = process.argv[2] ?? "pinyon-script";

(async () => {
  const serif = T.font("oranienbaum", 400);
  const script = T.font(D_FONT, 400);
  const sans = T.font("archivo", 700);

  const capOf = (f) => (f.tables.os2 && f.tables.os2.sCapHeight ? f.tables.os2.sCapHeight : 0.7 * f.unitsPerEm) / f.unitsPerEm;
  // tamanho para CREATIVITY ocupar a largura (tracking leve, como na arte original)
  const TR = 10;
  const size = (WIDTH / T.text(serif, "CREATIVITY", { size: 1000, tracking: TR }).width) * 1000;
  const cap = capOf(serif) * size;
  const pitch = cap * 1.24; // distância entre linhas
  const margin = cm(5); // espaço para o floreio do D e respiro do canvas
  const cx = margin + WIDTH / 2;
  let y = margin + cap; // linha de base da 1ª linha

  let d = "";
  const l1 = T.text(serif, "CREATIVITY", { x: cx, y, size, tracking: TR, anchor: "middle" });
  d += l1.d;
  y += pitch;
  const l2 = T.text(serif, "IS MY NEW", { x: cx, y, size, tracking: TR, anchor: "middle" });
  d += l2.d;
  y += pitch;

  // 3ª linha: D caligráfico (maior que a maiúscula) + "OPAMINE" na serifa; o conjunto alinha à direita com CREATIVITY
  // o D sobe no máximo 1,22 × a altura da maiúscula acima da linha de base (não invade a linha de cima)
  const dProbe = T.text(script, "D", { size: 1000 });
  const dSize = (1000 * (+(process.env.D_ALTURA ?? 1.1) * cap)) / -dProbe.bbox.y1;
  const rest = T.text(serif, "OPAMINE", { size, tracking: TR });
  const dGlyph = T.text(script, "D", { size: dSize });
  const dW = dGlyph.bbox.x2 - dGlyph.bbox.x1;
  const overlap = dW * +(process.env.D_ENCOSTA ?? 0.12); // o D encosta no O como na arte original
  const rightEdge = l1.bbox.x2;
  const restX = rightEdge - rest.width;
  const l3 = T.text(serif, "OPAMINE", { x: restX, y, size, tracking: TR });
  d += l3.d;
  const dX = restX - dW + overlap - dGlyph.bbox.x1; // posição da origem do glifo para o bbox terminar em restX+overlap
  const D = T.text(script, "D", { x: dX, y: y + cap * 0.02, size: dSize });
  d += D.d;

  // v3 (dono, 10/12): a frase sobe para logo abaixo do DOPAMINE, na largura exata do "OPAMINE", e fecha com
  // LENTO SOCIAL CLUB pequeno embaixo: o conjunto vira um bloco só, que ocupa melhor as costas.
  const blockBottom = Math.max(l3.bbox.y2, D.bbox.y2);
  const tagW = l3.bbox.x2 - l3.bbox.x1;
  const tag0 = T.text(sans, "MAKE STUFF. TAKE NAPS.", { size: 1000, tracking: 120 });
  const tagSize = (tagW / tag0.width) * 1000;
  const tag = T.text(sans, "MAKE STUFF. TAKE NAPS.", { x: l3.bbox.x1, y: blockBottom + cm(1.2) + capOf(sans) * tagSize, size: tagSize, tracking: 120 });
  d += tag.d;
  const sigSize = (cm(0.42) / capOf(sans));
  const sig = T.text(sans, "LENTO SOCIAL CLUB", { x: cx, y: tag.bbox.y2 + cm(+(process.env.PAUSA ?? 6)) + capOf(sans) * sigSize, size: sigSize, tracking: 300, anchor: "middle" });
  d += process.env.SEM_ASSINATURA ? "" : sig.d;
  const lastY = process.env.SEM_ASSINATURA ? tag.bbox.y2 : sig.bbox.y2;

  const W = Math.ceil(margin * 2 + WIDTH + cm(4)), H = Math.ceil(lastY + margin);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><path d="${d}" fill="${INK}"/></svg>`;
  const out = path.resolve(__dirname, process.env.SAIDA ?? "costas.png");
  const r = await render(svg, out);
  console.log(JSON.stringify({ ...r, D: D_FONT, capCm: +(cap / cm(1)).toFixed(2) }));
})();
