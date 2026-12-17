# E-mail da newsletter: desconto progressivo + 10% de membro (17/12/2026)

> Rascunho e simulação. NADA foi enviado, criado ou publicado. Fonte das regras: `src/lib/promo.ts` (fase "Desconto progressivo", 15/12 a 31/12/2026: 2 peças 15%, 3 peças 20% + ecobag, 4+ 25%, só camisetas; Pix mais 10% sobre o valor já com desconto; frete grátis).

## 1. O +10% da newsletter já existe? NÃO (não do jeito pedido)
- O cupom de boas-vindas (`MEMBRO10`, painel → Configurações → vendas, e o `PRIMEIRA10` do pop-up) **não acumula** com a promoção: `quoteCart` aplica só o **maior** desconto. Na fase progressiva um cupom de 10% nunca ganha de 15%, 20% ou 25%. Ou seja, hoje o lead que usar o cupom não ganha nada a mais.
- Para existir de verdade é preciso mexer no código do checkout (cupom "de membro" que soma por cima da fase, 1ª compra, com validade e limite de peças) e criar o cupom (ex.: `CLUBE10`). Também não tem disparo em massa no painel: o envio sairia do Resend (Broadcasts) ou de um script. Tudo isso precisa do "pode" do Gestor. Não confirmei no banco se `MEMBRO10` existe e está ativo (não toquei no banco): conferir em Painel → Cupons.
- A lista hoje tem só 5 leads (print do painel). O e-mail é grátis, mas 5 pessoas rendem 0 a 1 venda. O ganho maior é pôr o formulário/pop-up para captar mais e-mails.

## 2. Texto do e-mail (tom da marca, curto)
**Assunto:** Mais 10% pra quem é de casa
**Alternativas:** "Seu desconto de membro chegou" · "Domingo, 15h: mais 10% no clube"
**Pré-cabeçalho:** Desconto de fim de ano + um mimo seu. Só até 21/12.

**Corpo:**
> Você entrou pro clube da LENTO e a gente não esqueceu.
>
> O desconto de fim de ano está no ar: **2 camisetas 15% off, 3 com 20% off e ecobag de brinde, 4 ou mais 25% off.** Frete grátis pra todo o Brasil. No Pix, mais 10%.
>
> Como você é membro, tem **mais 10% por cima**. É só usar o cupom **CLUBE10** na sua primeira compra (vale para 1 ou 2 camisetas, até 21/12).
>
> Sem pressa, mas o relógio do fim de ano anda.

**Botão:** Escolher minha camiseta → `https://lentoclub.com.br/produtos?utm_source=email&utm_medium=newsletter&utm_campaign=progressivo-membro`
**Rodapé:** link para sair da lista (obrigatório, LGPD) e contato@lentoclub.com.br. Não prometer entrega antes do Natal (prazo é 10 a 15 dias úteis).
(O código CLUBE10 é um nome sugerido; só existe depois de criado e aprovado.)

## 3. Simulação de lucro por pedido
Premissas: camiseta Classic R$ 119,90 (custo YouDraw R$ 30,63); ecobag de brinde com 3+ camisetas (custo R$ 27,03); imposto 4% (Simples; se for MEI, é 0 e a margem sobe); taxa InfinitePay Pix 1%, cartão 7,01% (3x, até R$ 199,99) e 9,67% (6x, a partir de R$ 200); frete grátis pago pela loja, **estimado** em R$ 14 / 18 / 22 / 26 para 1 / 2 / 3 / 4 peças (conferir com cotações reais da YouDraw). Sem custo de anúncio (e-mail). "+10%" = soma 10 pontos ao desconto da faixa (1 peça: 0% → 10%; 2: 15% → 25%; 3: 20% → 30%; 4: 25% → 35%). MC = margem de contribuição = o que sobra depois de produção, frete, imposto e taxa.

### Pix (Pix −10% já incluído)
| Pedido | Sem +10%: paga | MC R$ | MC % | Com +10%: paga | MC R$ | MC % | MC por peça |
|---|---|---|---|---|---|---|---|
| 1 peça | 107,91 | 57,88 | 54% | 97,12 | 47,64 | 49% | 47,64 |
| 2 peças | 183,46 | 95,03 | 52% | 161,86 | 74,51 | 46% | 37,26 |
| 3 peças + ecobag | 258,98 | 105,11 | 41% | 226,61 | 74,36 | 33% | 24,79 |
| 3 peças, sem ecobag* | 258,98 | 132,14 | 51% | 226,61 | 101,39 | 45% | 33,80 |
| 4 peças + ecobag | 323,71 | 131,97 | 41% | 280,58 | 91,00 | 32% | 22,75 |

### Cartão (3x sem juros até R$ 199,99; 6x sem juros a partir de R$ 200)
| Pedido | Sem +10%: paga | MC R$ | MC % | Com +10%: paga | MC R$ | MC % | MC por peça |
|---|---|---|---|---|---|---|---|
| 1 peça | 119,90 | 62,07 | 52% | 107,91 | 51,40 | 48% | 51,40 |
| 2 peças | 203,84 | 96,72 | 47% | 179,84 | 80,78 | 45% | 40,39 |
| 3 peças + ecobag | 287,76 | 107,50 | 37% | 251,79 | 76,45 | 30% | 25,48 |
| 4 peças + ecobag | 359,68 | 134,96 | 38% | 311,76 | 93,59 | 30% | 23,40 |

\* O brinde é automático a partir de 3 camisetas; a linha "sem ecobag" só mostra o efeito do brinde (ele custa R$ 27,03 por pedido).

### Peça cara (Heavy Boxy R$ 229,90, custo R$ 94,24), Pix
| Pedido | Sem +10%: MC R$ (%) | Com +10%: MC R$ (%) | MC por peça com +10% |
|---|---|---|---|
| 1 peça | 88,32 (43%) | 68,67 (37%) | 68,67 |
| 2 peças | 127,69 (36%) | 88,37 (29%) | 44,19 |
| 3 peças + ecobag | 140,00 (28%) | 81,03 (19%) | 27,01 |
| 4 peças + ecobag | 159,68 (26%) | 81,09 (15%) | 20,27 |

## 4. Onde fica abaixo do aceitável
Minha régua (sem anúncio no meio): **MC de pelo menos R$ 25 por peça e 25% da receita**. Abaixo disso, um erro de frete, uma troca ou um anúncio de recompra já comem o lucro.
- **Classic:** o +10% acumulado passa da régua em 3 peças com ecobag (R$ 24,79 por peça no Pix) e em 4 peças (R$ 22,75). Até 2 peças fica bem acima (R$ 37 a R$ 51 por peça).
- **Peças caras (Heavy Boxy, Texture):** com +10%, 3 peças com ecobag já ficam em 19% (R$ 27 por peça) e 4 peças em 15% (R$ 20 por peça).
- **Prejuízo de verdade** só aparece com desconto total acima de ~33% (4 peças Classic) ou ~21 a 25 pontos extras nas peças caras. Longe do +10%.
- Extra máximo que ainda passa na régua, Classic no Pix: 1 peça +32 pontos, 2 peças +21, 3 peças +9, 4 peças +7.

## 5. Recomendação de especialista
1. **Teto seguro: +10% só para 1 ou 2 camisetas, na 1ª compra do membro, até 21/12.** Com 3 ou mais, a faixa da fase (20% a 25% + ecobag) já é o presente; somar 10% leva a margem para perto de R$ 20 a R$ 25 por peça no Classic e a menos de 20% nas peças caras.
2. Como o e-mail só leva a quem já se inscreveu, o risco é dar 10% a quem compraria de qualquer jeito. Por isso: cupom de 1 uso por pessoa, prazo curto (urgência) e nada de 10% fixo para a lista toda depois.
3. Antes de enviar, medir o frete real por faixa (1 a 4 peças) na YouDraw: é a estimativa que mais pode mudar a conta.
4. Se for MEI (imposto 0), todas as margens sobem uns 4 pontos.
5. Depois de 31/12 a promoção acaba; a oferta do e-mail acaba junto.

## 6. O que falta para enviar (precisa do OK do Gestor)
- Criar o cupom/regra de membro que soma com a fase (mudança no checkout) e testar com carrinhos de 1, 2 e 3 peças.
- Escolher a ferramenta de envio (Resend Broadcasts ou script), com link de sair da lista.
- Aprovar o texto, o código e a data limite.
