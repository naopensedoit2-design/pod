# Bases, técnicas e impressão

A estampa só existe vestida. Uma arte linda no PNG pode sumir na malha, cair na dobra da axila ou pesar no corpo. Decida base, técnica, posição, tamanho e cor junto com a ideia, e não depois.

## Sumário
1. Bases da YouDraw
2. DTF × DTG
3. Onde dá para imprimir
4. Leitura no corpo
5. Cor sobre malha
6. Regras do arquivo

## 1. Bases da YouDraw

Catálogo de 05/12/2026 (`design/mockups-youdraw/README.md`, com a resposta completa da API em `catalogo.json` e os mockups lisos de cada cor na mesma pasta). Custo inicial é o custo de produção mais baixo que a YouDraw informa para a base. Custo, cores e tamanhos mudam: antes de criar produto, confira no catálogo ou na API (`GET /catalog/products/{id}`).

**Oversized (a linha da LENTO)**

| Base (ID) | Técnica e área máxima (largura × altura) | Cores | Tamanhos | Custo inicial |
| --- | --- | --- | --- | --- |
| Oversized Classic (40) | DTF 40 × 50 cm | Preta, Branca, Off-White, Chocolate | P–G2 | R$ 34,03 |
| Oversized Suedine 220g (34) | DTF 40 × 50 cm | Preto, Off-White, Marrom, Verde Militar | PP–XG | R$ 46,19 |
| Oversized Cotton (17) | DTF 35 × 50 cm | Azul Marinho, Bege, Chocolate, Preta, Branca, Off-White | P–GG | R$ 54,34 |
| Oversized Essential (2) | DTF 35 × 50 cm · DTG 35 × 40 cm | Caramelo, Off-White, Preta, Verde Musgo | P–EG | R$ 48,62 DTF · R$ 73,22 DTG |
| Oversized Heavy 240 (10) | DTF 40 × 50 cm · DTG 35 × 40 cm | Off-White, Preta | P–EG | R$ 71,57 DTF · R$ 99,93 DTG |
| Oversized Heavy Boxy (43) | DTF 40 × 40 cm | Branco, Chumbo, Off-White, Preta | P–XG | R$ 94,24 |
| Oversized 30.1 Premium 180g (72) | DTF 40 × 50 cm | Areia Saint Tropez, Bege Costeiro, Branca, Chumbo Cannes, Marinho Profundo, Marrom Monte Carlo, Off White, Preto | PP–G3 | R$ 71,36 |
| Oversized Texture (81) | DTF 40 × 50 cm | Azul Mediterrâneo, Bege Costeiro, Chumbo Cassino, Off White, Preto | P–G3 (sem XG) | R$ 104,25 |
| Oversized Soft Double (78) | DTF 40 × 50 cm | Azul Dusty, Chumbo Cassino, Marrom Monte Carlo, Off White, Preto | P–G3 | R$ 128,56 |

**Outras bases úteis**

| Base (ID) | Técnica e área máxima | Cores | Tamanhos | Custo inicial |
| --- | --- | --- | --- | --- |
| Streetwear 30.1 (75) | DTF 40 × 50 cm | 11 cores, incluindo Vermelho Carmine, Azul Royal e Amarelo Provençal | PP–G7 | R$ 61,35 |
| Regular Classic (15) | DTF 35 × 50 cm · DTG 35 × 40 cm | 11 cores | P–EGG | R$ 37,88 DTF · R$ 67,07 DTG |
| Regular Essential (1) | DTF 35 × 50 cm · DTG 35 × 40 cm | Branca, Preta, Azul Marinho | P–EG | R$ 42,76 DTF · R$ 70,64 DTG |
| Baby Look Classic (6) | DTF 35 × 40 cm · DTG 30 × 40 cm | 16 cores | P–EG | R$ 51,44 DTF · R$ 67,07 DTG |
| Moletom Oversized Boxy Premium (46) | DTF 40 × 50 cm | Chumbo, Marrom Monte Carlo, Off White, Preto, Verde Jade | P–G2 | R$ 214,36 |
| Moletom Careca 2 Cabos (79) | DTF 40 × 50 cm | Branco, Chumbo, Off White, Preto | PP–G3 | R$ 125,70 |
| Regata Básica (20) | só DTG 30 × 45 cm | Branca, Preta | P–EG | R$ 59,92 |
| Ecobag Classic (28) | só DTG 26 × 26 cm | Bege | único | R$ 30,03 |

- A vitrine hoje usa sobretudo a Classic (Off-White, Preta e Branca), com Cotton, Suedine e Texture em algumas peças. Outras bases e cores são teste: proponha quando a ideia pedir.
- Algumas cores aparecem no catálogo com mockup mas não estão disponíveis para criar produto (marcadas com * no README do catálogo). Não planeje peça nelas.
- Geometria para a prévia e a produção (`preview.js`, `produce.js`): as bases 40, 34, 17, 81 e 43 já estão em `design/tools/mockups.json`. Para outra base, meça o centro da peça e a costura da gola nos mockups de `design/mockups-youdraw/` (a escala em cm por px está no `info.json` de cada base) e registre em `mockups.json`.
- **Produto em DTG:** no `drop.json`, ponha `"technique": "DTG"` no design (ou `{ "10": "DTG" }` para valer só numa base). Sem isso, `produce.js` cria em DTF.

## 2. DTF × DTG

**DTF (Direct to Film).** A arte é impressa num filme, recebe um pó adesivo e é transferida para a malha com calor.
- Funciona em algodão, poliéster e misturas, em qualquer cor de malha, porque a tinta leva uma base branca.
- Cores vivas e borda nítida, inclusive em malha escura. Linha fina aguenta bem.
- É uma película sobre o tecido: área chapada grande pesa, esquenta e pode rachar com o tempo. Retícula, vazados e textura deixam o toque mais leve.
- Não imprime semitransparência, só 0% ou 100%. Degradê, sombra e vinheta precisam virar retícula.
- Pontos soltos e furos minúsculos somem ou se soltam.

**DTG (Direct to Garment).** A tinta é jateada direto nas fibras de algodão, como numa impressora.
- Toque macio, sem película. É bom para áreas grandes de cor e para foto, pintura e aquarela com degradê.
- Só em algodão. Na YouDraw, só nas bases da tabela que dizem DTG, e com área menor (35 × 40 cm nas camisetas).
- Em malha escura precisa de uma base branca, e as cores ficam um pouco menos vivas que no DTF. Borda suave ou semitransparente pode deixar halo: em malha escura, prefira alfa duro também no DTG.
- A tinta abre um pouco na fibra, então traço muito fino e texto miúdo perdem nitidez. Use os mesmos mínimos do DTF.
- Custa de R$ 15 a R$ 30 a mais por peça na YouDraw.

**Qual escolher**

| A arte tem… | Melhor técnica |
| --- | --- |
| Foto, pintura, aquarela ou degradê, em malha clara | DTG, se a base tiver; senão DTF com retícula |
| Área grande de cor chapada (bloco, fundo, letra enorme cheia) | DTG; no DTF, quebre a área com retícula ou textura |
| Cores vivas em malha escura, borda nítida, linha fina | DTF |
| Base que só tem DTF (Classic, Suedine, Cotton, Texture…) | DTF |

## 3. Onde dá para imprimir

A YouDraw imprime **frente e costas**, com posição livre em cada face. Não imprime em manga, gola nem etiqueta interna. Dentro de cada face, explore:

```
FRENTE (oversized, ~58 cm de largura no peito)      COSTAS
 ┌──────────────────────────┐                ┌──────────────────────────┐
 │   [peito esq. 8–11 cm]   │  ← "assinatura"│   [nuca 6–10 cm]         │ ← discreto, 3–5 cm abaixo da gola
 │                          │                │  [costas alto 28–34 cm]  │ ← padrão: topo 7–8 cm abaixo da gola
 │    [centro 20–28 cm]     │                │                          │
 │                          │                │  [costas inteiras ~38×48]│ ← statement
 │ [barra/canto 6–12 cm]    │  ← inesperado  │      [barra 10–30 cm]    │ ← horizonte baixo, ousado
 └──────────────────────────┘                └──────────────────────────┘
```

Como cada posição se lê:
- **Pequeno no peito, grande nas costas:** o clássico do streetwear e o padrão da LENTO.
- **Só costas, frente lisa:** luxo discreto; quem vê de frente não sabe.
- **Frente grande, costas com detalhe na nuca:** inverte o esperado.
- **Barra ou canto:** surpresa; funciona com texto curto e imagem horizontal.
- **Deslocado ou cortado:** a imagem "entra" pela lateral. O recorte precisa parecer proposital.

Medidas na `preview.js`: `--front-offset` em cm (0 = centro; 10 na Classic = peito esquerdo de quem veste), `--front-top` em cm abaixo da gola, `--back-top` em cm abaixo da gola e `--back-offset` para deslocar nas costas.

## 4. Leitura no corpo

- **A 3 m** (rua, miniatura de anúncio): só a forma geral e a cor contam. A peça precisa de uma silhueta clara.
- **A 1 m** (conversa): a mensagem principal precisa ser lida.
- **A 30 cm** (quem pega na mão): o detalhe recompensa (textura, piada escondida, assinatura).
- **Corpo, não papel:**
  - a faixa de 5 a 6 cm abaixo da gola nas costas dobra quando a pessoa se mexe;
  - nas laterais do peito, a axila esconde;
  - estampa muito baixa nas costas fica atrás da cintura quando a pessoa senta.
- **Oversized cai.** O "centro do peito" fica mais baixo que numa camiseta regular. Meça a partir da gola, não do meio da peça.

## 5. Cor sobre malha

- **A malha faz parte da paleta.** Tinta chocolate sobre malha marrom dá tom sobre tom (luxo); dourado-ocre sobre marinho, contenção elegante.
- **Malha clara.** Cores muito claras (creme, amarelo-claro, cinza-claro) somem no off-white. Preto puro sobre off-white fica duro; experimente marrom-escuro ou "tinta" (#1E1A17).
- **Malha escura.** A tinta leva base branca, e as cores saturam e ganham peso. Sombras escuras da imagem se misturam com a malha: aproveite ou corte.
- **Duas versões.** Quando a mesma arte vai para malha clara e escura, faça uma versão de tinta para cada (o desenho é o mesmo).
- **Teste sempre na cor exata da malha** (`folha.py` ou `preview.js`), nunca num fundo genérico.

## 6. Regras do arquivo

| Regra | Valor | Ferramenta |
| --- | --- | --- |
| Formato | PNG com fundo transparente; SVG junto quando a arte é vetorial | `render()` de `lib.js`, `preparar_arte.py` |
| Resolução | 300 DPI no tamanho real (a YouDraw aceita a partir de 150) | `qa.py` |
| Transparência | Só 0 ou 100% no DTF (e no DTG em malha escura). Degradê, vinheta e sombra viram retícula | `halftone.py` |
| Traço mínimo | 0,4 mm (0,5 mm em tinta clara sobre malha escura) | `qa.py`, `min_stroke.py` |
| Pontos soltos | Nada menor que ~0,3 mm² (≈ 0,6 mm de diâmetro) | `qa.py --fix` (não use em arte com texto: apaga pingo de "i") |
| Furos e vazados | Nada menor que ~0,2 mm² (fecham com a tinta) | `qa.py --fill-holes` |
| Texto | Altura de maiúscula de pelo menos 2 mm (3 mm em serifa fina ou script) | `specimen.js`, `qa.py` |
| Área chapada | Evite blocos grandes no DTF: pesam, esquentam e racham | `qa.py` mostra a % de área com tinta |
| Tamanho | Dentro da área da base, com uns 0,6% de folga (a YouDraw recusou 50,01 cm) | `qa.py` mostra o tamanho em cm |
| Margem | O PNG é recortado pelo conteúdo; a posição na peça vem do placement | `render()`, `preview.js` |

Preço de venda e margem por base: `gestao/PRECOS-MARGENS.md`.
