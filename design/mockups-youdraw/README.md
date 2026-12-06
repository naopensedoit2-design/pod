# Mockups da YouDraw (catálogo inteiro)

Todas as bases do catálogo da YouDraw, com o mockup liso de cada cor (frente e costas) e as fotos da galeria, para consultar e mandar para outras IAs. Baixado em 05/12/2026 pela API Comercial v1, só leitura (`GET /catalog/products?per_page=100` e `GET /catalog/products/{id}`).

**43 produtos · 494 imagens · 102,7 MB**. Tudo junto, com a resposta original da API de cada produto: [`catalogo.json`](catalogo.json).

## Como está organizado

```
design/mockups-youdraw/<categoria>/<slug-do-produto>/
  <cor>-frente.jpg    mockup liso da YouDraw nessa cor
  <cor>-costas.jpg
  foto-1.jpg, ...     fotos da galeria do produto, na ordem da API
  info.json           id, nome, slug, categoria, cores (nome e hex), tamanhos, técnicas, áreas de impressão (cm),
                      mockup_scale_cm_per_px, minimum_dpi, custo inicial (R$), URLs originais e a lista de arquivos
```

- A pasta usa o `slug` da YouDraw. O nome da cor vai para minúsculas, sem acento e com hífen (Azul Mediterrâneo → `azul-mediterraneo`).
- **Formato.** Os originais somavam 636 MB em PNG, então viraram JPEG qualidade 90 na resolução original, com fundo branco onde o PNG era transparente. Os 12 originais que já eram JPEG ficaram como vieram. A ecobag manteve os PNG que já estavam no repositório (iguais aos do catálogo). Para ter o PNG original com transparência, use o URL de cada arquivo em `info.json` (`arquivos[].url_original`).
- **Escala.** `mockup_scale_cm_per_px` vale para a tela de referência de 500 px (`coordinate_space.reference_canvas_px`). No arquivo, cm por px = escala × 500 ÷ largura da imagem. O valor já vem calculado em `info.json` (`arquivos[].cm_por_px_no_arquivo`). Exemplo: Classic 0,1842 → 0,0921 cm/px no mockup de 1000 px, o mesmo valor medido em `design/tools/mockups.json`.
- Cor marcada com * na tabela: tem mockup, mas a YouDraw não deixa criar produto nela hoje.
- Fora do deploy: o `.vercelignore` da raiz exclui `design/`, que o build da loja não usa.

## Resumo por categoria

| Categoria | Produtos | Imagens | Tamanho |
| --- | ---: | ---: | ---: |
| [Camisetas oversized](camisetas-oversized/) | 9 | 104 | 10,5 MB |
| [Camisetas normais](camisetas-normal/) | 11 | 127 | 40,1 MB |
| [Femininas](femininas/) | 5 | 78 | 29,5 MB |
| [Infantil](infantil/) | 3 | 42 | 3,2 MB |
| [Moletons](moletons/) | 5 | 52 | 7,6 MB |
| [Regatas](regatas/) | 2 | 21 | 2,4 MB |
| Bonés | 0 | 0 | sem pasta |
| [Acessórios](acessorios/) | 1 | 4 | 5,2 MB |
| [Outros](outros/) | 7 | 66 | 4,2 MB |
| **Total** | **43** | **494** | **102,7 MB** |

## Catálogo

Custo inicial = custo de produção mais baixo que a YouDraw informa para a base (sem estampa grande, frete ou taxas). Áreas em cm, largura × altura máximas.

| Categoria | Produto | ID | Cores | Tamanhos | Custo inicial | Áreas de impressão (cm) |
| --- | --- | --- | --- | --- | --- | --- |
| Camisetas oversized | [Camiseta Oversized 30.1 Premium 180g](camisetas-oversized/camiseta-oversized-301-premium-180g/) | `72` | Areia Saint Tropez, Bege Costeiro, Branca, Chumbo Cannes, Marinho Profundo, Marrom Monte Carlo, Off White, Preto | PP P M G GG G1 G2 G3 | R$ 71,36 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas oversized | [Camiseta Oversized Classic](camisetas-oversized/camiseta-oversized-classic/) | `40` | Preta, Branca, Off-White, Chocolate | P M G GG G1 G2 | R$ 34,03 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas oversized | [Camiseta Oversized Cotton](camisetas-oversized/camiseta-oversized-cotton/) | `17` | Azul Marinho, Bege, Chocolate, Preta, Branca, Off-White | P M G GG | R$ 54,34 | DTF: Frente 35×50, Costas 35×50 |
| Camisetas oversized | [Camiseta Oversized Essential](camisetas-oversized/camiseta-oversized-essencial/) | `2` | Caramelo, Off-White, Preta, Verde Musgo | P M G GG EG | R$ 48,62 DTF · R$ 73,22 DTG | DTG: Frente 35×40, Costas 35×40 · DTF: Frente 35×50, Costas 35×50 |
| Camisetas oversized | [Camiseta Oversized Heavy 240](camisetas-oversized/camiseta-oversized-heavy-240/) | `10` | Off-White, Preta | P M G GG EG | R$ 71,57 DTF · R$ 99,93 DTG | DTG: Frente 35×40, Costas 35×40 · DTF: Frente 40×50, Costas 40×50 |
| Camisetas oversized | [Camiseta Oversized Heavy Boxy](camisetas-oversized/camiseta-oversized-heavy-boxy/) | `43` | Branco, Chumbo, Off-White, Preta | P M G GG XG | R$ 94,24 | DTF: Frente 40×40, Costas 40×40 |
| Camisetas oversized | [Camiseta Oversized Soft Double](camisetas-oversized/camiseta-oversized-soft-double/) | `78` | Azul Dusty, Chumbo Cassino, Marrom Monte Carlo, Off White, Preto | P M G GG G1 G2 G3 | R$ 128,56 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas oversized | [Camiseta Oversized Suedine 220g](camisetas-oversized/camiseta-oversized-suedine-220g/) | `34` | Preto, Off-White, Marrom, Verde Militar | PP P M G GG XG | R$ 46,19 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas oversized | [Camiseta Oversized Texture](camisetas-oversized/camiseta-oversized-texture/) | `81` | Azul Mediterrâneo, Bege Costeiro, Chumbo Cassino, Off White, Preto | P M G GG XG G2 G3 | R$ 104,25 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas normais | [Camiseta Active Dry-UV](camisetas-normal/camiseta-active-dry-uv/) | `5` | Branca, Preta | P M G GG EG | R$ 74,72 | DTF: Frente 35×45, Costas 35×45 |
| Camisetas normais | [Camiseta de Compressão Manga Curta](camisetas-normal/camiseta-de-compressao/) | `44` | Preto | P M G GG XG | R$ 78,51 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas normais | [Camiseta Dryfit Masculina Basic](camisetas-normal/camiseta-dryfit-masculina-basic/) | `35` | Preta, Branca, Azul Royal, Vinho | P M G GG | R$ 31,60 | DTF: Frente 35×50, Costas 35×50 |
| Camisetas normais | [Camiseta Easewear Casual](camisetas-normal/camiseta-easewear-casual/) | `71` | Amarelo Provençal, Bege Costeiro, Branco, Chumbo Cannes, Marinho Profundo, Marrom Monte Carlo, Off White, Preto | PP P M G GG G1 G2 G3 | R$ 57,06 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas normais | [Camiseta Manga Longa](camisetas-normal/camiseta-manga-longa/) | `70` | Branca, Mescla, Off White, Preto | P M G GG XG G2 G3 | R$ 79,94 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas normais | [Camiseta Manga Longa de Compressão](camisetas-normal/camiseta-manga-longa-de-compressao/) | `45` | Preto | P M G GG XG | R$ 85,66 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas normais | [Camiseta Regular Classic](camisetas-normal/camiseta-regular-classic/) | `15` | Amarela, Azul Marinho, Azul Royal, Branca, Cinza, Preta, Rosa Bebê, Rosa Pink, Roxo, Vermelha, Vinho | P M G GG EG EGG | R$ 37,88 DTF · R$ 67,07 DTG | DTG: Frente 35×40, Costas 35×40 · DTF: Frente 35×50, Costas 35×50 |
| Camisetas normais | [Camiseta Regular Essential](camisetas-normal/camiseta-regular-essential/) | `1` | Branca, Preta, Azul Marinho | P M G GG EG | R$ 42,76 DTF · R$ 70,64 DTG | DTG: Frente 35×40, Costas 35×40 · DTF: Frente 35×50, Costas 35×50 |
| Camisetas normais | [Camiseta Regular Suedine](camisetas-normal/camiseta-regular-suedine/) | `39` | Preta, Off-White, Chocolate | PP P M G GG | R$ 43,61 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas normais | [Camiseta Streetwear 30.1](camisetas-normal/camiseta-streetwear-301-Hu9q/) | `75` | Amarelo Provençal, Areia Saint Tropez, Azul Royal, Branca, Chumbo Cannes, Marinho Profundo, Marrom Monte Carlo, Mescla, Off White, Preto, Vermelho Carmine | P M G GG G1 G2 G3 G4 G5 G6 G7 PP | R$ 61,35 | DTF: Frente 40×50, Costas 40×50 |
| Camisetas normais | [Camiseta Tubular Lavanderia 20.1](camisetas-normal/camiseta-tubular-lavanderia/) | `53` | Off White, Chumbo Estonado, Branca, Preto | M G GG XG G2 G3 | R$ 128,56 | DTF: Frente 40×50, Costas 40×50 |
| Femininas | [Baby Look 30.1 Premium](femininas/baby-look-301-premium/) | `61` | Azul Royal, Bege Costeiro, Branco, Marrom Monte Carlo, Off White, Preto, Vermelho Carmine | P M G GG XG | R$ 49,91 | DTF: Frente 40×50, Costas 40×50 |
| Femininas | [Baby Look Classic](femininas/baby-look-classic/) | `6` | Amarela, Azul Claro, Azul Marinho, Azul Royal, Branca, Cinza, Cinza Chumbo, Laranja, Preta, Rosa Bebê, Rosa Pink, Roxo, Verde Bandeira, Verde Escuro, Verde Limão, Vermelho Intenso | P M G GG EG | R$ 51,44 DTF · R$ 67,07 DTG | DTG: Frente 30×40, Costas 30×40 · DTF: Frente 35×40, Costas 35×40 |
| Femininas | [Camiseta Dryfit Feminina Basic](femininas/camiseta-dryfit-feminina-basic/) | `36` | Preta, Branca, Rosa Claro, Vinho | P M G GG | R$ 31,60 | DTF: Frente 35×50, Costas 35×50 |
| Femininas | [Cropped Lady Back Premium](femininas/cropped-lady-back-premium/) | `66` | Areia, Bege Costeiro, Marinho Profundo, Marrom Monte Carlo, Off White, Preto | PP P M G GG | R$ 61,35 | DTF: Frente 40×50, Costas 40×50 |
| Femininas | [Short Dryfit Basic 2 em 1 Feminino](femininas/short-dryfit-basic-2-em-1-feminino/) | `42` | Preto | P M G GG | R$ 46,19 | DTF: Externo 10×16 (fixa), Interna 16×12 (fixa) |
| Infantil | [Camiseta Heavy Oversized Infantil](infantil/camiseta-heavy-oversized-infantil/) | `62` | Areia, Azul Petróleo, Café, Chumbo, Preto, Rosa, Verde Quartzo | 2 4 6 8 10 12 14 16 | R$ 42,76 | DTF: Frente 40×50, Costas 40×50 |
| Infantil | [Camiseta Infantil Essential](infantil/camiseta-infantil/) | `73` | Azul Marinho, Azul Ártico, Branca, Marrom Monte Carlo, Off White, Preto, Rosa Claro | 2 4 6 8 10 12 14 16 | R$ 37,04 | DTF: Frente 40×50, Costas 40×50 |
| Infantil | [Moletom Canguru Infantil 2 Cabos](infantil/moletom-canguru-infantil-2-cabos/) | `67` | Marrom Monte Carlo, Off White, Preto, Verde Quartzo, Vermelho | 4 6 8 10 12 14 | R$ 71,36 | DTF: Frente 40×50, Costas 40×50 |
| Moletons | [Moletom Canguru Premium 3 Cabos](moletons/moletom-canguru-premium-3-cabos/) | `50` | Chumbo, Marrom Monte Carlo, Off White, Preto, Verde Jade | PP P M G GG XG G2 G3 | R$ 228,66 | DTF: Frente 40×50, Costas 40×50 |
| Moletons | [Moletom Careca 2 Cabos](moletons/moletom-careca-2-cabos/) | `79` | Branco, Chumbo, Off White, Preto | PP P M G GG G1 G2 G3 | R$ 125,70 | DTF: Frente 40×50, Costas 40×50 |
| Moletons | [Moletom Crew Essential](moletons/moletom-crew-essential/) | `4` | Branca, Preta | P M G GG EG | R$ 93,28 | DTF: Frente 35×50, Costas 35×50 |
| Moletons | [Moletom Hoodie Essential](moletons/moletom-hoodie-essential/) | `3` | Azul Marinho*, Branca, Preta, Rosa Bebê | P M G GG | R$ 66,48 | DTF: Frente 35×45, Costas 35×45 |
| Moletons | [Moletom Oversized Boxy Premium 3 Cabos](moletons/moletom-oversized-boxy-premium-3-cabos-com-capuz/) | `46` | Chumbo, Marrom Monte Carlo, Off White, Preto, Verde Jade | P M G GG XG G2 | R$ 214,36 | DTF: Frente 40×50, Costas 40×50 |
| Regatas | [Regata Básica](regatas/regata-basica/) | `20` | Branca, Preta | P M G GG EG | R$ 59,92 | DTG: Frente 30×45, Costas 30×45 |
| Regatas | [Tank Top Machão Suedine](regatas/tank-top-machao-suedine/) | `38` | Azul Marinho*, Bege*, Branco*, Marrom*, Preta, Verde Musgo*, Off-White | P M G GG | R$ 52,91 | DTF: Frente 35×45, Costas 35×45 |
| Acessórios | [Ecobag Classic](acessorios/ecobag/) | `28` | Bege | Único | R$ 30,03 | DTG: Frente 26×26, Costas 26×26 |
| Outros | [Placa decorativa](outros/placa-decorativa/) | `30` | Natural | 15x20 20x30 30x40 40x60 60x90 | R$ 143,00 | DTG: Frente 60×90 |
| Outros | [Polo Atemporal em Piquet](outros/polo-atemporal-em-piquet/) | `65` | Branca, Chumbo Cassino, Marinho, Preto | PP P M G GG XG G2 G3 | R$ 85,66 | DTF: Frente 40×50, Costas 40×50 |
| Outros | [Poster](outros/poster/) | `22` | Padrão | 15x20 20x30 30x40 40x60 60x90 | R$ 28,60 | DTG: Frente 60×90 |
| Outros | [Quadro Caixa](outros/quadro-caixa/) | `29` | Branca, Natural, Preta, Tabaco | 15x20, 20x30, 30x40, 40x60, 60x90 (sem vidro ou com vidro) | R$ 64,35 | DTG: Frente 60×90 |
| Outros | [Quadro Filete](outros/quadro-filete/) | `25` | Branca, Natural, Preta, Tabaco | 15x20, 20x30, 30x40, 40x60, 60x90 (sem vidro ou com vidro) | R$ 143,00 | DTG: Frente 60×90 |
| Outros | [Quadro Tradicional](outros/quadro-tradicional/) | `23` | Branca, Natural, Preta, Tabaco | 15x20, 20x30, 30x40, 40x60, 60x90 (sem vidro ou com vidro) | R$ 143,00 | DTG: Frente 60×90 |
| Outros | [Short Dryfit Basic 2 em 1 Masculino](outros/short-dryfit-basic-2-em-1/) | `37` | Branco, Preto | P M G GG | R$ 46,19 | DTF: Interna 12×12 (fixa), Externo 10×12 (fixa, obrigatória) |

## O que chamou atenção

- Categorias deduzidas pelo nome: Short Dryfit Feminino ficou em femininas e o Masculino em outros; Moletom Canguru Infantil em infantil; Polo, Poster, Placa e Quadros em outros.
- Camiseta Streetwear 30.1 (`75`): o mockup tem corte largo, de ombro caído, mas o nome não diz oversized, então ficou em camisetas-normal. O slug tem um sufixo aleatório (`-Hu9q`).
- Bonés: nenhum no catálogo em 05/12/2026 (por isso não há pasta `bones/`).
- Camiseta Oversized Essential (`2`): 1 combinação cor × tamanho indisponível em DTF (EG sem Off-White).
- Camiseta Oversized Texture (`81`): a lista do catálogo mostra o tamanho XG, mas nenhuma técnica oferece (tamanhos reais: P M G GG G2 G3).
- Camiseta Streetwear 30.1 (`75`): 31 combinações cor × tamanho indisponíveis em DTF (G4 só em Branca, Marrom Monte Carlo, Off White e Preto; G5 só em Branca, Marrom Monte Carlo, Off White e Preto; G6 só em Branca, Marrom Monte Carlo, Off White e Preto; G7 só em Preto).
- Moletom Hoodie Essential (`3`): a cor Azul Marinho tem mockup, mas não está disponível para criar produto; dá para criar em Branca, Preta e Rosa Bebê.
- Tank Top Machão Suedine (`38`): Azul Marinho, Bege, Branco, Marrom e Verde Musgo têm mockup, mas não estão disponíveis para criar produto; dá para criar só em Preta e Off-White.
- Short Dryfit Basic 2 em 1 Masculino (`37`): sem mockup de costas (Branco e Preto).
- Short Dryfit Basic 2 em 1 Masculino (`37`): `mockup_scale_cm_per_px` vem vazio da API.
- Bases com DTG e DTF (áreas e custos diferentes; o DTF imprime maior e custa menos): Camiseta Oversized Essential (`2`), Camiseta Oversized Heavy 240 (`10`), Camiseta Regular Classic (`15`), Camiseta Regular Essential (`1`) e Baby Look Classic (`6`).
- Mockups em resoluções diferentes dentro do mesmo produto: Camiseta Oversized Cotton (`17`), Camiseta Regular Classic (`15`), Placa decorativa (`30`) e Poster (`22`). Use `cm_por_px_no_arquivo` de cada arquivo.
- Arquivos repetidos pela própria YouDraw (mesmo conteúdo, mantidos para a pasta ficar completa): Short Dryfit Basic 2 em 1 Feminino (`42`) (`preto-costas.jpg` = `preto-frente.jpg`); Ecobag Classic (`28`) (`foto-1.png` = `bege-frente.png`); Placa decorativa (`30`) (`foto-4.jpg` = `foto-1.jpg`, `foto-5.jpg` = `foto-2.jpg`); Poster (`22`) (`foto-4.jpg` = `foto-1.jpg`, `foto-5.jpg` = `foto-2.jpg`); Quadro Caixa (`29`) (`foto-4.jpg` = `foto-1.jpg`, `foto-5.jpg` = `foto-2.jpg`); Quadro Filete (`25`) (`foto-4.jpg` = `foto-1.jpg`, `foto-5.jpg` = `foto-2.jpg`); Quadro Tradicional (`23`) (`foto-4.jpg` = `foto-1.jpg`, `foto-5.jpg` = `foto-2.jpg`).

## Falhas

Nenhuma. As 491 URLs únicas baixaram completas (tamanho conferido com o Content-Length do HEAD).
