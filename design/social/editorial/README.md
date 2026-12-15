# Linha editorial do Instagram: "Domingo, 15h"

Gerador dos cartões 1080x1350 (4:5) do @lento.oficial. Só material da LENTO, sem crédito: artes planas de `design/`, recortes das fotos de estúdio de `design/modelos/out/` e tipografia.

```bash
cd design/social/editorial
npm install            # fontes Playfair Display e Instrument Serif (Archivo vem do node_modules da loja)
python3 prep_assets.py # artes planas e recortes -> assets/
python3 build.py       # HTML -> html/
node render.js         # PNG -> out/  (use "node render.js p01" para um só)
```

Regras visuais (resumo; detalhes em `gestao/SOCIAL.md`): papel creme `#F1E9D8`, vermelho `#C4252F`, azul `#1F3D9C`, tinta `#141210`; título em Playfair Display 900, frases em Playfair 700 itálico e Instrument Serif itálico, legendas em Archivo largo e caixa-alta; cabeçalho fixo "DOMINGO 15H" + código da peça; rodapé "LENTO SOCIAL CLUB ✦ EST. 2026 ✦ BRASIL"; **nunca** preço, desconto, banner ou botão dentro da imagem. Manter o conteúdo importante dentro da faixa central 3:4 (a grade do perfil corta 34 px de cada lado). Exportar JPEG (qualidade 92) antes de publicar: o Instagram não aceita PNG/WEBP pela API.

`amostras/` guarda as 13 peças da proposta de 15/12/2026 e a prévia da grade do perfil.
