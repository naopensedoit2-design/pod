# C09 · Clubs (dezembro de 2026)

## Pedido do dono (09/12)
- Linha de frases em inglês do tipo "X Club", inspirada na marca europeia Another Cotton, abrasileirando onde der. O dono observa que o brasileiro compra muito texto em inglês.
- Peças pedidas:
  1. **LOW CORTISOL CLUB**, nas costas. No peito, "LENTO® / Club". A letra e a cor devem ser iguais ou quase idênticas às da referência "Nice Attitude Club".
  2. **CAIPIRINHA (LEMON) CLUB** "ou algo do tipo", no estilo "Espresso Martini Club": serifa itálica condensada e ilustração realista da bebida.
  3. Mais duas ideias, a propor.
  4. **Creative Juice** (arte nossa): diminuir o copo.
  5. **Creativity Is My New Dopamine** (arte nossa): melhorar o enquadramento.
- Referências salvas em `refs/`, em `low-cortisol/ref-nice-attitude-club.webp`, e as artes do dono em `*/original-dono.webp`.

## Limites
- **Estilo pode, cópia não.** Letra de marcador, frase "X Club" e bebida realista são linguagens comuns. As frases e os desenhos da Another Cotton não entram: "Nice Attitude Club", "$500 Million Dollars", "Vacation Rules" e o layout exato deles.
- **Letras próprias.** Na Low Cortisol, as letras foram desenhadas por código (`low-cortisol/gerar.js`). A referência entrou só para o jeito de escrever, a espessura e a cor; nenhum glifo foi copiado.
- **®:** só pode ir na peça se a marca LENTO tiver registro concedido no INPI. Se não tiver, trocar por nada ou ™ antes de produzir.
- **Bebida alcoólica (caipirinha) em anúncio:** a Meta exige público 18+. O nosso já é.

## Peças e estado

| Peça | Sistema | Base e cor | Estado |
| --- | --- | --- | --- |
| Low Cortisol Club | Letra de marcador por código, tinta #12118C, alinhada à esquerda | 40 Classic Off-White (Branca como 2ª) | Arte pronta após a crítica (costas 33,9 × 24,8 cm a 14 cm da gola; peito 9 × 5 cm, com ® ou `peito-sem-r.png`) |
| Creativity Is My New Dopamine | Oranienbaum + D da Pinyon Script + Archivo Bold, branco | 40 Classic Chocolate (Preta como 2ª). A Carmine (base 75) ficou de fora: lê Natal em dezembro e custa R$ 55,21 | Arte pronta após a crítica (32,4 × 32,6 cm a 9 cm da gola; frase 15 cm abaixo do bloco) |
| Creative Juice | Script azul + serifa vermelha + ilustração | Off-White | Falta o original em alta. Sem ele, gerar copo e laranjas em 4K (créditos) |
| Caipirinha Social Club | Instrument Serif Italic + ilustração realista | Branca / Off-White | Falta a ilustração (créditos) |
| +2 ideias | — | — | Propostas ao dono em 09/12 |

## Ideias propostas para as outras duas (09/12)
- **OUT OF OFFICE / BACK AFTER CARNAVAL.** Mesma letra de marcador. A piada é brasileira: o ano só começa depois do Carnaval. Vende de dezembro a fevereiro e não gasta crédito.
- **CAFEZINHO SOCIAL CLUB.** Copo americano com café, em ilustração realista, mais a serifa. Faz par com a Caipirinha e conversa com o nicho de corrida e café.
- **Reservas:**
  - Açaí After Run Club;
  - Slow Sunday Rules (lista à mão com piadas nossas);
  - Pão de Queijo Social Club.

## Crítica do diretor de arte (09/12): as duas voltaram para ajuste e foram ajustadas
- **Low Cortisol.** O layout centrado em zigue-zague repetia o da referência.
  - Alinhei à esquerda, com desvio de mão de até 4 mm.
  - O tremor parecia filtro: amplitude 0,022 → 0,006, só a onda longa. Os O fecham em 355°.
  - Letras mais próximas (vão de 0,24 → 0,15). "LENTO" no peito não lê mais "LENT O".
  - CORTISOL com 33 cm. A cor principal virou Off-White, que também afasta a peça da referência.
  - O furo do peito foi fechado com `qa.py --fill-holes`.
- **Dopamine.** O bloco encolheu demais e a frase ficou sem lugar.
  - CREATIVITY com 32 cm e o D com 1,10 × a maiúscula, com ~7 mm de folga do "IS".
  - A frase fica 15 cm abaixo, com 7 mm de maiúscula.
  - Cor: Chocolate.
- Ficaram de fora da crítica, para conferir com o dono: o registro do ® no INPI, e se a Another Cotton já vende "Low Cortisol Club". Numa busca na web não achei nada.
