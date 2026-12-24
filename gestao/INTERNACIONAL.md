# LENTO fora do Brasil: estratégia (memória da conversa de 24/12/2026; só pensamento, nada muda na loja)

Fonte da decisão: dono, 24/12/2026. Leia primeiro a seção "Decisão do dono". Números de preço, CPM e imposto vêm de blogs e páginas comerciais: reconfirmar antes de agir.

## Decisão do dono (24/12/2026)
**O internacional fica parado até o Brasil bater R$ 10 mil de venda em 2027.** Antes desse portão não há gasto, amostra nem anúncio lá fora. Só preparação sem custo: CNPJ, perguntas ao contador, busca e registro de marca (que também protege o Brasil) e acompanhar o número no painel (bloco "Resultado e ponto de equilíbrio"). Ao bater o portão, a rota é a da seção 11 (Portugal primeiro, Fase 0 com teto de R$ 900). **Definição do portão (dono, 24/12):** R$ 10 mil de faturamento **em um único mês**, e o mês fecha **com sobra positiva** depois de produção, frete, taxas e anúncio.

## O que será feito agora (só registro e acompanhamento, nada na loja nem gasto)
1. Registrar a decisão e a definição do portão em `gestao/STATUS.md`, `gestao/PLANO.md` e na fila de `gestao/CRESCIMENTO.md` (reutiliza as seções 1 a 11 abaixo como roteiro de quando o portão abrir).
2. Incluir no ciclo diário das 08:40 uma linha de acompanhamento: faturamento do mês, sobra do mês e quanto falta para o portão (fonte: bloco "Resultado e ponto de equilíbrio" do painel, `src/lib/breakeven.ts`, e os pedidos pagos).
3. Preparação sem custo, a cargo do dono e do contador: CNPJ, 6 perguntas da seção 5, busca e registro de marca (INPI). Nada de internacional é gasto, comprado ou anunciado antes do portão.

## Context
O dono quer vender a LENTO em outros países com print on demand (POD) feito perto do cliente, com a mesma facilidade da YouDraw no Brasil (da criação ao rastreio, tudo por API). Não sabe: qual mercado primeiro, quem produz e entrega, e como separar site e painel do Brasil. Restrições: pouco caixa, ainda sem CNPJ, é sócio de uma holding e já chamou o contador. Norte da marca: vender com margem saudável e CAC sustentável.

## Recomendação em uma frase
**Diáspora primeiro, em português, validando antes de construir.** Portugal é o laboratório (público barato de alcançar, mesma língua, UE), os EUA são a escala (maior diáspora, maior margem por pedido). O produtor é a **Printful pela API** (Gelato como reserva), a loja internacional é uma **segunda implantação da mesma base de código**, e o contador define empresa e impostos **antes da primeira venda**.

## O que a pesquisa mostrou (dez/2026)
- **Diáspora:** o Itamaraty estima 5,29 milhões de brasileiros fora (relatório 2025): EUA 2,07 milhões, Portugal 628 mil (em 2023 eram 350 a 400 mil residentes legais). O censo americano conta bem menos (cerca de 725 mil nascidos no Brasil). São estimativas.
- **Custo de anúncio (CPM Meta, faixas de blogs, divergem):** EUA US$ 16 a 25, Reino Unido US$ 10 a 12, Alemanha US$ 9 a 10, Portugal US$ 4,5 a 8, México US$ 2 a 5. Portugal custa 3 a 4 vezes menos que os EUA para testar.
- **Portugal:** cerca de 76% dos internautas compram online; MB WAY é o meio de pagamento mais usado (cerca de 45% das compras online), depois Multibanco; cartão e PayPal também.
- **Produtores:** Printful tem 7 centros próprios (Riga e Barcelona na Europa, Reino Unido, EUA, Canadá, México) e parceiros no Brasil, Japão e Austrália; o API v2 aceita pedido com arte por URL e posição (sem criar "produto"), cria em rascunho (não cobra, não produz) e confirma por outro endpoint, tem cotação de frete e webhooks. Gelato anuncia produção local em 32 países (130 a 250 parceiros, conforme a página), API REST com sandbox e webhooks. Printify é um mercado de provedores terceiros (mais barato, qualidade varia).
- **Custo lá fora é bem maior que na YouDraw:** exemplo da Printful, camiseta pesada Comfort Colors 1717 com 1 estampa: US$ 15,60 (EUA) e € 18,09 (Holanda), frete a partir de US$ 4,95 / € 4,29; costas e estampa extra cobram à parte. Aqui a Classic custa R$ 30,63 com frente e costas.
- **Impostos:** mercadoria já estocada ou produzida na UE não entra no IOSS (só vale para envio de fora da UE até € 150), então vender de um produtor na UE costuma exigir registro de IVA no país de produção e/ou OSS; no Reino Unido, vendedor estrangeiro com mercadoria no país não tem limite de isenção. Nos EUA o risco é o "nexo" de imposto sobre vendas por estado (cerca de US$ 100 mil ou 200 transações na maioria dos estados) e o que a Printful registra por conta própria.
- **Calendário que ajuda:** Carnaval 2027 de 6 a 10/02; Copa do Mundo Feminina no Brasil de 24/06 a 25/07/2027 (tema para a diáspora).

## 1. Qual mercado
| Mercado | Por que sim | Por que não | Papel |
|---|---|---|---|
| **Portugal** | mesma língua e cultura, CPM baixo, MB WAY, UE (produção em Barcelona/Riga), diáspora grande | IVA 23% (cabe no preço, mas pede registro), renda menor, lei de consumo da UE (14 dias de arrependimento, GPSR, cookies/LGPD europeia) | **laboratório e 1º lançamento** |
| **EUA em português** (Flórida, Massachusetts, NJ) | maior diáspora e poder de compra, sem IVA, margem por pedido maior, produção local na Printful | CPM 3 a 4 vezes maior, devoluções e disputas de cartão, imposto estadual | **escala, 2º passo** |
| Reino Unido | produção local, inglês | IVA desde a 1ª venda, CPM médio | depois |
| México e Latam | CPM muito baixo, mercado online crescendo | espanhol, a marca "brasilidade" pesa menos, pagamento local (OXXO, Mercado Pago) | fase 3 |
| Alemanha, França, Espanha | tamanho | sem vínculo cultural, tradução, concorrência | só depois de PT funcionar |
| Japão | cultura de streetwear, comunidade brasileira | idioma e logística | descartado em 2027 |

Plano B: se o contador disser que o IVA da UE trava, **EUA primeiro** (sem IVA, risco fiscal menor no início).

## 2. Quem produz e entrega
- **Printful (principal):** API v2 mais redonda, rascunho e confirmação, cotação de frete, webhooks, roteia sozinha para o centro mais perto do destino (Barcelona/Riga para a UE, EUA/México para os EUA), qualidade previsível. É a mais cara. Dá para testar a integração toda em rascunho, sem cobrança.
- **Gelato (reserva e comparação de preço):** rede local em 32 países, API e sandbox, geralmente mais barata; qualidade depende do parceiro de cada país.
- **Printify:** só se o custo for decisivo; escolhe-se o provedor por produto.
- **Padrão de integração:** igual ao da YouDraw (pago, envia ao produtor, status e rastreio por webhook ou consulta, e-mails). A diferença: aqui a arte vai no pedido (URL pública + posição), então cada variação da loja precisa de um mapa para o item do produtor e a posição da estampa (peito a 13 cm do centro etc.).
- **Atenção ao produto:** a camiseta de lá não é a de cá (tecido, caimento, gola). Antes de vender, comprar 2 amostras (1 UE, 1 EUA), fotografar e decidir qual base representa a marca. "Troca de tamanho grátis" não se sustenta lá fora (reimpressão mais frete de ida e volta): trocar por tabela de medidas boa e política de defeito.

## 3. Site e painel sem confundir com o Brasil
- **Duas implantações, uma base de código:** `lentoclub.com.br` fica como está (é o caixa) e a loja internacional é outra implantação (projeto e banco próprios, domínio próprio, admin próprio). O Brasil não corre risco quando eu mexer na internacional. A internacional é multimoeda (EUR, depois USD, GBP) e escolhe preço, frete, pagamento e produtor pelo país do cliente. Um arquivo de configuração por mercado define idioma, moeda, preço com ou sem imposto, produtor, meios de pagamento, páginas legais e promoções.
- **Painel sem mistura:** faixa colorida fixa no topo com o nome da loja e a moeda (ex.: "LOJA INTERNACIONAL · EUR"), moeda sempre com a sigla, nenhuma soma entre moedas, cada loja com as próprias despesas e o bloco "Resultado e ponto de equilíbrio" (já existe em `src/lib/breakeven.ts`). Depois, uma página "Visão global" só de leitura que junta os resumos de cada loja com câmbio gravado.
- **O que muda no código (padrão, não lista de arquivos):**
  - Produtor: criar uma interface `FulfillmentProvider` (cotar frete, criar pedido, sincronizar, cancelar, verificar webhook) e fazer o que hoje está em `src/lib/youdraw.ts`, `src/lib/fulfillment.ts` e `src/lib/shipping.ts` virar um adaptador; novos `printful.ts` e (depois) `gelato.ts`. As variações trocam `yd_sku` por uma tabela de mapeamento por produtor.
  - Pagamento: interface de pagamento com InfinitePay (Brasil) e Stripe (cartão, Apple/Google Pay, MB WAY, Klarna) fora; checagem do webhook e `confirmInfinitePayPayment` generalizados.
  - Dinheiro e endereço: `formatBRL`/`format.ts`, `schema.ts` (pedido com CPF, CEP, bairro) e `shipping.ts` passam a ter moeda, país e endereço genérico; CPF e CEP só no Brasil.
  - Idioma: textos hoje fixos em português (45 arquivos usam BRL ou pt-BR) vão para um catálogo de mensagens: PT-BR primeiro (a voz brasileira é o diferencial para a diáspora), inglês depois; e-mails (`email-templates.ts`) e feeds (`meta-feed.ts`, `feed-tsv.ts`) por mercado.
  - Promoções: `src/lib/promo.ts` é do Brasil (Pix, fases); a internacional ganha o próprio conjunto de regras.
  - Dados: `src/data/catalog-sync.json` e `scripts/migrate.mjs` já importam catálogo no deploy; a internacional importa o mesmo catálogo com preço e mapa de produtor próprios.
  - UE: banner de consentimento (a Meta e o TikTok pixel só disparam depois do aceite), política de privacidade, 14 dias de arrependimento, etiqueta e responsável GPSR.
- **Tamanho do trabalho:** abstração de produtor + adaptador Printful, médio; Stripe e multimoeda, médio; tradução e textos legais, médio; consentimento da UE, pequeno. Fazer só depois do sinal de demanda.

## 4. Conta de padaria: economia por pedido (premissas a confirmar)
Câmbio de referência: US$ 1 = R$ 5,79 (fatura do cartão de 01/12); euro estimado em R$ 6,6.
- **Portugal, 1 camiseta a € 49 (IVA 23% incluído):** receita líquida de IVA € 39,8 (R$ 263); custo entregue € 22 a 28 (R$ 145 a 185); taxa de pagamento cerca de € 1,8. Sobra cerca de **R$ 70 a 100**, igual à do Brasil (R$ 70). CAC tolerável = essa sobra.
- **EUA, 1 camiseta a US$ 55:** sem IVA; custo entregue US$ 25 a 30 (R$ 145 a 175); taxa cerca de US$ 1,9. Sobra cerca de **R$ 130 a 160**, mas o anúncio é 3 a 4 vezes mais caro.
- **Consequência:** pelas contas do Brasil (compra por anúncio custando R$ 264 contra R$ 70 de sobra), anúncio frio fora também não fecha. A entrada tem de ser puxada por comunidade, conteúdo e pacotes de 2 peças (progressivo), com anúncio só quando o custo por compra for menor que a sobra.

## 5. Empresa e impostos: perguntas para o contador (e para um advogado)
1. **Que empresa vende?** MEI não serve (teto e atividade); ME no Simples? A holding detém a marca e licencia para a operadora? Faz sentido uma entidade no exterior (EUA, UE, UK) ou não? Quais obrigações de declarar bens e lucros no exterior?
2. **Venda de mercadoria que nunca passa pelo Brasil:** como o fisco classifica essa receita? Entra como exportação? Qual tributo e qual IOF sobre o dinheiro que volta do exterior?
3. **Como receber:** Stripe (Brasil), PayPal ou conta global; precisa de CNPJ para abrir? Liquidação em BRL ou na moeda?
4. **IVA da UE:** registro no país do produtor, uso do OSS, ou intermediário; vale esperar volume? **Reino Unido:** sem limite de isenção para estrangeiro. **EUA:** nexo e o que a Printful cobra/remete.
5. **Lei de consumo:** 14 dias de arrependimento na UE e UK (POD "genérico" não é personalizado), GPSR (representante na UE), etiqueta têxtil, privacidade e cookies.
6. **Marca:** registro no INPI e **busca de anterioridade** de "LENTO" na UE (EUIPO) e nos EUA (USPTO) antes de gastar com anúncio lá fora (a palavra é comum e pode estar tomada em vestuário).
Regra: nenhuma venda real fora antes das respostas 1 a 3.

## 6. Caminhos que não estavam na lista (ordenados por caixa necessário)
1. **Marketplaces de POD (Amazon Merch, Etsy, Redbubble etc.):** quase zero de caixa, validam estampas, o marketplace cuida de imposto e envio; contra: royalty baixo, sem dono do cliente, convite/elegibilidade do vendedor brasileiro a verificar.
2. **Lista de espera por anúncio de formulário da Meta** (sem mexer na loja): R$ 150 a 300 em Portugal mede interesse real (custo por cadastro, qual estampa) antes de qualquer código.
3. **Parcerias com comunidades:** blocos de Carnaval, restaurantes, academias de jiu-jítsu e capoeira, associações de estudantes brasileiros. Produto sob medida com código de comissão.
4. **Micro-criadores brasileiros no exterior** (permuta: peça por post).
5. **Atalho Shopify + app Printful/Gelato** para a loja de fora: sobe rápido, mas Managed Markets exige empresa nos EUA, Canadá ou Reino Unido, Shopify Payments não existe no Brasil, custa mensalidade e duplica o ferramental (anúncios, e-mails, promoções) que já temos. Não recomendo.
6. **Conteúdo:** a jornada do dono expandindo a marca é assunto do canal do YouTube.

## 7. Roteiro e portões (jan a jul de 2027)
- **Antes de tudo (jan, caixa ≈ 0):** CNPJ e estrutura com o contador; busca de marca; contas na Printful e Stripe (quando o contador liberar); mapa de estampas campeãs para teste.
- **Fase 0, validação (jan a fev, R$ 150 a 300 de anúncio + 2 amostras):** formulário de lista de espera em Portugal e post de Carnaval para a diáspora; 2 amostras (UE e EUA) para fotografar. **Portão:** custo por cadastro e quais estampas puxam. Se o custo por cadastro for alto demais ou o interesse for fraco, parar com gasto menor que R$ 600 no total.
- **Fase 1, piloto manual (mar):** poucas vendas reais, pedido colocado na Printful pelo painel dela, pagamento por link do Stripe, só depois do OK do contador. **Portão:** conversão e margem real por pedido.
- **Fase 2, construção (abr a mai):** só com sinal. Provedor Printful por API, Stripe, multimoeda, textos, consentimento. Lançar a loja internacional em Portugal.
- **Fase 3 (jun a jul):** Copa do Mundo Feminina (24/06 a 25/07) para diáspora em PT e EUA; EUA em português; depois inglês, UK e México.
- **Prioridade na ordem:** Brasil continua pagando a conta. Nada disso gasta caixa do Brasil nem de anúncio do Brasil.

## 8. O que eu não faria
- Abrir vários países ao mesmo tempo, traduzir tudo, ou migrar a loja para a Shopify agora.
- Anunciar nos EUA em inglês com R$ 300 (não dá amostra estatística).
- Vender fora antes de saber quem é o vendedor legal e como recolher IVA/imposto.
- Prometer "troca grátis" ou prazos curtos que a Printful não cumpre.

## 9. Prós x contras de vender fora (cruzados)
| Tema | A favor | Contra | Saldo |
|---|---|---|---|
| Mercado | 5,29 milhões de brasileiros fora; "brasilidade" é nicho com história | público espalhado, marca desconhecida | positivo, mas só com comunidade e conteúdo |
| Margem | preço lá fora é maior; EUA sobra R$ 130 a 160 por pedido, PT R$ 70 a 100 | produzir custa 3 a 5 vezes mais que na YouDraw; só fecha com preço premium e pacote de 2 peças | neutro: empata com o Brasil se o preço for € 49 a 55 |
| Anúncio | Portugal CPM US$ 4,5 a 8 | EUA US$ 16 a 25; nem o Brasil provou CAC | neutro a negativo até haver tração |
| Entrega | produção local; a Printful anuncia 5 a 20 dias úteis para a Europa e um blog fala em 7 a 13 dias úteis até o cliente (parecido com os 10 a 15 da YouDraw, não "em dias") | devolução e troca ficam caras | neutro a levemente positivo; só ganha de verdade com fábrica no próprio país |
| Operação | POD é automatizável por API, sem estoque | IVA/UE, GPSR, 14 dias de arrependimento, nexo nos EUA, cookies; sem CNPJ hoje | negativo até o contador responder |
| Caixa | teste barato (R$ 150 a 600) | amostras, Vercel Pro, contador, tempo de desenvolvimento e uso da IA | neutro se o teto for respeitado |
| Marca | nicho com narrativa e conteúdo para o canal | "LENTO" é palavra comum e sem registro no INPI | risco controlável com busca de marca |
| Foco | diversifica país e moeda | dispersa antes de provar o Brasil (3 vendas em 23 dias) | negativo se virar prioridade |
**Veredito:** vale tentar em escala mínima, com portões e teto, como aposta de 2027. Não vale como prioridade principal enquanto o Brasil não converte.

## 10. Hábitos de compra e pagamento por país (dados de fornecedores de pagamento; reconfirmar)
| País | Como pagam | Cultura de compra | O que a loja precisa |
|---|---|---|---|
| **Portugal** | MB WAY (cerca de 45% das compras online; passou o Multibanco em 2024), Multibanco (20 a 25%), cartão, PayPal | 76% dos internautas compram online; preço com IVA incluído; pede fatura com NIF (confirmar); PT-PT difere do PT-BR | MB WAY, Multibanco e cartão; entrega rápida com rastreio |
| **EUA** | carteiras digitais cerca de 40% (Apple Pay, Google Pay, PayPal), crédito 32%, débito 16%, BNPL 6%; Apple Pay elevou conversão em 22% num teste da Stripe | espera frete grátis (56% a partir de US$ 25 a 49; 42% abandonam por taxa surpresa) e devolução grátis (75% dos que olham a política); devolução de roupa alta (cerca de 31% dos pedidos, blog ECDB); preço sem imposto, imposto somado no checkout | Apple/Google Pay, PayPal, frete embutido, política de devolução clara |
| **Reino Unido** | carteiras cerca de 40%, crédito 23%, débito 22%, BNPL 8% (Klarna, Clearpay); PayPal usado por mais da metade dos adultos online | preço com IVA 20% incluído; devolução garantida por lei | cartão, PayPal, Apple Pay, Klarna |
| **Alemanha** | PayPal é o líder (cerca de 28% em 2023), compra na fatura (pagar depois) e Klarna (BNPL cerca de 18%), débito SEPA | devolve muito (54% dos compradores devolveram algo; roupa cerca de 24% dos pedidos, e um varejista cita até 70% em moda feminina); privacidade levada a sério | PayPal e fatura/Klarna; política de devolução e privacidade impecáveis |
| **França** | cartão bancário é a norma (92% dos pesquisados), pagamento em 3 ou 4 vezes ganha espaço | usa em média 4,6 meios de pagamento; insatisfação alta com devolução | cartão, parcelado em 3x, PayPal |
| **Espanha** | cartão 48% (Stripe), Bizum crescendo (289 mil compras por dia no e-commerce, +82%), PayPal | dinheiro ainda comum no dia a dia | cartão, Bizum, PayPal |
| **México** | cartão (32 a 56% conforme a fonte), carteiras cerca de 26%, débito 23%, OXXO (dinheiro na loja) 6 a 9%; cerca de 42% sem conta bancária | parcelamento sem juros no crédito (como no Brasil), muito Mercado Pago | cartão com parcelas, OXXO, SPEI, Mercado Pago; espanhol |
**Brasil como contraste:** Pix com 10% e parcelamento em 6x são hábitos brasileiros. Fora deles, o equivalente é Apple/Google Pay em 1 toque (EUA, UK, Alemanha), MB WAY (Portugal) e Bizum (Espanha). "Parcelar" só pesa no México (e um pouco na França).
**Em todo lugar:** celular é a maior parte do e-commerce (57% no mundo em 2024), tamanho em polegadas ou S a XXL em vez de P a G2, e Black Friday e Natal são picos (entregar antes do Natal vira argumento). Alemanha, França e EUA devolvem muito: o POD não aceita devolução sem defeito, então a política precisa ser decidida antes.

## 11. Portugal primeiro: passo a passo (escolhido pelo dono em 24/12)
**Achados novos que mudam o desenho:**
- **IVA e representante fiscal:** empresa de fora da UE que vende mercadoria guardada ou produzida em Portugal precisa se registrar no IVA e, segundo fornecedores de conformidade, **nomear um representante fiscal obrigatório**; o OSS provavelmente não cobre esse caso (venda doméstica, não à distância entre países). Se a Printful produz na Letônia ou Espanha, o registro tende a ser no país de onde sai o produto. A confirmar com especialista.
- **MB WAY na Stripe:** a lista de países da Stripe que aceitam MB WAY **não inclui contas do Brasil**. Conta brasileira da Stripe aceitaria cartão, Apple/Google Pay e PayPal, mas não MB WAY (45% das compras online em Portugal) nem, provavelmente, Multibanco. Uma empresa na UE resolve IVA, MB WAY e GPSR de uma vez.
- **Prazo:** Printful Europa 5 a 20 dias úteis (blog: 7 a 13 até o cliente); frete intra-UE de camiseta cerca de € 4,79 + € 1,45 por peça extra (blog, confirmar no painel). Não é uma vantagem grande sobre a YouDraw.
- **Anúncio para brasileiros em Portugal:** não achei opção confirmada de "expatriados brasileiros" e a Meta limita segmentação por origem; o caminho prático é país Portugal + idioma português (Brasil) + interesses + público semelhante a quem já deixou cadastro. Copy em PT-BR para a diáspora (PT-PT para o português nativo é decisão posterior).
- **Marca:** a busca que fiz não achou "LENTO" em classe 25 na UE/EUA, mas não consultou o TMview nem o USPTO. Falta busca direta (fonética e grafias parecidas) e parecer de advogado.

**Fase 0 (jan a fev de 2027), na ordem e com portões. Gasto separado do teto de R$ 100 do Brasil e só com o "pode" do dono:**
1. **Estrutura (contador/advogado, custo variável):** decidir entre (a) empresa na UE (Portugal Lda ou residência digital) para vender com IVA, MB WAY e GPSR; (b) empresa brasileira com representante fiscal, tende a ser cara para pouco volume; (c) marketplaces onde o marketplace recolhe o IVA do vendedor de fora (validar estampas antes). Regra: sem a resposta, **não há venda real em Portugal**, só lista de espera.
2. **Marca:** busca no TMview (UE) e USPTO e consulta ao INPI; decidir registro antes de anunciar lá.
3. **Lista de espera (R$ 300 ≈ € 45, 7 a 10 dias):** anúncio de formulário da Meta (Instant Form) para Portugal, idioma PT-BR, criativos que já existem com texto na voz da marca; o formulário pergunta e-mail e qual estampa (e o tamanho). Sinal bom: custo por cadastro até cerca de € 3 e preferência clara por 1 ou 2 estampas. Com esse orçamento saem poucas dezenas de cadastros, então é sinal de direção, não prova. Mal sinal: parar aqui (R$ 300 gastos).
4. **Amostras (só se o sinal for bom; cerca de R$ 400 a 600):** 1 pedido Printful para Portugal e 1 Gelato de comparação, com a estampa campeã (peito a 13 cm, costas). Avaliar tecido, caimento, nitidez, tamanho real e prazo real. Pedido em rascunho antes, para ver cotação e posição sem cobrança.
5. **Preço e margem com cotação real:** tabela com custo entregue, IVA, taxas; metas: sobra de pelo menos R$ 70 por pedido de 1 peça ou R$ 120 por pedido de 2.
6. **Tom para a diáspora:** capsula "Carnaval 2027" (6 a 10/02) como gancho de conteúdo e lista de espera; depois Copa Feminina (24/06 a 25/07).
**Teto da Fase 0:** R$ 900 (R$ 300 de anúncio + até R$ 600 de amostras), liberados em etapas. Fase 1 (piloto manual) só com a estrutura da etapa 1 definida.

## Verificação (como saber que o plano está certo, sem mexer na loja)
- Cotar o custo de verdade: no simulador da Printful (e Gelato), mesma estampa, front+back, destino Portugal e EUA, e preencher a tabela da seção 4.
- Testar a API em **rascunho** (não cobra nem produz) para mapear posição da estampa, cotação e webhooks.
- Conferir com o contador as 6 perguntas da seção 5 e registrar as respostas em `gestao/`.
- Cada fase tem seu portão numérico; só o dono libera gasto (regra do projeto).

## Fontes principais
Itamaraty/Correio Braziliense (diáspora), Lebesgue e Statista (CPM), Marktest/eco.sapo.pt (MB WAY), Printful (centros de produção e API v2: developers.printful.com/docs/v2-beta), Gelato (gelato.com/features), Printify, gov.uk (IVA para vendedor estrangeiro), Stripe (IOSS e IOF), Shopify (requisitos do Managed Markets), Printful e Printify (imposto sobre vendas dos EUA e GPSR), InfoMoney (Carnaval 2027), CBF/FIFA (Copa Feminina 2027). Números de preço e CPM são de blogs e páginas comerciais: reconfirmar nos simuladores e no Gerenciador de Anúncios.
