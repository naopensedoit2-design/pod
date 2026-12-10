# Clubs 2: 5 estampas geradas no Nano Banana 3 (10/12/2026)

O dono criou as estampas no Higgsfield (prompt mestre em `design/marca/prompt-mestre-estampa.md`) e pediu: recortar e
enquadrar no limite das costas, escolher a camiseta pensando em lucro e criar os produtos na loja e na YouDraw.

## Arquivos
- `originais/`: PNGs do Higgsfield (1K; a Espresso veio do anexo, com fundo creme).
- `vetorizar.py`: separa as cores, tira o fundo e a semitransparência, amplia 4× e vetoriza com o potrace
  (`apt-get install -y potrace`). Saída em `vetor/*.svg`, nas cores exatas da marca (#1F3D9C, #C4252F, #8E1D20).
- `render.js`: renderiza a 300 DPI no tamanho final e calcula a posição. Na Espresso, o "be brewed." original (itálico
  de traço finíssimo, que sumia e não imprime em DTF) foi reescrito em Playfair Display Itálica 500.
- `artes/`: arquivos de impressão (PNG 300 DPI, alfa binário, QA ok) e `placements.json`.
- `criar.js`: cria os produtos na YouDraw (`--create`). `fotos-job.json`: fotos da loja com `photos.py`.

## Tamanho e posição
Teto = a área que o dono usou ao aumentar a Creative Juice na Oversized Classic: largura até 0,414 e altura até 0,522 do
mockup (≈ 38 × 48 cm), centralizada, topo em 0,173.

| Estampa | Tamanho (cm) | YouDraw |
| --- | --- | --- |
| Running Late Club | 37,1 × 48,1 | a10adc5e |
| Long Coffee Zero Hurry | 32,2 × 48,1 | d74b6c31 |
| Low Endurance Culture | 38,1 × 32,9 | 60d05ca4 |
| Go Slow | 38,1 × 35,9 | 05fc43f1 |
| Espresso Yourself | 38,1 × 44,5 | 03e3c5bd |

Base 40 Oversized Classic (R$ 30,63), Off-White e Branca, P a G2, só costas. Loja: R$ 119,90, patch `clubs-c12`
(`src/data/c12-produtos.json`), fotos em `public/products/c12/` (manifesto, versão c12-v1). Mescla só existe na
Streetwear 30.1 (R$ 55,21); ficou de fora por margem, à espera do dono.
