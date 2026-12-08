# SAB · Plano de Sábado (linha Clube)

**A ideia:** o plano de sábado do Lento Run Club, rabiscado à mão por cima do cartaz. A corrida é adiada duas vezes (6:30 → 8:50), dura 15 minutos (até 9:05) e o resto é café sem pressa.

**Referência:** pin "Sunday Running Club" (Another Cotton Lab). A jogada aproveitada é a camada dupla: tipo condensado enorme por baixo e bilhete escrito à mão por cima. Não foram usados o motivo, a frase nem a cor deles. A virada da LENTO são os horários riscados e adiados.

| Peça | Texto exato |
| --- | --- |
| Costas | LENTO / RUN / CLUB (tipo) · sábado · ~~6:30~~ 8:50 · corrida leve · ~~7:40~~ 9:05 · café sem pressa (à mão) |
| Peito | LENTO RUN CLUB · desde amanhã (à mão, sublinhado) |

**Linguagem:** bloco justificado em Big Shoulders Display 900 (as três palavras com a mesma largura), preenchido com linhas horizontais de 1,1 mm a cada 1,7 mm. Bilhete em Reenie Beanie engrossada como marcador, girada −3°, com riscados desenhados à mão.

**Cores:**
- Off-White: laranja #EE6A2E e tinta #1E1A17.
- Preta: laranja #EE6A2E e creme #F1E9D8. O laranja é vazado em volta do bilhete, para a letra creme não brigar com o fundo.

## Impressão

| Arquivo | Tamanho | Base e técnica | QA |
| --- | --- | --- | --- |
| SAB-costas-off / -preta | 34,4 × 49,2 cm · 300 DPI | Oversized Classic (40) · DTF 40 × 50 · Off-White e Preta | limpo; tinta 42% / 41% (E02: 43%) |
| SAB-peito-off / -preta | 8,7 × 2,5 cm · 300 DPI | idem · peito esquerdo | limpo |

- As linhas nas letras grandes existem para a película do DTF não ficar pesada. Com as letras chapadas, a tinta cobria 62% da área.
- Na versão preta, o `qa.py --fix` tirou 41 lascas laranja de menos de 0,3 mm² que sobraram do vazado. Não havia acento nem pontuação entre elas.
- Para gerar de novo: `node design/c06-clube/src/sabado.js` (com `SOLID=1`, as letras saem chapadas).

## Cores (8) e modelos com mockup

| Código | Tintas | Modelos YouDraw (cor da malha) |
| --- | --- | --- |
| off | laranja + tinta | Classic, Suedine, Cotton (Off-White) · Texture (Off White) |
| off-verde | verde + tinta (vazado) | idem |
| off-rosa | rosa + vinho | idem |
| preta | laranja + creme (vazado) | Classic, Cotton (Preta) · Suedine, Texture (Preto) |
| preta-creme | creme + laranja (vazado) | idem |
| branca-clube | azul + vermelho (vazado) | Classic, Cotton (Branca) |
| chocolate | caramelo + creme (vazado) | Classic, Cotton (Chocolate) |
| militar | laranja + creme (vazado) | Suedine (Verde Militar) |

- Mockups: `python3 design/tools/vitrine.py design/c06-clube/vitrine-SAB.json --out design/c06-clube/vitrine`. São 4 imagens 1080 × 1080 por combinação (costas, detalhe das costas, frente e detalhe do peito), sem crédito.
- QA das 8 costas e dos 8 peitos limpo. Nas versões com vazado, o `--fix` tirou as mesmas 41 lascas de menos de 0,3 mm².
- `mockups.json`: a frente da Texture (81) estava com a gola em 152 px (o valor da Classic). O certo é 228 px, e foi corrigido. Os produtos E01 Texture foram criados com o valor antigo, então o peito deles pode estar ~7,5 cm alto, quase na gola. Vale conferir na YouDraw.

## Status
ideia → arte ✓ → escolhida ? → produto (ID) — → no ar — → vendeu —
