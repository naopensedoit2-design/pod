# Imagens na Vercel: menos transformações (23/12/2026)

Conta Hobby em 4,8 mil de 5 mil transformações em 30 dias. Commit `5b90d28`.

## O que mudou
- `next.config.ts`: só 3 larguras (`deviceSizes` 640, 828, 1200; `imageSizes` vazio). Antes eram 15, até 3840, mas os originais têm 1500 px.
- Qualidade 90 só na foto principal da página do produto. Fotos secundárias, cards e miniaturas ficam em 75.
- Zoom da galeria: mostra o WebP original de `/products` (1500 px, 70 a 160 KB), sem transformação.
- Miniatura da sacola: usa a mesma URL de 640 do card, que já está transformada.
- Larguras fora da lista agora respondem 400: ninguém consegue gastar transformações pedindo tamanhos novos.

## Números (medidos no ar, antes e depois)

| | Antes | Depois | Queda |
|---|---|---|---|
| Transformações possíveis no catálogo (39 produtos, 160 fotos) | 1.990 + miniaturas da sacola (~195) | 597 | −70 a −73% |
| URLs distintas somando 3 visitantes (iPhone 13, Pixel 7, desktop 1440) | 126 | 64 | −49% |
| URLs por visitante | 61 a 64 | 58 | −5 a −9% |
| KB de imagem por visita, celular | ~2.180 | ~1.990 | −9% |
| KB de imagem por visita, desktop | 1.287 | 1.924 | +50% |

- **Por visitante a queda é pequena** porque cada foto na tela precisa de uma imagem: o desperdício estava em cada aparelho pedir uma largura diferente da mesma foto.
- **No desktop os KB sobem** porque os cards passaram de 384 para 640 px, a mesma URL do celular.

## Qualidade
Capturas `lado-a-lado-*.jpg` (antes à esquerda, depois à direita), na tela real de cada aparelho:
- **Foto principal:** a mesma URL de antes, igual.
- **Zoom:** o original, equivalente.
- **Cards no desktop:** um pouco mais nítidos.
- **Miniatura da sacola:** mais nítida.
- **Fotos secundárias em q75:** `comparar-galeria-q90-vs-q75-*.jpg`, recorte a 100%, ficaram iguais e mais leves (60 KB contra 107 KB).

Nada borrado nem pixelado.
