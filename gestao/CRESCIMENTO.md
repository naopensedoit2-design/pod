# Crescimento da LENTO: vendas como norte

Atualizado em 14/12/2026, depois da auditoria (`auditoria-jornada-14-12.md`). Quem lê: o gerente (chat), a rotina diária e qualquer especialista.

## A regra

O objetivo é **vender mais, com margem saudável e custo de aquisição sustentável**. Seguidor, curtida, alcance e volume de conteúdo só valem como meio. Conteúdo é canal de aquisição e de confiança, e se mede pela visita, pelo carrinho e pelo pedido que gera.

A pergunta que decide tudo: **o que podemos fazer agora, com os recursos disponíveis, para gerar mais vendas?**

## Indicadores (como calcular)

- **Receita:** soma dos pedidos pagos, sem frete.
- **Ticket médio:** receita ÷ pedidos pagos.
- **Margem de contribuição (MC) por pedido:** receita do pedido − custo de produção − imposto (4%) − taxa de pagamento (Pix 1%, cartão ~6%) − frete pago pela loja.
  - Estimativa de hoje (`PRECOS-MARGENS.md`, Pix 10%, frete grátis ~R$ 12 a 15): **R$ 45 a 60 em pedido de 1 peça e R$ 65 a 100 em pedido de 2 peças**. Confirmar com as taxas reais da InfinitePay.
- **Conversão:** pedidos pagos ÷ visitas. Acompanhar por etapa: visita → carrinho → checkout aberto → pedido enviado → pago.
- **Unidade importa:** o pixel da Meta conta *toques* (cada toque em Comprar é um evento) e o banco da loja conta *pessoas* (sessões). Nunca dividir um pelo outro. Para taxa de conversão, usar sempre pessoas.
- **CAC:** gasto em anúncio ÷ clientes novos pagos. "Misto" conta todo cliente novo; "pago" conta só os atribuídos ao anúncio.
- **ROI:** (MC atribuída − gasto) ÷ gasto. Decide-se pela MC, nunca pela receita.
- **Equilíbrio:** o CAC máximo é a MC por pedido. Se cada pessoa com carrinho custa R$ X, o anúncio empata quando X ÷ MC dos carrinhos viram pedido pago.

## Base de 14/12/2026

| Indicador | Valor | Nota |
| --- | --- | --- |
| Gasto em anúncios da LENTO | R$ 198,73 | prospecção 172,49 · remarketing 15,08 · catálogo 0,12 · quente 11,04. As campanhas ECL e Luminar, da mesma conta, são de outros negócios e não entram |
| Gasto desde 11/12 (teto R$ 100) | R$ 27,75 | sobram R$ 72,25 |
| Prospecção, a única com carrinhos | 7.310 impressões → 182 cliques no link (2,5%) → 138 visitas → 20 toques em Comprar (≈ 11 a 12 pessoas) → 0 compras | R$ 0,95 por clique · R$ 1,25 por visita · R$ 8,62 por toque em Comprar · **≈ R$ 15 por pessoa com carrinho** (estimativa) |
| Carrinho por visita | 14,5% contando toques, ≈ 8% contando pessoas | bom (loja nova costuma ter 5 a 8%) |
| Funil da loja desde 05/12 (banco, pessoas) | ≈ 126 viram produto → 16 carrinhos → **7 abriram o checkout (44%)** → 1 enviou (provável teste interno) → **0 pagaram** | o rastreio do banco só existe desde 05/12 |
| Pedidos pagos | 2 (01/12 e 04/12), 1 peça cada, Pix, **nenhum vindo de anúncio**; nenhum desde 05/12 | log do build de 13/12 |
| CAC misto | R$ 99 (198,73 ÷ 2) | acima da MC de 1 peça |
| CAC pago | indefinido | 0 compras atribuídas a anúncio |
| Quem põe no carrinho (prospecção) | homens de 25 a 54 anos: **20 de 20 toques** | mulheres (R$ 56,74, 48 visitas), 18-24 (R$ 18,88) e 55+ (R$ 35,46): 0 carrinhos. Amostra pequena |

## Onde a jornada vaza

1. **Checkout aberto → botão de pagar: o maior vazamento.** 7 abriram o checkout e nenhum cliente de verdade tocou em pagar desde 05/12. Atritos, por impacto provável (`auditoria-jornada-14-12.md`):
   - formulário longo, com CPF antes de pagar (10 campos obrigatórios, 6 digitados, 3 a 4 telas de rolagem);
   - no iPhone, a letra de 15 px faz a tela dar zoom e o preenchimento automático falha;
   - a InfinitePay abre com o preço cheio (o do Pix só aparece depois de tocar em Pix) e pede cadastro com código;
   - a barra fixa de pagar esconde campos com o teclado aberto, e a página fica mais larga que a tela em celulares de 360 a 375 px.
   Velocidade não é o problema (carrega em 1 a 2 segundos em 4G lento).
2. **Carrinho → checkout: 44% (7 de 16).** Não é o gargalo. (Eu tinha informado 15%: a conta misturava pessoas com toques.)
3. **Medição.** Não há disparo duplo no código. A diferença entre o pixel (20) e o banco (12 pessoas) é cerca de 60% "toques × pessoas" e cerca de 40% origem perdida (quem chega só com o código `fbclid` fica "sem origem"). Também: a compra disparava 3 vezes no pixel, o tráfego de teste sujava o pixel e o funil do banco só existe desde 05/12. **Depois do Pacote 1 (14/12):** o banco passou a contar eventos e pessoas lado a lado; carrinho de anúncio = 18 eventos na loja contra 20 no pixel (diferença de 10%, dentro dos 25% do portão 1); falta confirmar a compra contada uma vez, o que só a compra de teste mostra.
4. **Confiança.** O rodapé mostra CPF pessoal, endereço e Gmail do dono, e não há avaliação real por produto.
5. **Pouco tráfego.** Cerca de 126 pessoas viram produto em 9 dias. Qualquer taxa tem margem de erro grande: decidir com cautela e acumular dados.

**Equilíbrio hoje:** com ≈ R$ 15 por pessoa com carrinho e MC de ~R$ 55, o anúncio frio só empata se **cerca de 27% dos carrinhos virarem pedido pago**. Em anúncio foram 0 de ≈ 12 pessoas. No orgânico, 1 a 2 de 8 (12 a 25%). Conclusão: anúncio frio não se paga hoje, e **fechar o checkout vem antes de qualquer verba nova**.

## Resultado por semana

Atualizar todo domingo. Pessoas = sessões da loja que vieram de anúncio (log `[funil-anuncio]`).

| Semana | Anúncio | Vendas (receita) | Abriu peça → carrinho → checkout → pedido → pago | Pessoa no carrinho | Custo por venda |
| --- | --- | --- | --- | --- | --- |
| 20 a 26/12 | R$ 168,12 | 1 (R$ 258,99) | cerca de 190 → 17 → 6 → 3 → 1 | R$ 9,89 | R$ 168,12 |

**20 a 26/12, o que os números dizem (1 venda: indício, não conclusão):**
- **O anúncio custou mais do que a venda deixou.** Os portões 2 e 3 seguem fechados; o 1 não foi medido nesta semana. A verba não sobe.
- **Onde trava:** 11 das 17 pessoas com carrinho não abriram o checkout, e 2 dos 3 pedidos não foram pagos (#1020 e #1022). O Pix dentro da loja (#20) ataca a segunda parte.
- **Vídeo × catálogo:** o V6 trouxe todos os checkouts, pedidos e a venda (109 → 14 → 6 → 3 → 1). O catálogo trouxe gente barata que só olha (81 → 3 → 0).
- **Campanhas (Meta, em toques):** Frio R$ 69,48, visita a R$ 0,48, 13 toques em Comprar, 3 checkouts, 1 compra. Duet R$ 63,57, visita a R$ 0,40, 17 toques, 2 checkouts, 0 compra. Conta nova, encerrada em 24/12: R$ 35,07, visita a R$ 1,03, 7 toques, 3 checkouts, 0 compra.

## Portões: quando aumentar a aquisição

Só se aumenta verba de aquisição quando os três passam. Antes disso, a verba fica no teto aprovado (R$ 100 desde 11/12; **em 24/12 o dono trocou por um teto semanal**, ver "Decisão do dono sobre o teto" abaixo), só em público quente.

1. **Medição confiável:** eventos do pixel e eventos do banco diferem no máximo 25% em 7 dias (na mesma unidade), a origem (UTM) acompanha a pessoa até o pedido, e as compras do pixel batem com os pedidos pagos.
2. **Jornada fechando:** em 14 dias, pelo menos 30 pessoas com carrinho, com 15% ou mais virando pedido pago (no mínimo 5 pedidos) e 35% ou mais dos checkouts abertos pagos.
3. **Conta fechando:** CAC pago (gasto ÷ pedidos novos atribuídos) de até 70% da MC por pedido nesses mesmos 14 dias.

Passando os três: subir a verba em degraus de +50% a cada 7 dias. Se o CAC passar de 100% da MC por 3 dias seguidos, voltar um degrau.

## Fila de ações

Prioridade = (impacto × confiança) ÷ (esforço + risco), cada nota de 1 a 5. Custo em R$ à parte: o que custa zero vem primeiro.

**Topo da fila em 27/12: a #20.** O checkout curto está no ar; o próximo passo é do dono: liberar o Mercado Pago no Claude (o gerente cria a aplicação) e pôr a chave na Vercel, para o Pix aparecer dentro da loja. Em segundo, a #16: o texto dos anúncios vence em 31/12.

| # | Ação | Quem | Custo | Impacto | Conf. | Esforço | Risco | Prior. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | ~~WhatsApp do progressivo para os 34 contatos quentes~~ | dono | R$ 0 | - | - | - | - | **descartado pelo dono em 14/12** |
| 2 | ~~Auditoria de medição (pixel × banco)~~ | `operador-loja` | R$ 0 | - | - | - | - | **feita em 14/12** |
| 3 | ~~Auditoria mobile do carrinho → checkout~~ | `operador-loja` | R$ 0 | - | - | - | - | **feita em 14/12** |
| 4 | **Pacote 1 (**no ar em 14/12**, commit `aacf4d8`, conferido ao vivo): 11 consertos pequenos num deploy só** (medição: origem pelo `fbclid`, cookie de reserva, evento e pessoa lado a lado, ignorar tráfego de teste, compra contada uma vez, `InitiateCheckout` ao abrir o checkout; checkout no celular: letra de 16 px e preenchimento automático, barra fixa e teclado, largura da página, plano B para o CEP, alvos de toque maiores) | `operador-loja` | R$ 0 | 5 | 3 | 2 | 1 | 5,0 |
| 5 | Foto vestindo e avaliação dos 2 compradores, publicadas na página (prova social real) | dono | R$ 0 | 3 | 3 | 1 | 1 | 4,5 |
| 6 | Remarketing quente (visitas, 25 a 54 anos), R$ 8/dia: manter e medir | gerente | R$ 8/dia | 3 | 3 | 1 | 1 | 4,5 |
| 7 | MEI (CNPJ) e e-mail da marca no rodapé (confiança e exigência legal) | dono | ~R$ 0 | 3 | 3 | 2 | 1 | 3,0 |
| 8 | Lista semanal de checkouts abandonados com telefone, para o dono chamar no WhatsApp | `operador-loja` | R$ 0 | 3 | 3 | 2 | 2 | 2,3 |
| 9 | Aumentar o ticket: sugestão da 2ª peça no carrinho (o progressivo e a barra já existem) | `operador-loja` | R$ 0 | 3 | 3 | 3 | 1 | 2,3 |
| 10 | Vitrines grátis Google Merchant e Pinterest (compradores com intenção) | dono + gerente | R$ 0 | 3 | 2 | 2 | 1 | 2,0 |
| 11 | Links separados de Pix e cartão, para o preço do Pix aparecer já na InfinitePay (depende de a InfinitePay permitir). O CPF fica no checkout (decisão do dono, 14/12) | `operador-loja` | R$ 0 | 4 | 3 | 4 | 3 | 1,7 |
| 12 | Conteúdo orgânico como canal: 3 posts por semana com o vídeo V7 e bastidores, sempre com link e UTM. Medir visita, carrinho e pedido, não curtida | dono | R$ 0 | 3 | 2 | 3 | 1 | 1,5 |
| 13 | Pop-up do clube: não abrir na 1ª visita à página do produto (tapa o botão Comprar). Entra no Pacote 2 (abre na lista de produtos e na saída; o e-mail continua sendo captado) | `operador-loja` | R$ 0 | 2 | 2 | 1 | 2 | 1,3 |
| 14 | **Robustez:** se o navegador recusar o acesso ao `localStorage` (modo privado, alguns navegadores internos), a loja inteira falha com "página não carregou" (achado do Pacote 1). Proteger o acesso e cair para a memória do navegador | `operador-loja` | R$ 0 | 3 | 2 | 1 | 1 | 3,0 |
| 15 | ~~A página que o anúncio abre mostra primeiro o que o vídeo mostrou~~ | gerente | R$ 0 | - | - | - | - | **no ar em 25/12, 17h10** (`93d89a7`); medir no E-04 |
| 16 | **Anúncios depois de 31/12:** os textos prometem o desconto "até 31/12"; decidir a oferta de janeiro e trocar, ou pausar na virada | dono + gerente | R$ 0 | 3 | 4 | 2 | 1 | 4,0 |
| 17 | ~~Remarketing de catálogo sem entrega desde 18/12~~ | gerente | - | - | - | - | - | **pausado pelo dono em 25/12**; volta com uns 1.000 visitantes em 30 dias |
| 18 | ~~O cartão do catálogo abre a peça na cor que mostra~~ | gerente | R$ 0 | - | - | - | - | **no ar em 25/12, 17h46** (`5937a90`); 66 de 66 conferidos |
| 19 | ~~Catálogo para público aberto na Duet, só carrossel~~ | gerente | - | - | - | - | - | **recusado pelo dono em 25/12**: não mexer nas campanhas que rodam |
| 20 | **Checkout curto e Pix dentro da loja** (QR code e copia e cola na nossa página, confirmação automática), pelo Mercado Pago; InfinitePay para cartão e Apple Pay. Desde 14/12, 8 das 13 visitas que abriram o checkout saíram antes de tocar em pagar, 5 na tela de entrega. **Checkout curto no ar desde 26/12**; o Pix espera a chave do dono na Vercel | gerente | 0,99% por venda no Pix | 5 | 3 | 1 | 2 | 5,0 |
| 21 | **Linha 300G** (nome, página, banners e três lançamentos com data). **No ar desde 26/12**; as datas entram sozinhas | gerente | R$ 0 | 3 | 3 | 1 | 2 | 3,0 |
| 22 | **Mapa do site para o Google** (`sitemap.xml` e `robots.txt`): a loja não tem nenhum dos dois, e o Google só acha as páginas seguindo links | gerente + `operador-loja` | R$ 0 | 2 | 3 | 1 | 1 | 3,0 |
| 23 | **Esconder 33 variações antigas no catálogo da Meta:** de 20 a 26/12, 44 das 621 exibições dos carrosséis mostraram estampa que não é mais vendida. Lista em `PLANO.md` | gerente, com o "pode" do dono | R$ 0 | 2 | 4 | 1 | 1 | 4,0 |

## O que não fazer agora

- Aumentar verba de aquisição fria (portões fechados).
- Gastar créditos de IA em mais fotos e estampas sem tráfego para mostrá-las.
- Postar sem link, sem UTM e sem pergunta de negócio por trás.
- Otimizar curtida, alcance ou seguidor.
- Redesenho completo do checkout (UX-1, UX-2 e UX-3): guardado em `UX-CHECKOUT.md`. O dono achou o checkout bom na compra de teste e pediu foco em evitar erros (Pacote Enxuto em `PLANO-CHECKOUT.md`). Só reabrir se, com 20 ou mais checkouts abertos, menos de 30% pagarem.
- Anúncio que promete presente de Natal: o prazo é de até 12 dias úteis, sem garantia de chegar antes do Natal.
- WhatsApp para a lista de 34 contatos (32 depoimentos de antes do site e 2 compradores): descartado pelo dono em 14/12. Só voltar ao assunto com um fato novo.
- Usar "sob demanda" nos textos para clientes (regra da marca), mesmo que a auditoria tenha sugerido.

## Pendências que dependem de terceiros ou do dono

- **Nova verba de anúncio na semana de 21/12** (valor a definir pelo dono): só entra se os critérios do checkout de `PLANO-CHECKOUT.md` passarem. Até lá, o teto semanal aprovado em 24/12 (R$ 180 por semana mais R$ 70 por pedido pago).

- ~~YouDraw: CPF depois do pagamento~~: descartado. O dono confirmou em 14/12 que o CPF fica no checkout.
- ~~InfinitePay: abrir o link já em Pix e tirar o código de verificação~~: a documentação responde que não dá (25/12). Contato e código aparecem sempre, o cartão fica sempre ligado e não há API que devolva o QR code. Caminho: #20 da fila.
- **Meta:** ligar a "correspondência avançada automática" no Gerenciador de Eventos. É decisão do dono porque envia dados do cliente em formato protegido (hash) à Meta; só vale a pena quando voltarmos a otimizar anúncio por compra.

## Ritmo e fontes de dados

- **Diário, 08:40** (rotina): trava de verba (teto semanal: R$ 180 mais R$ 70 por pedido pago da semana, somando as duas contas da LENTO), números do dia das campanhas ativas e UMA ação da fila. Relatório de até 5 linhas.
- **Semanal, domingo:** relatório de 10 linhas com receita, pedidos, ticket, MC, CAC, gasto, ROI, funil por etapa, experimento da semana e decisão sobre os portões.
- **Saldo e gasto na hora (desde 24/12):** `curl -s https://lentoclub.com.br/api/relatorio/anuncios`, em qualquer conversa do ambiente `pod`. O proxy põe a chave do gerente sozinho (segredo de rede `X-Lento-Key`; quem gera é o dono, no cartão "Anúncios agora" do `/admin`). É a primeira fonte para saldo, gasto e teto.
  - Traz as duas contas: saldo, para quantos dias dá, gasto de hoje, semana contra o teto (já com os pedidos pagos), campanhas ligadas, receita do mês para o portão do internacional e `avisos` prontos.
  - `null` quer dizer "não lido", nunca zero. `completo: false` quer dizer que falta uma conta: usar `gastoLidoCents` como "pelo menos" e nunca dizer quanto sobra.
  - Saldo em dois valores: `telaCents` (o da tela da Meta, com os 12,15% de imposto) e `anuncioCents` (o que dá para gastar em anúncio: a tela × 0,8785). Cada R$ 1 de anúncio tira R$ 1,14 do saldo. Provado em 24/12 com a recarga e o gasto da conta antiga.
  - `importacao` diz quando o gasto entrou pela última vez nas despesas do painel. `ok: false` = não entrou inteiro: o motivo está em `resumo`, e o resultado do painel parece melhor do que é.
  - 401 = chave ainda não guardada, trocada ou fora do ambiente: pedir ao dono para gerar outra no cartão. O acesso é só pela chave ou pela sessão do painel; não criar outra entrada sem o dono aprovar. Sem a rota, a linha `[meta-anuncios]` do último log de build da Vercel e as ferramentas Meta servem de plano B (as ferramentas mostram gasto, não saldo).
- **Anúncios:** ferramentas Meta (contas 3765004703782009 [antiga, compartilhada com ECL e Luminar] e 2217387879164974 [nova, só LENTO]) para o detalhe por campanha e para pausar. Sempre separar as campanhas da LENTO das de outros negócios da conta; na conta nova toda campanha é da LENTO, mesmo sem "LENTO" no nome.
- **Pedidos, funil, leads e cupons:** só aparecem no log do build da Vercel (`[pedidos]`, `[funil]`, `[funil-dia]`, `[funil-anuncio]`, `[avaliacoes]`, `[cupons]`, `[funil] leads de checkout`). Dado novo exige um deploy. Sem acesso ao banco de produção. O dono vê os mesmos números no painel `/admin/crescimento` (7 e 30 dias, no celular); o gerente não acessa o painel. O `[funil]` agora também traz a linha "checkout parou em: ...".

## Decisão do dono sobre o teto (24/12/2026)
- **Regra atual (decidida pelo dono em 24/12):** teto de anúncios da LENTO de **R$ 180 por semana, somando as campanhas das duas contas, mais R$ 70 para cada pedido pago da loja naquela semana**. A semana conta a partir de 24/12/2026, em blocos de 7 dias (24/12 a 30/12; 31/12 a 06/01; e assim por diante). Semana sem venda: o teto não aumenta (fica em R$ 180) e o relatório aponta o que travou no funil. O orçamento diário das campanhas não muda (R$ 26 por dia na conta antiga). Sem criar campanha e sem adicionar saldo.
- **Substitui** o teto de R$ 100 acumulado desde 11/12 e o de R$ 190 (que tinha vindo de mensagem de outro chat e deixou de valer no mesmo dia). Ninguém pausa campanha por causa desses tetos antigos.
- **Campanhas que rodam não se mexe (dono, 25/12):** nada de pausar, trocar anúncio ou público na Frio e na Duet, principalmente no vídeo que vendeu. Exceção: a trava deste teto.
- **Motivo dito pelo dono:** investe 100% do lucro da LENTO e quer volume para otimizar o pixel. É decisão dele, acima dos 3 portões acima.
- Gasto lido na Meta em 23/12 à noite: R$ 159,01 desde 11/12 (R$ 124,46 na conta antiga e R$ 34,55 na nova). Saldo: as ferramentas Meta não mostram; o relatório da loja mostra (ver "Saldo e gasto na hora"). Recarga de R$ 135,00 por Pix na conta antiga em 23/12 às 23h15.
- **Aplicada na rotina das 08:40 (`trig_01VNS7vzFa68P69qAKjMnV4G`) em 24/12, depois do "Sim" do dono:** teto semanal, duas contas, saldo, plano B se a Meta falhar e linha do portão do internacional. Ao bater o teto da semana a rotina pausa as campanhas ativas da LENTO e, na semana seguinte, pede o "pode" antes de reativar.

## Portão do internacional (decisão do dono, 24/12/2026)
- **Regra:** o internacional só abre quando o Brasil fechar **um mês com R$ 10 mil de faturamento e sobra positiva** (depois de produção, frete, taxas e anúncio). Detalhes e roteiro em `INTERNACIONAL.md`.
- **Acompanhamento:** no ciclo diário e no domingo, uma linha: faturamento do mês corrente, sobra do mês (quando der para calcular) e quanto falta para R$ 10 mil. Fonte: soma dos e-mails "💰 Pedido #N pago — R$" do mês (Resend), sem pedidos de teste; a sobra e o histórico estão no bloco "Resultado e ponto de equilíbrio" do painel (Despesas). Se não conseguir ler, dizer "sem leitura" e não inventar.
- **Antes do portão:** nada de gasto, amostra ou anúncio fora do Brasil. Preparação sem custo: CNPJ, contador, marca (INPI).

## Experimentos

| # | Hipótese | Medida de sucesso | Início | Resultado |
| --- | --- | --- | --- | --- |
| E-01 | O WhatsApp com o progressivo vende para quem já conhece a marca | 2 ou mais pedidos em 7 dias entre os 34 contatos (≥ 6%) | 15/12 | descartado pelo dono em 14/12 |
| E-02 | Remarketing de visitas custa pouco por visita e traz de volta quem já viu | custo por visita ≤ R$ 0,25 e 1 ou mais pedido em 14 dias | 12/12 | rodando: R$ 0,05 por visualização, 3 visitas, 0 pedidos até 13/12 |
| E-03 | Os 11 consertos do Pacote 1 reduzem o atrito do checkout no celular | checkouts abertos que chegam ao botão de pagar ≥ 30% (com 20 ou mais checkouts) e "sem origem" < 15% entre as sessões de dia de anúncio | após o deploy | Pacote 1 no ar em 14/12 (`aacf4d8`). O Pacote 2 muda o layout, então a medida vale para os dois juntos |
| E-04 | A página que o anúncio abre com as peças do vídeo na frente faz mais gente pôr no carrinho | das pessoas que vêm do V6 e abrem um produto, 15% ou mais põem no carrinho, com 30 ou mais pessoas (13 de 44 até 22/12; 3 de 50 de 23 a 25/12, 17h10). Ler em `[funil-anuncio]` | 25/12, 17h10 | rodando; parcial em 26/12: 3 de 23; ler em 01/01 |
| E-05 | Com a cor certa, o catálogo que já roda na Duet põe gente no carrinho pelo preço do vídeo ou menos | até R$ 7 por pessoa no carrinho e 1 ou mais no checkout, com R$ 40 ou mais gastos (base até 25/12: 65 abriram produto, 3 no carrinho a R$ 5,54 cada, 0 checkout, com metade dos cartões abrindo em outra cor). Vídeo V6: R$ 6,64. Ler em `[funil-anuncio]` | 25/12, 17h47 | rodando, sem mudar a campanha; parcial de 26/12 a 27/12, 04h46: 17 abriram produto no carrossel principal, 0 no carrinho |
| E-06 | Com a tela de entrega curta e o Pix dentro da loja, mais gente que abre o checkout paga | 60% ou mais dos pedidos enviados pagos, com 5 ou mais pedidos (base: 1 de 3 vindos de anúncio); e metade ou mais das visitas que abrem o checkout tocam em pagar, com 20 ou mais (base desde 14/12: 5 de 13) | checkout curto em 26/12, 18:29; o Pix quando a chave entrar | medindo; até 27/12, 04h46, ninguém tinha aberto o checkout novo |
| E-07 | A linha 300G a R$ 219,90 põe gente no carrinho como a Suedine | com 100 ou mais pessoas na página da linha, 8 ou mais em cada 100 põem no carrinho. Ler em 31/01 | 01/01 | marcado, entra sozinho |
