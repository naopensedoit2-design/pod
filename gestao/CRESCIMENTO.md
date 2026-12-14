# Crescimento da LENTO: vendas como norte

Atualizado em 14/12/2026. Quem lê: o gerente (chat), a rotina diária e qualquer especialista.

## A regra

O objetivo é **vender mais, com margem saudável e custo de aquisição sustentável**. Seguidor, curtida, alcance e volume de conteúdo só valem como meio. Conteúdo é canal de aquisição e de confiança, e se mede pela visita, pelo carrinho e pelo pedido que gera.

A pergunta que decide tudo: **o que podemos fazer agora, com os recursos disponíveis, para gerar mais vendas?**

## Indicadores (como calcular)

- **Receita:** soma dos pedidos pagos, sem frete.
- **Ticket médio:** receita ÷ pedidos pagos.
- **Margem de contribuição (MC) por pedido:** receita do pedido − custo de produção − imposto (4%) − taxa de pagamento (Pix 1%, cartão ~6%) − frete pago pela loja.
  - Estimativa de hoje (`PRECOS-MARGENS.md`, Pix 10%, frete grátis ~R$ 12 a 15): **R$ 45 a 60 em pedido de 1 peça e R$ 65 a 100 em pedido de 2 peças**. Confirmar com as taxas reais da InfinitePay.
- **Conversão:** pedidos pagos ÷ visitas. Acompanhar por etapa: visita → carrinho → checkout aberto → pedido enviado → pago.
- **CAC:** gasto em anúncio ÷ clientes novos pagos. "Misto" conta todo cliente novo; "pago" conta só os atribuídos ao anúncio.
- **ROI:** (MC atribuída − gasto) ÷ gasto. Decide-se pela MC, nunca pela receita.
- **Equilíbrio:** o CAC máximo é a MC por pedido. Se o carrinho custa R$ X, o anúncio empata quando X ÷ MC dos carrinhos viram pedido pago.

## Base de 14/12/2026

| Indicador | Valor | Nota |
| --- | --- | --- |
| Gasto em anúncios da LENTO | R$ 198,73 | prospecção 172,49 · remarketing 15,08 · catálogo 0,12 · quente 11,04. As campanhas ECL e Luminar, da mesma conta, são de outros negócios e não entram |
| Gasto desde 11/12 (teto R$ 100) | R$ 27,75 | sobram R$ 72,25 |
| Prospecção, a única com carrinhos | 7.310 impressões → 182 cliques no link (2,5%) → 138 visitas → 20 carrinhos → 0 compras | R$ 0,95 por clique · R$ 1,25 por visita · **R$ 8,62 por carrinho** |
| Carrinho por visita | 14,5% | muito bom (loja nova costuma ter 5 a 8%) |
| Pedidos pagos | 2 (01/12 e 04/12), 1 peça cada, Pix, **nenhum vindo de anúncio** | pedidos conferidos só até 10/12 |
| CAC misto | R$ 99 (198,73 ÷ 2) | acima da MC de 1 peça |
| CAC pago | indefinido | 0 compras atribuídas a anúncio |
| Quem põe no carrinho (prospecção) | homens de 25 a 54 anos: **20 de 20 carrinhos** | mulheres (R$ 56,74, 48 visitas), 18-24 (R$ 18,88) e 55+ (R$ 35,46): 0 carrinhos. Amostra pequena |

## Onde a jornada vaza

1. **Medição não confiável.** O pixel contou 20 carrinhos de anúncio. O banco da loja, até 10/12, registrou 5 com origem Meta e 8 sem origem. Pode ser perda da origem (UTM) ou pixel disparando em dobro. Sem resolver isso, não dá para saber o que otimizar.
2. **Carrinho → checkout:** cerca de 15% (3 aberturas de checkout para 20 carrinhos).
3. **Checkout → pedido:** 1 pedido em 5 checkouts abertos (a maioria sem enviar).
4. **Atritos que já vemos no código** (`checkout-form.tsx`):
   - 6 campos para digitar mesmo com o CEP automático (e-mail, nome, CPF, celular, CEP, número);
   - CPF obrigatório antes de pagar;
   - sai do site para a InfinitePay, que mostra o preço cheio até a pessoa tocar em Pix;
   - nenhuma avaliação de cliente real na página.
5. **Pouco tráfego:** cerca de 120 visitas rastreadas em 2 semanas. Qualquer taxa tem margem de erro enorme. Decidir com cautela e acumular dados.

**Equilíbrio hoje:** com R$ 8,62 por carrinho e MC de ~R$ 55, o anúncio empata se **16% dos carrinhos virarem pedido pago**. Em anúncio foram 0 de 20. No orgânico, 1 a 2 de 8 (12 a 25%). O anúncio já traz interesse barato; **falta fechar a venda**.

## Portões: quando aumentar a aquisição

Só se aumenta verba de aquisição quando os três passam. Antes disso, a verba fica no teto aprovado (R$ 100 desde 11/12), só em público quente.

1. **Medição confiável:** carrinhos do pixel e da loja diferem no máximo 25% em 7 dias, e a origem (UTM) acompanha a pessoa até o pedido.
2. **Jornada fechando:** em 14 dias, pelo menos 30 carrinhos, com 15% ou mais virando pedido pago (no mínimo 5 pedidos) e 35% ou mais dos checkouts abertos pagos.
3. **Conta fechando:** CAC pago (gasto ÷ pedidos novos atribuídos) de até 70% da MC por pedido nesses mesmos 14 dias.

Passando os três: subir a verba em degraus de +50% a cada 7 dias. Se o CAC passar de 100% da MC por 3 dias seguidos, voltar um degrau.

## Fila de ações

Prioridade = (impacto × confiança) ÷ (esforço + risco), cada nota de 1 a 5. Custo em R$ à parte: o que custa zero vem primeiro.

| # | Ação | Quem | Custo | Impacto | Conf. | Esforço | Risco | Prior. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | ~~WhatsApp do progressivo para os 34 contatos quentes~~ | dono | R$ 0 | - | - | - | - | **descartado pelo dono em 14/12** |
| 2 | Auditoria de medição: pixel × banco, origem que acompanha o pedido, disparo duplo do pixel | `operador-loja` | R$ 0 | 4 | 4 | 2 | 1 | 5,3 |
| 3 | Auditoria mobile do carrinho → checkout (3 tamanhos de tela) com lista de atritos e medidas | `operador-loja` | R$ 0 | 5 | 3 | 2 | 1 | 5,0 |
| 4 | Foto vestindo e avaliação dos 2 compradores, publicadas na página (prova social real) | dono | R$ 0 | 3 | 3 | 1 | 1 | 4,5 |
| 5 | Remarketing quente (visitas, 25 a 54 anos), R$ 8/dia: manter e medir | gerente | R$ 8/dia | 3 | 3 | 1 | 1 | 4,5 |
| 6 | MEI (CNPJ) e e-mail da marca no rodapé (confiança e exigência legal) | dono | ~R$ 0 | 3 | 3 | 2 | 1 | 3,0 |
| 7 | Lista semanal de checkouts abandonados com telefone, para o dono chamar no WhatsApp | `operador-loja` | R$ 0 | 3 | 3 | 2 | 2 | 2,3 |
| 8 | Aumentar o ticket: sugestão da 2ª peça no carrinho (o progressivo e a barra já existem) | `operador-loja` | R$ 0 | 3 | 3 | 3 | 1 | 2,3 |
| 9 | Vitrines grátis Google Merchant e Pinterest (compradores com intenção) | dono + gerente | R$ 0 | 3 | 2 | 2 | 1 | 2,0 |
| 10 | Conteúdo orgânico como canal: 3 posts por semana com o vídeo V7 e bastidores, sempre com link e UTM. Medir visita, carrinho e pedido, não curtida | dono | R$ 0 | 3 | 2 | 3 | 1 | 1,5 |
| 11 | Testar CPF depois do pagamento ou menos campos, se a InfinitePay e a YouDraw permitirem (depende das ações 2 e 3) | `operador-loja` | R$ 0 | 4 | 2 | 3 | 3 | 1,3 |

## O que não fazer agora

- Aumentar verba de aquisição fria (portões fechados).
- Gastar créditos de IA em mais fotos e estampas sem tráfego para mostrá-las.
- Postar sem link, sem UTM e sem pergunta de negócio por trás.
- Otimizar curtida, alcance ou seguidor.
- WhatsApp para a lista de 34 contatos (32 depoimentos de antes do site e 2 compradores): descartado pelo dono em 14/12. Só voltar ao assunto com um fato novo.

## Ritmo e fontes de dados

- **Diário, 08:40** (rotina): trava de verba (teto R$ 100), números do dia da campanha ativa e UMA ação da fila. Relatório de até 5 linhas.
- **Semanal, domingo:** relatório de 10 linhas com receita, pedidos, ticket, MC, CAC, gasto, ROI, funil por etapa, experimento da semana e decisão sobre os portões.
- **Anúncios:** ferramentas Meta (conta 3765004703782009). Sempre separar as campanhas da LENTO das de outros negócios da conta.
- **Pedidos, funil, leads e cupons:** só aparecem no log do build da Vercel (`[pedidos]`, `[funil]`, `[funil-dia]`, `[cupons]`, `[funil] leads de checkout`). Dado novo exige um deploy. Sem acesso ao banco de produção.

## Experimentos

| # | Hipótese | Medida de sucesso | Início | Resultado |
| --- | --- | --- | --- | --- |
| E-01 | O WhatsApp com o progressivo vende para quem já conhece a marca | 2 ou mais pedidos em 7 dias entre os 34 contatos (≥ 6%) | 15/12 | descartado pelo dono em 14/12 |
| E-02 | Remarketing de visitas custa pouco por visita e traz de volta quem já viu | custo por visita ≤ R$ 0,25 e 1 ou mais pedido em 14 dias | 12/12 | rodando: R$ 0,05 por visualização, 3 visitas, 0 pedidos até 13/12 |
