# Peito a 13 cm na Oversized Classic (17/12/2026)

O dono definiu o padrão novo do peito na Classic (base 40): centro do logo a 13 cm do meio da camiseta, do lado esquerdo de quem veste, e topo a 8,3 cm da costura da gola. Antes o padrão era 10 cm e 7,8 cm. Ele autorizou recriar os produtos ("Pode recriar"). A API da YouDraw não muda a posição de um produto pronto, então cada produto foi criado de novo. O peito mudou de lugar e manteve o tamanho. As costas ficaram iguais: mesma arte e mesmo placement.

Nenhum produto antigo foi apagado ou inativado: os 24 continuam Ativos. Nenhum pedido ou cobrança foi criado.

## Criados: 16

| Produto | Antigo | Novo |
| --- | --- | --- |
| E01 Social Club (Off-White) | e2354630 | 27739436 |
| E02 Run Club Off-White | 5aa60b59 | fe517648 |
| E02 Run Club Preta | 90ac7372 | 751194e8 |
| E03 Nothing to Prove Off-White | 64b055bd | 86176218 |
| E03 Nothing to Prove Preta | 91e856fd | f76a5272 |
| E07 Chess Dept. Off-White | a568cf08 | d2967cf8 |
| E07 Chess Dept. Preta | fed2085d | c1e6aefa |
| Manga Rosa Brasiliano c02 (Off-White, Branca) | f2747595 | a670fe33 |
| Manga Rosa Brasiliano c03 v2 (Off-White, Branca) | 11b06553 | d6e02c43 |
| Caramelo c02 (Off-White, Branca) | 7da44587 | ce9b724f |
| Caramelo c03 v2 (Off-White, Branca) | 73557114 | 4c3db78f |
| Manga Rosa Botânica (Off-White, Branca) | 7aa083e2 | bce3361a |
| Plano de Sábado Laranja | 85e9ba08 | 26b86f07 |
| Plano de Sábado Verde | f9b11749 | f2bc7069 |
| Plano de Sábado Rosa | d725aac3 | 67894abf |
| Plano de Sábado Preta | 0339138a | a37e2f8e |

Os 16 novos têm o mesmo nome, a mesma descrição, as mesmas cores e os mesmos tamanhos (P a G2) dos antigos. Todos estão Ativos, com mockup `ready` e custo de R$ 30,63. A referência externa é a antiga com `-p13` no fim. Os IDs completos e os 126 pares de SKU antigo → novo estão em `mapa.json`.

**Conferência:** `conferencia.jpg` compara os mockups da própria YouDraw, antes e depois.

- **Costas:** saíram iguais pixel a pixel nas 21 combinações de produto e cor.
- **Peito:** foi 3,0 cm para fora e 0,46 cm para baixo, com o mesmo tamanho (0 px de diferença). Na E01, o deslocamento foi de 2,9 cm, porque o peito dela estava a 10,2 cm do meio.

## Pendentes: 8, sem criar

Low Cortisol Club, Caipirinha Social Club, Creative Juice, Espresso Yourself, Go Slow, Low Endurance Culture, Long Coffee Zero Hurry e Running Late Club.

O dono aplicou o peito desses 8 à mão em 10/12, e hoje o logo está entre 13,1 e 15,6 cm do meio, com o topo entre 9,8 e 12,2 cm da gola. Com o padrão 13 / 8,3 cm, o logo subiria de 1,5 a 3,9 cm e iria para dentro, até 2,6 cm. Isso é o contrário da mudança pedida (para fora e 0,5 cm abaixo).

`pendentes-previa.jpg` mostra a posição de hoje ao lado da proposta, numa prévia local. Para criar depois que o dono decidir, rode este comando, com os IDs dos produtos antigos separados por vírgula:

```bash
node design/peito-13cm/criar.js --create --only=<ids antigos>
node design/peito-13cm/criar.js --check
```

Se o dono quiser outra posição para esses 8, mude `placement_novo` no `plano.json` antes de rodar.

## Como foi feito

- **Artes e posições de hoje.** Partiram dos registros de cada coleção e foram confirmadas no mockup de cada produto: a arte foi renderizada sobre o mockup liso e comparada com o da YouDraw (diferença média de 0,4 a 7, contra 6 a 60 sem a arte).
- **O que o mockup mostrou que os registros não diziam:**
  - as costas da Creative Juice (`x 0.292, y 0.172, w 0.416`, ampliada à mão);
  - o peito da Low Cortisol, que foi movido e reduzido;
  - o peito da Running Late, que usa a arte 96157 (LENTO SOCIAL CLUB) e não a 96116.
- **Idempotência.** A API exige um UUID. Usamos um UUID v5 de `peito13:<external_reference>` (os dois estão no `plano.json`).

## Arquivos

- `plano.json`: um item por produto, com a arte e a posição de hoje e a nova, além do que é enviado à API.
- `criar.js`: cria (`--create`), confere e gera o mapa (`--check`). Sem opção, só mostra o que seria enviado.
- `yd_results.json`: resposta da criação e conferência dos novos produtos.
- `mapa.json`: produtos criados (artes, posições e SKUs) e pendentes.
- `conferencia.jpg`: os 16 produtos criados, antes e depois.
- `pendentes-previa.jpg`: os 8 pendentes, hoje e com a proposta.

## Decisão do dono (17/12/2026)
Os 8 produtos em que o dono colocou o peito à mão em 10/12 FICAM COMO ESTÃO: Low Cortisol, Caipirinha, Creative Juice, Espresso Yourself, Go Slow, Low Endurance Culture, Long Coffee Zero Hurry e Running Late. Hoje o logo deles fica de 13,1 a 15,6 cm do meio e de 9,8 a 12,2 cm da gola. Não recriar.

## Na loja (17/12/2026)

- **SKUs:** o deploy troca uma única vez `variants.yd_sku` antigo → novo nos 126 pares (patch `sku-remap:peito13:v1` em `scripts/migrate.mjs`, dados em `src/data/sku-remap-peito13.json`). O `sku` da loja (id do catálogo da Meta) e o `products.yd_product_id` ficam como estão, para o catalog-sync não importar nem juntar nada de novo.
- **Fotos de frente:** 34 fotos refeitas com o placement novo (frente e detalhe do peito; costas e fotos com modelo não mudam), em `public/products/p13/`, com a versão `peito13-v1` no `product-photos.json` (11 produtos da loja). Os dois produtos C02 arquivados (Manga Rosa Brasiliano e Caramelo antigos) ficaram de fora.
  - `fotos/job.json` (photos.py): mesmo enquadramento e mesmo `fill` do detalhe das fotos de hoje (conferido contra as atuais com o placement antigo).
  - `fotos/sabado.py`: o Plano de Sábado usa o estilo do vitrine.py (foto lisa + dobra e trama), como as fotos de hoje.
  - Para refazer: `python3 design/tools/photos.py design/peito-13cm/fotos/job.json && python3 design/peito-13cm/fotos/sabado.py` (PNG em `fotos/out/`, depois WebP q90).
  - `fotos/conferencia-fotos.jpg`: antes e depois. Medido na foto: centro do logo a 13,0 cm do meio (12,96 a 13,08), deslocamento de 3,0 cm para fora e 0,52 cm para baixo, mesmo tamanho.
