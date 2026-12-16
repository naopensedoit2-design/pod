# Plano de mockups no Higgsfield (16/12/2026)

Saldo: **17,2 créditos** (plano Lite). Nada gasto neste plano; só estimativas grátis.

## Custos medidos (GPT Image 2.6, por imagem)
| Formato | Crédito | Cabem |
|---|---|---|
| 1k (lado maior 1024), qualidade baixa | 0,75 | 22 |
| 1k, qualidade média, 9:16 ou 2:3 | 1,00 | 17 |
| 1k, qualidade alta | 1,25 | 13 |
| Full HD real 1088x1920 (exige 2k), baixa | 1,25 | 13 |
| Full HD 1088x1920, média | 1,75 | 9 |
| Nano Banana Pro 1k | 2,00 | 8 |
| **Nano Banana 3, 1k, qualquer proporção, pensamento alto (MCP = site, promo de 0,5 vale)** | **0,50** | **34** |
| **Nano Banana 3, 2k (acima de Full HD)** | **0,75** | **22** |
| Soul 2.0 (só gera pessoa, sem a peça) | ~0,12 (confirmar com 1) | muitas |

## ATUALIZAÇÃO: Nano Banana 3 (0,5 no MCP e no site)
Mesmo preço do site. Falta provar fidelidade da estampa: teste lado a lado 1 foto NB3 (0,5) + 1 GPT 2.6 (1) = 1,5. Se NB3 passar, lote em NB3 2k 9:16 (0,75, ~19 fotos) ou 1k (0,5, ~29 fotos). Preço promocional pode acabar: gastar logo.

## Escolha (versão anterior, GPT 2.6)
- **Modelo:** GPT Image 2.6 qualidade média (método aprovado: foto real da peça como referência; a IA veste a pessoa). Soul 2.0 só para criar os rostos (casting), porque não segura a estampa.
- **Resolução:** 1k em 9:16 (576x1024) para o lote. Full HD real custa 75% a mais; usar só nas 2 ou 3 fotos que vão para anúncio.
- **Mobile:** vertical 9:16 (ou 2:3 para a loja). Sem desktop.

## Fluxo para não gastar à toa
1. Casting no Soul 2.0: 1 rosto de teste (~0,12). Se o custo for ~0,12, gerar 6 a 8 rostos (~1 crédito). Salvar como elementos/medias.
2. Teste: 1 foto GPT 2.6 média (1 crédito). Conferir a 100%: texto da estampa letra por letra, tamanho da estampa, orientação, mão/dedos.
3. Só se o teste passar: lote de ~14 fotos (14 créditos), com `generate_image_batch`, máx. 8 por vez.
4. Sobra ~1 crédito para 1 refação.
Regra: `estimate_image_cost` antes de cada lote; pedir "pode" ao dono com o total.

## Casting (rostos criados no Soul, depois usados como referência)
1. Mulher, 24, tatuagens finas nos antebraços e pescoço, cabelo curto platinado.
2. Mulher, 30, tatuagens grandes no braço (manga), pele negra, cabelo raspado.
3. Mulher, 22, rosto editorial anguloso, sardas, tatuagens pequenas nas mãos.
4. Mulher, 35, cabelo cacheado grisalho, tatuagem botânica no ombro.
5. Mulher japonesa (a modelo oficial já aprovada, `MODELO-OFICIAL.md`).
6. Homem, 28, barba curta, tatuagem no pescoço.
(Referências do dono entram aqui e substituem as descrições.)

## Cenas (2 por modelo, cada uma serve a várias peças)
Estúdio branco infinito; rua de São Paulo de manhã com luz baixa; café com balcão de madeira; galeria de travertino; escadaria de concreto ao sol baixo; varanda com plantas; loja de discos; praia no fim da tarde.

## Template de prompt (fiel à estampa)
Referências, nesta ordem: (1) foto plana real do produto (costas ou frente), (2) rosto da modelo (casting).

> Editorial fashion photograph, 35mm film grain, natural soft light, {CENA}. {MODELO: idade, tatuagens, cabelo}, serious calm expression, photographed from directly behind, shoulders square and parallel to the camera, head turned slightly, arms away from the back, nothing covering the shirt. She wears the exact oversized t-shirt from reference 1, color {COR DA MALHA}. The back print is reproduced exactly as in reference 1: text "{TEXTO LITERAL}", not mirrored, about {NN} cm wide, roughly {X} of the back, wide empty fabric on both sides. No other text, logos or brands anywhere. {CALÇA/ESTILO}. Vertical 9:16, realistic skin texture, natural proportions, no retouching look.

Frente: "left chest logo on the RIGHT side of the image, about 8% of the shirt width". Costas e frente do mesmo look: usar a frente gerada como referência de identidade.

## Lições herdadas (design/modelos/editorial-luxo/prompts.md)
- Texto grande a IA acerta; texto miúdo embaralha (ano errado). Conferir a 100%.
- Estampa média sai grande demais: dizer largura em cm e fração das costas.
- Costas retas para a câmera; nunca colar a estampa na foto gerada.
- Máx. 8 gerações ao mesmo tempo.

## Referências do dono (16/12): o que elas ensinam
Nove prints: costas da camiseta oversized com estampa grande e legível, pose casual sem olhar para a câmera, cara de foto de amiga/rua, não de catálogo.
- Cenas: chão de concreto com flash noturno visto de cima; calçada à noite em foto analógica (grão, flash); Kombi na praia no pôr do sol; mulher agachada no concreto segurando duas camisetas (frente e costas no mesmo quadro); dentro de carro com reflexo e luz dura; skatista de costas em faixa de pedestre com gente borrada em movimento; duas ecobags (metrô, estúdio com tulipas).
- Malha: off-white/creme e marrom lavado; estampa ocupa 1/3 a 1/2 das costas.
- Ângulos: de cima (câmera alta), de baixo, atravessado por vidro/reflexo. Não só frontal.
- Elenco: mulheres (loira, tatuada), homens (boné, skatista), diversidade de rosto e de pele.

## Casting e cenas revisados (14 fotos, 1 estampa por foto)
Prioridade: costas.
1. Mulher tatuada sentada no concreto, vista de cima, flash noturno (ref. Running Club).
2. Mulher tatuada agachada no concreto com 2 camisetas (costas vestida + frente no chão).
3. Mulher de costas encostada numa Kombi na praia, pôr do sol.
4. Mulher no banco de carro, reflexo no vidro, luz dura.
5. Homem de boné na calçada à noite, foto analógica com flash e grão.
6. Skatista de costas na faixa de pedestre, pessoas borradas.
7. Modelo oficial em estúdio branco (editorial limpo, a que já vende).
8. Mulher de cabelo curto/tatuagens nos braços na rua de manhã, luz dourada.
9. Homem com tatuagem no pescoço, café ou varanda.
10. Ecobag no metrô e 11. ecobag em estúdio com tulipas (só se houver ecobag no catálogo).
Restante: refações e frente da mesma modelo.
