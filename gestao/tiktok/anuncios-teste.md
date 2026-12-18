# TikTok Ads: 1º teste pago (proposta para o dono aprovar)

Preparado em 18/12/2026. **Nada foi criado nem gasto.** Nenhuma conta, campanha ou cartão foi configurado. Este plano só vale depois do "pode" do dono, com o valor que ele escolher.

## Em uma linha
Gastar **no máximo R$ 175** (R$ 25 por dia por 7 dias) para saber se o TikTok traz **pessoas com carrinho a até R$ 12 cada** e **pelo menos 1 venda**, a mesma régua da Meta. Se não bater, para e não volta.

## Antes de ligar (pré-requisitos)
1. Conta TikTok Business da LENTO criada e vinculada ao Ads Manager (`README.md`, passos 1 e 3).
2. **Pixel no ar:** `NEXT_PUBLIC_TIKTOK_PIXEL_ID` na Vercel + deploy, e `ViewContent` e `AddToCart` aparecendo em "Testar eventos". Sem pixel, não há como medir carrinho no TikTok.
3. Cartão e dados de cobrança do dono no Ads Manager (só ele coloca).
4. **Atenção ao `gestao/CRESCIMENTO.md`:** lá está escrito que não se aumenta verba de aquisição fria enquanto os 3 portões não passarem, e o teto aprovado hoje é de R$ 100 (só público quente, na Meta). Este teste é verba fria num canal novo. Então ele precisa de uma decisão explícita do dono: **ou é dinheiro à parte do teto, ou espera os portões**. O gerente não decide sozinho.
5. **Prazo da promoção:** os textos abaixo citam a promoção, que acaba em 31/12. Se o teste começar depois de 24/12, use a versão "sem promoção" do texto a partir de 01/01 (abaixo).

## Objetivo da campanha
- **Recomendado: Conversões no site**, otimizando para **Adicionar ao carrinho** (`AddToCart`), com o pixel.
  - Por que carrinho e não compra: com poucas vendas por semana, o TikTok não junta compras suficientes para aprender. Carrinho dá sinal mais rápido, e a régua da Meta também é por carrinho.
- **Plano B, só se o pixel ainda não estiver no ar:** objetivo **Tráfego** (visualização da página de destino) por no máximo 3 dias e R$ 75, só para ver custo por visita. Medir carrinho e venda pelos números da loja (`utm_source=tiktok`). Assim que o pixel funcionar, trocar para Conversões.

## Estrutura
- **1 campanha:** `LENTO | TT | Teste 01 | Carrinho`. Orçamento no **conjunto de anúncios**, não na campanha. Sem "otimização de orçamento da campanha".
- **1 conjunto de anúncios:**
  - **Posicionamento:** **só TikTok** (desmarcar Pangle, Global App Bundle e "posicionamento automático").
  - **Local:** Brasil. **Idioma:** português.
  - **Idade:** 25 a 44 anos. Na Meta, todos os carrinhos vieram de 25 a 54 anos (amostra pequena, é só indício). No TikTok, 45+ é pouco público; 18 a 24 gastou sem carrinho na Meta.
  - **Gênero:** todos (agora há baby look e moletons; a amostra da Meta é pequena demais para excluir mulheres).
  - **Interesses:** nenhum (público aberto). Com R$ 25 por dia, recortar demais deixa o anúncio sem entrega. Se o dono preferir recortar: "Vestuário e acessórios" e "Moda masculina/streetwear".
  - **Excluir:** quem já comprou (quando houver público da loja no TikTok, mais tarde).
  - **Lance:** "Custo mais baixo" (maximizar entrega). Sem lance manual no 1º teste.
  - **Agendamento:** 7 dias seguidos, rodando o dia todo.
  - **Orçamento:** **R$ 25 por dia** (proposta; faixa aceitável R$ 20 a R$ 30). Se o Ads Manager exigir um mínimo maior que R$ 30 por dia, **parar e perguntar ao dono** antes de seguir.
- **2 anúncios** (os 2 no mesmo conjunto; o TikTok divide a verba sozinho).

## Criativos (vídeos 9:16 prontos, `design/tiktok/videos/`)

| | Vídeo | Por que este |
| --- | --- | --- |
| **A** | `tt-v7a-ilikeit-sem-som.mp4` (17 s, 12 estampas no ritmo) | variedade de estampas; já foi o vídeo de abertura do Instagram |
| **B** | `tt-v4-seis-estampas-sem-som.mp4` (15 s, 6 estampas, sem o ®) | mostra cada estampa com o nome da peça, mais "vitrine" |

- **Som:** escolher no próprio Ads Manager um som da **Biblioteca de músicas comerciais** (aba de músicas do criador de anúncios). Não usar música de fora. (Os arquivos `-com-musica-magnific` são para o perfil; para anúncio, só som da biblioteca.)
- **Alternativa melhor, se até lá algum post do calendário tiver bom resultado:** usar o próprio post como anúncio ("Spark Ads", com o código de autorização do post). O anúncio herda curtidas e comentários reais. Escolher pelo critério: mais cliques no perfil e mais visitas na loja, não só visualização.
- **Nome que aparece:** LENTO (perfil vinculado). Foto: a do perfil.

## Link de destino (com UTM)
- A: `https://lentoclub.com.br/produtos?utm_source=tiktok&utm_medium=paid&utm_campaign=tt-teste-01&utm_content=a-v7a`
- B: `https://lentoclub.com.br/produtos?utm_source=tiktok&utm_medium=paid&utm_campaign=tt-teste-01&utm_content=b-v4`
- A loja também reconhece visita com `ttclid` (clique do TikTok) como origem TikTok, mesmo se a UTM se perder.

## Texto do anúncio (limite de 100 caracteres; conferido: sem palavras proibidas)
Até 31/12 (com a promoção):
- **A:** `Estampa nas costas, sem pressa. Até 31/12: 2 peças 15%, 3 peças 20% + ecobag.`
- **B:** `Camiseta e moletom com estampa nas costas. Quanto mais peças, mais desconto até 31/12.`

A partir de 01/01 (sem promoção, sem porcentagem):
- **A:** `Estampa nas costas, sem pressa. Camisetas e moletons da LENTO.`
- **B:** `Fundado num domingo às 15h. Camiseta oversized com estampa nas costas.`

- **Botão:** "Comprar agora".
- **Não usar:** preço riscado, "últimas unidades", avaliação, prazo de Natal, troca, ® e as palavras proibidas do `README.md`.

## Como medir (todo dia, 5 minutos)
- **No Ads Manager:** gasto, cliques, custo por clique, `AddToCart` (eventos) e compras.
- **Na loja (o que vale):** pessoas com carrinho e pedidos pagos com `utm_source=tiktok` no funil (`[funil]` do log da Vercel ou o painel `/admin/crescimento`).
- **Cuidado com unidade:** o pixel conta toques; a loja conta pessoas. Para o critério de parada, usar **pessoas** (loja). Custo por pessoa com carrinho = gasto ÷ pessoas com carrinho vindas do TikTok.

## Critério de parada (igual ao da Meta)
- **Dia 3 (ou ao chegar a R$ 75 gastos):** se o custo por pessoa com carrinho passar de **R$ 12**, **pausar a campanha**. Se não houver nenhum carrinho até R$ 40 gastos, pausar antes.
- **Dia 7 (até R$ 175):** só continua se tiver **custo por pessoa com carrinho de até R$ 12 E pelo menos 1 venda paga** vinda do TikTok. Senão, desliga e registra o resultado.
- **Se passar:** não sobe a verba sozinho. Leva ao dono com os números (gasto, carrinhos, vendas, custo por carrinho, margem do pedido) e propõe o próximo degrau (+50% por 7 dias, como em `CRESCIMENTO.md`).
- **Sempre:** trava de gasto. Coloque também um **limite de gasto da conta** no Ads Manager (Pagamentos → limite da conta) de **R$ 175**, para o TikTok nunca passar disso, mesmo se alguém esquecer de pausar.

## Por que esses números
- Margem de contribuição de um pedido de 1 peça: cerca de R$ 45 a R$ 60 (`CRESCIMENTO.md`). Com R$ 12 por pessoa com carrinho, o anúncio empata se cerca de 1 em cada 4 ou 5 carrinhos virar pedido. Acima de R$ 12, precisaria de uma conversão que a loja ainda não mostrou.
- Uma venda é o mínimo para saber que o caminho TikTok → loja → Pix funciona. Com 7 dias e R$ 175, ainda é **indício**, não conclusão.

## Para o dono decidir (uma resposta só)
1. Aprova o teste com **R$ 25 por dia por 7 dias (máximo R$ 175)**, separado do teto de R$ 100 da Meta? (Sim / outro valor / esperar os portões)
2. Objetivo **Conversões (carrinho) com pixel** ou **Tráfego primeiro**?
3. Data de início (o ideal é começar até 24/12 para pegar a promoção; depois de 31/12 os textos trocam).
