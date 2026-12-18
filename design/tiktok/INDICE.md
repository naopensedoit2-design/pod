# TikTok LENTO: índice da mídia

Preparado em 18/12/2026. Tudo em 9:16 (1080×1920). Nada foi publicado. Guia e calendário em `gestao/tiktok/`.

## Vídeos (`design/tiktok/videos/`)
H.264 (High), 30 fps, yuv420p, `faststart`, todos com menos de 60 s. Feitos com ffmpeg a partir de `design/ads/v3/` (as estampas não foram mexidas).

| Arquivo | Duração | Origem | Som | Uso no calendário |
| --- | --- | --- | --- | --- |
| `tt-v7a-ilikeit-com-musica-magnific.mp4` | 17,2 s | `video-v7a-ilikeit-9x16.mp4` | "I Like It" (Magnific, enviada pelo dono, `design/ads/v3/audio/LICENCA.md`) | Dia 1 |
| `tt-v7a-ilikeit-sem-som.mp4` | 17,2 s | idem | **sem som**: adicionar som da biblioteca do TikTok no app | plano B do Dia 1; anúncio A |
| `tt-v7b-chama-com-musica-magnific.mp4` | 23,4 s | `video-v7b-chama-9x16.mp4` | "Chama Eterna" (Magnific, enviada pelo dono) | Dia 7 |
| `tt-v7b-chama-sem-som.mp4` | 23,4 s | idem | **sem som**: adicionar som da biblioteca do TikTok no app | plano B do Dia 7 |
| `tt-v4-seis-estampas-sem-som.mp4` | 15,3 s | `video-v4-fundos-9x16.mp4`, **® apagado** do logo (t < 1,6 s) | **sem som** (a original usa Alge, da biblioteca do YouTube; fora do YouTube a licença é incerta) | Dia 11; anúncio B |
| `tt-v7-fundos15-sem-som.mp4` | 18,3 s | `video-v7-fundos15-9x16.mp4`, **® apagado** do logo | **sem som** (mesmo motivo) | Dia 12 |
| `tt-v5-texture-sem-som.mp4` | 12,3 s | `video-v5-texture-9x16.mp4` | **sem som** (mesmo motivo) | Dia 10 |
| `tt-v6-curto-sem-som.mp4` | 7,7 s | `video-v6-curto-9x16.mp4` | **sem som** (mesmo motivo) | Dia 6 |
| `tt-bastidor-e07-arte-ao-moletom-sem-som.mp4` | 8,8 s | novo: arte E07 (`design/c01-lancamento/max/E07-costas-off.png`) → moletom careca → detalhe → camiseta preta vestida, com zoom lento | **sem som** | Dia 4 |

Regra do som: nos arquivos `-sem-som`, escolher no app um som da **Biblioteca de músicas comerciais** do TikTok. Se o TikTok avisar de direitos nos `-com-musica-magnific`, usar a versão sem som.

Conferido: o ® do logo sumiu nos dois vídeos que o tinham (v4 e v7-fundos15). Nenhum vídeo cita Black, Leve 2, preço riscado ou prazo de entrega. O cartão final do v5 e do v6 diz "Frete grátis pra todo o Brasil", igual à home da loja em 18/12.

## Carrossel / modo foto (`design/tiktok/carrossel/`)
JPEG 1080×1920, papel creme #F1E9D8, vermelho #C4252F, azul #1F3D9C, Playfair Display e Archivo (fontes de `design/tools`), logo sem ®. Fotos de produto da loja (`public/products/`). Sem preço na arte. Textos longe da faixa de baixo e da direita (botões do TikTok).

| Arquivo | Conteúdo |
| --- | --- |
| `tt-carrossel-01-capa.jpg` | "Chegou coisa nova na mesa." + modelo de costas (E01 Texture bege) |
| `tt-carrossel-02-moletom-e02-capuz.jpg` | Moletom E02 Run Club, Capuz Boxy (off-white e preto) |
| `tt-carrossel-03-moletom-e07-careca.jpg` | Moletom E07 Chess Dept., Careca (off-white e preto) |
| `tt-carrossel-04-e03-texture.jpg` | Camiseta E03 Nothing to Prove, Oversized Texture (bege costeiro e preto) |
| `tt-carrossel-05-baby-look-manga-rosa.jpg` | Baby Look Manga Rosa Botânica (off-white e branca) |
| `tt-carrossel-06-manga-longa-pista.jpg` | Lento Run Club Pista, Manga Longa |
| `tt-carrossel-07-promocao.jpg` | regra até 31/12: 2 peças 15%, 3 peças 20% + ecobag, 4 ou mais 25%, Pix +10% (**não usar depois de 31/12**) |
| `tt-carrossel-08-link-na-bio.jpg` | logo creme no vermelho, "Sem pressa.", "Link na bio", lentoclub.com.br |
| `_folha.jpg` | as 8 lado a lado, só para conferir |
| `gerar.py` | gerador (`python3 design/tiktok/carrossel/gerar.py`, da raiz do repo) |
| `logo-lento.png` | logo "Lento Social Club" sem ®, renderizada de `public/brand/lento-logo.svg` |

## Perfil (`design/tiktok/perfil/`)
| Arquivo | Uso |
| --- | --- |
| `lento-perfil-tiktok.png` | foto do perfil, 1080×1080, logo vermelho e azul sobre branco, sem ® (igual à do Instagram). Alternativa: `design/marca/perfil/lento-perfil-3-selo.png`. Não usar `lento-perfil-1-creme.png` nem `-2-vermelho.png` (têm ®). |

## Como mandar para o celular
Baixe a pasta (Drive, AirDrop ou WhatsApp "para mim mesmo", como documento para não comprimir) e salve na galeria. No TikTok: **+** → **Carregar** → escolha o vídeo, ou várias fotos para o modo foto.
