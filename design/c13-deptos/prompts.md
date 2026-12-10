# C13 · Departamentos do clube (costas), irmãs da Run Club

Pedido do dono (10/12): 3 estampas novas para as costas no estilo da Run Club (E02). Ele recebe só a arte plana e aplica
na YouDraw.

Ideia: a Run Club é o "Depto. de Atletismo" do LENTO Social Club. Cada estampa nova é outro departamento do mesmo clube.
Todas usam o mesmo sistema de letra da E02:
- LENTO espaçado;
- título grande condensado em duas linhas;
- estrela;
- frase manuscrita no formato "campo: valor";
- EST. 2026 · BRASIL;
- texto em volta com dia, hora e o que se come depois.

As duas tintas também são as mesmas: vermelho #C4252F e azul-marinho #1F3D9C. O que muda é a moldura, feita com a
geometria de cada esporte, para que as três não tenham o mesmo esqueleto.

| Estampa | Moldura | Frase | Linha de baixo |
| --- | --- | --- | --- |
| LENTO FISHING CLUB | anéis de ondulação na água (círculo), boia de pesca no lugar da estrela, peixe pulando para fora | isca: paciência | SÁBADO · 5H · HISTÓRIA DE PESCADOR DEPOIS |
| LENTO TENNIS CLUB | quadra vista de cima (retângulo alto), rede no meio, bolinha no lugar da estrela | saque: por baixo | QUARTA · 7H · ÁGUA DE COCO DEPOIS |
| LENTO FRESCOBOL CLUB | duas raquetes de frescobol, uma em cima e outra embaixo, com o caminho da bolinha entre elas (rally sem fim) | placar: não existe | DOMINGO · MARÉ BAIXA · MATE GELADO DEPOIS |

## Ajustes no Higgsfield

- Modelo: Nano Banana 3, 2K, proporção 3:4.
- Fundo transparente, PNG, Thinking = high.
- Uma imagem por estampa: 0,75 crédito cada, 2,25 no total.
- Anexo único: `refs/e02-run-club-costas-ref.png`, a arte de costas da Run Club.

Depois da geração: vetorizar nas cores exatas, conferir letra por letra (acentos), deixar no tamanho das costas
(até cerca de 38 × 48 cm) e rodar o QA de impressão.

## Bloco comum (vai no início de cada prompt)

```
You are the art director of LENTO Social Club, a Brazilian streetwear brand (est. 2026). Image 1 is LENTO's own "RUN CLUB" back print, the athletics department of the club. Design a sister back print for another department of the same club. It must feel like part of the same collection, but with its own frame.

KEEP FROM IMAGE 1 (our own design system, reuse it freely): only two flat inks, red #C4252F and navy blue #1F3D9C, printed on an off-white T-shirt (empty areas stay transparent so the shirt shows through). A bold frame built from the sport's own geometry, drawn with thick red bands and thin even gaps (in image 1, six red track lanes). The type system: a small letterspaced "LENTO" in navy; a huge, heavy, condensed sans-serif title in navy, stacked in two lines; one small red accent icon in place of a separator; a casual hand-written script tagline in navy written as "field: value"; a small letterspaced "EST. 2026 · BRASIL"; and lines in wide extended caps along the top and bottom of the frame with small four-pointed stars as separators.

DO NOT reuse the running track, the lane numbers or any word of image 1 other than LENTO, EST. 2026 and BRASIL.
```

## Fim comum (vai no final de cada prompt)

```
Spell every word exactly as written above, Portuguese accents included (Á, É, Ê, Ó, Ã), and add no other words. Never add a ® symbol. No other brands, no real people.

OUTPUT: only the print artwork, centered, isolated on a transparent background with generous margins. Print-ready: flat solid red and navy only, crisp edges, no gradients, no shadows, no glow, no texture, no grain, no halftone, no semi-transparent pixels, no hairline strokes (every line at least as thick as the strokes of the small letters), smallest text clearly legible. No T-shirt, no mockup, no model, no scene, no border around the artwork. Portrait 3:4.
```

## 1. LENTO FISHING CLUB

```
THIS DEPARTMENT: fishing, the slowest sport there is.

FRAME: concentric ripple rings on calm water seen from above, drawn as five bold red rings with thin even gaps, forming a big circle that holds all the type inside (like the track holds the type in image 1). In place of the small red star, a small fishing float (bobber) in red and navy sits under the title, at the center of the ripples. One single detail breaks the frame, the way the lane numbers do in image 1: a small navy fish leaping over the outer rings on the right side.

EXACT WORDS:
- inside, top: LENTO
- title, two lines: FISHING / CLUB
- script tagline: isca: paciência
- small line inside, bottom: EST. 2026 · BRASIL
- curved along the top of the circle: DEPTO. DE PESCA
- curved along the bottom of the circle: SÁBADO · 5H · HISTÓRIA DE PESCADOR DEPOIS
```

## 2. LENTO TENNIS CLUB

```
THIS DEPARTMENT: tennis, played without hurry.

FRAME: a tennis court seen from directly above, a tall upright rectangle drawn with bold red lines (outer doubles lines, singles sidelines, baselines and service lines, all the same bold weight; leave out the center service line so the type has room). The net is a horizontal navy band with a scalloped edge across the exact middle of the court. The type sits in the open areas of the court: LENTO and the word TENNIS above the net, the word CLUB below the net, the script tagline under CLUB. In place of the red star, a small red tennis ball with a cream seam. One single detail breaks the frame, the way the lane numbers do in image 1: a second small tennis ball crossing the right sideline, with three short motion dashes.

EXACT WORDS:
- inside, top: LENTO
- title, two lines: TENNIS (above the net) / CLUB (below the net)
- script tagline: saque: por baixo
- small line inside, near the bottom baseline: EST. 2026 · BRASIL
- straight line centered above the court: DEPTO. DE TÊNIS
- straight line centered below the court: QUARTA · 7H · ÁGUA DE COCO DEPOIS
```

## 3. LENTO FRESCOBOL CLUB

```
THIS DEPARTMENT: frescobol, the Brazilian beach paddle game where nobody keeps score and the only goal is to keep the ball in the air.

FRAME: a vertical rally. At the top, a big solid red frescobol paddle (round wooden beach paddle with a short handle, no strings) with its handle pointing up; at the bottom, an identical paddle with its handle pointing down; both paddle faces turned toward the center. Between them, the path of the ball drawn as a bold dashed navy line that zigzags gently from the top paddle to the bottom one, passing beside the type. A small navy ball travels on that path, in place of the red star. The words written on the paddles are knocked out of the red (the T-shirt shows through): DEPTO. DE PRAIA on the top paddle face, curved along its lower edge, and DOMINGO · MARÉ BAIXA · MATE GELADO DEPOIS on the bottom paddle face, curved along its upper edge. If a line does not fit on a paddle, place it just outside the paddle, following its curve, in navy.

EXACT WORDS:
- center, top: LENTO
- title, two lines: FRESCOBOL / CLUB
- script tagline: placar: não existe
- small line under the tagline: EST. 2026 · BRASIL
- on or along the top paddle: DEPTO. DE PRAIA
- on or along the bottom paddle: DOMINGO · MARÉ BAIXA · MATE GELADO DEPOIS
```
