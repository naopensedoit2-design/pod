> **Decisão do dono (15/12):** o valor destas artes está na estética, não na mensagem. Não reescrever frases nem trocar o conceito (recusou "É logo ali", "Dá e sobra" e as notas à mão). Ele escolhe quais seguem. Continuam obrigatórios: tirar marcas de terceiros e alegações falsas, corrigir erros de texto e números, e refazer em alta resolução.

# C15 · Crítica das 9 artes do dono
Diretor de arte, 15/12/2026. Modo crítica, antes de qualquer lapidação.

**Veredito geral:** 1 para seguir (07), 3 para refazer (01, 02 e 09, esta como reserva), 5 para descartar (03, 04, 05, 06 e 08). Nenhuma imprime como está.

## Como olhei
- **As artes:** abri as 9 inteiras e fiz recortes ampliados de todo texto pequeno e dos tanques, capacetes, roupas e motores.
- **Distâncias:** miniatura de 200 px no Off-White e na Preta. Mockup da Oversized Classic (base 40), nas duas cores, para 01, 03, 04, 05, 07 e 09.
- **Comparação:** lado a lado com a E02 e com as costas da loja (c12 e c13).
- **Produção:** simulei o arquivo de impressão de cada uma e rodei o `qa.py`. Na simulação, tirei o fundo, recortei pela arte e encaixei em 35 × 48 cm a 300 DPI. Como nenhuma prévia é arquivo final, a nota de Produção mede o quanto a arte é fácil de levar ao DTF depois de refeita.
- **Termos usados:**
  - **DTF:** a película impressa e prensada na malha.
  - **Chapado:** área cheia de tinta; pesa, esquenta e racha.
  - **Retícula:** pontinhos que imitam o degradê, porque o DTF não imprime meio-tom.
  - **DPI:** pontos por polegada; 300 é o padrão.
  - **Vetor:** desenho em curvas, que amplia sem perder nitidez.
  - **Microtexto:** texto miúdo que enfeita sem dizer nada.
  - **Esqueleto:** o arranjo das partes (título, figura, rodapé).
  - **Herói:** o elemento principal da arte.
  - **Ilhas e furos:** pontinhos de tinta que soltam e buracos que fecham na prensa.

## Vale para as 9
1. **Resolução.** 864 px nas costas de 35 × 48 cm dão 43 a 60 DPI. Não ampliar a prévia: gerar de novo em alta ou redesenhar em vetor.
2. **O "Lento" cursivo.** A 01, a 02, a 03 e a 05 trazem quatro versões redesenhadas pela IA, e nenhuma é o logo. Usar o vetor oficial `public/brand/lento-logo.svg` (na Preta, `lento-logo-cream.svg`) sem redesenhar.
3. **Kit de microtexto da IA em 9 de 9.** "Est. 2026" aparece em 8, alguma "Club" em 9 e coordenadas em 4. É o corte mais barato e o que mais melhora.
4. **Preta.** Na miniatura, o azul-marinho e o preto das artes somem na malha preta: o 125, o XL350, as fichas técnicas e as pistas de linha fina. Toda versão Preta troca azul e preto por creme #F1E9D8.
5. **Texto a ~30 cm de largura.** Nessa largura, 1 px da prévia ≈ 0,35 mm. O microtexto da IA tem 2,5 a 3,5 mm: imprime, mas só se lê a um palmo. Medidas mínimas para refazer:
   - título: maiúscula de 40 mm (lê a 3 m);
   - texto de apoio: 10 mm (lê a 1 m);
   - texto miúdo: 3 mm (2 mm é o piso do DTF, só para letra sem serifa escura na malha clara);
   - fios e traços: 0,5 mm.
6. **Imagem de IA mantida (a 07).** Fazer busca reversa de imagem antes de vetorizar, para confirmar que não reproduz um pôster existente.
7. **Régua de aprovação.** Nenhuma passa hoje (nota 4 em tudo e 5 em Produção). As escolhidas voltam para nova crítica depois de refeitas, com mockup e `qa.py` do arquivo final.

## Ranking
| # | Arte | Veredito | Vira |
| --- | --- | --- | --- |
| 1 | 07 Ritmo Lento (arquitetura) | SEGUIR | "Zona de Conforto" |
| 2 | 01 Enduro 250 (pintura) | REFAZER | "É logo ali." |
| 3 | 02 Moto 125 | REFAZER | "125 — Dá e sobra." |
| 4 | 09 Run Club varsity | REFAZER (reserva) | "Correndo por fora" |
| 5 | 04 Run Club pista café | DESCARTAR | as notas à mão vão para a 125 |
| 6 | 03 Moto 350 sol vermelho | DESCARTAR | — |
| 7 | 05 Morning No Rush | DESCARTAR | — |
| 8 | 06 Run Club oval sem pressa | DESCARTAR | — |
| 9 | 08 Run Club bússola | DESCARTAR | — |

---

## 01 · Enduro 250 (pintura) — veredito: REFAZER
É a imagem mais rica do lote: luz, poeira, couro com textura, e duas frases boas escondidas no rodapé. Mas é um pôster de revista japonesa de moto, com quatro marcas de terceiros e uma origem falsa; tudo em volta da pintura tem de sair.

| Critério | Nota | Evidência (o que se vê) |
| --- | --- | --- |
| Ideia | 2 | "Clube de moto clássica" com o nome LENTO. O piloto acelera na poeira, o oposto de lento. As piadas boas estão em letra de 3 mm: "Mechanically optimistic", "Somewhere, eventually." e a frase japonesa ("logo ali, daqui a dez anos"). |
| Especificidade | 1 | Japão de catálogo: texto em japonês, "Printed in Japan", moto Honda. Nada brasileiro nem da LENTO; qualquer marca trocaria o nome. |
| Imagem | 4 | Pintura com ofício: luz de fim de tarde, poeira com volume, roupa e bota com textura. De perto aparecem sinais de IA: letras inventadas no peito da jaqueta e na tampa do motor. |
| Tipografia | 2 | Cinco vozes: cursiva "Lento" redesenhada, serifa espaçada, letra condensada em 3 tamanhos, japonês e itálico. O "Lento" não é o logo. |
| Composição | 3 | O herói é claro (moto em diagonal, entrando pela esquerda), mas o rodapé empilha 7 linhas e 4 selos. |
| Peça | 2 | Retângulo inteiro de 35 × 48 cm: no corpo vira pôster colado. Na Preta, a borda fica dura e o rodapé preto some. |
| Produção | 1 | 85% da caixa com tinta, o que dá película pesada e quente. Céu e poeira em degradê exigem retícula. Na simulação: 987 ilhas e 4.595 furos minúsculos. |
| Desejo | 3 | A imagem chama, e camiseta de moto antiga vende para homens de 25 a 54. Como pôster retangular com logo alheio, porém, não se veste nem se vende. |
| Anti-genérico | 1 | 6 sinais. |

**Sinais genéricos encontrados:**
- **#1 pilha de rótulo** (título em cima, figura no meio, linhas miúdas embaixo): rodapé de 7 linhas.
- **#2 microtexto:** "Est. 2026", "Printed in Japan", "LENTO CLASSIC MOTOR CLUB 2026".
- **#3 palavras soltas unidas por pontinhos:** "LENTO MOTOR CO. • CLASSIC MOTOR CULTURE • GOOD RIDES & GOOD COMPANY".
- **#4 fórmula cursiva + serifa + condensada.**
- **#9:** "no rush, just good rides".
- **#15 quatro selos:** "FOUR STROKE", "XL 250", "LENTO", "GOOD COMPANY".

**Correções, em ordem de impacto:**
1. **Gerar de novo só a ilustração, sem nenhuma marca** (prompt no fim):
   - tanque liso no lugar do HONDA com a asa;
   - capacete e tira dos óculos sem o "O" oval;
   - bota sem a estrela;
   - jaqueta e motor sem letras;
   - placa sem o "250".
2. **Trocar a corrida pelo passeio.** Piloto relaxado e moto devagar numa estrada de terra vermelha de cerrado, com cupinzeiro, porteira e poeira baixa. Opcional, como recompensa para quem olha de perto: um vira-lata caramelo num caixote no bagageiro.
3. **Acabar com o retângulo.**
   - Figura recortada com `cutout.py`.
   - Estrada e poeira se desfazendo em retícula de ~28 linhas por polegada, com ponto de 0,6 mm ou mais (`halftone.py`).
   - Arte de ~33 × 40 cm, topo a 8 cm da gola, tinta abaixo de 40% da caixa.
   - No Off-White, a poeira vai em tom de terra (#8A4B2A), porque creme some na malha.
4. **Uma frase só, em português: "É logo ali."**
   - É a mesma piada do japonês, agora legível, e é o "logo ali" de quem mora no interior.
   - Letra de placa pintada à mão, por exemplo Caveat Brush ajustada à mão (conferir o "É" no `specimen.js`).
   - 16 a 20 cm de largura e maiúscula de ~30 mm.
   - Vermelho #C4252F no Off-White, creme #F1E9D8 na Preta.
   - Se a ilustração tiver uma placa de madeira em branco na beira da estrada, a frase vai pintada nela, aplicada por nós e não pela IA.
   - Alternativas: "Uma hora chega." ou, em inglês, "Somewhere, eventually.".
5. **Apagar todo o resto:** os dois textos em japonês, "Printed in Japan", "Classic Motor Club", o rodapé, os selos e o "no rush". A marca vai no peito, com o logo oficial de 9 a 10 cm. Opcional: o logo oficial aplicado no tanque, em perspectiva, como se a LENTO fosse a fabricante.

**Riscos:**
- **Legal:**
  - "HONDA" e a asa no tanque são marca da Honda.
  - O selo "XL 250" é nome de modelo da Honda.
  - O "O" oval na tira dos óculos lê como Oakley.
  - A estrela na bota lê como Alpinestars.
  - "Printed in Japan" é falso: a peça é impressa no Brasil, pela YouDraw. O Código de Defesa do Consumidor (art. 31) exige informação correta de origem.
- **Japonês:**
  - 「行こうぜ、10年先のすぐそこへ。」 = "Bora, rumo ao 'logo ali' que fica dez anos à frente". Está correto, em tom informal ("ze"), e é até espirituoso; o ponto antes do 」 é aceito em publicidade.
  - 「自由への道。」 = "O caminho para a liberdade". Correto e batido (é também o título japonês da trilogia de Sartre).
  - Quase ninguém do nosso público lê japonês: aqui é enfeite exótico numa marca brasileira.
- **Factual:** "249cc, single cylinder, 4-stroke" é ficha de moto real e casa com a Honda de 250. Sai junto com o resto.
- **DTF:** retângulo inteiro, degradê e milhares de pontinhos. O rodapé tem 3 a 4 mm de altura de linha; o "Printed in Japan" tem ~2,8 mm de maiúscula.

**Repete o molde da E02?** Não, é pôster de moto. Mas repete o "Club" e o "Est. 2026" do resto do lote.

---

## 02 · Moto 125 — veredito: REFAZER
O "125" gigante lê a 3 m, e a moto está bem desenhada e sem marca. Todo o texto, porém, é anúncio americano de moto dos anos 80, com uma alegação falsa, e as faixas coloridas pesam e não são da LENTO.

| Critério | Nota | Evidência |
| --- | --- | --- |
| Ideia | 2 | Ficha de anúncio com a marca trocada ("Built for riders. Made to last."). O potencial está no número: no Brasil, 125 é a moto de todo mundo, a simples que dá conta. |
| Especificidade | 2 | O 125 é brasileiro sem querer; "The original dual-sport", "1984–1989" e a ficha são de catálogo gringo. |
| Imagem | 4 | Moto limpa, com retícula nas sombras e motor convincente de perto. O desenho pequeno do rodapé é outra moto: tanque e para-lama diferentes. |
| Tipografia | 3 | Letra sem serifa pesada no "125", com escala corajosa. O resto é fonte digitada em 4 tamanhos, mais a cursiva redesenhada. |
| Composição | 3 | Número e faixas diagonais dão energia; depois vira pilha (subtítulo, data, moto, rodapé em 2 colunas). O número e a moto não se tocam. |
| Peça | 3 | Boa no Off-White. Na Preta, o "125" e todo o texto preto somem, e as faixas formam um bloco duro na borda direita. |
| Produção | 2 | 51% de tinta: cada faixa é um chapado de ~10 × 45 cm. A retícula miúda da moto deu 235 ilhas na simulação. |
| Desejo | 3 | Bonita, mas igual às camisetas de moto de marketplace. |
| Anti-genérico | 1 | 4 sinais. |

**Sinais genéricos encontrados:**
- **#1 pilha:** logo, número, subtítulo, data, moto, rodapé.
- **#2 ficha decorativa:** "AIR-COOLED ENGINE / 124cc SINGLE CYLINDER / LIGHTWEIGHT. BALANCED. / PURE RIDING PLEASURE." e "1984–1989".
- **#6 cores primárias chapadas:** amarelo, roxo e azul.
- **#9:** "NO RUSH, JUST GOOD RIDES."

**Correções, em ordem de impacto:**
1. **Ideia nova: a 125 como a moto que basta.**
   - "125" gigante, com 30 a 34 cm de largura, numa letra sem serifa pesada (Big Shoulders Display Black), em vermelho #C4252F.
   - Frase: **"Dá e sobra."**, com maiúscula de 12 a 15 mm (conferir o "á" no `specimen.js`). Alternativa: "Chega igual.".
   - Cortar "THE ORIGINAL DUAL-SPORT", "1984–1989", "BUILT FOR RIDERS. MADE TO LAST.", a ficha e o "no rush".
2. **Trocar a moto colorida por um desenho de manual do proprietário.** Uma tinta só, traço de 0,5 mm ou mais, cruzando o número: a roda da frente passa na frente do "5" e o resto fica atrás.
3. **Até três notas escritas à mão, apontando peças.**
   - Fio de 0,5 mm, maiúscula de 4 a 5 mm, letra Nothing You Could Do.
   - Sugestões: "velocímetro: enfeite", "buzina: só pra cumprimentar", "bagageiro: feira de sábado".
   - É o recurso bom da 04 ("estimated finish: never") com assunto novo, e premia quem olha a 30 cm.
4. **Tirar as faixas.** São clichê retrô, o roxo está fora da paleta e o chapado é enorme. Meta: tinta até 30% da caixa.
5. **Cores.** Off-White: desenho em tinta #1E1A17 e "125" vermelho. Preta: desenho creme #F1E9D8 e "125" vermelho. Logo oficial no peito; nada de cursiva redesenhada.

**Riscos:**
- **Legal:** não há marcas visíveis ("TRAIL" é genérico). Na nova geração, proibir logos, nomes e números.
- **Factual:** "The original dual-sport" é falso, porque a categoria é dos anos 1960 (a Yamaha DT-1, de 1968, costuma levar o título). "1984–1989" é inventado, mas sugere um modelo real.
- **DTF:** faixas chapadas e retícula miúda; o preto some na Preta.

**Repete o molde da E02?** Não. O esqueleto (título gigante + moto + ficha) é o mesmo da 03.

---

## 03 · Moto 350 sol vermelho — veredito: DESCARTAR
A moto está bem desenhada sobre fundo branco, o que veste melhor que o retângulo da 01. Mas o herói da arte é o nome de um modelo da Honda, e o resto é clichê japonês e alpino.

| Critério | Nota | Evidência |
| --- | --- | --- |
| Ideia | 1 | Homenagem à XL350 com LENTO por cima: a ideia é o produto de outra marca. |
| Especificidade | 1 | Sol vermelho japonês, montanha nevada e pinheiro; nada de Brasil. |
| Imagem | 3 | Moto e paisagem em bico de pena com ofício. Mas a cena é clichê, o sol tem borda de "pincel seco" de filtro e o motor tem letras inventadas. |
| Tipografia | 2 | Itálico pesado com "arranhado" de filtro, caixa-alta espaçada entre fios, cursiva redesenhada e ficha em 3 colunas. |
| Composição | 2 | Pilha de rótulo: título, figura, ficha em 3 colunas e rodapé entre fios. Mesmo esqueleto da 02. |
| Peça | 3 | No Off-White parece camiseta de moto antiga; na Preta, o XL350 e a ficha somem. |
| Produção | 2 | 46% de tinta. O sol de pincel seco e a gravura deram 210 ilhas e 982 furos minúsculos. |
| Desejo | 3 | Fã de moto quer, justamente porque é a Honda. |
| Anti-genérico | 1 | 6 sinais. |

**Sinais genéricos encontrados:**
- **#1 pilha de rótulo.**
- **#2 microtexto:** "EST. 2026 • LENTO MOTOR CLUB • NO RUSH, JUST GOOD RIDES".
- **#3 caixa-alta espaçada entre fios.**
- **#4 fórmula de três letras.**
- **#10 clichê de lugar:** sol japonês, neve e pinheiro.
- **#11 textura de filtro:** arranhado no "XL350" e pincel seco no sol.

**Por que matar:** sem o "XL350", sobra o esqueleto da 02 com uma paisagem que não é nossa. O território moto continua na 01 e na 02. A lição que fica: moto sobre a cor da malha, sem retângulo.

**Se o dono quiser manter mesmo assim, o mínimo:**
1. Tirar "XL350" e o "350" da tampa lateral.
2. Trocar sol, neve e pinheiro por uma paisagem brasileira.
3. Apagar a ficha, o rodapé e "LEGEND NEVER FADES", que está errado (seria "Legends never fade" ou "A legend never fades").
4. Tirar o arranhado e o pincel seco: são filtro e geram pontinhos soltos.

**Riscos:**
- **Legal:** "XL350" é nome de modelo da Honda e está no título. Há letras inventadas na tampa do motor.
- **Factual:** o desenho tem dois amortecedores traseiros expostos e freio a tambor, de moto dos anos 70. A ficha diz 1985 e câmbio de 6 marchas, de outra geração. Quem entende de moto percebe.
- **DTF:** ilhas do pincel seco; o preto some na Preta.

**Repete o molde da E02?** Não. Repete o esqueleto da 02.

---

## 04 · Run Club pista café — veredito: DESCARTAR
É a única piada desenhada do grupo de corrida: notas à mão na pista ("estimated finish: never", "not breaking any records"). O pacote, porém, é a fórmula da E02 em inglês com café, e a pista não fecha.

| Critério | Nota | Evidência |
| --- | --- | --- |
| Ideia | 3 | A pista vista de cima com anotações tem graça; o resto é "Run Club + Pace: piada + café". |
| Especificidade | 2 | Clube de corrida em inglês; nada de Brasil. |
| Imagem | 2 | A pista é impossível: 4 raias numeradas e ~7 linhas na curva, linhas que nascem do nada, tracejados retos atravessando a curva e um arco solto cruzando as raias. Os corredores têm membros tortos, um é branco e os outros azuis, e correm em direções trocadas. |
| Tipografia | 2 | A fórmula exata: serifa + cursiva vermelha + letra sem serifa pequena, mais o arco no topo. |
| Composição | 2 | Pilha de rótulo: arco, título, cursiva, desenho e 3 linhas de rodapé. O desenho em L deixa um buraco à direita. |
| Peça | 2 | Pálida a 3 m (14% de tinta, linha fina); na Preta o azul some. |
| Produção | 3 | Linhas de ~0,6 mm e pouca tinta, o que é bom; o tracejado de ~0,5 mm está no limite. |
| Desejo | 2 | Fala com quem já tem a E02. |
| Anti-genérico | 1 | 6 sinais. |

**Sinais genéricos encontrados:**
- **#1 pilha de rótulo.**
- **#2 microtexto:** "EST. 2026 ▪ THE SLOW ATHLETIC CLUB ▪ CAFE & CONVERSATION".
- **#3 palavras soltas unidas por pontinhos.**
- **#4 fórmula de três letras.**
- **#7 off-white + cursiva vermelha + serifa.**
- **#9 texto que explica a piada:** "For runners who prefer talking to timing" e "not fast ▪ not furious ▪ just running".

**Por que matar:** o dono quer sair de corrida e de café, e a "Longão de Domingo" (c13) já fez "mapa + cafés". O recurso das notas à mão vai para a 125.

**Se o dono quiser manter, o mínimo:**
1. Redesenhar a pista em vetor: 8 raias contínuas, numeradas de 1 a 8, sem o arco solto.
2. Corredores no mesmo estilo e no mesmo sentido (anti-horário).
3. Cortar o arco do topo, o "Pace:" e o rodapé; deixar "estimated finish: never" com maiúscula de 6 mm.
4. Corrigir o inglês: "talking to timing" lê como "conversar com o cronômetro". Seria "who'd rather talk than time", ou apagar.

**Riscos:**
- **Legal:** "not fast, not furious" brinca com o título "Fast & Furious". O risco é baixo, mas é piada pronta.
- **Factual:** geometria da pista e numeração.
- **DTF:** tranquila depois de refeita em vetor; o azul some na Preta.

**Repete o molde da E02?** Sim, na fala e nas cores: "LENTO RUN CLUB", "Pace:", "Athletic Dept." (= "Depto. de Atletismo"), vermelho e azul no off-white. Só o desenho é outro.

---

## 05 · Morning No Rush — veredito: DESCARTAR
A foto de comida é bem iluminada e o "No Rush" lê de longe. Mas é café de novo, com um brunch de qualquer país e uma piada que a loja já vende.

| Critério | Nota | Evidência |
| --- | --- | --- |
| Ideia | 2 | Café da manhã sem pressa: tema já ocupado (Long Coffee Zero Hurry, Espresso Yourself), e "Zero Hurry" está repetido ao pé da letra. |
| Especificidade | 1 | Torrada de abacate com ovo mexido é brunch de Instagram; o Brasil seria pão na chapa e pingado no copo americano. |
| Imagem | 3 | Foto apetitosa, mas de banco de imagem, recortada com sombra suave. |
| Tipografia | 2 | Quatro letras manuscritas (Morning, No Rush, Zero Hurry, Lento), mais uma condensada e uma expandida. O ocre claro some no Off-White. |
| Composição | 3 | Herói claro na diagonal, mas há selo no canto, selo à esquerda e 3 colunas no rodapé. |
| Peça | 2 | Nas costas, lê como cardápio de cafeteria; na Preta, a foto vira adesivo. |
| Produção | 2 | Tom contínuo e sombra semitransparente exigem retícula, e a borda do pires é branca. O arquivo tem 896 × 1200, não 864 × 1152. |
| Desejo | 2 | Cara de uniforme de cafeteria. |
| Anti-genérico | 1 | 4 sinais. |

**Sinais genéricos encontrados:**
- **#2 microtexto:** "MEMBERS ONLY", "EST. 2026 + BRASIL", "100% UNHURRIED / FRESHLY BREWED / DAILY RITUAL".
- **#4 vozes demais.**
- **#9 a mesma ideia quatro vezes:** No Rush, Zero Hurry, Slow Club, Unhurried.
- **#15 dois selos ovais.**

**Por que matar:** café é o nicho que o dono quer evitar, e a loja já tem três peças de café. A linguagem (natureza-morta fotográfica) é nova para a LENTO e vale guardar para outro tema.

**Se o dono quiser manter, o mínimo:**
1. Trocar a torrada de abacate por pão na chapa e pingado no copo americano, sem marca.
2. Cortar "Zero Hurry / Slow Club", o rodapé de 3 colunas e o selo "Members only".
3. Uma voz de letra só.
4. Foto em retícula (`halftone.py`), sem sombra suave, e texto em cor escura.

**Riscos:**
- **Legal:** nenhum (xícara e prato sem marca).
- **DTF:** tom contínuo, sombra e borda branca.

**Repete o molde da E02?** Não, mas repete a Long Coffee Zero Hurry.

---

## 06 · Run Club oval sem pressa — veredito: DESCARTAR
Limpa e organizada, mas é a E02 redesenhada, com uma alegação falsa de registro de marca.

| Critério | Nota | Evidência |
| --- | --- | --- |
| Ideia | 1 | Oval de raias + LENTO no centro + "pace": a E02 sem piada nova. |
| Especificidade | 2 | "Domingo de manhã", "café e trote", São Paulo: o texto de sempre. |
| Imagem | 2 | Oval de linhas e grade cinza de "desenho técnico" decorativa. |
| Tipografia | 2 | Serifa + letra sem serifa + itálico. "PACE: CONVERSATIONAL / RITMO: SEM PRESSA" diz a mesma coisa duas vezes. |
| Composição | 2 | Centrada e simétrica: o esqueleto da E02. |
| Peça | 2 | Linha fina e pálida, que some a 3 m; na Preta, quase não aparece. |
| Produção | 2 | Grade cinza-clara de ~0,4 mm: não imprime, ou imprime suja. |
| Desejo | 1 | Quem quer isso já comprou a E02. |
| Anti-genérico | 1 | 6 sinais. |

**Sinais genéricos encontrados:**
- **#1 pilha de rótulo.**
- **#2 microtexto:** "EST. 2026", "Nº 2026", coordenadas, "400M LAP METRIC", "REG. TRADEMARK".
- **#3 palavras soltas unidas por pontinhos.**
- **#8 tudo centralizado.**
- **#9 texto que explica a piada.**
- **#12 copia o motivo da E02.**

**Por que matar:** o dono reprovou exatamente isto em 10/12, e não há o que lapidar sem virar a E02.

**Se o dono insistir, o mínimo:** apagar "REG. TRADEMARK"; apagar uma das duas linhas de "pace"; apagar as coordenadas, "400M LAP METRIC", "Nº 2026" e a grade cinza.

**Riscos:**
- **Legal:** "REG. TRADEMARK" afirma um registro. A regra da casa proíbe "®" e "marca registrada", e sem registro concedido a frase é falsa.
- **Factual:**
  - As coordenadas caem no centro velho de São Paulo, entre a Sé e o Anhangabaú, e não numa pista ou parque.
  - São seis raias e só cinco números (a primeira ficou sem), mais um "02" solto embaixo.
  - "400M LAP METRIC" não quer dizer nada em inglês.
- **DTF:** grade fina e clara.

**Repete o molde da E02?** Sim, quase cópia.

---

## 07 · Ritmo Lento (arquitetura) — veredito: SEGUIR (lapidar)
É a única linguagem nova e pronta do lote: cartaz construtivista de cor chapada, com diagonal forte, que lê a 3 m. O título está errado, e a melhor piada das 9 está escondida no rodapé: "Zona de Conforto", como se fosse um bairro (Zona Sul, Zona Leste, Zona de Conforto).

| Critério | Nota | Evidência |
| --- | --- | --- |
| Ideia | 3 | "Run & Architecture Club" é previsível. Com "Zona de Conforto" no título, o oposto do mantra "saia da zona de conforto", vira 4 a 5. |
| Especificidade | 2 | Arquitetura Bauhaus genérica (arcos e escadas de pôster), não São Paulo; "Coffee & miles" (no Brasil se mede em km). |
| Imagem | 3 | Formas chapadas de corte limpo, com cheio e vazio bem resolvidos, mas sem lugar real. |
| Tipografia | 3 | Letra sem serifa pesada, bem escolhida e em escala. O rodapé tem 3 colunas de microtexto. |
| Composição | 4 | A mais forte do lote: bloco de imagem em diagonal e título que lê a 3 m. Perde no rodapé de 8 linhas miúdas. |
| Peça | 4 | Presença forte no Off-White. Na Preta, o vermelho segura e o azul enfraquece. |
| Produção | 3 | Bordas limpas (17 ilhas na simulação) e vetoriza fácil, mas tem 49% de tinta, com blocos chapados de 10 a 15 cm. |
| Desejo | 4 | Tem cara de marca de design; com "Zona de Conforto", vira presente fácil. |
| Anti-genérico | 1 | 3 sinais (mais o #5 em parte). |

**Sinais genéricos encontrados:**
- **#2 microtexto:** "EST. 2026" duas vezes, coordenadas, "HIGH-END ATHLETIC SOCIETY".
- **#3 palavras soltas unidas por pontinhos:** "SÃO PAULO ▪ ZONA DE CONFORTO ▪ COFFEE & MILES" e "SUNDAY MORNINGS • 7:00 AM • CAFFÈ & TROTAR".
- **#9 a mesma ideia três vezes:** "Conversational pace", "Pace: dá pra conversar" e "Ritmo de conversa".
- **#5 em parte:** formas geométricas, mas sem ruído de filtro.

**Correções, em ordem de impacto:**
1. **"ZONA DE CONFORTO" vira o título.**
   - Duas linhas ("ZONA DE / CONFORTO") na largura total da arte (32 a 34 cm).
   - Uma voz só, letra sem serifa pesada (Archivo Black), maiúscula de 55 mm ou mais, vermelho #C4252F. Pode invadir 1 a 2 cm a base do bloco de imagem.
   - LENTO: logo oficial de 8 cm num canto.
   - Apagar "RITMO LENTO", "RUN & ARCHITECTURE CLUB" e todo o resto do texto: Dept. of Slow Pacing, os dois "Est. 2026", coordenadas, Caffè & trotar, Coffee & miles, High-end athletic society, Modernist urban runs, Conversational pace, Pace: dá pra conversar, Cadência 160.
2. **Mexer nos corredores.** Manter o de cima, pequeno e ao longe, e trocar o de baixo (o branco, à direita) por alguém sentado no degrau, no mesmo estilo de pictograma. A cena fica: um corre, o outro está na zona de conforto.
3. **Baixar a tinta de 49% para até 35%.**
   - Os dois maiores blocos azuis (a base da escada, embaixo à esquerda, e o bloco atrás dos arcos, à direita) viram hachura horizontal: linhas de 1,5 mm com 1,5 mm de intervalo, que de longe lê como cheio.
   - Tirar a caixa "EST. 2026", o quarto de círculo e os fios do canto superior esquerdo, e as marcações à direita.
4. **Produção sem gastar crédito.**
   - Vetorizar a ilustração atual como na c12 e na c13. O `vetorizar.py` separa as cores, tira o fundo, amplia 4× e contorna.
   - Cores exatas #C4252F e #1F3D9C; na Preta, o azul vira creme #F1E9D8.
   - Antes, fazer a busca reversa da imagem.
5. **Opcional, com crédito: um lugar real de São Paulo.** Trocar os arcos e escadas genéricos por um lugar onde se desacelera: o Minhocão aos domingos (gente em cadeira de praia na pista elevada) ou a marquise do Ibirapuera. Aí "São Paulo" volta, pequeno.

**Riscos:**
- **Legal:** nada visível. Se a arte ganhar um lugar real, desenhar obra em logradouro público é livre (Lei 9.610, art. 48), desde que sem nome nem logo de museu ou prédio.
- **Factual:** "Coffee & miles" (no Brasil é km), "Caffè & trotar" (italiano misturado com português) e coordenadas do centro.
- **DTF:** tinta alta; os 54 DPI se resolvem no vetor.

**Repete o molde da E02?** Em parte: cores, "pace", "Dept." e "Run Club". A linguagem visual é nova; sem o texto, deixa de repetir.

---

## 08 · Run Club bússola — veredito: DESCARTAR
Organizada e limpa, mas é a E02 dentro de uma moldura tripla, com uma rosa dos ventos que não quer dizer nada e erros nos números.

| Critério | Nota | Evidência |
| --- | --- | --- |
| Ideia | 1 | E02 + moldura + bússola de enfeite. |
| Especificidade | 2 | "pace: dá pra conversar", literal da E02. |
| Imagem | 2 | Rosa dos ventos, mostrador e curvas de nível decorativas. |
| Tipografia | 2 | Serifa + letra sem serifa expandida + itálico + caixa-alta pequena. |
| Composição | 2 | Moldura tripla e pilha centrada. |
| Peça | 2 | Pálida a 3 m; na Preta, só as linhas vermelhas aparecem. |
| Produção | 2 | Fios e marcações de 0,4 mm ou menos, 144 ilhas e microtexto de ~2,5 mm. |
| Desejo | 1 | Ninguém escolhe esta no lugar da E02. |
| Anti-genérico | 1 | 5 sinais. |

**Sinais genéricos encontrados:**
- **#1 pilha de rótulo.**
- **#2 microtexto:** "EST. 2026", "01 / 2026", coordenadas, "400M METRIC".
- **#3 palavras soltas unidas por pontinhos.**
- **#12 copia o motivo da E02.**
- **#15 enfeites de embalagem:** moldura tripla, estrelinhas, rosa dos ventos.

**Por que matar:** é a E02 com moldura, e o dono reprovou esse molde.

**Se o dono insistir, o mínimo:** apagar as coordenadas, o "1 2 S 4", a rosa dos ventos e a moldura tripla. O que sobra é a E02.

**Riscos:**
- **Factual:**
  - "23°93'51"S" não existe, porque o minuto vai só até 59.
  - "48°36'10"W" fica ~200 km a oeste da capital.
  - O "3" das raias saiu como "S".
  - "400M METRIC" não quer dizer nada.
- **DTF:** fios finos e microtexto no limite.

**Repete o molde da E02?** Sim.

---

## 09 · Run Club varsity — veredito: REFAZER (reserva)
É a melhor silhueta do lote a 3 m e em miniatura de anúncio: raias diagonais estourando a moldura e letra de uniforme universitário. Mas o texto é a E02 inteira e as raias estão numeradas errado.

| Critério | Nota | Evidência |
| --- | --- | --- |
| Ideia | 2 | Visual novo, texto velho: "LENTO RUN CLUB", "PACE: DÁ PRA CONVERSAR", "Domingo 7h", "Dept.". |
| Especificidade | 2 | "Dá pra conversar" é nosso, mas já usado; o resto é clube genérico e coordenadas. |
| Imagem | 3 | Gráfico forte, simples e com energia, mas as raias não formam uma pista. |
| Tipografia | 3 | Letra de uniforme + condensada pesada: duas vozes fortes e coerentes. Há um itálico pesado no "pace" e 3 linhas de microtexto. |
| Composição | 3 | A diagonal e a escala dão tensão, mas a arte termina em 3 linhas centradas. |
| Peça | 4 | A melhor leitura a 3 m; na Preta, o azul some. |
| Produção | 3 | Bordas limpas e vetor fácil, mas 56% de tinta, a mais pesada das chapadas. |
| Desejo | 3 | Boa miniatura de anúncio, mas é "mais uma Run Club". |
| Anti-genérico | 1 | 5 sinais. |

**Sinais genéricos encontrados:**
- **#1 pilha de rótulo.**
- **#2 microtexto:** selo "EST. 2026" com estrela, "400M METRIC", "HIGH-END ATHLETIC SOCIETY", coordenadas.
- **#3 palavras soltas unidas por pontinhos.**
- **#12 texto da E02.**
- **#15 enfeites de embalagem.**

**Correções, em ordem de impacto:**
1. **Texto novo, sem "Run Club" nem "pace": "CORRENDO POR FORA".** É a expressão de quem corre como azarão e, ao pé da letra, a raia de fora. Letra de uniforme (Alfa Slab One), maiúscula de 50 mm ou mais, logo oficial pequeno.
2. **Raias redesenhadas em vetor como uma curva de pista de verdade.** São 8 raias, com números de 1 a 8 em ordem (hoje: 01, 02, 03, 05, 04, 05), e um único corredor pequeno na raia 8.
3. **Cortar:** "DEPT. OF LOW ENDURANCE • SÃO PAULO, BR", o selo "EST. 2026", as 3 linhas do rodapé e as coordenadas.
4. **Tinta de 56% para até 40%.** A moldura vira duas cantoneiras (alto à esquerda, baixo à direita), e as raias ficam com 2 cm e intervalo de 0,8 cm.
5. **Preta:** o azul vira creme.

**Riscos:**
- **Factual:** numeração das raias, "400M METRIC" e coordenadas.
- **DTF:** tinta alta.

**Repete o molde da E02?** O texto, sim (o dono vai ler "Run Club de novo"); a composição, não. Só entra se o dono quiser uma peça-ponte com quem comprou a E02.

---

## O conjunto

### O drop que eu levaria: 3 peças, mais 1 opcional
| Peça | Base | O ângulo (a piada) | Esqueleto | Off-White / Preta |
| --- | --- | --- | --- | --- |
| 1. É logo ali | 01 | a estrada: o "logo ali" que nunca chega | figura recortada + poeira em retícula + uma frase | pintura em terra e verde + frase vermelha / mesma pintura + frase creme |
| 2. Zona de Conforto | 07 | a cidade: ficar na zona de conforto é o plano | cartaz: bloco de imagem em diagonal + título largo | vermelho + azul / vermelho + creme |
| 3. 125, Dá e sobra | 02 | a máquina: a moto simples basta | número gigante + desenho técnico + notas à mão | traço #1E1A17 + 125 vermelho / traço creme + 125 vermelho |
| 4. Correndo por fora (opcional) | 09 | o esporte: o azarão na raia de fora | cantoneiras + raias diagonais + letra de uniforme | vermelho + azul / vermelho + creme |

**Por que este conjunto vende:**
- Sai de corrida e café, como o dono pediu em 15/12, sem trocar de público: moto antiga e cartaz de design são o que homens de 25 a 54 já vestem.
- São quatro esqueletos e quatro piadas diferentes. Nenhuma depende de "sem pressa" e nenhuma é "Club".
- Duas motos dão tema ao drop sem repetir esqueleto: uma é pintura, a outra é número e desenho técnico.
- Na miniatura de anúncio, a 2 e a 4 têm as silhuetas mais fortes, a 1 tem a imagem mais desejável e o "125" lê a 3 m.
- **Tamanhos:**
  - "É logo ali": ~33 × 40 cm;
  - "Zona de Conforto": ~34 × 46 cm;
  - "125": ~32 × 38 cm;
  - "Correndo por fora": ~34 × 45 cm.
  - Todas com o topo a 8 cm da gola.
- **Frente:** logo oficial no peito, de 9 a 10 cm, como na E02. A "É logo ali" pode ir de frente lisa.
- **A peça 4** só entra se o dono quiser uma ponte com quem comprou a E02 (a mais vendida). Se ele quer zero corrida, o drop fecha com 3.
- **Antes de produzir:** busca no INPI, classe 25 (roupas), das quatro frases principais. Nenhuma delas aparece nos projetos anteriores da LENTO.
- **Nome possível do drop:** "É logo ali".

### Quadro de piadas
| Frase ou piada | Onde aparece nas 9 | Já na loja | O que fazer |
| --- | --- | --- | --- |
| "pace: dá pra conversar" e variações (Pace: conversational, Conversational pace, Ritmo de conversa, "prefer talking to timing", Cafe & conversation) | 04, 06, 07, 08, 09 (literal em 07, 08 e 09) | E02 | É da E02. Cortar de todas. |
| "No rush, just good rides" | 01, 02, 03 | — | Cortar: inglês genérico. |
| No Rush, Zero Hurry, Slow Club, 100% unhurried, Sem pressa, not fast not furious | 04, 05, 06 | Long Coffee Zero Hurry, Go Slow | Cortar. |
| Dept. of Low Endurance, Dept. of Slow Pacing, Athletic Dept., Lento Athletics | 04, 06, 07, 08, 09 | Low Endurance Culture, E02, Go Slow, C13 | Cortar: o "departamento" cansou. |
| Algum "Club" (Run, Social Run, Run & Architecture, Slow Athletic, Classic Motor, Slow, Social) | 9 de 9 | E02, Running Late Club, ecobags, família Run Club de peito | Nenhum "Club" novo neste drop. |
| "Est. 2026" (e "Nº 2026", "01 / 2026", "… CLUB 2026") | 01, 03, 04, 05, 06, 07 (2 vezes), 08, 09 | quase todas | Cortar. |
| Domingo de manhã, Sunday mornings 7:00 AM, Domingo 7h | 06, 07, 08, 09 | E02 (Domingão · 7h) | Cortar. |
| Café e trote, Caffè & trotar, Coffee & miles, a xícara | 04, 05, 06, 07, 08, 09 | Long Coffee Zero Hurry, Espresso Yourself, Coffee Club | Fora deste drop. |
| Coordenadas 23°32'51"S 46°38'10"W | 06, 07, 09 (e 08, errada) | — | Cortar. |
| "400M metric" e "400M lap metric" | 06, 08, 09 | — | Cortar: não quer dizer nada. |
| High-end athletic society / All paces welcome / São Paulo, BR | 07 e 09 / 06 e 08 / 06, 07 e 09 | — | Cortar. |

**Piadas novas que valem** (hoje em letra de 3 mm):
- **「10年先のすぐそこへ」 (01):** "logo ali, daqui a dez anos". Vira "É logo ali.", o destaque da peça 1.
- **"Zona de Conforto" (07):** vira o título da peça 2.
- **"estimated finish: never" e "not breaking any records" (04):** o recurso das notas à mão vai para a peça 3.
- **"Somewhere, eventually." e "Mechanically optimistic" (01):** ficam de reserva, se o dono quiser uma frase em inglês.

### O que gerar no Higgsfield e o que construir aqui
| Peça | Higgsfield (só ilustração, sem texto, fundo liso) | Vetor e letra (`design/tools/`) |
| --- | --- | --- |
| 1. É logo ali | a pintura do piloto na estrada (prompt A) | `cutout.py` para o recorte; `halftone.py` (~28 linhas por polegada, ponto de 0,6 mm ou mais) para bordas e poeira; frase em `type.js` e seta em `flourish.js`; logo oficial; `qa.py` |
| 2. Zona de Conforto | nada (vetorizar a atual); só o prompt C, se quiser São Paulo de verdade | `vetorizar.py` (como em `design/c13-deptos/`); edição no SVG (caixa e fios fora, corredor de baixo sentado, hachura nos 2 blocos azuis); título em `type.js` (Archivo Black); `qa.py` |
| 3. 125 | o desenho técnico da moto (prompt B) | `vetorizar.py` e `min_stroke.py --mm 0.5`; "125" e notas em `type.js` (Big Shoulders Display Black e Nothing You Could Do); fios de 0,5 mm; `qa.py` |
| 4. Correndo por fora | nada | tudo em vetor: raias geométricas, números de 1 a 8, Alfa Slab One, logo oficial; `qa.py` |

Para todas: `specimen.js` para conferir os acentos ("É", "á"), `preview.js --color Off-White,Preta` e leitura letra por letra do arquivo final.

**Créditos:** cerca de 4 por ilustração, pelos preços de `design/marca/prompt-mestre-estampa.md` (4 testes em 1K = 2 créditos, mais a final em 4K = 2 créditos). Dá 8 créditos para as peças 1 e 3, ou 12 com o prompt C. O 4K rende ~260 DPI a 40 cm de altura, o que basta para a retícula. Só gastar com o ok explícito do dono.

**Prompt A — É logo ali**
```
Gouache and oil illustration with warm late-afternoon light and visible brushwork. A relaxed rider in a plain open-face helmet and a worn canvas jacket rides an unbranded 1980s single-cylinder trail motorcycle at walking pace along a red-earth dirt road in the Brazilian cerrado: twisted low trees, two termite mounds, a blank wooden plank sign on a post at the roadside. Optional: a caramel mutt dog sitting in a wooden crate on the rear rack. A low trail of red dust behind the bike. Three-quarter side view, moving left to right. The fuel tank is plain cream with no logo, badge or stripes. No text, no letters, no numbers and no logos anywhere (helmet, goggles, jacket, boots, engine covers, number plate). Isolated scene on a flat plain off-white background (#F1EEE6): no sky, no frame, no border; the road, the dust and the plants end in irregular brush edges. Portrait 3:4.
```

**Prompt B — 125**
```
Owner's-manual technical line drawing of an unbranded 1980s 125 cc trail motorcycle, exact side view facing right. Black ink only, even medium-weight lines, sparse parallel hatching at most, no fills, no gray, no gradients. Round headlight, twin rear shocks, rear luggage rack, spoked wheels, knobby tires, plain fuel tank and side panels. No logos, no letters, no numbers, no stripes, no stickers. Nothing else: flat plain white background, no ground, no shadow, no text. Landscape 4:3.
```

**Prompt C — Zona de Conforto (opcional)**
```
Flat two-color constructivist poster illustration: only solid red #C4252F and navy #1F3D9C on a plain off-white background (#F1EEE6); hard edges, no gradients, no texture. São Paulo's elevated highway on a Sunday, closed to cars: the concrete deck cuts diagonally across the frame between modernist apartment blocks; three people rest on folding beach chairs on the asphalt; one tiny runner far away. Big simple shapes, pictogram-like figures, strong diagonal perspective. No text, no letters, no numbers, no traffic signs, no logos. Portrait 3:4.
```

### Quadro geral
- **Esqueletos repetidos:**
  - as 9 terminam em rodapé de microtexto (pilha de rótulo);
  - a 06 e a 08 usam o emblema central da E02;
  - a 02 e a 03 são "título gigante + moto + ficha".
- **Ideias repetidas:** ver o quadro de piadas. A conversa aparece em 5, o "Club" em 9, o café em 6 e o "no rush" em 4.
- **A mais forte hoje** é a 07. **O maior potencial depois de refeita** é a 01.
- **Devem morrer primeiro** a 06 e a 08 (cópias da E02); depois a 03 (Honda), a 05 (café e brunch) e a 04 (Run Club com café).
