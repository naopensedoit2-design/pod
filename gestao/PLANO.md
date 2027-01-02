# PLANO DE AÇÃO — LENTO Social Club

Objetivo: loja pronta para vender e anunciar (carrossel patrocinado), com experiência de compra profissional.
Legenda: `[ ]` aberto · `[x]` feito · `(dono)` só o dono faz · `(ok)` precisa de aprovação antes.

## Fase 2 — vender por anúncio (plano de 01/12/2026)
Venda por anúncio na Meta (prospecção + catálogo), vitrines grátis (Google Shopping e Pinterest) e, desde 10/12, um pacote semanal de posts no Instagram (`INSTAGRAM.md`). O site é a vitrine principal. Mercado Livre e atendente de WhatsApp com IA só acima de R$ 2 mil de faturamento (dono, 09/12).
1. [ ] Limpeza do catálogo: arquivar na loja tudo menos os pilotos; recriar a grade aprovada com nomes e SKUs padronizados. → `operador-youdraw` + `operador-loja` (ok)
2. [~] Fotos profissionais: pack editorial de 16 fotos pronto (`design/modelos/editorial-luxo/`), IA veste a peça a partir da foto real. Falta o dono escolher e o `operador-loja` publicar. (ok)
3. [ ] Site no celular 100%: auditoria de compra completa (produto → carrinho → checkout → Pix) em 3 tamanhos de tela. → `operador-loja`
4. [~] Base de anúncio: Página, conta de anúncio, pixel com produtos em todos os eventos (compra desde 09/12) e feed de catálogo (`/api/feed/meta`) prontos. Falta a API de conversões. → gerente + `operador-loja`
5. [x] Anúncios no ar: prospecção R$ 22/dia + catálogo (quem viu ou pôs no carrinho) R$ 8/dia; checagem automática 08:40 e 20:40.
6. [~] Catálogo grátis: feeds `/api/feed/google` e `/api/feed/pinterest` no ar (09/12). Falta o dono criar as contas e mandar os códigos de verificação.

## Crescimento: vendas como norte (diretriz do dono, 14/12)
Fila priorizada, base, portões e experimentos em `CRESCIMENTO.md`. Resumo da ordem, por impacto em vendas ÷ esforço e risco:
1. [-] WhatsApp para os 34 contatos quentes: descartado pelo dono em 14/12.
2. [x] Auditoria de medição (14/12, `auditoria-jornada-14-12.md`): não há disparo duplo; o pixel conta toques e o banco conta pessoas (~60% da diferença) e ~40% perde a origem.
3. [x] Auditoria do celular (14/12): carrinho → checkout é 47% (7 de 15). O vazamento é checkout aberto → pagar: 7 abriram, 0 pagaram desde 05/12.
4. [x] **Pacote 1: 11 consertos pequenos** (medição e checkout no celular, sem custo), no ar em 14/12 (`aacf4d8`) e conferido ao vivo pelo `operador-loja` e pelo gerente. Falta só confirmar na compra de teste que a compra é contada uma vez.
4b. [~] **Plano do checkout redondo** (`PLANO-CHECKOUT.md`, a pedido do dono): compra de teste do dono em 15/12, Pacote 2 em 16 e 17/12, compra de teste final em 18/12, congelar em 19 e 20/12. A nova verba de anúncio (semana de 21/12) só entra se os critérios do plano passarem. Roteiro da compra: `TESTE-DE-COMPRA.md`.
4c. [x] **Especificação de UX do checkout** entregue em 14/12 (`UX-CHECKOUT.md`) e **guardada**: o dono achou o checkout bom na compra de teste e pediu foco em evitar erros. **Pacote Enxuto (E1) e e-mail imediato (E2) no ar em 14/12**, em `PLANO-CHECKOUT.md`; E3 em andamento (prazo "até 12 dias úteis", sem a palavra produção, robustez, CPF indolor, teste de fumaça). O CPF fica (decisão do dono).
5. [ ] (dono) Foto vestindo e avaliação dos 2 compradores, para a página. O pedido #1004 foi entregue em 13/12: é a hora.
5b. [x] E-mail da marca no Resend, pronto em 14/12 (`EMAIL-DA-MARCA.md`): `contato@lentoclub.com.br` recebe (testado pelo dono) e o rodapé, o checkout, as páginas e os produtos já o mostram. Falta conferir o "responder para" na compra de teste.
6. [x] Remarketing quente R$ 8/dia rodando; manter e medir.
7. [x] E1, E2 e E3 no ar em 14/12: prazo e palavras, robustez, CPF, teste de fumaça, e-mail "falta só o pagamento", botão "Finalizar pagamento" para pedido sem link, "último passo" do checkout e painel `/admin/crescimento`.
8. [ ] (dono, de manhã) Configurações → Vendas e frete: prazo de 0 até 12; Termos de uso e Privacidade sem "produção"; ok para trocar o texto do anúncio ("troca grátis").
Portão: sem aumentar verba de aquisição enquanto medição, jornada e CAC não passarem (regras em `CRESCIMENTO.md`).

## Campanha "Desconto com pressa" (02 a 18/01/2027)
Meta: menos gente desistindo entre o carrinho e o pagamento. Base: 59 carrinhos, 7 checkouts, 1 pago (24 a 30/12).
1. [x] Loja, pedido, e-mail e painel, programados para 02/01.
2. [ ] Conferir na virada (02/01, 00h05) e na rotina das 08:40.
3. [x] Banner da home: aprovado em 01/01, entra com a campanha.
4. [ ] (ok) Posts e stories, a partir de 05/01.
5. [x] Dois anúncios do vídeo (um por trilha) publicados em 01/01 na conta LENTO e aprovados pela Meta. R$ 10 por dia desde 05/01; o saldo (recarga de R$ 62) vai até 10/01.
6. [ ] 08/01: comparar carrinho → checkout → pago com a base e decidir se ajusta.

## Internacional (2027): parado até o portão de R$ 10 mil (decisão do dono, 24/12/2026)
Estratégia completa em `INTERNACIONAL.md` (Portugal primeiro, produtor Printful pela API, loja internacional como segunda implantação). **Portão:** R$ 10 mil de faturamento em um único mês, e o mês fecha com sobra positiva depois de produção, frete, taxas e anúncio. Antes do portão: nenhum gasto, amostra ou anúncio fora.
1. [ ] (dono) CNPJ e estrutura de empresa com o contador (hoje sem CNPJ; o CPF aparece no rodapé do site).
2. [ ] (dono + contador) As 6 perguntas da seção 5 de `INTERNACIONAL.md` (empresa que vende, tributação de venda que não passa pelo Brasil, como receber, IVA da UE/UK/EUA, lei de consumo, marca).
3. [ ] (dono) Busca e registro de marca "LENTO" no INPI; busca direta no TMview (UE) e USPTO.
4. [ ] (gerente) Acompanhar o portão no ciclo diário (08:40) e no relatório de domingo. Ao bater: abrir a Fase 0 de Portugal (teto R$ 900, só com o "pode" do dono).

## Agora (P0) — atualizado em 26/12, à noite
- [x] **E-mails no painel** (no ar em 25/12, à noite, e em uso): as duas caixas da Resend em `/admin/emails`, com o pedido do cliente ao lado e o link de pagamento a um toque. Chave própria do painel e nome de remetente prontos. O dono testou o envio de verdade em 26/12. Como usar: `EMAIL-DA-MARCA.md`.
- [ ] (dono) **Segurança das contas:** verificação em duas etapas nos dois Gmails de aviso, GitHub, Vercel, Resend, Mercado Pago, InfinitePay, Meta, YouDraw e no registro do domínio. Trocar a senha do painel.
- [ ] (dono, precisa do ok: muda o DNS) **E-mails falsos em nome da loja:** passar o DMARC de `p=none` para `p=quarantine`, depois de conferir que tudo sai assinado.
- [ ] (dono, decidir sem pressa) **Repositório do GitHub público ou privado.** Hoje é público. Se virar privado sem outro ajuste, a Vercel para de publicar: no plano grátis ela só aceita versões assinadas pelo dono da conta, e as nossas saem assinadas pelo Claude ([regra](https://vercel.com/docs/git)).
- [x] **Cartão do catálogo na cor certa** (publicado em 25/12, 17h46): 66 de 66 conferidos na loja no ar, e a Meta já releu o catálogo.
- [-] Mudar a Duet para só catálogo: recusado pelo dono em 25/12. **Não pausar nem mudar as campanhas que rodam.** O catálogo segue na Duet como está; medir com a cor certa (E-05 do `CRESCIMENTO.md`).
- [~] **Checkout curto (no ar desde 26/12, 18:29) e Pix dentro da loja:** o Pix na nossa página liga quando o dono puser a chave do Mercado Pago na Vercel (`MERCADOPAGO_ACCESS_TOKEN`, Production) e houver uma publicação nova. Apagar a variável desliga. Depois: conferir a linha `[mercadopago]` do log, o aviso em `/api/webhooks/mercadopago` e a 1ª venda. → dono (chave), gerente (publicar e conferir)
  - **27/12, o dono pediu para o gerente criar a aplicação pelo conector oficial.** Solução escolhida: Checkout Transparente com a API de Orders, só para o Pix (é o que a loja já usa); cartão segue na InfinitePay. O dono liga o conector em https://claude.ai/customize/connectors (URL `https://mcp.mercadopago.com/mcp`, login OAuth com registro automático, país Brasil, `get_credentials` bloqueada) e escreve "conectei".
  - Depois, o gerente: `application_list` (não duplicar), `create_application` (`online_payments`, `checkout_api`, `orders`, site da loja) e `save_webhook` (`https://lentoclub.com.br/api/webhooks/mercadopago`, evento de orders). O dono ativa a produção e leva o Access Token para a Vercel; escreve "colei".
  - Se o conector falhar (a documentação deles não cita o claude.ai), criar à mão no painel: Criar aplicação, Checkout Transparente, API de Orders.
- [~] **Linha 300G e lançamentos de janeiro:** no ar desde 26/12; as camisetas novas entraram em 29/12, a pedido do dono. Falta a troca de preço da E01 e da E03 (05/01, sozinha). Em 31/01, decidir se a linha cresce (só com 100 pessoas ou mais na página). Post, story e e-mail de cada data só com o ok do dono.
  - [ ] (gerente) 01/01: conferir no ar o banner "Trezentos gramas", a página da linha e a saída dos textos do desconto.
  - [ ] (gerente) 05/01: conferir a F*CK THE PACE, os R$ 219,90 na E01 e na E03 e, até 08/01, se a Meta reprovou algum anúncio.
  - [ ] (gerente) 20/01: conferir a Lucky e o banner.
- [x] **FEITO em 30/12, ordem do dono ("não posso anunciar o que não tenho"; para isso não precisa perguntar): 527 itens = 494 da loja + 33 escondidas.** Esconder 33 variações antigas no catálogo da Meta (`2544741019354301`): visibilidade "hidden", em duas levas de até 25; "published" desfaz. Não mexe em campanha, verba nem público. Pedido em 26/12 e de novo em 27/12, na mesma pergunta dos anúncios. SKUs:
  - Low Cortisol: `19mC1Wrk 1JKtS0jY 1otJY5Eg jULygXxM Q3g1jDQy uFYOAZmv DTZeP9by G2k8oqUj JvtMxXFU lJuQJP7w Q887AML0 RivvadVH 2ETvrnJs 2kw2jRbk ay89DUD5 kYjqNiAJ PmE4o1v1 Yl11rcmi`
  - E01 300G bege: `ggxci4qp hsy5bMqM hXfNpuhW MwA3381s RT0e4Rcu ZRQxiVpM` · Dopamine off-white: `24ZQ9NQH Hn8Xu1se IjrFgRwN iobgMYCv N6ThenX7 PitPWArs` · XG da E01 Suedine: `hJJQKlkQ LTmoQgl1 m5g29Zu7`
  - Regra daqui para a frente: quando uma variação sair da loja ou trocar de SKU, esconder a antiga no catálogo da Meta, porque a leitura de hora em hora não apaga.
- [x] **Camiseta do telefone:** no ar em 29/12 como **E08**, por decisão do dono (só o código no nome; sem depender do INPI).
- [ ] (dono) **Trocar a arte do peito na YouDraw, sem o ®:** E01 300G e E03 300G primeiro, com os 4 arquivos prontos; depois as outras 16 peças. O gerente manda os cliques e refaz as fotos da loja.
- [ ] **Um desconto por dia e banner que não some** (02/01): pronto e testado; falta o ok do dono (`PRESSA.porDia` e `APROVADA` em `aba-renovada.tsx`). Publicar antes dos anúncios de 05/01, que levam de volta quem já viu derreter.
  - Ideia para depois: o pedido de ontem, não pago, ganhar os R$ 20 de hoje na própria página, e o lembrete por e-mail dizer isso.
- [x] **Cartão à vista na barra do checkout** (ideia do dono, publicada em 02/01): faixa "ou no cartão: 3x de R$ X sem juros" embaixo do botão fixo; o toque troca entre cartão e Pix. Com o 6x a partir de R$ 199.
- [x] **Mesma compra, mesmo pedido** (publicado em 02/01): quem sai da tela do pedido e refaz a compra igual segue no pedido que já existe, e o checkout avisa "Seu pedido está guardado".
  - [ ] (gerente) 08/01: contar os pedidos com `refez_a_compra` no histórico e, na barra, quantos pagam no cartão antes e depois da faixa.
  - Ideia para depois: quando a pessoa muda algo e faz outro pedido, arquivar o antigo e mandar lembrete só do novo (em 02/01 a mesma pessoa recebeu lembretes de três).
- [x] **Quem volta do cartão sem pagar** (publicado em 02/01, ok do dono): a página "Seu pedido está guardado", com o Pix a um toque e o mesmo pedido.
  - [ ] (gerente) 08/01, junto com a comparação da semana: contar os pedidos com `voltou_do_pagamento` no histórico e quantos pagaram depois, no Pix ou no cartão.
- [x] **Tabela de medidas de cada modelagem** (01/01/2027): as 38 peças de vestir mostram a medida oficial da YouDraw, com todos os tamanhos à venda. Fonte: a Loppi, vitrine deles (`design/tools/medidas.py`); não precisa mais de print do dono.
- [ ] (dono, até 04/01) **Primeira peça para quem vem do vídeo V6:** hoje é a E01 300G, que passa de R$ 149,90 para R$ 219,90 em 05/01. Sugestão do gerente: pôr a E02 Run Club (R$ 119,90) na frente dela a partir desse dia (`AD_SLUGS` em `src/lib/listing-order.ts`). Pedido em 27/12, na mesma pergunta dos anúncios.
- [x] **Página que o anúncio abre** (publicada em 25/12, 17h10): as 6 camisetas do vídeo primeiro para quem vem dele, ecobags no fim de "Ver tudo" para todos. Medir até 01/01 em `[funil-anuncio]` (E-04 do `CRESCIMENTO.md`).
- [-] Remarketing de catálogo: pausado pelo dono em 25/12 (nunca teve exibição). Volta como segunda etapa do catálogo, com uns 1.000 visitantes em 30 dias e o "pode" do dono.
- [ ] (gerente, 31/12 às 21h) **APROVADO pelo dono em 28/12: só a troca do texto.** Tarefa marcada; criativos novos prontos: V6 2191511658398103, V7a 1491732095830216, música v3 2500840470444209, carrossel 1214475877755745. A E02 em primeiro (05/01) e as 33 variações seguem sem ok. **Anúncios depois de 31/12:** 7 dos 9 anúncios ligados prometem o desconto, que acaba nesse dia. **Proposta pedida em 27/12:** deixar o desconto acabar, como o anúncio promete, e trocar só o texto na noite de 31/12, sem mexer em vídeo, público nem verba. Trocar o texto recomeça o aprendizado desses anúncios; não há como evitar, porque o atual vence.
  - 6 vídeos: título "Camisetas a partir de R$ 119,90"; texto "Camiseta oversized com estampa grande nas costas, desenhada no Brasil. No Pix, 10% OFF. Frete grátis pra todo o Brasil."
  - Carrossel 120257366339300321: "Camisetas a partir de R$ 119,90, com frete grátis pra todo o Brasil. Escolhe a tua LENTO."
  - Se o saldo acabar antes (30/12), trocar mesmo assim: uma recarga em janeiro religaria os textos vencidos. Sugestão do gerente: recarregar só com o Pix da loja ligado.
- [x] **Saldo e gasto dos anúncios na hora** (24/12): cartão no painel, relatório pelo chat e rotina das 08:40 lendo por ele. Detalhes no `STATUS.md`.
- [-] Somar o imposto da Meta (12,15%) nas despesas de anúncio do painel: "Agora não" (dono, 25/12). Fica sem.
- [x] Anúncios com caixa curto (11/12): prospecção pausada; remarketing R$ 8/dia + catálogo R$ 8/dia, teto de R$ 100 vigiado pela rotina.
- [x] Público quente (12/12): campanha de visitas à página 120257228488620321, só 25 a 54 anos, R$ 8/dia, com o vídeo Chama Eterna; remarketing antigo e catálogo pausados. Dados e regras da Meta no `STATUS.md`.
- [ ] (dono, opcional) Criar no Gerenciador o público "assistiu 50% dos vídeos" (Públicos → Criar → Vídeo); depois eu somo à campanha quente.
- [ ] (ok) Confiança no site → `operador-loja`:
  - botão de WhatsApp no produto e no checkout;
  - prazo de entrega na página do produto sem precisar de CEP;
  - link de pagamento já no valor do Pix, se a InfinitePay permitir;
  - tirar o ® do logo;
  - CNPJ e e-mail da marca no rodapé quando existirem.
- [ ] (dono) Abrir MEI (CNPJ) no gov.br, para o rodapé mostrar o CNPJ no lugar do CPF pessoal. O endereço continua: a lei (Decreto 7.962/2013) exige identificação e endereço do fornecedor. O e-mail da marca já está pronto.
- [ ] (dono) Perguntar aos 2 compradores (#1003 e #1004) como conheceram a LENTO e o que fez comprar; pedir foto vestindo em troca de cupom.
- [ ] (dono) Google Merchant Center e Pinterest Business: criar as contas, mandar os 2 códigos de verificação (eu coloco na Vercel) e cadastrar os feeds.
- [ ] (dono) Agendar a semana 1 do Instagram no Business Suite (`INSTAGRAM.md`).
- [ ] (dono) Gerar as estampas Run Club v2 com as referências dele (`design/c06-clube/prompts-run-club-v2.md`) e mandar os PNGs → vetor, arquivo de impressão, prévia. Produto só com ok.
- [-] WhatsApp para os clientes antigos e os 2 compradores: descartado pelo dono em 14/12.
- [ ] (dono) Pedir foto vestindo e avaliação ao cliente do pedido #1004, em troca de cupom.
- [x] (dono) **Primeiro pedido real: E02 Off-White para ele.** Teste de ponta a ponta (checkout, Pix, pedido na YouDraw). → `operador-loja` acompanha e confere.
- [ ] (dono) Responder as perguntas curtas (regime tributário, conta de anúncio, etc.).
- [x] Conferir o **pixel de compra** da Meta: saudável, 93% dos produtos casam com o catálogo; a compra passou a mandar os produtos em 09/12.
- [ ] (dono) Apagar na YouDraw as 8 versões antigas (ver `STATUS.md`).

## Em seguida (P1)
- [~] Pós-venda e Clube com saldo que acumula (valores aprovados em 11/12):
  - Fase 1 PUBLICADA em 11/12 (efb589f); "a caminho" do #1004 enviado pelo dono no painel: e-mail "A caminho, {nome}! E tem uma surpresa" com status, rastreio e o bilhete da pergunta "como ficou sabendo"; correção do rastreio que não avisava o cliente; botão no painel.
  - Fase 2: saldo do clube.
    - Cupom pessoal cujo valor sobe: +R$ 10 pela resposta, +R$ 15 pela avaliação, +R$ 15 pela foto aprovada, +R$ 10 por pedido.
    - Teto de R$ 50.
    - Vale em pedido a partir de R$ 199, em até 90 dias.
    - Não soma com outros cupons nem com o Leve 2 (vale o maior); soma com o Pix.
  - Fase 3: e-mail "chegou" com página de avaliação (estrelas de caimento, tamanho, toque e estampa, mais foto), moderação no painel e fotos na página do produto.
  - Fase 4: indique um amigo.
- [ ] (ok) Peito da Dopamine (Streetwear 30.1): falta confirmar o custo com 2 lados antes de aplicar.
- [ ] Checkout: pela Meta, 3 pessoas abriram o checkout e nenhuma enviou o pedido (funil desde 29/11). Investigar o formulário (campos, frete, confiança) antes de pôr mais verba. → `operador-loja`
- [ ] (dono) Mescla para Go Slow e Running Late Club: só existe na Streetwear 30.1 (custo R$ 55,21, venda R$ 129,90). Aguardando o "pode".
- [ ] (dono) Anúncio para os Clubs 2 (5 estampas novas): carrossel com as fotos novas, só com o "pode".
- [x] Vídeos novos dos anúncios (pedido do dono em 10/12): V7a "I Like It" e V7b "Chama Eterna", com 15 camisetas, estão no ar no remarketing desde 11/12, com texto válido até 31/12.
- [ ] (dono) Apagar na YouDraw os 2 produtos antigos da Low Cortisol (4e04c6ac, 833eb5c7).
- [ ] (ok) Fotos com modelo que faltam (Torra Lenta Azul Marinho, Caramelo e Manga Rosa na Branca, Branco Gelo do E01): precisa liberar a geração na Higgsfield. → gerente
- [ ] (ok) Refazer E02, E03, E07 a partir do PDF vetorial (300 DPI reais) e recriar os produtos. → `operador-youdraw`
- [ ] (ok) Melhorar a resolução das 3 artes de IA (gerar em 4K). → skill `estampas-lento`
- [x] Pedido não pago: e-mail automático de 1 h a 48 h depois (09/12). Carrinho sem e-mail continua sem lembrete.
- [ ] (ok) Campanha de vendas: montar e disparar com o orçamento aprovado; relatório de 3 dias. → gerente

## Depois (P2)
- [x] Desconto progressivo PUBLICADO em 11/12 (be1b472). Liga sozinho em 15/12 0h e sai sozinho depois de 31/12: 2 peças 15% · 3 peças 20% + ecobag · 4+ 25%, com Pix 10% somando e cupom não somando.
  - Hero "Fim de ano · até 31/12", faixa, selo no produto e barra no carrinho e no checkout; `test:promo` com 75 conferências ok.
  - Lembrete agendado para 15/12 9h10 (trig_01RDLHcsZkjQH7nUhtFvHFu5): conferir a loja ao vivo, ver se a campanha quente entrega. O anúncio do Leve 2 já saiu do ar em 12/12, junto com o remarketing antigo.
- [ ] Operação fora do Brasil (só depois de vender bem aqui), em 3 passos:
  1. MEI e contador (regras de venda ao exterior).
  2. Escolher Portugal ou EUA e testar sem anúncio, com público de brasileiros no exterior.
  3. Loja em inglês ou português de Portugal + Gelato/Printful por API + PayPal.
- [ ] Mais tecidos e cores por estampa (Cotton, Suedine), com a descrição de cada tecido.
- [ ] Teste do Pix 20% (só durante a Black) com a margem de `PRECOS-MARGENS.md`.
- [ ] Prova social: avaliações e fotos de clientes na página.
- [ ] Segunda coleção (C03): briefing → skill `estampas-lento`.
- [ ] (dono) Altinha: escolher entre as 2 opções da C14 (`design/c14-altinha/`) e aplicar na YouDraw. Longão de Domingo (C13, nota 7) pode subir também. Altinha e Cardio da C13 foram reprovadas. → eu crio na loja (ok)
- [ ] Novas estampas para Cardio Club, Longão e outros temas, cada uma com linguagem própria (sem o molde da Run Club). Carteado de reserva.
- [ ] (dono) Família Run Club (Nap, Coffee, Beach, Pedal, Slow Run em `design/marca/run-club-variacoes/`): decidir o uso (peito de camisetas novas, ecobag, linha "clubes").

## Feito
- [x] Peito nas 7 camisetas que só tinham costas (10/12): o dono aplicou na YouDraw; fotos da frente no ar na loja.
- [x] Clubs 2 (10/12): Running Late Club, Long Coffee Zero Hurry, Low Endurance Culture, Go Slow e Espresso Yourself vetorizadas, na YouDraw e na loja (Oversized Classic, Off-White e Branca, R$ 119,90).
- [x] 10 produtos novos na YouDraw e na loja; 7 antigos arquivados; Black estendida; Pix 15%; frete grátis a partir de 2.
- [x] Capa com modelo em todos os produtos; fundo branco; zoom; carrinho e página de produto com foco em conversão.
- [x] Descrições novas (tecido, caimento, estampa, edição limitada).
- [x] Margens, imposto e CAC de equilíbrio (`PRECOS-MARGENS.md`); estratégia (`ESTRATEGIA-VENDAS.md`); índice de arquivos de impressão.
- [x] Estrutura de gestão (esta pasta, skill `gerente-lento`, agentes `operador-youdraw` e `operador-loja`).
