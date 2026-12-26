# Lançamentos de janeiro de 2027

Aprovados pelo dono em 26/12/2026. Datas, preços e banners: `src/lib/lancamentos.ts` (entram sozinhos, cada um na sua data).

| Dia | Peça | Base | Cores | Preço | YouDraw |
| --- | --- | --- | --- | --- | --- |
| Ter 05/01 | Camiseta F\*CK THE PACE — 300G | 81 | Off White, Azul Mediterrâneo | R$ 219,90 | `85d75e2f-3f57-4f50-871e-c44dfce8478f` |
| Qua 13/01 | Camiseta Fora do Gancho — Oversized Suedine | 34 | Off-White, Marrom | R$ 139,90 | `9715ee55-ce32-4322-b843-917b4b8b9c2b` |
| Qua 20/01 | Camiseta Lucky — 300G | 81 | Azul Mediterrâneo | R$ 219,90 | `f7a73fe0-f6ea-49a7-9b65-ea885c1951c0` |

No dia 05/01 a E01 e a E03 da linha 300G também passam a R$ 219,90. As versões em Classic e em Suedine não mudam.

- **Nome na loja:** "300G". Na YouDraw a base continua "Texture".
- **Dados da loja:** `src/data/c17-produtos.json` (textos, cores, tamanhos, SKUs). A YouDraw está sem o tamanho G3 na linha 300G.
- **Fotos:** `public/products/c17/v1/`, feitas com `design/tools/photos.py` a partir de `job.json` (posições medidas nos mockups da YouDraw). As artes em alta ficam na YouDraw, não aqui.
- **Banners:** `public/banners/hero-1-linha-300g-*`, `hero-2-ninguem-perguntou-o-pace-*` e `hero-3-lucky-*`.
- **Fora do Gancho** só entra depois da conferência do nome no INPI: tirar o `hold` em `src/lib/lancamentos.ts`.
- **F\*CK THE PACE** fica fora dos catálogos da Meta, do Google e do Pinterest (`OUT_OF_CATALOG`): anúncio não aceita palavrão. O endereço e os arquivos usam "ninguem-perguntou-o-pace".
