# C15 · Produtos na YouDraw (15/12/2026)

Criados com aprovação do dono (15/12). Oversized Classic (base 40), DTF, arte só nas costas (frente lisa, sem logo no
peito), centralizada, topo em y = 0,173 (padrão da c13), no tamanho real do PNG a 300 DPI. Cores Off-White e Branca,
tamanhos P a G2. Todos com status `Ativo` e `media.status` = `ready`. Custo R$ 30,63 em todos os 12 SKUs de cada produto.

| Produto | ID YouDraw | Arte (cm) | Placement costas (x · y · larg. · alt.) | Arte ID |
| --- | --- | --- | --- | --- |
| Camiseta Enduro 125 · Classic Motor Club | `68d6a98c-6ddc-4749-ba50-37766a065d9b` | 28.0 × 40.9 | 0.348 · 0.173 · 0.304 · 0.4439 | 107534 |
| Camiseta 125 Dual-Sport · Classic Motor Club | `83251f82-2735-4887-a1e2-8aa54a92fff3` | 30.0 × 40.4 | 0.3371 · 0.173 · 0.3257 · 0.4383 | 107536 |
| Camiseta LT350 · Classic Enduro | `5a87ccae-b690-4037-8eae-054323f2d71f` | 30.0 × 39.6 | 0.3371 · 0.173 · 0.3257 · 0.4295 | 107537 |
| Camiseta Lento Run Club Varsity | `2bad354a-b890-4b84-9528-a218bce2b404` | 28.6 × 40.0 | 0.345 · 0.173 · 0.3101 · 0.4343 | 107538 |
| Camiseta Lento Run Club Pista | `0bcdc2ef-3583-48ca-a6b9-d328b69b4006` | 23.5 × 40.0 | 0.3726 · 0.173 · 0.2547 · 0.4342 | 107540 |

## SKUs (custo R$ 30,63 em todos)

**Camiseta Enduro 125 · Classic Motor Club** (`68d6a98c-6ddc-4749-ba50-37766a065d9b`)

| Cor | P | M | G | GG | G1 | G2 |
| --- | --- | --- | --- | --- | --- | --- |
| Off-White | `jq0HISnc` | `yxPuCFTI` | `WVXTtZ73` | `g4IVKFgJ` | `gBiJkwEJ` | `DELhugNl` |
| Branca | `6raPxdRA` | `T5VUEz7t` | `TRn5V737` | `V8TceZvQ` | `sle1UUfv` | `CEIynIx2` |

**Camiseta 125 Dual-Sport · Classic Motor Club** (`83251f82-2735-4887-a1e2-8aa54a92fff3`)

| Cor | P | M | G | GG | G1 | G2 |
| --- | --- | --- | --- | --- | --- | --- |
| Off-White | `EcYT5exv` | `mj0u5Qig` | `QsfSpFxm` | `TMfRGZcC` | `RSBYFZVA` | `omvuCOqt` |
| Branca | `xco6lmZW` | `CKGxLoCZ` | `zsA0vLbo` | `JcX0iLhI` | `PL0FiPg6` | `WOTaTdXK` |

**Camiseta LT350 · Classic Enduro** (`5a87ccae-b690-4037-8eae-054323f2d71f`)

| Cor | P | M | G | GG | G1 | G2 |
| --- | --- | --- | --- | --- | --- | --- |
| Off-White | `rMGKKRwL` | `XSpxU2JG` | `4rFCAOmU` | `99JYJb6y` | `nWFxILIv` | `0UYkeCPI` |
| Branca | `eueu8h5Y` | `lTHmYiiQ` | `05WBpMFR` | `fPkwZoKQ` | `83qyUPai` | `nRaUZj5n` |

**Camiseta Lento Run Club Varsity** (`2bad354a-b890-4b84-9528-a218bce2b404`)

| Cor | P | M | G | GG | G1 | G2 |
| --- | --- | --- | --- | --- | --- | --- |
| Off-White | `xAnq9Vk5` | `nUMyTjQX` | `uo8h8s0t` | `zo4h1fLl` | `uux6QXa7` | `BYg6BhVh` |
| Branca | `tVBF2af6` | `FWhtnaeM` | `x5flnOL2` | `DpuzPLFb` | `B7gBvdE8` | `aTWdnQ3K` |

**Camiseta Lento Run Club Pista** (`0bcdc2ef-3583-48ca-a6b9-d328b69b4006`)

| Cor | P | M | G | GG | G1 | G2 |
| --- | --- | --- | --- | --- | --- | --- |
| Off-White | `imuVyt1L` | `e7Yf4oKE` | `olsEXYjP` | `z4qObDj5` | `dXshzG6E` | `ZuH7f5Or` |
| Branca | `mS4vpIOL` | `jqEkly2L` | `kSkRyHtb` | `n67iswKD` | `esZX53IY` | `xqYi9ki9` |

## Fotos da loja (`public/products/c15/`, manifesto `src/data/product-photos.json`, versão `c15-v1`)

Por produto e cor, 3 fotos 1500 × 2000 (WebP q90), geradas com `design/tools/photos.py` (`fotos-job.json`) a partir do
mockup liso da YouDraw + arte de impressão, com o mesmo placement enviado à YouDraw:

- Off-White: `<slug>-off-white-1-costas.webp`, `<slug>-off-white-frente.webp` (lisa), `<slug>-off-white-2-detalhe.webp`
- Branca: `<slug>-branca-3-costas.webp`, `<slug>-branca-frente.webp` (lisa), `<slug>-branca-4-detalhe.webp`

Slugs: `enduro-125`, `moto-125`, `moto-lt350`, `run-club-varsity`, `run-club-pista-cafe`. PNGs originais em `fotos/`.

## Arquivos desta pasta
- `criar.js`: cria os produtos (`--create`); sem a flag só calcula a posição. Idempotência em `yd_keys.json`.
- `yd_results.json`: arte, placement e ID de cada produto. `yd/<id>.json`: resposta completa do `get`.
- `mockups/`: mockups oficiais da YouDraw (frente lisa e costas, por cor), 1000 × 1000.
- `fotos-job.json`, `vazio.png` (arte vazia para a foto da frente lisa), `fotos/`.

## Observações
- A YouDraw devolve o hex da Off-White como `#fdf6ed` nas variantes (catálogo: `#efefdc`); a foto usa o mockup do catálogo.
- O mockup oficial das costas bate com a prévia local (mesma escala e altura).
- Coffee Can Wait (`life-happens-coffee.png`) não entrou nesta rodada.
- QA: zero semitransparência; ilhas de 2 a 7 mm nas motos são a poeira da ilustração (de propósito).
- Na loja: preço previsto R$ 119,90 ("de R$ 179,90"). Os textos do LANCAMENTO falam em logo no peito: a frente agora é lisa,
  então o complemento da loja deve dizer só "DTF nas costas".
