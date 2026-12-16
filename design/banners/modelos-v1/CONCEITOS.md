# Banners com fotos de modelo — 5 conceitos (16/12/2026)

Prévias em `previas/` (feitas com `node build.js`; fonte Inter só na prévia, a final usa Archivo como o site). Fotos: `design/modelos/fotos-gemini/`. Texto só do que já existe (estampas e `src/lib/promo.ts`). Sem gasto, nada publicado.

| | Conceito | Foto(s) | Formato | Onde entra | Quando |
|---|---|---|---|---|---|
| A | Hero "Desconto progressivo" com modelos (troca as 4 fotos de estúdio por 3 reais: Dopamine azul, Espresso, Long Coffee) | 3 | 1080x1350 e 1920x720 | 1º slide da home | até 31/12 (texto = promo.ts) |
| B | Hero permanente "Ver a coleção": foto cheia Go Slow, só logo e botão | 1 | 1080x1350 | 1º slide da home | a partir de 01/01, sem fase |
| C | Anúncio "2 peças": as 2 camisetas Run Club no chão + faixa 15% OFF | 1 | 4:5 (e 9:16 com a mesma foto) | Meta Ads | só depois de 22/12 e até 31/12 |
| D | Faixa de topo da coleção "Noite": 5 fotos noturnas, só logo | 5 | 1920x420 (mobile 1080x540) | topo de /produtos | sempre |
| E | Carrossel de anúncio "Cena → Arte": foto de modelo, depois a arte plana das costas | 1 + arte | 4:5 x 2 | Meta Ads (retargeting/frio) | depois de 22/12 |

Instagram: nenhum vai ao feed (regra "não repetir o site"). As fotos já vão como Stories/Reels sem texto (semana 2). Story com figurinha de link: só A/C seriam repetição, então não.
Pendências para produção: cortes 9:16 e mobile do D, versão 4 camisetas do A em 1080x1350 com Archivo, AVIF.

## Versões finais (16/12, aguardam OK do Gestor; nada publicado)
Em `final/` (JPG, Archivo igual ao site; gerar de novo: `node final.js`): A mobile 1080x1350 e desktop 1920x720; B mobile 1080x1350 e desktop 1920x720; C 4:5 1080x1350 e 9:16 1080x1920; D desktop 1920x420 e mobile 1080x540; E carrossel 2 slides 1080x1350 (cena + arte plana Go Slow). Para a loja (A, B, D) ainda falta gerar AVIF e cadastrar no painel/`promo.ts`; para anúncios (C, E) falta subir na Meta. Tudo depende de novo OK.
