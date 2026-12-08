# Guia para designers — LENTO Social Club

Bem-vindo(a). Este guia explica o que a LENTO é, como entregar uma estampa pronta para produção e como usar o Higgsfield (gerador de imagens com IA) sem desperdiçar créditos.

---

## 1. A marca em 30 segundos
- **LENTO Social Club** — streetwear brasileiro com ar de clube: *members only*, *dress code: none*, *arrive late, leave later*. O tema é desacelerar com estilo.
- **Tom:** bem-humorado, elegante, brasileiro sem clichê (nada de arara, coqueiro e bandeira de enfeite). Detalhes vividos > símbolos óbvios.
- **Cores da marca:** vermelho `#C4252F`, azul royal `#1F3D9C`, creme `#F1E9D8`, preto. São as cores do logo e do site; **as estampas não têm paleta fixa**: a cor de cada uma sai da coleção e da malha.
- **Logo:** "Lento" em script com traço, e "✦ SOCIAL CLUB ✦" embaixo. Arquivos em `public/brand/`.
- **O produto que vende é a estampa das COSTAS.** A frente costuma ser pequena (logo, selo ou assinatura).

## 2. Regras de produção (não negociáveis)
Imprimimos pela YouDraw, quase tudo em **DTF**. Algumas bases também têm **DTG**, com área menor (35 × 40 cm) e custo maior; quando usar cada uma está em `.claude/skills/designer-lento/references/bases-e-impressao.md`. A arte precisa respeitar a peça real.

| Base | Área máxima | Cores disponíveis |
|---|---|---|
| Oversized Classic | 40 × 50 cm | Off-White, Preta, Branca, Chocolate |
| Oversized Suedine | 40 × 50 cm | Off-White, Preto, Marrom, Verde Militar |
| Oversized Cotton | 35 × 50 cm | Azul Marinho, Preta, Off-White, Branca, Bege |
| Oversized Texture | 40 × 50 cm | Off White, Azul Mediterrâneo, Bege, Chumbo, Preto |
| Oversized Heavy Boxy | 40 × 40 cm | Preta e outras |
| Ecobag Classic | (confirmar) | Bege |

Antes de criar, confira cores e tamanhos no catálogo da YouDraw — **não invente cor ou peça que o fornecedor não tem.**

**Arquivo final**
- PNG com fundo transparente, **300 DPI no tamanho real** (mínimo aceito: 150 DPI).
- Costas: largura típica **28–40 cm**, topo **~7–8 cm abaixo da gola**. Frente (peito): **~9–10 cm**, lado esquerdo de quem veste, ~8 cm abaixo da gola.
- Traço mínimo **0,4 mm**; texto com no mínimo **2 mm** de altura de maiúscula.
- **Sem semitransparência** (vira mancha no DTF) — use retícula se precisar de degradê.
- Evite áreas chapadas enormes (ficam duras no tecido).
- Em camiseta escura, prefira tinta clara (creme/branco); em clara, cores escuras ou vivas.
- Uma versão por cor de camiseta quando o contraste exigir (ex.: "creme" para preta, "café" para off-white).

**Antes de entregar, leia a arte letra por letra a 100%.** Já tivemos acento sobrando, ponto apagado e linha cortada.

## 3. Como pensar uma estampa
1. **Uma ideia por peça**, contável em uma frase (ex.: "Torra Lenta — café do clube, torrado devagar").
2. **Um herói**: uma imagem ou uma palavra grande. O resto é apoio pequeno.
3. **Escala com coragem**: muito grande × muito pequeno. Tudo médio fica morno.
4. **Letra desenhada**, não só digitada: ajuste espaçamento, crie floreios, faça o texto conversar com a imagem.
5. **No máximo 2 textos por face.**
6. **Variar a composição entre peças** do mesmo drop.
7. **Só usar** imagens próprias, domínio público ou licenciadas. Nada de marca registrada de terceiros, pessoa real ou cópia de estampa existente. Referência é método, não modelo para copiar.

Referências do dono e briefings ficam em `design/<coleção>/` (ex.: `design/c05-criativos/brief.md`).

## 4. Higgsfield (IA) — como usar sem jogar crédito fora
O plano é pequeno (~100 créditos/mês). **Use IA para a imagem da estampa (ilustração, pintura, gravura) e para foto de modelo, nunca para o texto**: a IA erra letra e acento, então o texto é sempre refeito em vetor. Tipografia e grafismo saem em código, sem crédito. Prompts e preços: `.claude/skills/designer-lento/references/higgsfield.md`.

**Custos de referência (por imagem)**
- GPT Image 2.6, qualidade média, 1k — **1 crédito** (melhor para texto e para seguir referência).
- Nano Banana 2.1, 2k — 2 créditos (boa consistência de pessoa).
- Soul 2.0 — ~0,12 (opções de rosto/pessoa, rápido e barato).

**O método que funciona (aprovado pelo dono)**
1. Tenha a **foto plana real do produto** (camiseta com a estampa, do mockup da YouDraw) publicada na loja ou num link público.
2. No Higgsfield, use essa foto como **imagem de referência** e peça para **vestir a pessoa com aquela camiseta**. A IA desenha a estampa a partir da foto real — proporção e posição ficam corretas.
3. **Nunca** cole a estampa por cima de uma foto de modelo gerada: fica com cara de adesivo e erra a proporção (já foi reprovado).
4. Para a foto de **costas**, use a foto de **frente gerada** como referência da mesma pessoa.

**Como escrever o pedido (prompt)** — em inglês, frases claras, nesta ordem:
1. **Tipo de foto:** "Full-length editorial fashion lookbook photograph, vertical."
2. **Pessoa:** idade, cabelo, expressão — e cabelo que **não cubra** a estampa (coque, rabo curto).
3. **Pose e orientação:** "photographed from directly behind, shoulders square and parallel to the camera" (costas) ou "facing the camera" (frente). Mãos simples, nada cobrindo a estampa.
4. **Roupa:** "the [color] oversized short-sleeve t-shirt from the reference images" + calça/tênis/boné.
5. **Estampa (texto literal):** descreva e cite o texto exato entre aspas, diga "not mirrored", tamanho e posição ("starts about 7 cm below the collar, about two thirds of the back width"). Na frente: "small logo on the left side of the chest, which appears on the RIGHT side of the image". E: "the large back print must not appear on the front".
6. **Cenário e luz:** estúdio liso, ou ambiente (feira, mercearia, carro clássico brasileiro…), luz natural, "35mm film grain".
7. **Proibições:** "No added text, no readable signs, no brand names, no watermark."

Modelo completo e checklist: `design/modelos/manga-rosa/prompts.md`.

**Checklist antes de aprovar uma foto**
- Texto da estampa correto, letra por letra, não espelhado.
- Logo no peito do lado certo (direita da imagem).
- Estampa no tamanho/posição da peça real; não passa da costura do ombro.
- Mãos e corpo naturais; roupa igual entre frente e costas (ex.: rasgo de jeans só onde faz sentido).
- Nenhuma placa/etiqueta com texto inventado.

Se reprovar, ajuste **um ponto** do pedido e gere de novo — não gere 4 variações às cegas.

## 5. Entrega
Mande ao dono, por estampa:
1. O conceito em uma frase.
2. PNG de costas (e frente), 300 DPI, nos tamanhos reais.
3. Prévia no mockup da YouDraw na cor escolhida.
4. Quais bases e cores ela usa.

O produto só é criado na YouDraw e publicado na loja **com aprovação do dono**.
