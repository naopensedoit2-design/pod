# Higgsfield: arte de estampa e foto com modelo

A Higgsfield é o motor IA do designer: ilustração figurativa, pintura, gravura e foto tratada para a estampa, e foto com modelo para a vitrine. Tudo pelo conector (`generate_image`, `generate_image_batch`, `jobs_wait`, `show_generation_by_ids`, `estimate_image_cost`, `balance`).

## Sumário
1. Crédito
2. Modelos e preços
3. Prompt de arte plana
4. Tratamento para impressão
5. Foto com modelo

## 1. Crédito

O plano é o Lite: 100 créditos por mês. Antes de gerar:
1. Veja o saldo com `balance`.
2. Faça o orçamento com `estimate_image_cost` (devolve o preço exato da chamada, sem gerar nada).
3. Peça o "pode" ao dono **uma vez por rodada**, com o total. Exemplo: "8 artes ilustradas a 1,75 = 14 créditos. Saldo: 8,45, dá para 4. Gero estas 4?"

Sem esse "pode", não gere, nem quando ele pedir "uma imagem" sem falar de crédito. É a regra do `AGENTS.md`, e protege um orçamento pequeno.

## 2. Modelos e preços

Preços consultados em 08/12/2026. Eles mudam: confira sempre com `estimate_image_cost`.

| Uso | Modelo (id) | Ajustes | Créditos |
| --- | --- | --- | --- |
| Arte final ilustrada, já com fundo transparente | GPT Image 2.6 (`gpt_image_2_6`, o padrão `auto`) | `quality: medium`, `resolution: 2k`, `background: transparent`, `aspect_ratio` da composição | 1,75 |
| Rascunho, ou arte chapada que vai ser vetorizada | GPT Image 2.6 | `quality: low`, `resolution: 1k` | 0,75 |
| SVG direto (só com o texto do prompt; não aceita imagem de referência) | GPT Image 2.6 | `output_format: svg`, `quality: medium`, `resolution: 1k` | 1 |
| Vetor de logotipo ou ícone | Recraft V4.1 (`recraft_v4_1`, `model_type: vector`) | `resolution: 2k` | 10 (caro: só se o dono pedir) |
| Foto com modelo vestindo a peça | GPT Image 2.6 | `quality: medium`, `resolution: 1k`, fotos reais do produto como referência | cerca de 1 |

- Proporções do GPT Image 2.6: 1:1, 4:5, 5:4, 3:4, 4:3, 2:3, 3:2, 9:16, 16:9 e outras. Escolha pela composição da peça.
- Outros modelos, só quando a ideia pedir e depois de orçar: Nano Banana Pro (`nano_banana_pro`, bom com texto, até 4k) e Nano Banana 2.1 (`nano_banana_2_1`, personagem ilustrado novo).
- Um rascunho em 1k e uma versão final em 2k são **duas imagens diferentes**: gerar de novo não amplia o rascunho. Para arte chapada, gere uma vez em 1k e vetorize (`preparar_arte.py --vetor`); para pintura, gere direto na resolução final ou amplie com `upscale_image` (gasta crédito).

## 3. Prompt de arte plana

O pedido é a estampa sozinha, nunca uma camiseta. Escreva em inglês, nesta ordem:

```
T-shirt back print artwork: one flat graphic isolated on a transparent background. No t-shirt, no mockup,
no person, no frame or box around the artwork. Portrait composition, centered, with empty margin around it.
Subject: <o herói descrito com precisão: o quê, pose, recorte, um detalhe vivido>.
Style: <a linguagem, por exemplo "19th-century botanical copper engraving with fine crosshatching",
"bold flat screen-print illustration in three solid colors", "loose gouache painting with visible brushstrokes">.
Colors: <as tintas, já pensando na malha, por exemplo "espresso brown and brick red, to be printed on an off-white shirt">.
Clean crisp edges. Solid colors, no soft shadows, no gradients, no glow.
No text, no letters, no numbers, no logos, no watermark.
```

- **Peito:** troque "back" por "chest" e peça um elemento simples, que funcione com 8 a 10 cm de largura.
- **Pintura e aquarela:** tire a frase "Solid colors, no soft shadows, no gradients, no glow". Para DTF, o degradê vira retícula depois.
- **Letra como imagem** (lettering desenhado que faz parte da figura): troque a última linha por `Include only the words "<texto>" exactly as written, keeping the Portuguese accents. No other text.` Confira letra por letra. Se errar, refaça o texto em código.
- **Direito autoral:** nada de personagem, marca, obra ou estilo de artista vivo no prompt. A linguagem se descreve pela técnica e pela época.
- **Variações:** `count` de 2 a 4 só para variações do mesmo prompt. Prompts diferentes vão juntos em `generate_image_batch` (2 a 12 pedidos), depois `jobs_wait` e um único `show_generation_by_ids` para mostrar o lote.

## 4. Tratamento para impressão

1. **Baixe o PNG do resultado.** No Claude Code do dono, o endereço das imagens da Higgsfield (`d8j0ntlcm91z4.cloudfront.net`) foi liberado na rede. No chat do Claude, a rede do terminal bloqueia esse endereço: peça ao dono para baixar a imagem e anexar no chat, ou deixe o tratamento para o Claude Code.
2. **Prepare o arquivo:**
   ```bash
   python3 scripts/preparar_arte.py resultado.png arte/PD04-costas-off.png --largura-cm 34
   ```
   - **Arte chapada** (poucas cores, borda limpa): acrescente `--vetor --cores 6`. Sai um SVG e o PNG renderizado a partir dele, com borda nítida em qualquer tamanho; um rascunho de 1k basta.
   - **Pintura, aquarela, foto:** sem `--vetor`. Se a origem ficar abaixo de 150 DPI no tamanho final, o script avisa: gere em resolução maior, amplie com `upscale_image` ou diminua a estampa.
   - **Degradê ou sombra para DTF:** passe por `design/tools/halftone.py` (retícula) antes do script.
3. **Texto por cima, em vetor** (motor código), e depois `python3 design/tools/qa.py`.

## 5. Foto com modelo

Só para as peças escolhidas para anúncio ou para capa da loja.

- **Método aprovado:** a IA veste a pessoa a partir da **foto real do produto** (foto plana da loja ou mockup da YouDraw). Importe a foto pela URL pública com `media_import_url` e passe como referência; o upload direto de arquivo costuma ser bloqueado pela rede. Nunca cole a estampa por cima de uma foto gerada: fica com cara de adesivo e erra a proporção, e o dono já reprovou.
- **Costas:** use a foto de frente gerada como referência da mesma pessoa.
- **Modelo oficial e prompts prontos:** `design/modelos/MODELO-OFICIAL.md` (quem é a modelo), `design/modelos/manga-rosa/prompts.md` (prompt completo e checklist) e `design/modelos/editorial-luxo/prompts.md` (pack editorial).
- **Checklist antes de mostrar:**
  - texto da estampa certo, letra por letra, e não espelhado;
  - logo do peito no lado esquerdo de quem veste, que aparece à direita da imagem;
  - estampa no tamanho e na posição da peça real, sem passar da costura do ombro;
  - mãos e corpo naturais, e roupa coerente entre frente e costas;
  - nenhuma placa ou etiqueta com texto inventado.
- **Se reprovar,** ajuste um ponto do prompt e gere de novo. Não gere 4 variações às cegas.
