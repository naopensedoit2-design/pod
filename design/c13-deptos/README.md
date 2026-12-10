# C13 · Departamentos do clube (costas)

Três estampas de costas irmãs da Run Club (E02): cada uma é um "departamento" do LENTO Social Club, com o mesmo sistema
de letra e as mesmas tintas (vermelho #C4252F e azul-marinho #1F3D9C), mas com uma moldura própria. Geradas no
Nano Banana 3 (2K, fundo transparente) com a arte de costas da E02 como referência e depois vetorizadas.
Higgsfield: 2,25 crédito (3 × 0,75), aprovado pelo dono em 10/12.

| Estampa | Moldura | Arte final (300 DPI) | Posição na Oversized Classic (base 40) |
| --- | --- | --- | --- |
| Altinha Club | arco da bola, bola no topo | `artes/altinha.png`, 33,7 × 48,1 cm | x 0,3171 · y 0,173 · largura 0,3659 · altura 0,522 |
| Cardio Club | coração de faixas de pista, batimento cruzando | `artes/cardio-club.png`, 35,4 × 48,1 cm | x 0,3076 · y 0,173 · largura 0,3849 · altura 0,522 |
| Longão de Domingo | trajeto do treino num mapa, 3 cafés e bandeira de chegada | `artes/longao-de-domingo.png`, 34,0 × 48,1 cm | x 0,3154 · y 0,173 · largura 0,3691 · altura 0,522 |

Todas usam a altura máxima das costas (o teto que o dono mediu na Creative Juice), centralizadas, com o topo em 0,173.
O dono aplica à mão na YouDraw.

## Arquivos
- `originais/`: PNGs 1752 × 2336 que saíram do Higgsfield (jobs dc9a5292, 89a42862, 7a1cd807).
- `vetorizar.py` → `vetor/*.svg`: separa as duas tintas, amplia 4×, contorna com potrace e grava nas cores exatas.
- `render.js` → `artes/*.png` e `artes/placements.json`: renderiza a 300 DPI no tamanho final.
- `LENTO-c13-costas.zip`: as três artes finais.
- `c13-3-estampas-previa.jpg`: as três lado a lado no off-white.
- `prompts.md` e `pedidos.json`: conceito e prompts exatos.

## Conferência
- QA de impressão: sem semitransparência e sem ilhas; traços abaixo de 0,4 mm em no máximo 0,012% da tinta. Os furos
  de 1 px nas junções foram fechados com `qa.py --fill-holes`.
- Lido letra por letra no arquivo final, inclusive os acentos: PÔR, NÃO, AÇAÍ, DISTÂNCIAS, LONGÃO, SAÍDA e CAFÉS.

## Fora desta rodada
- **Hyrox:** marca registrada, inclusive para roupas. Não pode ir na camiseta.
- **Carteado:** reserva, com a carta de baralho como moldura.
- **Fishing, Tennis e Frescobol Club:** primeira proposta; o dono não quis o frescobol e trocou os temas.

## Avaliação do dono (10/12)
Longão de Domingo: cerca de 7/10. Altinha e Cardio Club: reprovadas ("porcaria"). Motivo: as três repetem o molde da Run
Club, e o dono quer uma linguagem nova em cada estampa. A Altinha foi refeita em `design/c14-altinha/`.
