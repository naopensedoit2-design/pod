# Arquivos de impressão (índice)

Todos em PNG com fundo transparente, borda sem meio-tom (o DTF não imprime transparência parcial), no tamanho máximo da base. A YouDraw **guarda cada arte enviada** (coluna "ID na YouDraw"): para criar a mesma estampa em outra cor ou tecido não é preciso enviar de novo, e dá para reutilizar a arte por esse ID.

| Estampa | Lado | Arquivo | Tamanho (cm) | DPI | ID na YouDraw |
|---|---|---|---|---|---|
| E02 Run Club Off-White | costas | `design/c01-lancamento/max/E02-costas-off.png` | 33.2 × 49.7 | 229 | 77744 |
| E02 Run Club Off-White | peito | `design/c01-lancamento/max/E02-frente-off.png` | 9.5 × 4.1 | 300 | 77743 |
| E02 Run Club Preta | costas | `design/c01-lancamento/max/E02-costas-preta.png` | 33.2 × 49.7 | 229 | 77980 |
| E02 Run Club Preta | peito | `design/c01-lancamento/max/E02-frente-preta.png` | 9.5 × 4.1 | 300 | 77979 |
| E03 Nothing to Prove Off-White | costas | `design/c01-lancamento/max/E03-costas-off.png` | 39.8 × 41.0 | 226 | 77982 |
| E03 Nothing to Prove Off-White | peito | `design/c01-lancamento/max/E03-frente-off.png` | 8.3 × 5.0 | 300 | 77981 |
| E03 Nothing to Prove Preta | costas | `design/c01-lancamento/max/E03-costas-preta.png` | 39.8 × 41.0 | 226 | 77984 |
| E03 Nothing to Prove Preta | peito | `design/c01-lancamento/max/E03-frente-preta.png` | 8.3 × 5.0 | 300 | 77983 |
| E07 Chess Dept. Off-White | costas | `design/c01-lancamento/max/E07-costas-off.png` | 35.3 × 49.7 | 229 | 77987 |
| E07 Chess Dept. Off-White | peito | `design/c01-lancamento/max/E07-frente-off.png` | 9.5 × 3.9 | 300 | 77986 |
| E07 Chess Dept. Preta | costas | `design/c01-lancamento/max/E07-costas-preta.png` | 35.3 × 49.7 | 229 | 77989 |
| E07 Chess Dept. Preta | peito | `design/c01-lancamento/max/E07-frente-preta.png` | 9.5 × 3.9 | 300 | 77988 |
| Torra Lenta | costas | `design/c01-lancamento/max/TL-costas.png` | 34.8 × 43.2 | 233 | 77990 |
| Torra Lenta | peito | `design/c01-lancamento/max/TL-frente.png` | 9.4 × 1.6 | 300 | 75880 |
| Torra Lenta | costas | `design/c01-lancamento/max/TL-costas.png` | 34.8 × 43.2 | 233 | 77990 |
| Torra Lenta | peito | `design/c01-lancamento/max/TL-frente.png` | 9.4 × 1.6 | 300 | 75880 |
| Manga Rosa Brasiliano | costas | `design/c02-brasiliano/MRB-costas.png` | 39.7 × 37.2 | 232 | 77974 |
| Manga Rosa Brasiliano | peito | `design/c02-brasiliano/MRB-frente.png` | 9.5 × 4.4 | 300 | 77973 |
| Caramelo | costas | `design/c02-brasiliano/CAR-costas.png` | 39.8 × 47.7 | 256 | 77976 |
| Caramelo | peito | `design/c02-brasiliano/CAR-frente.png` | 9.5 × 4.4 | 300 | 77975 |
| Manga Rosa Botânica | costas | `design/c02-brasiliano/MRV-costas.png` | 37.6 × 49.7 | 232 | 77978 |
| Manga Rosa Botânica | peito | `design/c02-brasiliano/MRV-frente.png` | 9.5 × 4.4 | 300 | 77977 |

## Como aproveitar melhor a qualidade na impressão

1. **Origem vetorial vence.** E02, E03 e E07 vieram com PDF vetorial (no zip do lançamento). Os PNGs de hoje foram ampliados de 300 DPI em ~25 cm para ~33–40 cm (≈ 225 DPI reais). Rasterizar o PDF direto no tamanho máximo dá 300 DPI de verdade e texto mais nítido. É o ganho mais barato: custa só recriar o produto na YouDraw.

2. **Artes geradas por IA (Manga Rosa Brasiliano, Caramelo, Manga Rosa Botânica)** têm só ~1333 px de largura na origem (≈ 85 DPI a 40 cm). Eu ampliei 3× e gravei 230–256 DPI, mas o detalhe real é de ~85–100 DPI: de perto fica macio. Para a melhor impressão, gerar de novo em 4K (≥ 3500 px) ou passar por um upscaler (a Higgsfield tem `upscale_image`, gasta créditos).

3. **Texto vira vetor sempre que der.** Texto em PNG ampliado fica com borda mole; texto em vetor, rasterizado no tamanho final, fica afiado.

4. **Ficar abaixo do limite.** Deixe ~0,6% de folga no tamanho máximo (a YouDraw recusou 50,01 cm).

5. **Mínimo da YouDraw é 150 DPI**; abaixo disso ela recusa. O QA local (`python3 design/tools/qa.py <arquivo>`) confere DPI, semitransparência, ilhas e furos antes de enviar.
