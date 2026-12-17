# Produtos da YouDraw × estampas da LENTO (17/12/2026)

Esta apresentação substitui duas apresentações anteriores, feitas numa thread do projeto: "LENTO além da camiseta" e "Ficha dos novos produtos". As duas tinham erros; a lista está na própria página.

- `apresentacao.html`: a página publicada como artifact. As imagens ficam em `mockups/`.
- `montar.py`: monta os mockups. Põe a arte final sobre o mockup liso da YouDraw salvo em `design/mockups-youdraw/`, na escala real:
  - `cm_por_px` vem do `info.json` de cada base;
  - a altura da gola (`seam`) vem de `design/tools/mockups.json`.
  Rodar: `python3 design/produtos-x-estampas/montar.py`. Não cria nada na YouDraw e não gasta crédito.
- `dados-mockups.json`: o tamanho em cm de cada arte nos mockups.
- `design/tools/mockups.json` ganhou a calibração das bases 72, 78, 70, 79, 46, 50, 66 e 61. O `seam` foi medido a olho na folha de calibração; nos moletons com capuz, o `seam` das costas é a borda de baixo do capuz.

## Decisões do dono (17/12)
- Entram as 4 famílias: camisetas premium, frio, casa e feminino.
- Entram só as estampas que já estão à venda.
- Peito: as fotos com modelo e a Texture não mudam. Na Classic, o logo vai para 12 ou 13 cm do meio (hoje está a 10 cm) e desce 0,5 cm. Falta ele escolher entre 12 e 13; a prévia está em `mockups/peito-classic-10-12-13.jpg`.

## Custos (API, "a partir de", 17/12)
| Base | Custo |
| --- | --- |
| Texture 81 | 93,82 |
| 30.1 Premium 72 | 64,22 |
| Heavy Boxy 43 | 84,81 |
| Soft Double 78 | 115,70 |
| Careca 79 | 113,13 |
| Boxy capuz 46 | 192,92 |
| Canguru 50 | 205,79 |
| Manga longa 70 | 71,94 |
| Cropped 66 | 55,21 |
| Baby look 61 | 44,92 |
| Ecobag 28 | 27,03 |
| Pôster 22 | 25,74 |
| Quadro Tradicional 23 | 128,70 |

O custo do pôster e do quadro por tamanho ainda precisa ser conferido no editor da YouDraw. A API não informa custo por tamanho.

**Regra de preço:** pelo menos 20% de lucro no Pix 10%, já descontados R$ 30 de anúncio, R$ 5 de frete, 6% de imposto e 1% de taxa. O preço mínimo é (custo + 35) ÷ 0,657.
