# C14 · Altinha (costas), duas linguagens novas

Pedido do dono (10/12): uma estampa nova e disruptiva para a altinha, sem o molde da Run Club. Orçamento: até 1 crédito
da Higgsfield. São duas opções, cada uma na ferramenta certa para ela.

| Opção | Ideia | Linguagem | Como foi feita | Arte final (300 DPI) | Posição na Oversized Classic |
| --- | --- | --- | --- | --- | --- |
| **A bola não cai** | "A BOLA NÃO CAI. / EU NÃO LEVANTO.": o jogador mais preguiçoso da praia faz altinha deitado na cadeira, de olho fechado, com um coco na mão | ilustração de personagem com traço retrô, título em arco e letra de pincel | Nano Banana 3, 2K (0,75 crédito), vetorizada em 2 tintas | `artes/a-bola-nao-cai.png`, 38,1 × 46,6 cm | x 0,293 · y 0,173 · largura 0,414 · altura 0,5056 |
| **Só o sol pode cair** | a única regra da altinha é não deixar a bola cair; a bola segue lá em cima e só o sol cai no horizonte. Duas bolas contam a piada | cartaz suíço dos anos 60: grade, grotesca pesada (Archivo 900), muito respiro | feita em vetor no código (`poster.js`), sem crédito | `artes/so-o-sol-pode-cair.png`, 37,9 × 44,3 cm | x 0,2944 · y 0,173 · largura 0,4113 · altura 0,4814 |

Detalhes do cartaz:
- O sol leva listras horizontais iguais (4 mm de tinta, 2,4 mm de vão) em vez de um bloco chapado. O DTF é película: área
  grande pesa, esquenta e racha.
- O ponto final de "CAIR." é um círculo vermelho, um sol pequenininho.
- A bola é desenhada com a geometria de uma bola de verdade.

## Arquivos
- `originais/a-bola-nao-cai.png`: saída do Higgsfield (job 33558e7c).
- `vetorizar.py` → `vetor/a-bola-nao-cai.svg` → `render.js` → `artes/a-bola-nao-cai.png`.
- `poster.js` → `vetor/so-o-sol-pode-cair.svg` e `artes/so-o-sol-pode-cair.png`.
- `artes/placements.json`: posições.
- `LENTO-altinha-2-opcoes.zip`: as duas artes finais.
- `altinha-2-opcoes-previa.jpg`: as duas lado a lado.

## Conferência
- QA de impressão: sem semitransparência e sem ilhas; traços abaixo de 0,4 mm em menos de 0,01% da tinta; tinta em 22%
  a 23% da área. Os furos de 1 px foram fechados.
- Lido letra por letra no arquivo final: A BOLA NÃO CAI. / EU NÃO LEVANTO. / LENTO SOCIAL CLUB; ALTINHA / LENTO /
  SÓ O SOL PODE CAIR. / REGRA ÚNICA DA ALTINHA.
