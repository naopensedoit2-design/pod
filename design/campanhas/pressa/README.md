# Kit "Desconto com pressa" (02 a 18/01/2027)

A camiseta de verdade vira picolé: a barra derrete na cor do tecido, cada gota que cai leva "−R$ 1" e "Finalizar compra" congela. Mesmas cores da loja: amarelo enquanto derrete, azul quando congela. Crítica do `diretor-de-arte` aplicada em 01/01. Só fotos das peças à venda, sem crédito de IA e sem música de terceiros.

**Nada daqui vai ao ar sem o ok do dono, peça por peça.**

| Arquivo (`pronto/`) | Onde usar |
| --- | --- |
| `home-desktop.jpg`, `home-mobile.jpg` | 1º banner da página inicial (`PRESSA_SLIDE`, em `src/lib/pressa.ts`); entra e sai com a campanha |
| `video-9x16.mp4` | Reels, stories e anúncio |
| `video-4x5.mp4` | anúncio no feed |
| `anuncio-4x5.jpg` | anúncio de imagem ou post |
| `carrossel-1` a `carrossel-7` | post "Sabores da casa" |
| `story-1-convite.png`, `story-2-como.png` | começo da campanha |
| `story-3-ultimo-dia.png` | só em 18/01 |

## Regra de escrita

- Sempre "R$ 20 OFF" ou "R$ 20 de desconto". "R$ 20 por camiseta" sozinho parece o preço da camiseta.
- Nos stories, deixar livre a faixa de y 1530 a 1670 (adesivo de link). No banner do celular, a navegação da loja cobre de x 310 a 770, de y 1240 para baixo.
- Dizer que derrete R$ 1 por minuto. O desconto cheio só existe no primeiro minuto.
- Letra miúda: uma compra por CPF; não vale para moletom, ecobag e SALE; não soma com cupom; até 18/01.

## Textos

**Anúncio (texto principal)**

> A gente não tem pressa. Esse desconto tem.
>
> Pôs a camiseta no carrinho, ganhou R$ 20 OFF. Só que derrete: R$ 1 por minuto. Finalizou, congelou.
>
> Oversized com estampa grande nas costas, frete grátis e 10% no Pix. Até 18/01, uma compra por CPF. Não vale para moletom, ecobag e SALE.

Título: "R$ 20 OFF que derretem". Descrição: "Frete grátis para todo o Brasil". Botão: Comprar agora.
Link: `https://lentoclub.com.br/produtos?utm_source=meta&utm_medium=paid&utm_campaign=pressa-jan&utm_content=picole-video` (na imagem, `picole-foto`). Esse endereço põe as camisetas do anúncio no topo da lista (`src/lib/listing-order.ts`).

**Reels**

> A gente não tem pressa. Esse desconto tem.
> R$ 20 OFF em cada camiseta, derretendo R$ 1 por minuto. Finalizou, congelou.
> Até 18/01, link na bio. Uma compra por CPF.

**Carrossel**

> Sabores da casa. Todos derretem.
>
> Manga Rosa, Caipirinha, Caramelo, Creative Juice e Torra Lenta. Até 18/01, cada camiseta entra no carrinho com R$ 20 OFF, e o desconto vai derretendo: R$ 1 por minuto. Finalizou a compra, congelou.
>
> Qual é o seu sabor?
>
> Link na bio. Uma compra por CPF. Não vale para moletom, ecobag e SALE.

**Adesivo de link nos stories:** "Escolher a minha" → `https://lentoclub.com.br/produtos?utm_source=instagram&utm_medium=story&utm_campaign=pressa-jan&utm_content=picole-story`

## Como refazer

```bash
bash design/tools/setup.sh
```

```bash
python3 design/campanhas/pressa/recorta.py
```

```bash
python3 design/campanhas/pressa/arte.py
```

```bash
NODE_PATH=$(npm root -g) node design/campanhas/pressa/kit.js
```

O vídeo usa `video_quadros.py` (a camiseta, 2 minutos), `video_som.py` (relógio, gotas e gelo feitos por código) e `video.js` (junta tudo nos dois formatos). O modo de usar está no topo de cada arquivo. `arte/` e `pecas/` são geradas e ficam fora do git.
