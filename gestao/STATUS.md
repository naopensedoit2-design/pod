# STATUS — LENTO Social Club

O gerente lê este arquivo no começo de cada conversa e atualiza no fim. Entradas novas em cima.

> **Regra de nomes (dono, 26/12): base "Texture" da YouDraw = "300G" na loja.** Substitui a de 22/12, que dizia "Heavy".
> - A base **"Camiseta Oversized Texture"** da YouDraw não é texturizada: é malhão 100% algodão de 300 g/m². Na loja, o nome termina em **"— 300G"**.
> - **Na YouDraw nada muda:** SKU, referência e nome do produto continuam "Texture". Nunca renomear lá, para não confundir o fornecedor.
> - Produto novo nessa base: o nome na loja já sai "Camiseta <estampa> — 300G". Se a importação trouxer "Oversized Texture", trocar só o nome na loja.
> - São 2 hoje: **E01 Social Club** (YouDraw: E01 Texture Off White, Azul Mediterrâneo, Bege Costeiro arte vinho) e **E03 Nothing to Prove** (YouDraw: E03 Texture Preto e Bege Costeiro). No ar com "300G" desde 26/12. O endereço das páginas não mudou, para não quebrar links e anúncios.
> - **Posição do peito na base Texture (base 81), padrão por produto (dono, 22/12):** a referência é a **E01 Social Club**, que o dono comprou e veio perfeita: peito em `x 0.5512, y 0.314, largura 0.0992` (fração da área frontal da base 81; ver `design/piloto/job-texture-4cores.json`). Todo produto novo nessa base usa a altura `y 0.314`, com o centro em `x ≈ 0.601`. Cada produto guarda a própria instrução, porque a projeção do mockup nem sempre acerta.
> - **E03 Nothing to Prove:** o peito já está na altura certa na YouDraw (`y 0.314 a 0.317`, conferido em 26/12). Não precisa refazer o produto.

- **02/01, 09h: o banner do picolé sumia para quem já tinha visto o desconto derreter** (o dono notou no iPhone e no computador; na aba anônima aparecia). Não era cache: a loja guardava "já derreteu" por 30 dias, e a pessoa ficava sem banner, sem oferta e sem desconto até 18/01, inclusive quem voltasse pelo anúncio. Regra do desenho original, do gerente.
  - **Consertado e publicado em 02/01, com o ok do dono ("Publicar na loja"):** um desconto novo por dia (`PRESSA.porDia` em `src/lib/pressa.ts`; `false` volta a ser um só); o banner fica sempre, e no dia em que derreteu a loja diz "Amanhã tem outro". Uma compra por CPF continua valendo. Telas em `design/campanhas/pressa/2027-01-02/um-por-dia.png`.
  - **Junto: aba esquecida** (`src/components/store/aba-renovada.tsx`): quem volta a uma aba aberta há mais de 1 hora recebe a loja de agora, menos no checkout, no pedido e com o carrinho aberto.
- **02/01: 6x sem juros passa a valer a partir de R$ 199** (era R$ 200; dono: "Publicar tudo"). Com os R$ 20 do picolé, a peça de R$ 219,90 caía para R$ 199,90 e 2 camisetas Classic para R$ 199,80, e o 6x sumia no checkout. Custo: até R$ 5,32 a mais de taxa nesses pedidos, só quando a pessoa escolhe 6x. O Moletom E07 Careca (R$ 199,90) também passa a mostrar 6x. Muda no painel: Configurações → Parcelas. A faixa preta, que ainda dizia "acima de R$ 200", foi acertada no mesmo dia.
- **02/01, 06:45: pedidos #1035, #1036 e #1037, não pagos, da mesma pessoa.** Veio de uma resposta do ChatGPT (`utm_source=chatgpt.com`), abriu 13 peças, montou um carrinho de 4 e foi ao cartão nas três vezes (nenhum código Pix foi criado). A loja gerou pedido, link e e-mail na hora; o pagamento não se concluiu na página da InfinitePay, que só avisa a loja quando aprova. Em 30 dias, 2 pessoas vieram do ChatGPT.
  - **Desconto devolvido ao #1036 por 24 h** (dono: "Devolver o desconto"): R$ 355,60, ou R$ 320,04 no Pix. Depois do prazo volta sozinho ao preço normal. Ferramenta: `devolverDesconto(sql, número, horas)` em `scripts/migrate.mjs`, um pedido por vez e só com o ok do dono.
  - **Falha nossa achada no caminho:** quem volta da página do cartão pelo botão do navegador pode cair no rodapé do checkout, com o CPF em branco (o resto fica preenchido), sem aviso de que o pedido está guardado; se refaz, nasce outro pedido. **Corrigido e publicado em 02/01, com o ok do dono ("Publicar a tela"):** quem volta vê "Seu pedido está guardado", com o Pix e o cartão do mesmo pedido. Para voltar atrás: `APROVADA = false` em `src/lib/volta-do-pagamento.ts`. Antes e depois em `design/checkout/2027-01-02/`. **Testado no iPhone do dono em 02/01, às 07h46:** a tela apareceu. Um toque depois levou de volta ao checkout, e nasceu um segundo pedido igual (#1038 e #1039, os dois de teste). **Consertado e publicado em 02/01, com o ok do dono ("Publicar tudo")**; para voltar atrás, `AJUSTES_APROVADOS = false` em `src/lib/volta-do-pagamento.ts`: a mesma compra segue no mesmo pedido (`src/lib/mesmo-pedido.ts`), o checkout avisa "Seu pedido está guardado" e, na barra fixa do celular, a faixa "ou no cartão: 3x de R$ X sem juros", ideia dele. Telas em `design/checkout/2027-01-02/faixa-do-cartao.png`.
  - **Raio-X de pedido não pago:** cada publicação escreve `[raio-x]` no registro, com os passos dos pedidos abertos dos últimos 3 dias e o caminho da pessoa na loja, sem dado pessoal.
- **02/01, 00h10: campanha do picolé no ar e conferida:** 1º banner da home, oferta, desconto derretendo no carrinho e congelando ao finalizar, sem erro. Os 2 anúncios estão ativos e agendados para 05/01, 6h. A E01 300G virou para R$ 219,90 às 00h14, pelo agendamento, que no plano grátis roda em qualquer minuto da primeira hora (ou antes, na 1ª visita de cliente a um produto). Vale o mesmo para a E03 300G em 05/01.
- **01/01, 08:40 (rotina):** os 7 anúncios com texto novo foram aprovados pela Meta (todos ativos), mas nenhum entrega: saldo da conta antiga R$ 0. Semana: R$ 0 de R$ 180.
- **01/01: "Desconto com pressa" PUBLICADO e programado: entra sozinho em 02/01, 00h00, e sai em 18/01, 23h59** (o dono: "Perfeito", e a sugestão dele de começar "amanhã"). Camiseta e baby look no carrinho ganham R$ 20, que derretem R$ 1 por minuto; "Finalizar compra" congela por 30 min; com o pedido feito, mais 30 min para pagar, e depois o pedido volta ao preço normal. Uma compra por CPF. Não vale para moletom, ecobag e SALE, nem soma com cupom.
  - **Mudar a data ou parar:** `startsAt`, `endsAt` e `aprovada` em `src/lib/pressa.ts`, e push. Com `aprovada: false`, some da loja e o servidor não dá desconto.
  - **E01 Social Club 300G: R$ 219,90 já em 02/01** (ok do dono: "Podemos reajustar o valor da E01 300g"); antes era 05/01. A E03 300G segue em 05/01.
  - **Testado na cópia local, com pagamento de mentira:** 74 caminhos do cliente (entrada por anúncio, e-mail, busca e coleção; carrinho; checkout; Pix e cartão; internet caindo, celular com hora errada, sem cookies, outro fuso; antes, na virada e depois da campanha) e 186 telas em 3 tamanhos, sem erro. Mais 553 conferências automáticas.
  - **Consertado nos testes:** hora do desconto no fuso do cliente; Baby Look que ficava de fora sem aviso; navegador sem cookies; R$ 1 que sobrava depois de "Derreteu tudo"; aviso falso de valor diferente no painel quando o cartão é pago no prazo e avisado depois; e, na loja toda, página que não abre agora se recupera sozinha, em português.
  - **Logo do e-mail:** está certo (o Gmail baixou o logo 7 vezes em 24 h). Quem bloqueia imagens vê "LENTO" em vermelho.
  - Painel: cartão "Desconto com pressa" com as 4 etapas (carrinho, finalizar, pedido, pago). Base para comparar: 59 carrinhos, 7 checkouts, 1 pago (24 a 30/12).
  - **Kit da campanha** (`design/campanhas/pressa/`, textos e links no README de lá): a camiseta de verdade como picolé, com a gota "−R$ 1". Banner, vídeo de 10 s em 9:16 e 4:5 com som próprio, imagem de anúncio, carrossel "Sabores da casa" (7 telas) e 3 stories. Zero crédito de IA; crítica do `diretor-de-arte` aplicada.
  - **Banner da home: aprovado e ligado** (dono: "Banner e anúncio"). Entra à meia-noite com a campanha, leva às camisetas e some para quem já viu o desconto derreter. Desligar: `PRESSA.banner = false`.
  - **Dois anúncios do vídeo, um por trilha: PUBLICADOS em 01/01 às 14h07** (dono: "Publicar os dois") e aprovados pela Meta no mesmo dia. Começam sozinhos em 05/01. Conta **LENTO** `2217387879164974`, para a recarga não ser dividida com a Frio e a Duet, que ficam na conta antiga e não foram tocadas. Campanha `120253035920970493`, conjunto `120253035922230493`; anúncio "I Like It" `120253035924730493` (criativo `1224570397189999`, link `picole-ilikeit`) e anúncio "Clean Exit" `120253036646040493` (criativo `1006333805628091`, link `picole-cleanexit`). Dividem a mesma verba; `/admin/interesse` mostra qual trouxe mais carrinhos. De 05/01, 6h, a 18/01, 23h; Brasil, 20 anos ou mais, público aberto, otimizado para carrinho (pixel `401002402350096`). **R$ 10 por dia** (dono, 01/01: "Baixar para 10"): a recarga foi de R$ 62, que dão R$ 54 de anúncio, e assim o saldo vai até 10/01 e pega os dias de pagamento. Se vender, recarregar e voltar para R$ 20, com o ok dele.
  - **Músicas da Magnific: usar sem crédito** (decisão do dono, 01/01: já usou outras vezes, sem problema). "I Like It" é a mesma do vídeo V7a. Não perguntar de novo.
  - **Quem clica no anúncio** cai em `/produtos` com as 6 camisetas do vídeo no topo (`src/lib/listing-order.ts`).
  - **Cuidado com o texto:** "R$ 20 por camiseta" parece o preço da peça. Escrever sempre "R$ 20 OFF".
  - **No painel:** o cartão "Anúncios agora" ganhou a situação "agendada", com a data, e avisa quando uma campanha vai começar em conta sem saldo (`src/lib/meta-ads-live.mjs`).
  - **Falta:** avisar o dono perto de 09/01, quando o saldo da conta LENTO estiver no fim; ok para cada post e story; conferir a loja logo depois da meia-noite.
- **01/01, tarde: New Luxury a R$ 219,90 e duas cores novas, publicadas com o ok do dono ("Publicar tudo").** Pedido dele na conversa do designer.
  - **Preço:** de R$ 229,90 para R$ 219,90 em todas as cores, sem preço riscado. Margem conferida com o frete real de 5 regiões, com e sem o desconto com pressa: fecha.
  - **Cores novas na mesma página:** "Chumbo e azul" (YouDraw `d5696bb2-b97b-4a1f-b737-1dd2308dd221`) e "Chumbo e rosa" (`bb8452b0-b4e9-4bcb-9f12-09a6b94fd015`), P ao XG, 4 fotos cada. Na cópia local: as 25 opções clicadas uma a uma levam ao SKU certo, as compras de teste fecharam e o catálogo sai com as 25 linhas.
  - **Como foi ao ar:** `applyNewLuxuryCores` em `scripts/migrate.mjs`, uma vez só; não apaga nem reordena o que já existia.
  - **NEW LUXURY Preto** (`10bcee7b-2668-4254-89af-39822dd48984`): o dono tirou do lançamento. Não publicar e não apagar.
  - **Story da New Luxury** refeito com o preço novo. Só sai com o ok dele.
  - **Painel:** o importador da YouDraw não duplica mais uma peça que já está na loja como cor de outra.
- **01/01: fim da promoção conferido.** O desconto progressivo saiu sozinho à meia-noite (61 páginas sem sobra; 4 camisetas cobram só o Pix de 10%). Ficou o banner "3 peças + ecobag de brinde", do painel e sem data de saída: desligado a pedido do dono. **Brinde da ecobag encerrado** (ok do dono: "Pode encerrar"): `GIFT = null` em `src/lib/promo.ts`; lá está como religar. O dono tem uma ideia para a campanha nova.
- **31/12, 21h: texto dos 7 anúncios trocado** (aprovado em 28/12). Saiu o "até 31/12"; entrou "Camisetas a partir de R$ 119,90", Pix 10% e frete grátis. Os 7 com o criativo novo, ligados e em análise na Meta às 21h04; vídeo, link, público e verba iguais. O nome interno dos anúncios ainda diz "até 31/12" (só nós vemos). Os outros 2 carrosséis não citavam desconto e não foram tocados. **Saldo da conta antiga: R$ 0**, anúncios sem entrega até o dono recarregar. O 1º e-mail de entrega (chegou uma parte, #1019) saiu às 15h21, uma vez só.
- **31/12, tarde: rastreio completo na página do pedido e e-mails de entrega, publicados** (ok do dono: "Publicar tudo") (pedido do dono, depois de um cliente receber 1 de 2 pacotes e estranhar).
  - **Causa:** a loja guardava um código só; o segundo pacote tomava o lugar do primeiro, e o e-mail "a caminho" dizia que todas as peças tinham saído. A ecobag de brinde saiu de outro lugar que as camisetas (#1019).
  - **O que entrou:** a página do pedido mostra cada pacote, as peças dele, onde está e o caminho inteiro; o painel mostra o mesmo. O dono recebe e-mail se houver problema na entrega ou pacote parado há 6 dias.
  - **5 e-mails automáticos ao cliente:** a caminho por pacote, 2 pacotes, saiu para entrega, chegou uma parte, chegou tudo. Cada um sai uma vez. Desligar: `APROVADO_PELO_DONO`, `src/lib/envio.ts`.
  - **Brinde:** "no mesmo pacote" virou "pode chegar em um pacote separado" (carrinho, página da peça e descrição da ecobag).
- **31/12, manhã: comprador bloqueado** (pedido do dono). O CPF e os e-mails dos pedidos de teste de 30/12 (#1028 a #1034) não compram mais, nem recebem lembrete ou e-mail do clube. Conferir na linha `[seguranca] bloqueados` do log da publicação. Próximos: botão "Bloquear comprador" dentro do pedido. No mesmo lugar, "Registro para boletim" monta o texto da ocorrência com horários e IPs (o dono quer registrar boletim online). Limite: quem troca de CPF e de e-mail passa; aí valem os limites de tentativas. A entrada no painel de 30/12, 23h43, foi do dono.
- **30/12, noite: painel com segunda chave** (o dono confirmou que não pediu teste de segurança a ninguém e pediu reforço).
  - **Código no e-mail:** aparelho novo pede, além da senha, 6 números que chegam nos e-mails de aviso do dono (`ADMIN_NOTIFY_EMAIL`). O aparelho fica liberado por 90 dias. Quem já estava dentro continua.
  - **Minha conta:** trocar a senha tira os outros aparelhos; botão "Sair de todos os aparelhos"; senha nova com 10 caracteres ou mais.
  - **Avisos por e-mail:** aparelho novo, senha trocada, administrador novo e tentativas barradas (no máximo 1 a cada 6 horas por assunto).
  - **Emergência, se o e-mail falhar:** `ADMIN_SEM_CODIGO=1` na Vercel e um Redeploy; apagar depois.
- **29/12, tarde: lançamentos antecipados a pedido do dono, banner novo do desconto e carrossel melhor.**
  - **À venda já:** F*CK THE PACE e Lucky (300G, R$ 219,90) e a **E08** (Suedine, R$ 139,90), nome por código escolhido pelo dono: não depende mais do INPI. Endereço `/produto/camiseta-e08-oversized-suedine`.
  - **New Luxury (Boxy), R$ 229,90** (desde 01/01, R$ 219,90; era o preço da tabela por tecido): off-white, branco e chumbo, P ao XG, com o banner "O novo luxo tem corte boxy." (vinho e dourado; a 1ª versão, preta e vermelha, o dono não gostou) (`design/banners/v5/`). Tabela de medidas própria desde 01/01 (print do dono do guia da Heavy Boxy): a padrão da loja não vale para o corte boxy. No mesmo dia, **todas as 38 peças de vestir** ganharam a tabela da própria modelagem, lida na Loppi, a vitrine oficial da YouDraw, e conferida com o print do dono; a tabela genérica da loja deixou de existir. Ecobag fica sem (nem a vitrine deles mostra).
  - **F*CK THE PACE com a estampa nova** (dono, opção B): a nota de rodapé virou "Greece, 336 BC. Nobody asked.". Produto refeito na YouDraw (`ecb61422-20f3-49b7-b595-990777628499`, artes 139587 e 139588) e loja religada: SKUs, fotos, texto e banner. O antigo (`85d75e2f-3f57-4f50-871e-c44dfce8478f`) segue ativo lá e não é mais usado: inativar só com o ok do dono.
  - **E-mail do clube "A única pressa do ano acaba quinta": ENVIADO em 29/12 às 21h27, 9 enviados, 9 entregues, 0 falhas** (conferido na Resend; ok do dono: "por mim, poderia enviar hoje"). Lista do clube menos quem saiu, uma vez só (marca `newsletter:pressa-do-ano-29-12:v1`). Três horários em `vercel.json` (a partir de 20h45 e 21h45; reserva às 9h de 30/12); o primeiro que passar envia, os outros não repetem. Conferir no log `[newsletter] pressa do ano 29/12: N enviados`. Origem dos links: `utm_source=email`, campanha `pressa-do-ano-29-12`. Prévia em `design/emails/ultima-chamada/previa/`.
  - **Pedidos estranhos de 30/12 à noite:** pedidos sem pagamento feitos por alguém testando a segurança da loja. Nada pago, nada enviado. Reforços publicados: limite de tentativas (`src/lib/limites.ts`, tabela `rate_limits`), textos do checkout mais rígidos, conferência do valor pago, cabeçalhos de segurança, e a linha `[seguranca]` no log da publicação (contas do painel e última entrada).
  - **Revisão geral da loja (29/12, tarde), com o dono dormindo:** 69 páginas no celular e no computador sem erro, foto quebrada ou link morto; 93 páginas de cor (as que os anúncios abrem) no ar; compra até o QR Code do Pix em 4 aparelhos e 29 situações difíceis de pagamento, tudo certo (na cópia local, com pagamento de mentira). Na Vercel, nenhum erro em página de cliente em 7 dias.
  - **Corrigido na revisão:** preço cortado no carrinho em Android de 360 px; carrinho do iPhone mostra as peças (antes o rodapé tomava a tela); fotos dos cartões ~6x mais leves (linha 300G: de 5,3 s para 1,1 s em internet fraca); fotos ficam guardadas no navegador; mapa do site e robots para o Google; título na página inicial e descrição nas coleções.
  - **Clube:** quem compra entra na lista sozinho (origem "Compra"), e quem já tinha comprado entrou de uma vez. Nenhum e-mail foi enviado. O checkout e a política de privacidade avisam. Painel: Clientes e leads.
  - **New Luxury no corpo** (branca e off-white, `design/c17-janeiro/new-luxury/modelo/`): decisão do dono, só no Instagram; não pôr na loja (a camiseta da foto não é a boxy).
  - **5 stories prontos** (desconto, New Luxury, F*CK THE PACE, Lucky e E08) em `design/stories/2026-12-29/prontos/`; o dono posta hoje, com links `utm_source=instagram&utm_medium=story`.
  - **Preços da E01 e da E03 300G:** continuam para 05/01, como aprovado.
  - **Banners:** os 3 da linha entraram somados aos que já existiam. O do desconto virou "A única pressa do ano." (degraus de 15, 20 e 25%, selo "ecobag de brinde a partir de 3 peças" e contador ao vivo até 31/12, 23h59), com crítica do diretor de arte aplicada. Voltar ao antigo: `hero-1-progressivo-v3-*` em `src/lib/promo.ts`.
  - **Carrossel:** 3 s por banner (4 s no do contador), volta contínua, setas no computador, indicadores maiores e botão de parar.
  - **Vitrine no computador:** com o mouse em cima, a peça mostra a foto com modelo; sem ela, a frente (na ecobag, o verso). Só 13 peças têm foto com modelo na cor da capa. No celular nada mudou.
  - **Vigiar:** reprovação de anúncio na Meta (a F*CK THE PACE aparece agora na loja), em 30/12 e até 02/01; toques em Comprar das peças novas.
- **28/12, noite: som novo confirmado pelo dono. Troca do texto dos 7 anúncios aprovada** e marcada para 31/12, 21h (detalhes no `PLANO.md`). #1023 (R$ 271,82, RJ, 27/12 16h02) não estava pago na leitura de 27/12 à noite.
- **28/12, noite: som de pedido do painel refeito** (`src/lib/order-sound.ts`): mais alto e longo, em pedido novo e em pedido pago; botão "Ouvir som"; não fica mais mudo depois de recarregar (pede 1 clique) e continua com a aba escondida. **Anúncios, 22h43:** R$ 112,71 de R$ 180 na semana, 0 pedido pago, saldo R$ 24,85 de anúncio (cerca de 1 dia). A rotina das 08h40 de 28/12 não rodou na hora. 27 e 28/12 na Meta: carrossel principal R$ 18,30, 49 visitas, 18 toques em Comprar, 2 checkouts; V6 (Frio) R$ 22,57, 70 visitas, 4 toques.
- **Pix dentro da loja LIGADO e testado pelo dono** (pedido de teste #1025, item de teste, R$ 4,50: pago e atualizado rápido na tela). #1025 é teste: não contar como venda. Falta o gerente ler `[mercadopago]` e `[pix]` no log e medir o E-06.
- **27/12, tarde: Mercado Pago conectado e aplicação "LENTO" criada** (1454222261117294, Checkout Transparente, API de Orders). Aviso de pagamento salvo para `/api/webhooks/mercadopago`, evento `order`. As ferramentas entram pelo conector "mcp". Não mexer nas outras 3 aplicações da conta (2 Shopify e AgilShop). **Falta do dono:** conferir a chave Pix, ativar a produção e pôr o Access Token na Vercel; depois o gerente publica e confere.
- **Ciclo de 27/12 (08:40) e semana de 20 a 26/12: 1 venda em 7 dias. Dos 3 pedidos que o anúncio trouxe, 2 não foram pagos.**
  - **Semana do teto (24 a 30/12), às 08h41:** R$ 69,08 de R$ 180, 0 pedido pago. Na loja, de 24 a 26/12: 11 pessoas no carrinho, 4 no checkout, 1 pedido (#1022, R$ 139,90), sem pagamento. Saldo da conta antiga: R$ 77,97 na tela da Meta, R$ 68,50 de anúncio, até 30/12. Mês: R$ 481,35 em 3 pedidos.
  - **26/12:** Frio R$ 8,15, 23 visitas, 1 toque em Comprar, 1 checkout; Duet R$ 7,81, 18 visitas, 1 toque. As duas entregam todos os dias e nenhum anúncio foi reprovado.
  - **Números da semana:** tabela "Resultado por semana" do `CRESCIMENTO.md`. Os portões seguem fechados: a verba não sobe.
  - **Checkout novo:** ninguém abriu desde 26/12, 18h29; a linha "checkout parou em" é a mesma da linha de base.
  - **Anúncios depois de 31/12, lidos um por um:** os 6 vídeos prometem "Desconto progressivo: até 25% OFF" no título e no texto; 1 carrossel (120257366339300321) diz "vai só até 31/12. Depois volta o preço cheio"; os outros 2 carrosséis não falam de desconto. As imagens dos vídeos só citam frete grátis, então basta trocar o texto. Proposta em `PLANO.md`, à espera do ok.
  - **Mercado Pago:** o plugin oficial chegou nesta conversa em 27/12, mas sem login. Na conta do dono há um conector chamado "mcp" (o nome que o plugin usa), conectado, com as ferramentas ainda fora desta conversa. Elas costumam entrar na próxima mensagem dele ou num chat novo.
  - **INPI:** a entrada do site voltou em 27/12, 08h42, mas a busca ainda dá erro. Tentar de novo nas próximas rotinas.
- **26/12, 18:29: no ar o checkout curto e a linha 300G, com o "publicar" do dono.** O Pix dentro da loja está publicado, mas desligado até a chave do Mercado Pago entrar na Vercel.
  - **Pedido dele (26/12):** "300G" no lugar de "Heavy", E01 e E03 a R$ 219,90 em 05/01, página só da linha, banners por data e três lançamentos. Post, story e e-mail só com o ok dele em cada um.
  - **Conferido no ar:** nome 300G nas páginas e nos 3 catálogos, com os mesmos 460 itens, preços e endereços de antes; as 9 variações G3 esgotadas; 18 de 18 fotos abrindo; peças futuras fora da loja e dos catálogos; painel trancado; caminho de compra até o botão de pagar em 3 celulares; nenhum erro no servidor.
  - **Onde está:** na main (`a3fc8ef`). Para voltar atrás: publicação anterior na Vercel (`c5894f2`); o nome e o G3 ficam no banco e se trocam no painel.
  - **O que entra sozinho, na data** (`src/lib/lancamentos.ts`):

    | Data | O que muda |
    | --- | --- |
    | Na publicação (feito) | nome 300G na E01 e na E03; G3 delas como esgotado (está sem estoque na YouDraw em todas as cores) |
    | Sex 01/01 | banner "Trezentos gramas" em 1º, página `/colecao/300g` ("A azul da foto chega na terça, 5 de janeiro") |
    | Ter 05/01 | F*CK THE PACE 300G a R$ 219,90 com o banner dela; E01 e E03 300G passam a R$ 219,90 |
    | Qua 13/01 | Fora do Gancho (Suedine) a R$ 139,90. **Travada no código** até a busca do nome no INPI |
    | Qua 20/01 | Lucky 300G a R$ 219,90 com o banner dela |

  - **Meta (só leitura, nada mudou nas campanhas):** os 6 vídeos não citam nome nem preço dessas peças. Os 3 carrosséis usam o catálogo: o nome "300G" entrou nele na leitura das 19h03 de 26/12 (conferido às 21h11) e a E01 aparece com o preço novo a partir de 05/01 (foi 24% das exibições do carrossel de 20 a 26/12). Trocar o catálogo não está na lista de [edições que recomeçam o aprendizado](https://www.facebook.com/business/help/316478108955072). A F*CK THE PACE fica **fora dos catálogos** da Meta, do Google e do Pinterest: a Meta não aceita palavrão nem disfarçado com símbolo ([regra](https://www.facebook.com/business/help/1246599319516044)). A análise da Meta pode olhar também a [página de destino](https://transparency.meta.com/policies/ad-standards/), e os carrosséis abrem a página inicial, onde o banner dela aparece desde 05/01: conferir as reprovações na rotina de 05 a 08/01.
  - **Sobras no catálogo da Meta (achado em 26/12):** o catálogo tem 493 itens e a loja manda 460. As 33 que sobram são variações que já saíram da loja (Low Cortisol 18, E01 300G bege 6, Dopamine off-white 6, XG da E01 Suedine 3): a leitura de hora em hora não apaga o que some daqui. De 20 a 26/12 elas levaram 59 das 621 exibições dos carrosséis, e 44 mostraram estampa que não é mais vendida (E01 bege com o desenho creme, 23; Low Cortisol ainda sem centralizar, 21). **Escondidas em 30/12** (o dono viu a Low Cortisol torta num anúncio). Regra do dono: peça ou variação que saiu da loja é escondida no catálogo sem perguntar, na mesma hora.
  - **® no peito:** a regra é não usar. Está em 18 peças, entre elas a E01 e a E03. Os arquivos sem o ® da E01 e da E03 estão em `design/c17-janeiro/peito-sem-r/`, no mesmo tamanho e na mesma posição. A troca é do dono, no painel da YouDraw; SKU e custo não mudam. Depois, refazer as fotos da loja.
  - **Textos do desconto:** o item "Até 25% OFF levando mais" da faixa de benefícios e o aviso dos moletons SALE "fora do desconto progressivo" agora somem sozinhos junto com o desconto, em 01/01. Conferir no ar nesse dia.
  - **Fotos:** as 18 fotos de detalhe de 8 camisetas que não abriam voltaram.
  - **Checkout:** do número da casa ao botão de pagar, 395 px no ar (eram 612) no celular de 390 px; 368 com o Pix na loja. **Linha de base para medir** (log `[funil] checkout parou em`, desde 14/12, às 18:28 de 26/12): 13 visitas abriram; 2 só abriram, 1 parou no e-mail, 5 no endereço e 5 tocaram em pagar. O log soma tudo: para ler o checkout novo, subtrair estes números.
  - **Falta do dono:** ligar o conector do Mercado Pago no Claude (passo a passo enviado em 27/12; depois o gerente cria a aplicação) e pôr a chave, só na Vercel, e uma foto da tabela de medidas da Oversized Texture no painel da YouDraw (a tabela padrão da loja não tem G2).
  - **INPI:** a busca de marcas esteve fora do ar em 26/12, à tarde e à noite (última tentativa às 21:13). Tentar de novo nas próximas rotinas.
- **Ciclo de 26/12 (08:40): dentro do teto, sem venda nova. Quem chega ao checkout não conclui.**
  - **Semana 24 a 30/12, às 08h41:** R$ 52,65 de R$ 180, 0 pedido pago. Saldo da conta antiga: R$ 96,57 na tela da Meta, que dão R$ 84,84 de anúncio, uns 3 dias (até 29/12). Mês: R$ 481,35 em 3 pedidos.
  - **Desde 24/12 (Meta, em toques):** Frio R$ 23,81, 58 visitas, 5 toques em Comprar, 1 checkout; Duet R$ 28,54, 110 visitas, 8 toques, 2 checkouts. Nenhuma compra. Visita a R$ 0,31. As duas campanhas entregam todos os dias e nenhum anúncio foi reprovado.
  - **Onde trava (vídeo V6, desde 15/12, em pessoas):** 7 abriram o checkout, 4 saíram antes de tocar em pagar, 2 pararam na InfinitePay (#1020 e #1022) e 1 comprou (#1019). Amostra pequena, indício.
  - **A última tela do checkout está longa:** no celular, entre o número da casa e o botão "Ir para o pagamento" há uns 8 avisos e quase uma tela inteira de texto; metade explica a InfinitePay e o código do WhatsApp. Com o Pix dentro da loja esses avisos somem. Outra causa possível, que não sai agora: o prazo conta a partir de 05/01 e aparece nessa mesma tela.
  - **Página do anúncio (E-04), parcial:** desde 25/12, 17h10, 3 de 23 pessoas do V6 puseram no carrinho; antes eram 3 de 50. Bom sinal, ler em 01/01.
  - **Checkout abandonado:** depois do #1022 não entrou pedido novo. Duas pessoas deixaram o contato no checkout e não fecharam (25/12 à tarde e 26/12 de madrugada). O 1º lembrete já saiu para as duas; o 2º delas e o do #1022 saem sozinhos.
- **25/12, noite: e-mails dentro do painel, publicados com o "pode" do dono e já em uso.**
  - **Pedido dele:** abrir e enviar e-mails de dentro do sistema, com as duas caixas da Resend (Contato e Admin), bonito e organizado.
  - **Como ficou:** menu **E-mails** no `/admin`, com o número de não lidas. Lê, responde, responde a todos, encaminha, escreve, anexa (até 4 MB), busca, arquiva e manda para o spam ou a lixeira (30 dias). O rascunho fica salvo no aparelho. Tudo ao vivo na Resend: nada é copiado para o banco.
  - **O que ajuda a vender:** quem escreveu e tem pedido ou carrinho parado aparece com o cartão do pedido e um botão que põe o link certo na resposta (pagar, rastrear ou voltar ao carrinho).
  - **Proteção:** o e-mail recebido é limpo e aberto num quadro isolado, imagem de fora só carrega com um toque, e remetente que não confere ganha aviso de golpe.
  - **Custo:** zero. O plano grátis da Resend dá 100 e-mails por dia e 3.000 por mês, somando enviados e recebidos.
  - **Painel:** a sessão é conferida na porta (`src/proxy.ts`) e em cada página. `npm run test:painel` confere.
  - **Em uso desde a mesma noite:** o painel ganhou uma chave só dele ("e-mail painel", na Vercel como `RESEND_INBOX_KEY`), e a chave "loja" segue só enviando, o que é mais seguro. O dono abriu as duas caixas e pôs o nome de remetente (Contato sai como "LENTO"). Registro da Resend: mais de 120 chamadas do painel, todas certas.
  - **Envio de verdade testado pelo dono em 26/12:** funcionou.
- **25/12, tarde: ordem nova e cor certa no ar, remarketing pausado. O dono não quer mexer nas campanhas que rodam; o próximo passo é o pagamento.**
  - **Publicado às 17h10** (`93d89a7`, conferido no celular): quem vem do V6 vê primeiro as 6 camisetas do vídeo; as ecobags ficam no fim de "Ver tudo" para todos. Medir por 7 dias (E-04 do `CRESCIMENTO.md`).
  - **Remarketing | Catálogo pausado pelo dono às 17h07:** nunca teve exibição. Volta como segunda etapa quando houver uns 1.000 visitantes em 30 dias (hoje, uns 350 abriram produto desde 29/11). Não reativar sem "pode".
  - **Pedido #1022** (13h41, R$ 139,90, E01 Suedine, veio do V6): sem pagamento até 17h. O 1º lembrete saiu às 14h55 e o 2º sai sozinho em 26/12. O V6 soma 3 pedidos e 1 pago, então a etapa de pagamento é o próximo gargalo (indício).
  - **Catálogo × vídeo V6, desde 14/12 (amostra pequena, indício):**

    | | Gasto | Visita | Pessoas no carrinho | Checkout | Pedidos |
    | --- | --- | --- | --- | --- | --- |
    | Carrossel do catálogo (Duet) | R$ 16,61 | R$ 0,26 | 3 (R$ 5,54 cada) | 0 | 0 |
    | Vídeo V6 (Frio + Duet) | R$ 106,31 | R$ 0,53 | 16 (R$ 6,64 cada) | 6 | 3, 1 pago |

    No carrossel, 55 anos ou mais levou 16% do dinheiro e nenhum carrinho; fora do Facebook e do Instagram foram R$ 1,76, sem toque em Comprar.
  - **Cor certa no ar desde 17h46** (`5937a90`, com o "pode" do dono): o cartão do catálogo abre a peça na cor que mostra (`/produto/<peça>/<cor>`, também no Google e no Pinterest). Conferido na loja: 66 de 66 cartões de peças com mais de uma cor (antes eram 24). A Meta releu o catálogo às 17h47: 460 itens, 0 erro.
  - **O cartão não mostra preço** em nenhum formato (Stories, feed do Facebook, feed do Instagram). No Facebook ele entra no título do cartão (`{{product.price}}`); no Instagram, só no texto do anúncio ou na própria foto.
  - **Poder aquisitivo:** a Meta só filtra por renda nos EUA (e, para alguns anunciantes, na Índia). iPhone não serve de atalho: levou 72% da verba sem nenhuma compra, e a única compra veio de Android.
  - **Regra do dono (25/12, 17h35): não pausar nem mudar as campanhas que estão rodando** (Frio e Duet), principalmente a do vídeo que vendeu. A proposta de deixar a Duet só com o catálogo fica recusada. Segue valendo a trava do teto semanal, que ele já tinha aprovado.
  - **Opinião pedida por ele (precisa de conversão ou de impressão?): conversão, no fim do funil.**
    - Pessoas vindas dos anúncios desde 29/11: 269 abriram um produto, 27 puseram no carrinho, 10 abriram o checkout, 3 fecharam o pedido e 1 pagou (indício, poucos pedidos). A visita custa R$ 0,48 desde 14/12 (R$ 132,71 em 276 visitas): gente chega.
    - Campanha nova agora: não. A Frio fez 11 carrinhos e a Duet 13 nos últimos 7 dias, e a Meta fala em cerca de 50 resultados por semana em cada conjunto para o aprendizado estabilizar ([fase de aprendizado](https://www.facebook.com/business/help/112167992830700)). Anúncio novo no conjunto, criativo ou público trocado recomeçam o aprendizado ([edições significativas](https://www.facebook.com/business/help/316478108955072)).
    - Preço no catálogo: faz sentido (menos curioso, mais comprador), mas só na troca obrigatória da virada do ano, porque pôr o preço é trocar o anúncio. Os números a favor são da Confect, que vende ferramenta para isso e não explica o método: 31% mais retorno com público novo e 16% menos cliques ([estudo](https://confect.io/blog/showing-prices-in-dynamic-product-ads)). No Instagram, que leva 80% da verba do catálogo, o cartão não mostra preço.
  - **Etapa de pagamento, resposta da documentação da InfinitePay** ([página](https://www.infinitepay.io/checkout-documentacao)): contato e código de verificação "aparecem sempre"; o cartão "fica sempre ligado", então não há link só de Pix; não existe API que devolva o QR code ou o copia e cola, nem dá para abrir a tela dentro da loja. Ou seja, o atrito não sai por lá. As 3 vendas reais do site (#1003, #1004 e #1019) foram no Pix.
  - **Proposta, que espera o "pode": Pix dentro da loja.** No fim do checkout, "Pagar com Pix" mostra na nossa página o valor final, o QR code e o copia e cola; a confirmação é automática. InfinitePay continua para cartão e Apple Pay. Fornecedor sugerido: Mercado Pago, 0,99% por venda no Pix, na hora e sem mensalidade ([taxas](https://www.mercadopago.com.br/ajuda/33399)), com [QR code e copia e cola pela API](https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/payment-integration/websites/pix) e conta para vender com CPF ([conta](https://www.mercadopago.com.br/blog/como-abrir-conta-pf-digital)). **A confirmar ao abrir a conta:** se ela libera a chave de produção da API sem CNPJ. Custo por pedido de R$ 139,90: R$ 1,39 (na InfinitePay o Pix é grátis).
- **Ciclo de 25/12 (08:40): a conversão trava antes do carrinho, e a suspeita é a página que o vídeo abre.**
  - **Semana 24 a 30/12, às 08h54:** R$ 31,74 de R$ 180, 0 pedido pago. Saldo da conta antiga: R$ 120,42 na tela da Meta, que dão R$ 105,79 de anúncio, uns 4 dias (até 29/12). Mês: R$ 481,35 em 3 pedidos. Loja em 24/12, em pessoas: 73 viram produto, 4 puseram no carrinho, 1 abriu o checkout, 0 vendas.
  - **Importação do gasto: rodou sozinha** às 06h56 (`origem: cron`, as duas contas, ok).
  - **Achado:** o vídeo V6 (R$ 98 dos R$ 124 das campanhas Frio e Duet e origem dos 2 pedidos da Meta, #1019 e #1020) mostra 6 camisetas e abre `/produtos`. Ali, 6 dos 8 primeiros produtos são ecobags (no ar desde 23/12, 01h06), e as 6 camisetas do vídeo ficam nas posições 33 a 43 de 45, de 8 a 11 telas abaixo no celular.
    - Das pessoas que vieram do V6 e abriram um produto, puseram algo no carrinho **13 de 44 até 22/12 e 3 de 50 de 23 a 25/12, 17h10** (de manhã eram 1 de 40).
    - Descartado: troca de campanha (o mesmo anúncio na Frio foi de 16 toques em 70 visitas para 3 em 58), lugar do anúncio (Stories eram 58% das visitas e viraram 61%) e problema geral da loja (quem não veio de anúncio de vídeo nem do carrossel: 9 de 67 e depois 5 de 25).
    - Não descartado: o Natal e o aviso da pausa de fim de ano, que entrou na página do produto no mesmo dia. Por isso é indício forte, não prova.
  - **Correção publicada em 25/12, 17h10** (`src/lib/listing-order.ts`)**:** Quem vem do V6 vê primeiro as 6 camisetas do vídeo; para todos, as ecobags vão para o fim de "Ver tudo". Busca, filtro e ordem escolhida não mudam. Vídeo novo no ar = incluir as peças dele em `AD_SLUGS`, com o `utm_content` do link.
  - **Remarketing | Catálogo (120257341076590321, R$ 6/dia): zero exibição desde 18/12**, sem erro e aprovado. Causa provável: otimiza por compra (o pixel tem 1) num público pequeno demais (só quem viu produto do catálogo). **Pausado pelo dono em 25/12, 17h07.** Quando voltar: público "LENTO | Visitantes site 30d" (120257111301900321), otimizar por carrinho e trocar o texto "frete grátis acima de R$ 90", porque hoje o frete é grátis em todo pedido.
  - **Quem responde ao anúncio (indício, desde 14/12, em toques):** homens de 18 a 34 anos fizeram 19 de 32 toques em Comprar com 27% da verba; mulheres, 3 com 28%. Reels: R$ 2,14 por toque; feed: R$ 3,92; Stories: R$ 5,19. Pode virar proposta de foco, com a mesma verba, quando houver mais carrinhos.
  - **Resolvido:** o #1020 recebeu os 2 lembretes (22/12 15h30 e 23/12 12h51) e não pagou. O #1003 é a compra do dono; não há avaliação de cliente esperando aprovação.
  - **Log do deploy, linhas novas (só contagens):** `[funil-anuncio]` (pessoas por anúncio e por dia, peças abertas e no carrinho), `[avaliacoes]` (por situação) e a data dos lembretes em `[pedidos]`.
- **TikTok, 10 posts da virada: os 10 agendados** na @lento_oficial pelo TikTok Studio e conferidos na lista em 25/12 à 01h17 (data, hora, legenda e capa). Ok do dono: "Agendar os 10 / Insta e Tiktok" (24/12) e "Sim, por favor. Pode fazer." (25/12, 00h27, por voz), pra versão em tela cheia e pra troca dos 2 antigos.
  - Domingo 27/12 18h (rótulo de IA) · Fica pronto 29/12 12h · Metas 31/12 11h · Março 01/01 11h · Só mais cinco 03/01 18h · Long Coffee 06/01 12h (rótulo de IA e "Sua marca") · Tô lendo 08/01 12h · Praia 10/01 9h ("Sua marca") · Visita 12/01 18h · Brigadeiro 15/01 16h.
  - Todos em tela cheia (1080x1920), públicos, sem música, sem gasto. As versões antigas de Só mais cinco e Visita, com faixas pretas, foram excluídas depois que as novas entraram (dá pra restaurar por 30 dias).
  - Aprendido: o TikTok Studio agenda fotos até 30 dias à frente, de graça, em horário de Brasília. Texto fica entre y 220 e 1660 e, da metade pra baixo, até x 900.
  - Falta: ver se saem (o primeiro, dom 27/12 18h).
- **Instagram:** a rotina de domingo e o story de 27/12 (15h) foram pausados pelo dono em 25/12 à 00h26. Não religar.
- **Saldo e gasto dos anúncios na hora: funcionando (24 e 25/12, plano aprovado pelo dono):** o dono liberou o saldo na Meta e guardou a chave em 24/12 às 23h28. O gerente lê a qualquer hora com `curl -s https://lentoclub.com.br/api/relatorio/anuncios`; o dono vê o mesmo no cartão "Anúncios agora" do `/admin`. Como ler os campos: `CRESCIMENTO.md`, "Saldo e gasto na hora".
  - **Saldo em 24/12, 23h30:** conta antiga R$ 125,78 na tela da Meta, que dão R$ 110,50 de anúncio, uns 4 dias (até 28/12 à noite). Conta nova R$ 0,07, sem campanha rodando. O saldo acaba antes do teto da semana (R$ 27,17 gastos de R$ 180; 0 pedido pago).
  - **Regra do imposto, provada:** o saldo da Meta vem com os 12,15% dentro, e cada R$ 1 de anúncio tira R$ 1,14 dele. A primeira versão do cartão fazia a conta ao contrário e mostrou R$ 143,18 por alguns minutos; corrigido na mesma noite.
  - **Despesas de anúncio no painel: em dia.** A importação entrou inteira em 24/12 às 23h26, quando o dono abriu o painel: R$ 357,90 desde 02/12 (era R$ 263,64), 19 dias gravados e os lançamentos manuais retirados. "Falta para empatar" subiu junto: é gasto que já tinha acontecido.
  - **Importação das 06:17:** rodou sozinha em 25/12 (às 06h56). Se um dia falhar, não falta gasto: ela também roda quando o painel ou o relatório são lidos.
  - **Rotina das 08:40:** texto trocado em 24/12 às 23h33 (troca aprovada no plano). Lê saldo, gasto, teto e faturamento pelo relatório e avisa com saldo para menos de 2 dias; o conector da Meta fica para carrinhos, detalhe por anúncio e pausar. Horário, 5 linhas, proibições e teto iguais.
  - **Imposto da Meta no painel: "Agora não" (dono, 25/12).** As despesas de anúncio seguem sem os 12,15%, como a Meta mostra o gasto. Para saber o custo real, dividir por 0,8785 (R$ 357,90 = uns R$ 407,40). Não perguntar de novo; só se ele puxar o assunto. O teto de R$ 180 por semana também é contado sem o imposto.
- **Instagram, 10 posts da virada (24/12, ok do dono: "Agendar os 10 / Insta e Tiktok"):** 27/12 a 15/01, datas e horas em `gestao/SOCIAL.md`. Mídia nova em `public/social/editorial/` (52 JPEG, pastas 2026-12-27 a 2027-01-15); as tarefas prontas, com texto e horário, em `gestao/social/agendar-10-posts-virada.json` (uma tarefa única por post, sessão nova, ambiente pod). Os 10 passaram na conferência.
  - O que mudou: capas com gente em foto real e retrô de arquivo público dos EUA, sem IA nas fotos das capas novas e sem crédito do Higgsfield. Dois posts novos a pedido dele: "As metas de 2026 ainda tão na embalagem" (31/12) e "O ano só começa em março" (01/01).
  - O que ele decidiu: gostou das capas novas; no Guia do fiapo, "Deixar a antiga" (segue 26/12, 11h, sem mudança).
  - **Agendados em 24/12, os 10 (nenhuma falha).** Imagens no ar conferidas (52 de 52: 200, image/jpeg, mesmos bytes do commit). Cada tarefa foi relida depois de criada: nome, horário e texto iguais ao json, ativa. Horários de Brasília e ids:
    - dom 27/12 18h, Sinais de que o seu domingo deu certo: `trig_01FBfB4Fp6TywWRUoM9jkNjo`
    - ter 29/12 12h, Fica pronto quando ficar: `trig_011fNVSmi1WVoK2hX43tcSDJ`
    - qui 31/12 11h, As metas de 2026 ainda tão na embalagem: `trig_012EshH3TK7kQBX2kyVTHx6L`
    - sex 01/01 11h, O ano só começa em março: `trig_01WTmdK4kzhZQygZu5XRPnRu`
    - dom 03/01 18h, Só mais cinco minutos: `trig_01K4KLGZ2KPLTTTgsE9WXawi`
    - qua 06/01 12h, Long Coffee Zero Hurry: `trig_018zavfsGDjqsL5F6VudEVXi`
    - sex 08/01 12h, Tô lendo, deixa recado: `trig_011LYj8yTUdbmf6FWny9dBTL`
    - dom 10/01 9h, O que levar pra praia: `trig_01SjVVvyq8e1CEVkKCSWYtFA`
    - ter 12/01 18h, Sinais de que a visita não vai embora: `trig_01L1UDTsStDPFp8SnMJQUJBM`
    - sex 15/01 16h, Quem inventou o brigadeiro: `trig_01Etij9GA696gz3PrfmzWpz1`
  - O TikTok tem tarefa própria no canal do gerente. A rotina de domingo e o story de 27/12 (15h) foram pausados pelo dono em 25/12 à 00h26; não religar. O story do Long Coffee de 26/12 (12h, `trig_014D3wB2hvUiRxaMqd4JeznS`) foi **pausado pelo dono** em 24/12: a estampa na foto tem o erro "DRESS CODEI NONE". Não religar com essa foto.
- **Pixel da Meta, compra pelo servidor corrigida (24/12, pedido do dono; commits 47071ae e b363f2f):** a venda de 21/12 (#1019) foi recusada pela Meta. No histórico: "Falha ao enviar a compra à Meta: HTTP 400: Invalid parameter". A chave está cadastrada e não foi envio pulado. Causa mais provável: faltava o navegador (`client_user_agent`), que a Meta exige em evento de site. **Só a próxima venda paga confirma.** Não foi reenviada.
  - O pedido agora guarda navegador, IP, `_fbp` e `_fbc` e manda os quatro sem hash. IP e navegador são apagados depois do envio; em pedido nunca pago, com 30 dias (cron diário). Sem `_fbc`, vale a hora do clique (`utm.at`). O `fbclid` guarda até 500 caracteres (era 200). API v27.0 (`GRAPH_VERSION` em `src/lib/meta-capi.ts`).
  - Todo pedido pago ganha uma linha "Meta" no histórico: enviada (e o que faltou), não enviada (motivo) ou falha (motivo detalhado). O log do deploy mostra `[pedidos] Meta #…`. Testes: `npm run test:meta`.
  - Pedidos feitos antes de 24/12 e pagos depois (caso do #1020) não têm o navegador guardado: o envio pelo servidor deve falhar, e a compra só conta pelo navegador.
  - **Falta o teste com código da Meta.** Evento com código de teste conta como evento real, então não simular compra. O dono abre Gerenciador de Eventos → "CD02 - Limpo" (401002402350096) → Testar eventos, deixa a aba aberta e manda o código TEST…; aí sai um evento de teste com outro nome, nunca "Purchase".
  - **Política de privacidade:** seção "Medição de anúncios (Meta)" (hash para contato e endereço; IP, navegador e cookies da Meta sem código; CPF nunca) e saiu o "somente". Patch `paginas:privacidade-meta:v1`.
    - Complemento (24/12, ok do dono: "Publica a frase"): e-mail e celular também podem ir em hash de quem preenche na loja e não conclui a compra. Cobre a correspondência avançada do Pixel, que só deve ser ligada com esta frase no ar. Patch `paginas:privacidade-meta:v2`.
- **Página inicial: Mais vendidos em cima, Lançamentos embaixo (23/12, ok do dono por voz: "Sim"):** a loja abre com as quatro camisetas que já venderam para cliente: E02 Run Club Off-White, Low Endurance, Running Late e Manga Rosa Botânica (pedidos #1004 e #1019, uma de cada). Outras camisetas completam a fileira de 8. Lançamentos vem logo depois, sem repetir o que já apareceu e com no máximo duas ecobags, no fim.
  - Regras e lista fixa das quatro em `src/lib/home-sections.ts` (`HOME_TOP_SLUGS`). A lista é fixa porque o contador do banco (`sales_count`) soma também o brinde e as compras do dono, e por isso punha a Ecobag Sabadin em 1º. Quando outra peça vender, atualizar a lista.
  - Não mudou: sugestões da sacola, página `/produtos?ordem=mais-vendidos` (ainda pelo contador, com a Sabadin em 1º), Sale e banner.
  - **"Todas as camisetas" só com camisetas (23/12, dono por voz: "faz o que tu achar necessário", pela experiência do usuário):** saíram as sete ecobags, e também o moletom e a baby look, que já aparecem em Sale e em Lançamentos. São 12 camisetas à venda, na ordem da loja (`allTeesRow`). As ecobags continuam à venda em Acessórios, no "Ver tudo" e nas duas vagas de Lançamentos.
- **Token do Instagram renovado (24/12, pedido do dono):** o token antigo dava erro 190. Gerado novo no Explorador da Graph API, app **LENTO posts**, com instagram_basic, instagram_content_publish, pages_show_list e pages_read_engagement, e trocado por **longa duração (vale até 22/02/2027; é token de usuário, precisa renovar antes)**. O dono colou em Segredos de rede (host graph.facebook.com) do ambiente **pod**. Teste só de leitura numa tarefa agendada passou (@lento.oficial, cota de publicação 0/100). Reagendados para **hoje 24/12, sem legenda** (ok do dono): Reels "Domingo em movimento" 12h (**pausado em 24/12: o dono não gostou do vídeo; só publica com novo ok**), Story Run Club 15h, Story Espresso balcão 19h (Brasília); cada tarefa checa duplicidade antes de publicar.
- **Instagram, linha nova (23/12, moldes aprovados pelo dono: "Pode produzir", "dá para seguir nessa linha"):** sai "Domingo, 15h", entra a linha de colagem, papel e palavra, com 5 esqueletos (nota, sinais, leitura, peça, uma imagem). Referência de estrutura: @nowdays, nunca arte, texto, marca nem assunto. Regras dele: sem cara de IA (se não fica perfeito, não tenta parecer real), nada repetitivo, carrossel maior com curiosidade e fonte.
  - **10 posts prontos e conferidos.** Cada um só sai com o ok dele. Primeiro ok: **Guia do fiapo, sáb 26/12, 11h** ("Publicar o Guia do fiapo", 23/12). Mídia em `public/social/editorial/2026-12-26/`. **Agendado** em 23/12 à noite: tarefa única `trig_01HjaaJPpmC1Mgv8AB4Gt9Fi`, sáb 26/12/2026, 11h de Brasília; as 7 imagens conferidas no ar (200, image/jpeg).
  - Conferência obrigatória antes de publicar: barra palavra proibida, dia e hora errados, produto não conferido, fato sem fonte e dois seguidos com o mesmo formato ou cor.
  - Foto de modelo da Long Coffee na praia: a estampa tinha "DRESS CODEI NONE" (o certo é "DRESS CODE: NONE"). **Corrigida em 24/12 à noite (pedido urgente do dono)** na página do produto (`…-modelo-praia-v2.webp`, fotos `gemini-v2`) e no banner 1 da home, computador e celular (`hero-1-progressivo-v3`). Só o "I" virou dois-pontos; no banner essa linha é pequena demais para ler. Ainda com o erro, não reutilizar: o original em `design/modelos/fotos-gemini/` e a imagem do story de 26/12 (pausado).
  - O dono pediu pra pausar os stories antigos de 26 e 27/12 e a rotina de domingo ("Pode pausar os quatro", 23/12). Ainda ativos em 23/12 às 16h.
- **Aviso da pausa de fim de ano (23/12, ok do dono: "Pode publicar o aviso"):** "Pausa de fim de ano de 24/12 a 04/01. Pode comprar normalmente: o prazo de entrega conta a partir de 05/01." Fica embaixo do prazo no produto, na sacola e no checkout (`src/components/store/recess-note.tsx`) e some sozinho em 05/01 à 0h de Brasília, mesmo com página em cache. O cálculo do prazo não mudou.
  - **Também na página do pedido e em 3 e-mails (23/12, "Põe o aviso lá também"):** "Pausa de fim de ano de 24/12 a 04/01. O prazo de entrega conta a partir de 05/01." E-mails: "falta só o pagamento", 2º lembrete de pagamento e "pagamento aprovado". Só em pedido não enviado e ainda não pago ou pago a partir de 23/12 (quem pagou antes comprou com o prazo já correndo). Regra e textos em `src/lib/recess.ts`; some em 05/01. Nenhum e-mail foi disparado.
- **Seis ecobags novas (23/12, ok do dono):** Beach Club, Caipirinha Social Club, Manga Rosa, Go Slow, Long Coffee Zero Hurry e Nap Club, em Acessórios, R$ 69,90, sem riscado, com fotos de frente e verso da YouDraw (`public/products/eco/v3/`). Base 28, custo R$ 27,03. Ficam fora do desconto progressivo; o brinde continua a Sabadin. Dados em `src/data/ecobags-verao.json`, patch `product:ecobags-verao:v1`. No ar (commit 65ed96c) e conferido nas seis: preço, frente e verso, e frete grátis com 12 dias para São Paulo, Porto Alegre e Manaus. Ainda sem fotos de zoom no tecido, que Low Cortisol, Run Club e Espresso têm.
- **SALE com preço riscado, exceção do dono (22/12, pedido por voz):** os 2 moletons da SALE mostram o preço de antes riscado e saíram de Lançamentos (selo, filtro e seção da home). E02 Run Club: de R$ 349,90 por R$ 304,90 (Pix R$ 274,41). E07 Chess Dept.: de R$ 229,90 por R$ 199,90 (Pix R$ 179,91). Patch `sale:moletons-de-por:v1`.
  - **Não remover este riscado.** A regra "sem de/por" continua para o resto da loja; a exceção vale só para estes dois.
  - Os "de" são os preços que valeram na loja de 17/12 às 23h45 a 22/12 às 08h47 (deploys `85f7e96` e `149ce9e`). Nunca usar "de" que a loja não cobrou: o dono pediu uma ancoragem de 30% e aceitou usar o preço real.
  - Desconto verdadeiro: 13% no cartão (é o que o selo mostra) e 22% do preço cheio para o Pix. O riscado é só visual, não entra em sacola, checkout nem link de pagamento. O feed da Meta passa a mandar `price` e `sale_price` nos dois.
- **Fotos das 3 ecobags (22/12, pedido do dono):** Low Cortisol, Run Club e Espresso Yourself ganharam fotos novas de frente e verso (`public/products/eco/v2/`, manifesto `eco-v2`), iguais ao que está na YouDraw depois das mudanças do dono (frente menor e logo no verso). Os 39 produtos da loja foram comparados com a YouDraw: os outros 36 mostram a mesma arte. A E03 Heavy já aparece com o peito na altura certa no mockup da YouDraw (atualizado em 21/12 às 23h). Na mesma manhã, a pedido dele, as 3 ganharam a frase "Ecobag com estampa dos dois lados." na descrição (`product-fixes.json`, `eco-verso-1`) e 2 fotos de zoom no tecido, frente e verso (manifesto `eco-v3`, no lugar do detalhe antigo da Espresso). O ® no verso da Run Club fica, decisão dele. O zoom do verso das 3 fica como está (dono, 22/12): a foto da YouDraw é pequena para ficar mais nítido.
- **Fotos da Ecobag Sabadin (22/12, pedido do dono):** ele editou a ecobag na YouDraw (frente um pouco menor e mais baixa, logo Lento Social Club no verso). A página ganhou frente e verso novos (`public/products/eco/v2/ecobag-sabadin-*`, manifesto `eco-v2`). No texto das 4 ecobags com verso (Low Cortisol, Run Club, Espresso e Sabadin), a linha "Estampa" passou a "alta definição, frente e verso" (ok do dono, 22/12 15h26; `product-fixes.json`, `eco-estampa-1`), sem citar DTF, porque na YouDraw elas são DTG. Com o ok dele ("Trocar as duas", 15h14), a frente nova entrou também no aviso do brinde na sacola e no checkout (`GIFT.image` em `src/lib/promo.ts`) e no slide da ecobag de brinde da home (`hero-2-ecobag-brinde-v2-*`, patch `banner:hero-ecobag:v2`). A Claramente (só frente) também deixou de citar DTF: a linha ficou "alta definição" (ok do dono, 22/12 15h33).
- **Avaliação com cupom (22/12, commit 5b3ff4d, no ar):** com o pedido entregue, a página do pedido mostra o bloco "Chegou!" (10% texto / 15% foto / 20% vídeo). Ao **Aprovar** em Avaliações, o cliente recebe por e-mail um cupom CLUBE-XXXX (uso único, 60 dias, acima de R$ 100, não soma com promo). O e-mail "Chegou" sai 4 dias após a entrega, com 1 lembrete 10 dias depois, sem VOLTA10. Vale para entregas a partir de 22/12.
- **Arquivar pedidos (22/12, no ar):** em Pedidos, marcar vários e tocar em Arquivar tira da lista sem cancelar; ficam na aba Arquivados, de onde dá para voltar. Pago e não entregue não arquiva. Pedido arquivado que for pago volta sozinho.
- **Avaliar cada peça do pedido (22/12, no ar):** com mais de uma peça, a página do pedido mostra as fotos lado a lado para o cliente escolher. Uma avaliação por peça; o cupom é um por pedido e vale o maior desconto aprovado (sobe só se ainda não foi usado).
- **Vídeo da avaliação pelo site (22/12, commit 5dcdeef, no ar):** até 15 s, comprimido no celular e sem som (até ~2,5 MB), guardado no banco. Em Avaliações: "Aprovar vídeo (20%)" e "Recusar vídeo" (recusado é apagado). O WhatsApp fica de reserva. Foto e vídeo só aparecem na loja se o cliente autorizar. Falta testar num iPhone de verdade.

## 22/12/2026 — Frete grátis pra todo pedido nos textos e banner Run Club sem "troca grátis" (pedido do dono, publicado)
- Faixa do progressivo: saiu o "Frete grátis acima de R$ 1" (o mínimo de R$ 1 do painel agora conta como frete grátis pra todo o Brasil); subtítulo do 1º slide sem "acima de R$ 90"; selo do checkout só "Frete grátis".
- Banner Run Club: arte refeita ("Frete grátis ✦ 3x sem juros", sem "troca grátis") e texto do banner no banco (patch `banner:run-club:sem-troca:v1`). As faixas de cima já estavam certas no painel.
- Conferido no ar: nenhum "acima de R$ 1/90" nem "troca grátis" na home; 1 peça de R$ 119,90 sai com frete grátis no checkout. Teste de fumaça atualizado para o CPF primeiro (mudança de 18/12) e passando.
- Atenção: a faixa de benefícios do painel diz "Parcele em até 6x sem juros", mas o 6x só vale a partir de R$ 200.
- Pendente: botão "Pedir avaliação" no pedido do painel (pedido chegou sem contexto; aguardando confirmação do dono).
## 19/12/2026 — Prazo em dias úteis e "Voltar" do checkout (pedido do dono por voz)
- Prazo: sai "Pedidos de hoje chegam no início de janeiro"; entra **"Chega em até 12 dias úteis"** no produto, na sacola e na entrega do checkout (o dono: "é só botar os 12 dias úteis que já foi combinado"). `src/lib/arrival.ts` ficou sem uso nas telas.
- Corrigido: depois do "Voltar" do checkout o cabeçalho da loja (menu e carrinho) sumia até recarregar. Com Cache Components a página do checkout fica guardada escondida e o CSS `body:has([data-checkout-page])` continuava valendo. Agora o `CheckoutMarker` (checkout-header.tsx) tira a marca quando o checkout sai da tela.
- **CPF continua primeiro no checkout:** o dono gosta assim, não mudar.

## 18/12/2026 — newsletter ENVIADA (progressivo + CLUBE10)
- Saiu às 09:51 (Brasília) pelo cron da Vercel: **5 enviados, 0 falhas, 0 pulados** (log `[newsletter] progressivo+CLUBE10`). Não reenvia (marca `newsletter:progressivo-clube10:v1`). Acompanhar: pedidos com cupom CLUBE10 até 21/12 e o painel do Resend (entregas e descadastros).

## 18/12/2026 (manhã) — Compra de teste, simulação da jornada e ajustes do checkout (pode do dono: "Ok")
- **Item de teste** `/produto/item-de-teste` (R$ 5,00; R$ 4,50 no Pix), oculto, `noindex`, fora da vitrine, da busca, das coleções e dos 3 feeds, sem SKU da YouDraw. **Cupom TESTE18:** frete grátis, 1 uso, até 31/12. O dono criou #1014, #1015 e #1016 (não mexer). **Depende do dono:** pagar o teste e depois apagar o item e o cupom no painel.
- **Simulação** em `gestao/simulacao-18-12/` (`relatorio.md`; depois dos ajustes, em `depois/`). O checkout funciona e é rápido. Os 29 carrinhos do pixel são cerca de 11 pessoas, e o `InitiateCheckout` só disparava no envio até 14/12.
- **#1011 (15/12):** a InfinitePay respondeu "Invalid checkout link params". O formato dos campos é normal, então o campo exato não aparece sem ver os valores. **Correção:** quando os parâmetros são recusados, o link sai de novo sem o pré-preenchimento do cliente. Também entraram o alerta por e-mail (1 por pedido) e o "Tentar de novo", que refaz o link do mesmo pedido; na 2ª falha aparece o WhatsApp. Nada foi reenviado ao cliente do #1011; isso depende do dono.
- **No ar** (commit `ade3901`, conferido no celular):
  - CPF primeiro ("Para a nota fiscal e o envio"); e-mail, nome e celular aparecem com o CPF válido;
  - aviso da InfinitePay junto ao botão;
  - "Pedidos de hoje chegam no início de janeiro" no produto, na sacola e na entrega;
  - pop-up do clube só na home; sem selo "00";
  - "Frete grátis acima de R$ 90" na faixa e nos benefícios.
  - Nenhum texto de presente de Natal foi encontrado no site.
- **Funil por passo:** desde 18/12, a ordem é CPF → e-mail → nome → celular (`checkout-steps.mjs`).

## 18/12/2026 — TikTok: perfil, conteúdo e pixel (sem TikTok Shop, decisão do dono)
- **TikTok Shop fora:** a YouDraw não integra com ele, e o prazo de postagem é de cerca de 2 dias úteis.
- **Pixel do TikTok pronto e DESLIGADO** (commit `af3bed9`): liga com `NEXT_PUBLIC_TIKTOK_PIXEL_ID` na Vercel (Production) e um redeploy. Eventos: ViewContent, AddToCart, InitiateCheckout e CompletePayment, com `event_id` `pedido-<n>`. Origem "TikTok" no card do pedido.
- **Kit do social media:**
  - `gestao/tiktok/README.md`: conta, bio, link com UTM, Ads Manager, pixel e rotina.
  - `calendario-14-dias.md` (19/12 a 01/01).
  - `anuncios-teste.md`: R$ 25/dia × 7, teto de R$ 175, NÃO aprovado.
  - `design/tiktok/`: 9 vídeos 9:16, 8 imagens de carrossel e a foto de perfil.
- **Teste pago APROVADO pelo dono em 18/12** (R$ 25/dia × 7, teto de R$ 175). Falta a conta TikTok Business, o Ads Manager com cartão e o login do conector TikTok for Business no Claude; até lá, não dá para criar a campanha.
- **Depende do dono:**
  - criar a conta TikTok Business;
  - ID do pixel;
  - Metricool: o plano grátis só tem a marca Eu Casei de Lafer;
  - aprovar a verba do teste;
  - som da biblioteca do TikTok nos vídeos sem música.

## 18/12/2026 — Lançamentos: 6 produtos novos na loja (pode do dono: "lance os novos itens")
- **Loja:** patch `product:c16-lancamentos:v1` (dados em `src/data/c16-produtos.json`, fotos em `public/products/c16/`, versão `c16-v1`). Todos ativos, em Lançamentos, sem preço "de".
  - Camiseta E03 Nothing to Prove — Oversized Texture (Bege Costeiro e Preto) R$ 199,90; Moletom E07 Chess Dept. — Careca (Off-White e Preto) R$ 229,90; Moletom E02 Run Club — Capuz Boxy (Off-White e Preto) R$ 349,90; Camiseta Lento Run Club Pista — Manga Longa R$ 169,90; Baby Look Manga Rosa Botânica (Off-White e Branca) R$ 129,90; Ecobag Espresso Yourself R$ 69,90.
  - Categorias novas: Moletons e Feminino (no menu, depois de Camisetas). A ecobag fica em Acessórios.
  - Fotos com `design/tools/photos.py` (job em `design/c16-lancamento/job.json`): costas, frente e detalhes por cor; a ecobag usa o mockup.
- **Promoção:** moletom e baby look passam a contar no desconto progressivo e no brinde, como as camisetas (`isShirt` em `src/lib/promo.ts`). A ecobag continua fora.
- **Atenção:** a E03 Preto, o Moletom E07 Preto e o Moletom E02 Preto são produtos irmãos na YouDraw, ligados pelos SKUs e não por id. Não usar "Importar todos" no painel, porque duplicaria esses produtos.

## 18/12/2026 (madrugada) — Peito a 13 cm: troca concluída (pode do dono: "Pode religar")
- **Loja religada aos 16 produtos novos:** commit `2b1ea6f`, deploy READY. O patch `yd-product-relink:peito13:v1` trocou `products.yd_product_id`, copiou os `data_patches` e atualizou os manifestos (catalog-sync, fotos e correções).
  - Log: 13 produtos religados; o catalog-sync disse "nada a fazer"; nada foi reimportado nem duplicado.
  - Feed com 378 itens e frete ok.
- **YouDraw:** os 16 produtos ANTIGOS estão INATIVOS (PATCH status, nada apagado) e os 16 novos estão Ativos e "ready".
  - Pode voltar a usar o painel normalmente.
  - Os 3 irmãos do Plano de Sábado (Verde, Rosa e Preta) não são ligados por id, como já era antes; as variações deles vão pelo SKU.
- **Efeito colateral visto:** no "Você também vai curtir", a Torra Lenta deu lugar à Manga Rosa Brasiliano, porque mudou o empate na ordenação.

## 17/12/2026 (noite) — Peito a 13 cm NO AR em 16 produtos da Classic (pode do dono: "Pode recriar")
- **YouDraw:** 16 produtos recriados com o peito a 13 cm do meio e 0,5 cm mais baixo, com as mesmas artes e o mesmo custo (R$ 30,63). As costas ficaram iguais pixel a pixel. O mapa está em `design/peito-13cm/mapa.json` e a conferência em `conferencia.jpg`.
- **Loja:** commit `9072bc2`, deploy READY. O patch `sku-remap:peito13:v1` trocou `variants.yd_sku` em 126 variações (102 ativas e 24 arquivadas); `yd_product_id` e o `sku` da loja não mudaram.
  - Fotos de frente novas em `public/products/p13/` (versão `peito13-v1`, 11 produtos).
  - Conferido no ar: página da E02 com a frente nova, frete de SKU novo igual ao antigo e feed com 378 itens.
- **Dono decidiu:** os 8 com o peito que ele colocou à mão ficam como estão (Low Cortisol, Caipirinha, Creative Juice, Espresso, Go Slow, Low Endurance, Long Coffee e Running Late).
- **(Resolvido em 18/12, ver acima)** os 16 produtos ANTIGOS seguiam ativos na YouDraw (custam nada, e um pedido antigo ainda seria produzido).
  - Não usar no painel "Sincronizar com a YouDraw" nesses produtos, porque voltaria ao SKU antigo, nem "Importar todos", porque duplicaria os 16 novos.
  - Antes de inativar os antigos: ligar `products.yd_product_id` aos IDs novos num patch próprio, ajustando `catalog-sync.json` (import e merge) para não reimportar nem juntar de novo.

## 17/12/2026 (noite) — Produtos × estampas: revisão das apresentações da thread e nova apresentação
- **Revisão** das apresentações "LENTO além da camiseta" e "Ficha dos novos produtos", feitas na thread do projeto: 12 erros, todos conferidos.
  - A Texture e a ecobag já estão na loja.
  - Usavam "A bola não cai", que o dono reprovou, e "Só o sol" ainda sem a execução que ele pediu.
  - Custos de pôster e quadro que não batem com a API.
  - Capuz a R$ 449,90.
  - "Mais vendida" sem dado.
  - Frases inventadas.
  - Mockups desenhados em vez de reais.
  - As duas ficam substituídas pela nova.
- **Nova apresentação** (artifact "Produtos × estampas LENTO", claude.ai/artifact/MbavzqPptywWMSq5v7mp3Y), arquivos em `design/produtos-x-estampas/`.
  - 13 pares com mockup real: arte na escala sobre o mockup liso da YouDraw (`montar.py`).
  - Custo lido na API em 17/12 e preço pela regra de pelo menos 20% de lucro depois de R$ 30 de anúncio.
  - Crítica do diretor de arte: os mais fortes são capuz Boxy + E02, careca + E07 e pôster E07. Saíram a Areia na 30.1 e a LT350 no canguru (virou Enduro 125).
  - Nada criado na YouDraw, nada na loja, nenhum crédito gasto.
- **Peito (dono, 17/12): Classic a 13 cm do meio e topo a 8,3 cm da gola** (antes 10 e 7,8). Fotos com modelo e Texture não mudam. O padrão foi gravado em `design/tools/mockups.json` (base 40, `front_offset_cm` 13 e `front_top_cm` 8,3), e o `mockup.js` agora lê o `front_top_cm`. A API da YouDraw não muda a posição de um produto pronto (só nome, descrição e status, pelo PATCH): os 19 produtos da Classic com peito precisam ser arrastados no editor pelo dono ou recriados por mim, com o "pode" dele e troca dos SKUs na loja. Falta ele decidir o caminho.
- `design/tools/mockups.json`: calibradas as bases 72, 78, 70, 79, 46, 50, 66 e 61 (o `seam` foi medido a olho).
- **Pendente:**
  - custo do pôster e do quadro por tamanho, no editor;
  - o dono escolher os pares ("Quero este" na página) e dar o "pode" para criar na YouDraw;
  - pedido teste, pago pelo dono.
- **Meta:** `META_CAPI_TOKEN` cadastrado pelo dono e deploy `2e8bc86` no ar. O evento de compra pelo servidor só aparece na próxima venda paga.

## 17/12/2026 (noite) — CLUBE10 NO AR e e-mail da newsletter PROGRAMADO para 18/12 às 9h (OK do Gestor)
- Publicado na main (deploy `eab9704`, pronto): CLUBE10 soma com o progressivo (1ª compra, só quem está na newsletter, até 2 camisetas, até 21/12). Rota de sair da lista `/api/newsletter/sair` (assinada, robô não descadastra; confere 404 com link falso).
- Envio: Vercel Cron `/api/cron/newsletter` (`0 12 18 12 *` = 18/12 09:00 em Brasília; plano grátis pode atrasar até ~1 h), código em `src/app/api/cron/newsletter/route.ts`. Antes de mandar confere fase, prazo e a conta do cupom; manda uma vez só (marca em `data_patches`); pula quem saiu da lista ou já comprou; cabeçalho List-Unsubscribe. Envia pelo Resend da própria loja. Verificar às ~10h15 nos logs: "[newsletter] progressivo+CLUBE10: N enviados". Se não rodou: Vercel → Cron Jobs → Run. Sem gasto. Liberado `lentoclub.com.br` na rede do agente.

## 17/12/2026 (noite) — CLUBE10 preparado no ramo `claude/project-thread-mzzp52` (NÃO está no ar, aprovado pelo Gestor para preparar)
- Commit `ccbdbef` (só no ramo; prévia na Vercel). Cupom de membro `CLUBE10` mora no código (`src/lib/first-order.ts`, não precisa criar linha na tabela de cupons): +10% sobre as camisetas SOMADO com a fase, só para e-mail da newsletter, 1ª compra (e-mail/CPF sem pedido pago), até 2 camisetas, até 21/12 23:59. Com 3+ camisetas não vale (aviso na tela). Soma feita em `quoteCart` (`stack`).
- Conferido: `test:promo` 86 ok (novos: 1 peça R$ 97,12 no Pix; 2 peças R$ 161,86; 3 peças sem cupom), `test:checkout` 69 ok, lint limpo. Não testei compra real (exigiria criar lead/pedido). `MEMBRO10` (boas-vindas) segue como estava e não soma; não consegui ver o banco. E-mail NÃO enviado; falta novo OK do Gestor para publicar (merge na main) e para enviar.

## 17/12/2026 — e-mail da newsletter (desconto progressivo) e simulação do +10% de membro (só rascunho, nada enviado)
- `gestao/EMAIL-NEWSLETTER-PROGRESSIVO.md`: texto do e-mail (assunto, pré-cabeçalho, corpo, botão), tabelas de lucro por pedido (1, 2, 3 e 4 peças, Pix e cartão, com e sem ecobag) e recomendação.
- O +10% **não existe hoje**: cupom e regra da fase não acumulam (vale o maior), então `MEMBRO10`/`PRIMEIRA10` nunca ganham do progressivo. Precisa de mudança no checkout, cupom novo (ex.: CLUBE10) e ferramenta de envio (não há disparo em massa no painel). Nada criado, enviado ou publicado; sem gasto.
- Recomendação: +10% só para 1 ou 2 camisetas, 1ª compra, até 21/12. Com 3+ peças a margem cai para ~R$ 20 a 25 por peça (Classic) e <20% nas peças caras. Lista tem só 5 leads. Frete usado é estimativa (R$ 14 a 26): medir o real na YouDraw.

## 16/12/2026 (noite) — banner da ecobag de brinde (pedido do Gestor, para o lugar do slide "Plano de Sábado")
- PUBLICADO com OK do Gestor ("Sim", 16/12 20h59): patch `banner:hero-ecobag:v1` desativa o slide Plano de Sábado (sem apagar) e põe `hero-2-ecobag-brinde-*` no 2º lugar. Conferido no ar (deploy `c1abb0c`): a home serve o slide da ecobag e não traz mais o do Plano de Sábado.
- Brinde está ativo: `GIFT` em `src/lib/promo.ts` (3+ camisetas levam a Ecobag Sabadin de graça, vale em qualquer fase, sem data de fim). Banner pronto em arquivo, NÃO publicado: `design/banners/modelos-v1/final/F-ecobag-brinde-{mobile,desktop}.jpg` (gerador `ecobag.js`). Texto só "3 peças + ecobag de brinde", "Ecobag Sabadin", "Montar meu kit". Para publicar: trocar o slide 2 (banco, patch no `migrate.mjs`, link `/produtos`), só com OK do Gestor.

## 16/12/2026 (noite) — banners A e D publicados na loja (OK do Gestor)
- A: 1º slide do desconto progressivo agora com 3 fotos de modelo (`hero-1-progressivo-v3-*`, `src/lib/promo.ts`, texto alternativo atualizado). D: faixa "Noite" no topo de `/produtos` sem filtro (`faixa-noite-*`, AVIF gerado). B, C e E seguem parados. Conferido no ar (deploy `189d87a` pronto em lentoclub.com.br): home serve o slide v3 (AVIF e JPG, imagem 200) e `/produtos` traz a faixa Noite.

## 16/12/2026 (noite) — banners com modelos: 5 versões finais prontas em arquivo (Gestor gostou de A a E)
- `design/banners/modelos-v1/final/` (10 JPGs: A, B, C 4:5 e 9:16, D, E 2 slides). Nada publicado, sem gasto. Falta novo OK do Gestor: A e D na loja (B só depois de 31/12), C e E nos anúncios (depois de 22/12, Frio intocada).

## 16/12/2026 (noite) — banners com fotos de modelo: 5 conceitos e prévias (nada publicado, sem gasto)
- Em `design/banners/modelos-v1/` (`CONCEITOS.md`, `previas/`): A hero progressivo com modelos (home, até 31/12), B hero permanente "Ver a coleção" (home, depois de 31/12), C anúncio "2 peças 15% OFF" (Meta Ads, só depois de 22/12), D faixa "Noite" no topo da coleção, E carrossel de anúncio Cena → Arte. Nenhum vai ao feed do Instagram. Aguarda o Gestor escolher quais produzir.

## 16/12/2026 (noite) — diagnóstico da lentidão + correções A e B PUBLICADAS (OK do Gestor)
- No ar (commit `2a8c26c`): pixel da Meta inline no topo (`meta-pixel-inline.tsx`; 1 PageView, conferido no ar) e home com 12 produtos em "Todas as camisetas" e 2 fotos prioritárias (HTML 414→325 KB, 33→20 cartões). C (cache sem fbclid) avaliada e NÃO feita: o cache da Vercel usa o endereço inteiro e tirar o `fbclid`/`utm` exigiria redirecionar (perde UTM do pixel) — custo só na 1ª visita, 0,2–1,5 s. D feita sem código: fotos de modelo aquecidas à mão nos tamanhos de celular (8 estavam frias). Pendente: E (medir no celular). Acompanhar se as visualizações da página da Meta sobem por clique; Frio intocada até 22/12.
- Servidor, imagens e fontes estão bons no computador (carga ~1 s, CLS 0). Suspeitos no celular: pixel da Meta só dispara após hidratar (explica cliques que não contam), ~660 KB de JS, home com 53 cartões e 4 fotos prioritárias, cliques de anúncio (`fbclid`) sem cache (200 ms–1,5 s), fotos novas geradas na 1ª visita. Nada aplicado. Detalhes e correções A–E em `gestao/DIAGNOSTICO-LENTIDAO-16-12.md`. Falta medir no celular real.

## 16/12/2026 (tarde) — diagnóstico da campanha Frio (só leitura, nada mexido)
- Campanha na conta `3765004703782009` (a `1389184311350430` do pedido é outra conta). Só gasta desde 14/12: R$ 17,83, 1.049 impressões, 32 cliques no link, 19 páginas carregadas, 4 carrinhos, 0 compra. Anúncio bom (CTR 6%, clique R$ 0,27); amostra pequena; 41% dos cliques no link não carregam a página; 1 criativo leva quase toda a verba; público e posicionamentos amplos demais. Pixel ok; CAPI ainda sem evento de servidor (token entrou 16/12). Detalhes e recomendações em `gestao/DIAGNOSTICO-FRIO-16-12.md`. Anúncio novo "Frio B vídeo música v3" apareceu na campanha (não estava aqui).

## 16/12/2026 — Instagram: semana 2 com fotos de modelo (aprovado pelo dono)
- Semana 1 (7 posts, até dom 20/12) conferida e ativa. 5 tarefas antigas apagadas. Semana 2: 4 Stories e 1 Reels com as fotos de modelo (sem preço, sem crédito Higgsfield), agendados de seg 21/12 a dom 27/12. Detalhes e ids em `gestao/SOCIAL.md`. Rotina de domingo (20/12) completa o feed da semana 2 e é o 1º teste de push na `main`.

## 16/12/2026 — rodada 2 de fotos com modelo aprovada (6 fotos), rodada 3 de prompts pronta
- Aprovadas pelo dono: Running Late Club, Run Club Pista Café, Run Club Varsity, LT350, Low Endurance Culture, Caipirinha (v2), em `design/modelos/fotos-gemini/`. Falta pôr nas páginas dos produtos (a confirmar com o dono).
- Rodada 3 de prompts (8 peças, modelos mais elegantes, cena combinando): na página de prompts (artefato). Higgsfield: saldo 10,7, sem gasto novo.

## 16/12/2026 — 11 fotos com modelo nas páginas (aprovado pelo dono)
- Entram como imagem logo depois da foto de costas da cor: Go Slow, Dopamine (só Azul Royal, 2 fotos, e Vermelho Carmine, 1), Long Coffee, Espresso, Moto 125, Caipirinha, Low Cortisol, E02 Run Club (2). Fotos em `public/products/modelos/v5/` (.webp 3:4, cortadas do 9:16 mantendo estampa e rosto); manifesto `product-photos.json` versão `gemini-v1`, aplicada no deploy pelo `migrate.mjs`. Originais 9:16 seguem em `design/modelos/fotos-gemini/`.

## 16/12/2026 — fotos com modelo prontas (Gemini + Higgsfield), sem crédito novo
- 11 fotos naturais e usáveis em `design/modelos/fotos-gemini/` (9 do Gemini/Nano Banana 3, grátis, e 2 da Run Club E02 no Higgsfield). Higgsfield: saldo **10,7**, 4 créditos reservados e NÃO gastos. Padrão natural (luz dura, chão com textura, estampa grande, pose desleixada) em `design/modelos/PROMPTS-GEMINI.md`.
- Cobertas: E02 Run Club, Dopamine azul e vermelha, Go Slow, Long Coffee, Espresso, Moto 125, Caipirinha, Low Cortisol. Faltam: Creative Juice, Low Endurance, Enduro 125, LT350, Run Club Varsity, Run Club Pista Café, Running Late, Sábado, demais cores da Dopamine, E01, E03, E07, Torra Lenta.
- Pendente (dono): ok para pôr as fotos como 2ª imagem nas páginas dos produtos. Meta Frio não mexe até 22/12.

## 16/12/2026 — plano de mockups no Higgsfield (sem gastar)
- Saldo Higgsfield: **17,2 créditos** (Lite). Plano em `design/modelos/PLANO-MOCKUPS-HIGGSFIELD.md`: GPT Image 2.6 média 1k 9:16 = 1 crédito/foto (~14 fotos após casting e teste); Full HD real = 1,75. Casting de rostos no Soul 2.0 (~0,12). Aguardando "pode" do dono e as referências dele.

## 16/12/2026 (noite) — compra de teste ok e próximos guias
- **Dono fez a compra de teste no iPhone e funcionou** (checkout em 2 etapas, preenchimento automático e ida à InfinitePay). Pedido de foto e avaliação ao cliente do #1004 já feito. Instagram em andamento; Google Merchant **em análise**; Pinterest ainda por criar.
- Meta Frio (progressivo): R$ 3,94 gastos em 16/12, 202 alcançados, 6 cliques, 0 carrinho: cedo demais. Plano: não mexer até 22/12.
- Gerente entrega guias passo a passo: (1) `META_CAPI_TOKEN` na Vercel, (2) Pinterest Business (conta, reivindicar site com `PINTEREST_DOMAIN_VERIFY`, feed `/api/feed/pinterest`).
- **Feitos em 16/12 (noite):** `META_CAPI_TOKEN` na Vercel (produção) e redeploy; Pinterest Business criado, `PINTEREST_DOMAIN_VERIFY` colocado, fonte de dados por URL (`/api/feed/pinterest`) enviada e **em revisão** (e-mail em até 48 h). Falta conferir: site reivindicado no Pinterest, compra paga chegando como "Servidor" na Meta, Merchant Center aprovado.

## 16/12/2026 — C15 na loja e anúncios do progressivo
- **5 produtos novos no ar** (YouDraw + loja, Oversized Classic Off-White e Branca, frente lisa, R$ 119,90 sem "de"): Enduro 125, 125 Dual-Sport, LT350, Run Club Varsity, Run Club Pista. Arquivos e IDs em `design/c15-artes-do-dono/` (LANCAMENTO.md, youdraw/README.md). Coffee Can Wait ficou de fora (erros na imagem; dono resolve depois). Versão para camiseta escura: depois.
- Fotos: costas, frente lisa e zoom da estampa nas costas (a arte pura foi trocada a pedido do dono).
- Página inicial: E02 fixa em 1º; novos em Lançamentos; seção "Todas as camisetas"; selo "Mais vendida" na E02; selo Lançamento azul.
- **Meta:** campanha Frio `120257261654170321` (R$ 10/dia até 22/12) com anúncios do desconto progressivo `120257278028580321` (V6) e `120257278031530321` (V7a); os antigos "2ª peça 30%" pausados. Quente pausada. Teto R$ 100 desde 11/12 (R$ 37,48 gastos até 15/12).
- Pendente do dono: token `META_CAPI_TOKEN` na Vercel (compra pelo servidor); bio do Instagram aplicada?
- Dono prefere estética à mensagem nas estampas (não reescrever frases).

## 15/12/2026 — Checkout em 2 etapas, com o pagar no fim da Entrega (pedido do dono, PUBLICADO)
- **Pedido do dono:** o mínimo de atrito na compra, para qualquer pessoa conseguir comprar, inclusive quem tem pouca intimidade com tecnologia. Ele também perguntou sobre 5% de desconto no Apple Pay.
- **O que os prints dele (iPhone e computador) mostraram:** com o teclado aberto, a barra fixa "Ir para o pagamento" ficava por cima do campo do CPF; o aviso "Falta o CPF" continuava no topo depois de o CPF ser preenchido; o CPF era pulado (o preenchimento automático preenche e-mail, nome e celular, e o botão de pagar fica sempre à mão); havia uma tela inteira antes do 1º campo, com a tabela do desconto progressivo 3 vezes; eram 7 campos de endereço; o botão de pagar ficava a umas 6 telas do topo.
- **Feito no ramo `claude/fervent-edison-zt0z19` (não está no ar):** checkout em 3 etapas curtas (1. Seus dados, 2. Entrega, 3. Pagamento; depois juntadas em 2, ver abaixo). "Continuar" só avança com a etapa certa, então o CPF não tem como ser pulado; o erro aparece no próprio campo. A etapa pronta vira resumo com "Alterar". Cabeçalho próprio ("Voltar", logo, "Compra segura"), sem faixa, menu, busca nem carrinho. A barra fixa some com o teclado aberto. Outras mudanças: sugestão de e-mail ("Você quis dizer @gmail.com?"), ✓ verde no campo certo, CPF conferido ao digitar os 11 números, link "Não sei meu CEP" (Correios), endereço do CEP num cartão (só número e complemento para digitar; CEP de cidade inteira pede rua e bairro), "Total no Pix" em destaque, passo a passo do Pix na InfinitePay, cupom recolhido e "Precisa de ajuda? Chama no WhatsApp".
- **Conferido:** build de produção, `test:checkout` (69 ok) e `test:promo` (75 ok). O teste de fumaça foi atualizado (agora digita dados de mentira, que não saem do navegador) e passa no computador do agente em iPhone SE e Pixel 7. A barra some com o campo em foco. Os prints estão em `design/checkout-3-etapas/`. **Falta o iPhone de verdade** (teclado real e preenchimento automático).
- **Decisão revista:** em 14/12 o dono escolheu deixar a barra visível enquanto digita. O print dele mostrou a barra tapando o CPF, então agora ela some com o teclado aberto. O botão "Continuar" da etapa fica logo abaixo dos campos.
- **Apple Pay 5%:** a InfinitePay só aceita desconto por Pix ou por cartão, e o Apple Pay conta como cartão. Dá para dar 5% em qualquer cartão, não só no Apple Pay. Recomendação: não agora (tira margem de toda venda no cartão e encolhe a vantagem do Pix). A documentação também confirma: o link não abre direto no Pix, não existe link só de Pix, a etapa de contato da InfinitePay sempre aparece e o QR do Pix não pode aparecer na nossa página.
- **Ajuste pedido pelo dono, depois de ver a prévia:** ele aprovou as seções e o ✓ verde, mas não quer a seção "3. Pagamento" entre o endereço e a InfinitePay. Agora são **2 etapas**: no fim da Entrega ficam o "Total no Pix" compacto, a linha do cartão, uma frase ("Na próxima tela, toque em Pix para pagar R$ X. Também aceita cartão e Apple Pay."), o cupom recolhido e o botão **"Ir para o pagamento"**, que leva direto à InfinitePay. Se faltar algo do endereço, o botão leva ao campo em vez de seguir. Conferido de novo: tipos, lint, build, `test:checkout` (69 ok), `test:promo` (75 ok) e o teste de fumaça (iPhone SE e Pixel 7, que agora também confere que não existe etapa 3). Prints: `design/checkout-3-etapas/checkout-2-etapas-celular.png` e `computador-entrega-e-pagar.png`.
- **Publicado em 15/12** com a aprovação do dono (commit `8a67363` no `main`, deploy da Vercel pronto em lentoclub.com.br). O `npm run smoke:checkout` no ar passou no iPhone SE e no Pixel 7: Pix R$ 107,91, frete grátis, botão de pagar liberado e nenhuma etapa 3. Os 2 erros de console são as chamadas que o teste bloqueia de propósito.
- **Apple Pay em destaque (pedido do dono, publicado em 15/12):** abaixo do Pix aparece "Também aceita [marca Apple Pay] e cartão", com a marca oficial da Apple em `public/pagamentos/apple-pay-mark.svg`, sem alteração. Conferido no ar: teste de fumaça ok e marca visível no iPhone 13 simulado. Desconto só no Apple Pay não é possível (para a InfinitePay ele é cartão); 5% em todo cartão foi desaconselhado por margem.
- **Parcelas (decisão do dono, publicado em 16/12):** 3x sem juros até R$ 199,99 e **6x sem juros a partir de R$ 200** (o 6x em pedido pequeno apertava a margem, já com produção e anúncio). Taxas do link na InfinitePay (plano 1 dia útil, Visa/Master/Elo/Amex): 1x 4,20%, 3x 7,01%, 6x 9,67%, 7x 12,59%, 12x 16,66%. A regra vale na vitrine, no checkout, nos e-mails e no link (assured_installments por pedido), e fica editável no painel (Configurações → Parcelas). De 4x a 12x além disso, quem paga os juros é o cliente (6x em R$ 119,90 sai R$ 3,58 mais caro para ele). Conferido no ar: 3 peças, R$ 335,76 no cartão, 6x de R$ 55,96 sem juros. Desconto só no Apple Pay não existe; Mercado Pago e boleto ficaram para depois. O lembrete de pedido não pago já existia (1 h a 48 h).
- **Próximo passo:** o dono faz uma compra de teste no iPhone com `TESTE-DE-COMPRA.md` e confere o teclado, o preenchimento automático e a ida para a InfinitePay.

## 15/12/2026 — Instagram e página inicial
- **Bio do Instagram escolhida pelo dono:** "Fundado num domingo às 15h, depois do almoço. / De lá pra cá, só aumentou a mesa. / Made in Brazil ↓". Sugestões: nome "LENTO Social Club | Camisetas oversized" e link com `?utm_source=instagram&utm_medium=bio`.
- **Página inicial:** E02 Run Club Off-White fixa em 1º na primeira seção (Configurações → Página inicial → "Produto fixo em 1º lugar"); conferido ao vivo.

## 14/12/2026 (noite) — campanha Frio no ar e compra pelo servidor
- **Meta:** campanha Frio `120257261654170321` ativa (vendas, otimizada para carrinho, R$ 10/dia até 22/12), anúncios V6 curto e V7a (aprovados). Campanha Quente `120257228488620321` pausada a pedido do dono para o teste rodar 7 dias dentro do teto de R$ 100.
- **Medição:** a compra paga de teste (#1009) não chegou à Meta (o pixel só contava se a pessoa voltasse à página do pedido). Feito: envio da compra pelo servidor no pagamento (API de Conversões), com o mesmo id do navegador (commit `b8f4ac5`). **Falta o dono criar o token** no Gerenciador de Eventos e pôr em `META_CAPI_TOKEN` na Vercel; sem ele o código não faz nada.
- Botão "Ir para o pagamento" fica visível enquanto digita (conferido no ar).
- E-mail "Chegou!" com pedido de avaliação (botão para as avaliações do produto) e foto vestindo: aprovado pelo dono e publicado (commit `2ab341b`).

## 14/12/2026 (tarde/noite) — compra de teste paga e provada
- **Pedido #1009 (item de teste R$ 5 + frete, Pix):** pago, e-mail de confirmação ao cliente (de pedidos@, reply-to contato@), aviso interno ao dono (2 endereços; aparece duplicado no Gmail "Todas as caixas" por serem 2 contas dele), recibos da InfinitePay. Resposta ao e-mail chegou em contato@. Cupom TESTE (frete grátis) funcionou. Aviso "falha YouDraw" no e-mail interno é esperado para item sem SKU.
- Item e cupom de teste apagados pelo dono; #1008 e #1009 cancelados.
- Checkout: falta dado -> a tela vai ao campo na hora (commit `1c6fa2f`). Pendente (decisão do dono): barra "Ir para o pagamento" sempre visível mesmo digitando.
- Dúvida do dono: Apple Pay só aceita crédito na InfinitePay (não é configuração nossa; perguntar ao suporte).
- Ainda não conferido: `Purchase` contado uma vez na Meta (ver `[funil]` no próximo build); anúncio novo sem "troca" aprovado e ativo, antigo pausado.

## 14/12/2026 (noite) — anúncio sem "troca grátis", prazo único e painel simples
- **Meta:** anúncio novo `120257252740770321` ("| sem troca": mesmo vídeo V7b, texto sem "troca grátis", UTM `v7b-chama-sem-troca`) ativo, **em análise**. O antigo `120257235650980321` segue ativo até o novo ser aprovado; aí pausar o antigo. Sem mudança de verba.
- **Loja:** painel Configurações → "Entrega e frete" simplificado (prazo prometido + frete grátis a partir de; resto em "Avançado"). Ajuste único (`store:prazo-12:v1`) pôs o prazo em "até 12 dias úteis" e reescreveu a página Prazos e entregas. Conferido ao vivo no produto e na página.
- Selo "Troca grátis" virou "Troca de tamanho grátis" (produto, carrinho/checkout, e-mail); commit `30fa846`, conferir no ar.
- Dono vai fazer o teste de compra depois. Ainda do dono: Termos e Privacidade ("produção" → "preparo"), compra paga de teste, pedido de teste sem pagar (ver e-mail "falta só o pagamento"), abrir /admin/crescimento, MEI.

## 03/12/2026 — domínio próprio
- **lentoclub.com.br** no ar (Registro.br → Vercel; www redireciona). `NEXT_PUBLIC_SITE_URL=https://lentoclub.com.br`: links, e-mails, retorno do pagamento e feed da Meta usam o domínio novo. Desde 10/12 as **páginas** do `lento-social-club.vercel.app` redirecionam (308) para lentoclub.com.br (`next.config.ts`); **/api** continua respondendo no .vercel.app (webhooks da YouDraw e da InfinitePay, feed do catálogo da Meta, cron) — não redirecionar /api.
- Painel → Despesas criado; páginas sem notas internas e sem "sob demanda"; Sobre o clube reescrito.

## 02/12/2026 — engrenagem do catálogo ligada
- **Catálogo Meta "LENTO Social Club"** `2544741019354301` (portfólio BM Leonardo), alimentado sozinho de hora em hora pelo feed `https://lento-social-club.vercel.app/api/feed/meta` (116 itens, 13 produtos, todos aptos). Produto novo/ativo na loja entra no anúncio sem trabalho manual; arquivado sai.
- Pixel CD02 ligado ao catálogo; eventos de produto/carrinho/checkout enviam o slug (= item_group_id do feed).
- Menu do celular corrigido (abria transparente); banner da Black com foto na home (trocar/desligar depois de 07/12).
- Estratégia combinada: orçamento fixo moderado + 2 a 4 peças novas por semana (variações baratas + 1 estampa nova), cada uma com 2 fotos de modelo pelo método da Manga Rosa; cortar o que não vende em 2–3 semanas.
- Falta: lista das 4 primeiras peças novas (aprovar).
- **Campanha a montar (dono autorizou montar PAUSADA; ativar só com o "pode" dele, hoje à noite ou amanhã):** conta `3765004703782009`, catálogo `2544741019354301`, conjunto de produtos "Todas as camisetas" `2586457551852239`, Página `1458534154017273`, pixel `401002402350096`. Estrutura: campanha OUTCOME_SALES com promoted_object do catálogo, CBO R$ 15/dia (1500), 10 dias; conjunto Brasil 18+, Advantage+ público e posicionamentos, otimização compra (product_set_id + pixel PURCHASE); anúncio Advantage+ catálogo carrossel com texto "Lento Social Club. Oversized com estampa nas costas — edição limitada." e link /produtos?utm_source=meta. Em 02/12 00h a criação falhou só porque a Meta ainda estava baixando as fotos do catálogo (precisa de ≥3 produtos com foto): tentar de novo.

## 02/12/2026 — pack editorial "streetwear de luxo" (19 créditos)
- 16 fotos com modelo em `design/modelos/editorial-luxo/out/` (prévia: `pack-editorial.jpg`; prompts, jobs e lições: `prompts.md`). Mesmo método da Manga Rosa (foto real do produto como referência, sem colagem). Dois cenários: concreto brutalista ao sol baixo e galeria de travertino.
- Frente + costas (mesma pessoa): E01 Off-White, E02 Preta, Torra Lenta Preta, Caramelo. Só costas: E01 Preto, E01 Verde, E02 Off, E03 Off e Preta, E07 Off e Preta, Manga Rosa Botânica.
- Crítica do `diretor-de-arte`: nenhuma colagem, proporção ok, roupa coerente nos pares. 3 refeitas (logo do E01 em 2 cores e menor; estampa do E01 nas costas no tamanho real; texto do anel do E02 Off). Ressalva: texto miúdo embaralhado ao ampliar (regras do E01, ano "2030/2036", "Notan" no Torra, linha "COLEÇÃO…" do Caramelo). Na vitrine quase não se lê.
- **Nada publicado.** Esperando o dono escolher quais vão para a loja (capa/2ª foto) e para os anúncios.
- Higgsfield: ~51 créditos.

## 02/12/2026 — Manga Rosa Brasiliano com modelo (método novo, aprovado para testar)
- 4 fotos (GPT Image 2.6, 1 crédito cada): estúdio branco (camiseta Branca, frente e costas) e feira (Off-White, frente e costas), nas referências do dono. A IA desenha a estampa a partir da **foto real do produto** (importada da loja) — sem colagem: proporção, dobra e orientação corretas; texto conferido letra a letra. Prompts e checklist em `design/modelos/manga-rosa/prompts.md`.
- Capa da página = feira (Off-White). Criativos `design/ads/v1/manga-rosa-*` (feed 4:5 ×2, story 9:16, carrossel 1:1 ×4).
- Higgsfield: ~70 créditos.

## 02/12/2026 — fotos de modelo retiradas
- Dono reprovou as montagens com modelo (proporção irreal; ex.: Manga Rosa Brasiliano com estampa "colada" no corpo girado). Voltou a foto plana em 9 produtos; só a **Torra Lenta** mantém modelo. Criativos refeitos com fotos planas + lounge + Torra Lenta.
- Lição: montagem de estampa em foto de IA só funciona com as costas retas para a câmera e estampa média. Para foto de modelo de verdade: sessão com a peça real do piloto (chega 07–09/12).

## 01/12/2026 (madrugada) — fotos com modelo no ar + criativos
- **10 produtos com foto de modelo** (estúdio editorial: fundo verde-acinzentado, jeans claro, tênis branco, boné vermelho/marinho): capa de corpo inteiro + detalhe da estampa. Homem 4, mulheres 5 e 6. Sem modelo: E01 Suedine Branco Gelo, E03 Preta, E07 Off-White.
- Estampa agora dimensionada pela largura entre as costuras do ombro (`compor.py`, `ombros`), com luz da foto aplicada. Corrige a falha que o dono viu (estampa grande demais, quase na costura).
- Página do produto abre na cor da foto de capa.
- **Criativos do 1º anúncio** prontos em `design/ads/v1/` (feed 4:5 ×2, story 9:16, carrossel 1:1 com 11 cartões). Textos e proposta em `ADS-CRIATIVOS.md`. Nada publicado.
- Higgsfield: ~74 créditos.
- Esperando o dono: orçamento, datas e se o anúncio fala de oferta (Black acaba 07/12).

## 01/12/2026 (noite) — preços novos e revisão das páginas
- Preço por tecido no ar (cartão / Pix 20% / "de"): Classic 119,90 / 95,92 / 179,90 · Suedine 139,90 / 111,92 / 199,90 · Cotton 149,90 / 119,92 / 219,90 · Heavy Boxy 229,90 / 183,92 / 329,90 · Texture 249,90 / 199,92 / 349,90. Estudo em `PRECOS-MARGENS.md` (lucro ≥ 20% já pagando ~R$ 30 de anúncio por peça).
- Dono quer o preço "de" (ancoragem). Risco aceito: Meta pode recusar anúncio com desconto irreal; mantemos ~33%.
- Revisão de 16 páginas: corrigidos textos (E02 "pace", Suedine), preço do cartão visível, botão Ajuda, categoria do E01 Classic. Pendente: sombra na foto de costas do E01 Classic.
- E01 Texture Azul Mediterrâneo: base de um drop futuro (não vai à vitrine agora). Off White corrigida pelo dono na YouDraw.
- Modelos fixos escolhidos: homem 4, mulheres 5 e 6 (`design/modelos/casa/`).

- **Anúncio:** sem conta nova. Usamos a conta "C01 090124" (portfólio BM Leonardo) e o pixel "CD02 - Limpo" `401002402350096`, já instalado no site (visita, produto, carrinho, checkout e compra). Página LENTO Social Club `1458534154017273` liberada para anúncio. O Gerenciador travava no Brave: desligar o Shields ou usar Chrome/Edge anônimo.
- **Fotos com modelo:** teste aprovado no formato (homem 4, E01 Off-White). Dono achou a calça bege apagada: testando calça preta x jeans escuro (`design/modelos/casa/teste/`). Créditos Higgsfield: ~99.

## 01/12/2026 (tarde) — fase 2 começou
- Higgsfield **Lite anual** assinado: 109 créditos (100/mês).
- Página do Facebook criada. Conta de anúncio: dono teve erro, vai tentar de novo.
- Dono arquiva os produtos antigos pelo painel da loja e depois apaga na YouDraw (nunca os pilotos `f426c38e`, `fa8cb536`, `0e170cdd`).
- InfinitePay fica na conta pessoa física por enquanto.

## 01/12/2026 — piloto de produção (compra do dono)
- 3 produtos novos na YouDraw e na loja, **ocultos** (status "unlisted": abrem e vendem só pelo link, fora da vitrine e da busca), preço de custo + taxas, sem "de":
  - E01 Texture Off White `f426c38e` e Azul Mediterrâneo (arte toda creme) `fa8cb536`: R$ 139,90 (Pix R$ 111,92); custo R$ 104,25.
  - Torra Lenta Heavy Boxy Preta `0e170cdd`: R$ 129,90 (Pix R$ 103,92); custo R$ 94,24.
- Importação agora não espera o mockup da YouDraw quando o produto tem fotos próprias.
- Dono fez o pedido na loja e pagou a produção na YouDraw (01/12). Medir prazos de produção e entrega.
  - Pagamento confirmado 01/12 01:57, em produção; previsão de entrega 07/12 a 09/12 (6 a 8 dias).
- Pix: a conta InfinitePay estava sem chave Pix cadastrada (QR não gerava). Desconto do Pix agora incide só nos produtos (antes pegava o frete).
- A chave da YouDraw não tem o escopo `orders:read`: não consigo acompanhar pedidos pela API.

## 01/12/2026 — correções do dono (C03)
- Capas voltaram para foto plana (as fotos com modelo ficaram inconsistentes entre si; refazer numa sessão única).
- Pix 20% durante a Black (R$ 87,92). Faixa curta: "BLACK ESTENDIDA: 20% OFF NO PIX".
- Detalhe do peito em camiseta escura: tecido suavizado (sem manchas).
- Caramelo: palavra reta e vazada; "PATRIMÔNIO NACIONAL BRASILEIRO" e "COLEÇÃO “BRASILIANO” · DROP 001". Manga Rosa: "COLEÇÃO “BRASILIANO”".
- Torra Lenta: versão escura (Azul Marinho, Preta) e clara com letras café (Branca, Off-White, Bege), juntas num produto só na loja.
- Novos na YouDraw: Caramelo `73557114`, Manga Rosa `11b06553`, Torra Lenta escura `01b5ece7`, clara `c6034b71`. Antigos arquivados na loja pelo deploy: `7da44587`, `f2747595`, `6945747e` (apagar na YouDraw).
- Dono tem holding patrimonial: confirmar com contador CNAE/objeto e regime antes de escalar vendas.
- Anúncios: sem conta da LENTO; R$ 20/dia por 5 dias aprovado quando houver conta e criativos.

## 30/11/2026 (noite) — loja pronta para vender, execução autônoma

**No ar e conferido** (lento-social-club.vercel.app):
- **13 produtos** na vitrine: E01 ×3 e os 10 novos (E02, E03, E07 em Off-White e Preta; Torra Lenta em Azul Marinho, Preta e Branca; Manga Rosa Brasiliano; Caramelo; Manga Rosa Botânica). Os 7 antigos foram **arquivados** (não apagados) pelo deploy e os links antigos redirecionam para os novos.
- **Black estendida até 07/12**, Pix 15% (R$ 93,42), de R$ 179,90 por R$ 109,90, frete grátis a partir de 2 camisetas (R$ 219 de lista). Faixa curta para caber no celular.
- **Fotos com modelo** (homem e mulher) como capa de cada produto, com a estampa real aplicada sobre foto gerada (`design/modelos/`). Fundo branco em todas as fotos.
- **Conversão**: carrinho com sugestões e Pix, barra fixa de compra no celular, linha de confiança, bloco "Tecido e cuidados", descrições novas com tecido/caimento/estampa/"Edição limitada".
- **Catálogo por deploy**: `src/data/catalog-sync.json` (importar/arquivar) e `src/data/product-fixes.json`; roda em `scripts/migrate.mjs` sem precisar do admin.

**Documentos novos:** `PRECOS-MARGENS.md` (margens, imposto, CAC de equilíbrio), `ESTRATEGIA-VENDAS.md`, `design/arquivos-de-impressao/INDICE.md`.

**Higgsfield:** ~9,3 créditos (plano gratuito: 1 geração por vez; Soul 2.0 custa ~0,12). O ambiente **bloqueou novas gerações** no fim; foram aproveitadas 7 fotos (e espelhamentos). Falta modelo para: Torra Lenta Azul Marinho, Caramelo e Manga Rosa Brasiliano na Branca, Branco Gelo do E01.

**Rede:** liberei `d8j0ntlcm91z4.cloudfront.net` no ambiente (necessário para baixar fotos da Higgsfield).

**Esperando o dono**
1. Respostas curtas (regime tributário, conta de anúncio, etc.) no resumo da conversa.
2. Primeiro pedido real: a E02 Off-White para ele (teste de ponta a ponta). Pagar a produção na YouDraw (Pix da produção) quando o pedido entrar.
3. Apagar na YouDraw as 8 versões antigas (a API não deixa); na loja elas estão arquivadas.

**Riscos**
- Taxas da InfinitePay e regime tributário são premissas (ver `PRECOS-MARGENS.md`).
- Artes de IA têm resolução real baixa (~85–100 DPI a 40 cm): vale gerar de novo em 4K antes de escalar (`INDICE.md`).
- O menu ainda diz "BLACK ATÉ 40% OFF" e a home "até 40% off no clube": coerente com 39%, mas a data de fim da Black só aparece na faixa.
- Nenhum teste de checkout foi feito por mim (regra: sem pedidos nem cobranças).

## 29/11/2026
Artes no tamanho máximo, Manga Rosa vermelha, Torra Lenta Branca, 8 produtos criados na YouDraw; lista em `design/PRODUTOS-YOUDRAW.md`.

## Decisões já tomadas
- Cores: branco, off-white e preto (e o verde militar só no E01). Torra Lenta na Cotton (Azul Marinho, Preta, Branca).
- Preço único R$ 109,90, "de" R$ 179,90. Descrições só com características da peça e "Edição limitada".
- Fundo das fotos: branco. Capa da vitrine: costas, com modelo.
- Artes sempre no tamanho máximo da base. Sem bandeira do Brasil nas artes (Lei 5.700).
- Nunca criar pedidos nem cobranças; criar na YouDraw e gastar créditos só com "pode".

## 05/12/2026 — primeira venda e ajustes
- 1ª venda: pedido #1004 (Pix R$ 95,92; YouDraw R$ 47,40; margem R$ 48,52). Meta não atribuiu a nenhum anúncio.
- Ads até 05/12: ~R$ 116,60 gastos. Conjunto prospecção: Brasil, idade sugerida 18–38, só IG/FB feed/stories/reels; B2 pausado. Remarketing (visitantes 30d, R$ 10/dia) até 07/12 23:59.
- Domínio lentoclub.com.br verificado no BM Leonardo (metatag no layout).
- Loja: avaliações (32 depoimentos "Antes do site"), faixa Black com contador, 3 banners (Black/Texture/Clube), E01 Texture 4 cores (Bege com estampa vinho), Manga Rosa com estampa menor, fotos editoriais da modelo oficial, carrinho/checkout com Pix em destaque + selos, card "Origem" nos pedidos.
- Segurança: INFINITEPAY_HANDLE=lentoclub fixo na Vercel; alertas de configuração para 2 e-mails (ADMIN_NOTIFY_EMAIL). SMTP Gmail com senha de app funcionando.
- Pendências: "pode" para anúncio novo com fotos editoriais (com utm_campaign); desligar banner Black e remarketing em 08/12; dono vai migrar e-mail para Resend/@lentoclub.com.br; música dos ads só da Coleção de Sons da Meta (isaintjames sem licença).
- Higgsfield: ~7 créditos; SEMPRE confirmar com o dono antes de gastar.

## 06/12/2026 — Black prorrogada + Leve 2
- Promoção aprovada pelo dono: **B** até 10/12 23:59 (Pix 20% + frete grátis) e **A** a partir de 11/12 00:00 ("a cada 2 peças, a de menor valor com 30% OFF" + Pix 10% + frete grátis; cupom não soma). Regras em `src/lib/promo.ts`, troca automática (cron `/api/cron/promo`), pedido grava `orders.promo`.
- Meta: anúncios B (vídeo v3 + carrossel modelos) com fim 10/12 23:59; anúncios A (vídeo v3) com início 11/12 00:00; antigos pausados (diziam "domingo 07/12", mas 07/12 é segunda). Remarketing estendido até 31/12.
- **Bloqueio:** conta de anúncios com "limite de gastos da conta atingido" desde 05/12 — só o dono aumenta (Cobrança e pagamentos → Limite de gastos da conta).
- Pendentes com o dono: aprovar vídeos V4 (fundos), V5 (Texture), V6 (curto) em `design/ads/v3/`; escolher estampas da linha Clube (`design/c06-clube/prompts-nano-banana.md`); e-mail profissional.
- Feito: painel `/admin/interesse`; mockups YouDraw em `design/mockups-youdraw/` (43 produtos); fotos editoriais Texture retiradas (comprimento errado). Higgsfield congelado (~7 créditos).

## 08/12/2026 — Plano de Sábado, banners v2, e-mail próprio
- Plano de Sábado no ar (só Classic, 4 cores, custo R$ 34,03) e no feed da Meta.
- Banners v2 no ar (commit e994e47 + ajuste 947f82b): 3 slides (fase da promoção → Plano de Sábado → Run Club); o Leve 2 entra sozinho em 11/12 00:00. Fonte em `design/banners/v2/folha.js`. Higgsfield: 1,75 crédito gasto na foto base do Run Club (~5 restantes, congelado).
- Ads: campanha ECL pausada; Prospecção R$ 22/dia + RMK R$ 8/dia; V4/V5 pausados.
- **Gasto real da LENTO em anúncios: R$ 118,04** (02/12 40,39 · 03/12 44,52 · 04/12 31,33 · 05/12 1,80), conferido na Meta campanha a campanha. A conta C01 090124 também roda a ECL (outro negócio, R$ 115,83 de 29/11 a 05/12): recibos de pagamento da Meta misturam as duas e não são custo da LENTO; o Pix de saldo é crédito, não gasto. Lançado em Despesas pelo patch `despesas:anuncios-lento:v1` (substitui os R$ 35,97 parciais de 02/12). A importação automática diária está parada: falta `META_ADS_ACCESS_TOKEN` na Vercel.
- Entrega: o saldo pré-pago acabou em 05/12 por volta das 15h (LENTO e ECL pararam juntas). Pix de R$ 50,18 em 08/12 21:30 (saldo disponível R$ 50,19) deve religar; se não voltar, conferir "Limite de gastos da conta".
- E-mail: domínio lentoclub.com.br verificado no Resend (DNS no Registro.br: DKIM, rsend, send, DMARC). Vercel: EMAIL_FROM = LENTO <pedidos@lentoclub.com.br> + RESEND_API_KEY (colocada pelo dono). Respostas dos clientes vão para o e-mail de contato da loja (pedidos@ não recebe).
- Caixa (dono, 08/12): reinvestir 100% do lucro em saldo de anúncio conforme as vendas entram no Pix. O dono paga a YouDraw na hora, então o que sobra do Pix é lucro e vai todo para saldo (≈ R$ 48 por Classic no Pix da Black; ≈ R$ 90 por kit Leve 2). Resultado até 08/12: 1 venda (margem R$ 48,52) − R$ 118,04 de anúncio.
- Checagem dos anúncios 2x/dia (08:40 e 20:40): pausar prospecção com ≥ R$ 25 gastos e 0 carrinho; orçamento total só muda com "pode" do dono.
- Pendentes com o dono: tirar o "de R$ 179,90" do Plano de Sábado?; produzir as estampas Run Club (Cooper, Padaria, Tartaruga)?; rotina de estampas (frequência e horário); ligar o popup "Entre pro clube" na sexta; anúncio de catálogo no remarketing (aprovado).

## 09/12/2026 (madrugada) — conversão, e-mail e velocidade
- E-mail próprio no ar: Resend com LENTO <pedidos@lentoclub.com.br>; o teste chegou na caixa de entrada. Avisos para os 2 e-mails do dono corrigidos (vários destinatários).
- Funil real (rastreio próprio, desde 29/11): anúncios → 53 sessões viram produto e **0 carrinho**; sem utm → 12 viram, 5 carrinhos (parte teste). 2 pedidos pagos (1 enviado, 1 em produção). Lista do clube: 1 e-mail (do dono). O relatório sai no log de cada build (linhas `[funil]`).
- Checkout no celular: resumo com o total no topo, frete grátis desde o início, barra fixa de pagamento e "Ajuda" fora do caminho. Evento novo `checkout_view` (abriu o checkout).
- Lembrete automático de pedido não pago: 1 e-mail por pedido, de 1 h a 48 h depois (coluna `orders.payment_reminder_at`, migração 0006). Roda de carona nas visitas e no cron diário.
- Velocidade (4G lento): home mostrava o banner em 7 s → 2,7 s com AVIF (gerado no build, `scripts/banners-avif.mjs`). Produto 1,5 s; vitrine `/produtos` 2,1 s (é onde caem os vídeos dos anúncios).
- Popup "Entre pro clube" **ligado em 09/12 de madrugada** (dono: "liga, quero vender"): no computador aparece quando o mouse sai pelo topo; no celular após 25 s ou 50% de rolagem; 10% na 1ª compra com PRIMEIRA10 (soma com o Pix 20% da Black). Precisou ficar dentro de `<Suspense>` no layout: ligado sem isso, o build quebrava (usePathname com Cache Components). O cron de sexta não religa se for desligado no painel.
- Página do produto: "Frete grátis para todo o Brasil" quando a peça já passa do limite.
- **Ads sem gastar desde 05/12** mesmo com ~R$ 120 de saldo (Pix R$ 50,18 + R$ 70 em 08/12): conferir "Limite de gastos da conta" em Cobrança e pagamentos.
- **Ecobags no ar (dono: "ok")**: Ecobag Sabadin — Lento Run Club e Ecobag Claramente sou uma ecobag — LENTO, em Acessórios, R$ 69,90 (base 28 da YouDraw, custo R$ 27,03). **Brinde**: com 3+ camisetas, a Sabadin vai de graça no mesmo pacote (regra `GIFT` em `src/lib/promo.ts`; aviso no carrinho, no checkout e na página das camisetas). Ficou fora do Leve 2, do cupom, do Pix e do link de pagamento.
- Lição: produto novo criado por patch precisa gravar a marca `price:10990:<id>` em data_patches, senão o ajuste antigo de preço único o coloca em R$ 109,90 "de" R$ 179,90 (aconteceu com as ecobags por ~10 min; corrigido pelo patch `product:ecobags-preco:v1`).
- YouDraw PRO assinado em 08/12: meta de R$ 150 de lucro em 30 dias (até 07/01) para manter.
- Artes compradas: Vexels (licença merch) ou Creative Fabrica (biblioteca Full POD). Evitar Envato Elements (proíbe POD) e "packs" do Hotmart.

## 09/12/2026 (noite) — catálogos, Instagram e estampas
- Dono aprovou: os 3 canais grátis (Google Shopping, Pinterest, posts semanais no Instagram), anúncio de catálogo e mais estampas. Mercado Livre e atendente de WhatsApp com IA ficam para quando o faturamento passar de R$ 2 mil.
- **Anúncio de catálogo no ar** (campanha 120257190988150321, R$ 8/dia):
  - Carrossel que mostra a camiseta que cada pessoa viu.
  - Público: viu ou pôs no carrinho nos últimos 14 dias, sem quem comprou.
  - Otimizado para visita à página. O remarketing antigo, otimizado para compra, entregou 1 impressão em 7 dias: público pequeno e evento raro.
  - O remarketing antigo (120257111303030321) foi pausado; o total segue R$ 30/dia.
  - A checagem automática das 08:40 e 20:40 passou a olhar o catálogo. Não pausa sozinha; avisa se passar de R$ 25 sem carrinho.
- Pixel: o evento de compra ia sem os produtos. Desde o commit aa8831b manda os slugs. A saúde do catálogo é boa: 93% dos eventos casam com os produtos.
- **Feeds grátis no ar**: `/api/feed/google` e `/api/feed/pinterest`.
  - 164 itens e 15 modelos, preço real sem "de/por", frete grátis.
  - As ecobags ficam fora: estão abaixo do frete grátis.
  - Falta o dono: criar o Merchant Center e o Pinterest Business e mandar os códigos de verificação (`GOOGLE_SITE_VERIFICATION`, `PINTEREST_DOMAIN_VERIFY`).
- Instagram: pacote da semana 1 (10 a 17/12) em `INSTAGRAM.md`. São 7 posts com mídia que já existia (banners, carrossel, vídeos v4/v5/v6, ecobag). O dono agenda no Business Suite.
- Estampas: prompts Run Club v2 (Cooper, Padaria, Tartaruga) em `design/c06-clube/prompts-run-club-v2.md`. O dono gera com as referências dele e manda os PNGs; eu faço o vetor e a prévia; produto só com ok.
- Também no ar hoje:
  - Termômetro de interesse no painel.
  - Rastreio J&T com link direto e botão de copiar o código.
  - Aviso do Pix antes da tela da InfinitePay.
  - Avatar da InfinitePay (`design/marca/lento-perfil-infinitepay.png`), para o dono subir.
- Clientes antigos (as 32 pessoas das avaliações "Antes do site"): o dono manda WhatsApp para a última chamada (10/12) e o Leve 2 (11/12).

## 10/12/2026 — linha Clubs no ar
- **Low Cortisol Club:** sem ® (a marca LENTO não tem registro no INPI). v2 com as costas centralizadas em 35 cm, Off-White e Branca, R$ 119,90.
  - Produtos na YouDraw: e1f39bf8 e edf96a72.
  - O dono apaga os antigos (4e04c6ac, 833eb5c7).
- **Creativity Is My New Dopamine v3:**
  - Frase logo abaixo do DOPAMINE, com LENTO SOCIAL CLUB embaixo.
  - Streetwear 30.1 em 10 cores, custo R$ 55,21, **R$ 129,90**. A Mescla ficou de fora.
  - Letra branca nas cores fortes, bordô na Branca e na Areia, azul piscina na Off White.
  - Produtos na YouDraw: 4571a92e, 8e85201f, a12891c0.
- **Creative Juice:** v2 refeita a partir da arte original do dono, só com o copo menor (31 × 39 cm). Off-White, R$ 119,90.
  - A v1 com tipografia nossa foi reprovada pelo dono: "riscos perdidos".
- **Caipirinha Social Club:** ocupa as costas inteiras (CAIPIRINHA / copo / SOCIAL CLUB). Off-White e Branca, R$ 119,90.
- **Ecobags:** Low Cortisol e Run Club, base 28 (DTG), R$ 69,90.
- **Regra do dono:** primeiro ele aprova a arte de impressão (PNG sem fundo, ocupando bem as costas), sem mockup. Prefere as bases mais baratas. A cor da letra deve combinar com a da malha (paleta de verão).
- **Higgsfield:** 13 créditos gastos em 10/12 (aprovado: até 12 + 2). Restam cerca de 42.
- **Página do Facebook:** link do site trocado para lentoclub.com.br pelo dono (10/12, conferido no print). Endereço da Página: https://www.facebook.com/profile.php?id=61597311981399 (o id 1458534154017273 dos anúncios abre o perfil pessoal do dono). O link antigo da Vercel também redireciona para lentoclub.com.br. Falta conferir o link da bio do Instagram. A Página está com 0 seguidores e sem foto de capa (vale convidar amigos e pôr uma capa).


- **Low Cortisol duplicada na YouDraw:** e1f39bf8 (Off-White) e edf96a72 (Branca) são a mesma arte e a mesma tinta; a divisão foi da ferramenta (um produto por cor), não do design. Plano: dono acrescenta Branca na e1f39bf8, ajusta o peito, apaga edf96a72 (e as antigas 4e04c6ac e 833eb5c7); depois atualizo os SKUs e as fotos na loja.
- **Conferência site × YouDraw (10/12):** as 258 variações à venda têm SKU existente na YouDraw. Corrigido: Low Cortisol Branca (produto unificado e1f39bf8; fotos de frente com o peito novo) e XG das E01 Suedine (a YouDraw trocou XG por G1/G2/G3; virou G1). 15 produtos antigos na YouDraw não são usados pelo site (lista na conversa de 10/12); o dono pode apagar. Carrossel dos Clubs: cartões 2, 4 e 5 mostram a estampa antiga (pequena; o 5 é Areia com letra bordô, que não existe mais).
- **Carrossel dos Clubs v2 (10/12):** anúncio 120257193490050321 (criativo 4969759280009834) com as estampas atuais e cada cartão levando à página do produto; o antigo 120257192843860321 foi pausado. Fotos em `public/ads/c09b/`.
- **Dopamine Off White com letra azul recriada (10/12):** o dono apagou a a12891c0 (estampa pequena); produto novo **4cfb6fc3** no tamanho que o dono usou na letra branca (0,408 × 0,320 do mockup, 27% maior que a 1ª versão), centralizado. Loja: as 6 variações Off White passaram para os SKUs novos; foto nova `dop2-off-white-1-costas.webp`. Script: `design/c09-clubs/dopamine/recriar-off-white.js`. Obs.: a de letra branca (4571a92e) ficou cerca de 1 cm à esquerda do centro.

- **Variações da logo para o peito (10/12):** o dono vai gerar no Higgsfield. Os 7 prompts estão em `design/marca/prompts-variacoes-peito.md`. Quando ele mandar as que gostou: tirar o fundo, deixar as cores chapadas, conferir o mínimo do DTF e deixar no tamanho do peito.
- **Espresso Yourself (10/12):** cartaz criado pelo dono; o prompt da estampa (só a arte, sem o cartaz) está em `design/c11-espresso-yourself/prompt.md`. Ele gera no Higgsfield; depois eu limpo, vetorizo e preparo para a YouDraw (com aprovação).
- **Prompt mestre de estampa (10/12):** `design/marca/prompt-mestre-estampa.md`. O dono anexa a logo LENTO e uma referência no Nano Banana 3, e o modelo cria uma estampa original no estilo da referência, adaptada à marca.

## 10/12/2026 (madrugada e manhã): Clubs 2 no ar
- **5 camisetas novas** (estampas que o dono gerou no Nano Banana 3): Running Late Club, Long Coffee Zero Hurry, Low Endurance Culture, Go Slow e Espresso Yourself. Originais eram 1K (~65 DPI nas costas): vetorizadas com potrace (`design/c12-clubs2/`), cores exatas da marca, sem semitransparência; a Espresso teve o fundo creme removido e o "be brewed." (traço fino que sumia) reescrito em Playfair Display Itálica. Tamanho = a área que o dono usou na Creative Juice (até ≈ 38 × 48 cm).
- **YouDraw:** a10adc5e, d74b6c31, 60d05ca4, 05fc43f1, 03e3c5bd. Oversized Classic (R$ 30,63), Off-White e Branca, P a G2, só costas.
- **Loja:** R$ 119,90 (sem "de"), 3 fotos cada (`public/products/c12/`), patch `clubs-c12`; feed da Meta conferido (12 variações cada) depois de invalidar a tag `products` na Vercel (o patch grava direto no banco e não invalida o cache sozinho).
- **Campanhas (10/12, 13h40):** gasto ontem R$ 26,91, hoje R$ 14,84. Vídeo B: R$ 30,65 e 11 carrinhos desde o início; V6: R$ 8,77 e 6 carrinhos; carrossel Clubs v2: R$ 2,24, começando. Nenhuma compra pela Meta. Funil da loja desde 29/11: Meta viu 75 · carrinho 4 · abriu checkout 3 · enviou 0; orgânico viu 30 · carrinho 7 · abriu checkout 2 · enviou 1. Catálogo ainda "preparando" (público pequeno, sem gasto). Nada pausado. De 06 a 08/12 a campanha não gastou (sem mudança no histórico; provável saldo pré-pago zerado).
- **Variações de peito (10/12):** folha com 5 marcas (LENTO club, LENTO SOCIAL CLUB, LENTO CREW, LENTO DEPT. Nº 026, LENTO creative dept.) gerada no Nano Banana 3 com a logo de referência (0,75 crédito, aprovado até 1). Separadas e vetorizadas em `design/marca/peito-variacoes/` (PNG 300 DPI, 7 a 8,5 cm, QA ok). Higgsfield: 0,75 crédito gasto nesta conversa.

## 10/12/2026 (tarde): peito nas 7 camisetas e família Run Club
- **Peito aplicado pelo dono na YouDraw** (Go Slow, Espresso Yourself, Long Coffee Zero Hurry, Low Endurance Culture, Running Late Club, Caipirinha Social Club e Creative Juice): mesmos SKUs e mesmo custo (a Oversized Classic cobra R$ 30,63 com 1 ou 2 lados). A Running Late usa a variação LENTO SOCIAL CLUB (serifa). Posições medidas nos mockups da YouDraw em `design/c12-clubs2/peito-fotos/placements-medidos.json`.
- **Fotos da frente no ar** (commit 46bcf9a, tag `products` invalidada): as 7 páginas mostram a frente com o peito, conferido ao vivo. A Creative Juice só tem Off-White.
- **Família Run Club:** 5 emblemas novos no estilo da arte de peito do Run Club (E02):
  - LENTO NAP CLUB (depto. de descanso, rede);
  - COFFEE CLUB (depto. de cafezinho);
  - BEACH CLUB (depto. de praia);
  - PEDAL CLUB (depto. de ciclismo);
  - SLOW RUN CLUB (pace: tranquilo, tartaruga).
  Folha 2K do Nano Banana 3 (0,75 crédito; o dono pediu "mesma configuração"), separada e vetorizada em `design/marca/run-club-variacoes/`. São PNGs de 300 DPI, com 6,5 a 10,5 cm. QA ok: letra miúda com 2,6 mm ou mais, sem ilhas nem semitransparência. Uso ainda não decidido.
- **C13, estampas de costas irmãs da Run Club:** Altinha Club, Cardio Club e Longão de Domingo, cada uma um "departamento" do clube com moldura própria (arco da bola, coração de faixas de pista, trajeto do treino num mapa). Nano Banana 3 2K com a E02 de referência, vetorizadas nas duas tintas da marca, 48 cm de altura, QA ok e texto conferido letra por letra. Arquivos em `design/c13-deptos/` (posições no README). O dono aplica à mão na YouDraw; depois eu ponho na loja, com o ok dele.
  - Hyrox ficou de fora: é marca registrada, inclusive para roupas, e a empresa proíbe estampar o nome em produto à venda. Carteado ficou de reserva. O frescobol da 1ª proposta foi recusado.
- **Avaliação da C13 pelo dono:** Longão de Domingo cerca de 7/10; Altinha e Cardio reprovadas ("porcaria") por repetirem o molde da Run Club. Regra nova (na skill do gerente): cada estampa com linguagem própria.
- **C14, Altinha em duas linguagens novas** (`design/c14-altinha/`):
  - "A BOLA NÃO CAI. / EU NÃO LEVANTO.": personagem na cadeira de praia fazendo altinha deitado, Nano Banana 3 2K (0,75 crédito), vetorizada.
  - "SÓ O SOL PODE CAIR.": cartaz suíço feito em vetor no código, sem crédito; o sol leva listras para não virar bloco chapado no DTF.
  - As duas: duas tintas, cerca de 38 × 45 cm, QA ok e texto conferido. O dono escolhe.
- **Higgsfield nesta conversa:** 4,5 créditos (0,75 nas variações de peito, 0,75 na família Run Club, 2,25 na C13 e 0,75 na C14). Saldo: cerca de 29,45.

## 10/12/2026 (noite): caixa baixo, diagnóstico de vendas e plano internacional
- **Estampa:** a ilustração "A bola não cai" ficou infantil (reprovada). A frase "Só o sol pode cair" ficou boa: refazer com execução mais adulta quando der.
- **Caixa:** o dono tem só mais R$ 100 para anúncios.
- **Funil desde 29/11** (relatório novo no log do build, sem dados pessoais):
  - Meta: viu 81 · carrinho 5 · abriu checkout 3 · enviou 0.
  - Sem UTM (direto, WhatsApp, Instagram): viu 35 · carrinho 8 · abriu checkout 2 · enviou 1.
  - Na própria Meta, desde o início: R$ 162,24, 167 cliques (R$ 0,68 cada, CTR 3,45%), 17 carrinhos, 0 compras.
- **Pedidos pagos:** #1003 (01/12) e #1004 (04/12). Os dois vieram sem anúncio, levaram 1 camiseta e pagaram no Pix 8 e 2 minutos depois de criar o pedido: chegaram decididos, gente que já confiava. #1005 (09/12) foi cancelado 7 min depois.
- **Leitura:** o anúncio traz curioso barato; quem compra já conhece a marca. Com cerca de 120 visitas, o esperado de uma loja nova (1 a 2% de conversão) seria 1 a 2 vendas: o problema é pouco tráfego e pouca confiança de quem chega frio, não a loja quebrada.
- **Pontos de confiança achados no celular (10/12):**
  - O rodapé mostra o CPF, o endereço pessoal e um @gmail do dono. A lei exige CPF ou CNPJ; um MEI troca o CPF por CNPJ.
  - O prazo de entrega só aparece com CEP (cerca de 13 dias).
  - Não há botão de WhatsApp no produto nem no checkout.
  - Na InfinitePay o valor aparece cheio até o cliente escolher Pix.
  - O logo leva ® sem registro no INPI.
- **Proposta ao dono (aguardando ok):**
  - Pausar a prospecção fria e usar os R$ 100 só em remarketing durante o Leve 2 (cerca de R$ 7/dia).
  - Mudanças de confiança no site.
  - Abrir MEI e criar e-mail da marca.
  - WhatsApp do Leve 2 para os clientes antigos.
  - Perguntar aos 2 compradores como conheceram a marca e pedir foto.
- **Internacional (plano, não agora):** fornecedor com produção local e API (Gelato em 32 países; Printful nos EUA e Europa), receber via PayPal (Stripe e Etsy a confirmar para lojista do Brasil), público inicial de brasileiros no exterior (Portugal ou EUA). Ordem:
  1. Vender no Brasil.
  2. MEI e contador.
  3. Teste em 1 país, sem anúncio.
  4. Anúncio.
- **Pós-venda fase 1 pronta no branch `claude/pos-venda-dobradinha` (commit 23fa41d), ainda não publicada:**
  - e-mail "A caminho, {nome}! E tem uma surpresa pra você" com o bilhete "Como você ficou sabendo da LENTO?" (10%, VOLTA10);
  - rota /api/pesquisa e faixa do cupom na página do pedido;
  - correção: o rastreio agora avisa o cliente mesmo com o pedido "em produção";
  - botão "Enviar 'a caminho' com pesquisa" no painel do pedido;
  - relatório [funil] pesquisa e [cupons] no log do build.
  Conferido: o código, a prévia no celular e o commit. Falta: ok do dono para publicar, confirmar se o VOLTA10 existe e está ativo, e mandar para o #1004 pelo botão.

## 11/12/2026 (madrugada): ok do dono para tudo e foco em recuperar carrinhos
- O dono aprovou:
  - publicar a fase 1 do pós-venda (ele conferiu que o VOLTA10 funciona);
  - os valores do clube, com gasto mínimo bem definido;
  - pausar a captação e reforçar quem já pôs no carrinho;
  - as mudanças de confiança no site.
  Pediu respostas mais resumidas.
- **Meta:**
  - prospecção 120257061461780321 PAUSADA (parou também os anúncios da Black, que acabou em 10/12);
  - remarketing 120257111303030321 ATIVO a R$ 8/dia com o anúncio "RMK A | Leve 2" (os 2 "RMK B Black" pausados);
  - público do remarketing ampliado com "LENTO | Engajou Página 90d" (120257210811430321), além dos visitantes 30d. Sem permissão para criar público a partir do Instagram;
  - catálogo segue a R$ 8/dia, ainda sem entregar.
  Teto: R$ 100 desde 11/12. A rotina de checagem foi atualizada com o novo arranjo e o teto, e pausa tudo ao chegar em R$ 100.
- **Site:** pós-venda fase 1 publicado em main (efb589f). Falta o dono tocar em "Enviar 'a caminho' com pesquisa" no pedido #1004.
- **Em andamento** (operador-loja, branch `claude/confianca-carrinho`):
  - e-mails de checkout abandonado (1 h sem cupom; 24 h com VOLTA10);
  - botão de WhatsApp no produto e no checkout;
  - prazo de entrega no produto;
  - tirar o ® do logo;
  - investigar link Pix no valor do Pix.
- **Leve 2 atual:** a cada 2 peças, a mais barata sai com 30% (cerca de 15% no par); cupom não soma (vale o maior).
- **Proposta ao dono (desconto progressivo):** 2 peças 15% · 3 peças 20% + ecobag · 4+ peças 25%, com barra no carrinho "falta 1 peça para…".

## 11/12/2026 (manhã)
- **No ar: confiança e carrinho** (e2a16fd), conferido ao vivo:
  - "Chama no WhatsApp" e "Feita para você: chega em cerca de 10 a 15 dias úteis" no produto e no checkout; logo sem ®.
  - Lembretes de checkout abandonado: ~1 h e ~24 h (o 2º com VOLTA10). Rodam no cron diário das 10:43 e "de carona" nas visitas.
  - Política de Privacidade com a seção "Lembretes de compra".
  - InfinitePay: não dá para gerar link só com Pix no valor do Pix (o cartão fica sempre ligado); segue a instrução na tela.
  - Trava nova: o build de preview não migra o banco da produção (antes migrava).
- **Vídeo V7, 15 camisetas, 1 por batida, nos fundos do V4** (o dono gostou), em duas versões com as músicas dele (`design/ads/v3/audio`):
  - V7a "I Like It": 17 s, troca a cada 0,84 s.
  - V7b "Chama Eterna": 23 s, troca a cada 1,3 s.
  O fechamento ficou sem "Oversized com estampa nas costas" (pedido do dono). Arquivos `design/ads/v3/video-v7a-*` e `video-v7b-*`.
- **Dopamine:** a página passou de 10 para 30 fotos (close da estampa e frente lisa em cada uma das 10 cores), sem crédito, commit e2798c4. Foto com a modelo oficial custa 1,25 crédito cada (saldo 29,45); aguardando o ok do dono.
- **Desconto progressivo (15/12):** o operador bateu no limite de uso e foi retomado às 08:30 UTC no branch `claude/progressivo`.


## 11/12/2026 (fim da manhã): fotos da Dopamine com modelo e vídeos V7 no remarketing
- **Dopamine:** 2 fotos com a modelo oficial, vestindo de costas (2 créditos, GPT Image 2.6 média; saldo ~27,45):
  - Azul Royal com calça creme;
  - Amarelo Provençal com calça chumbo.
  Texto da estampa conferido letra a letra. Cada uma entra logo depois da foto de costas da cor (manifesto `c09-v5`, commit 81850d4; arquivos em `design/c09-clubs/modelo-dop/`).
- **Meta, remarketing (R$ 8/dia, sem aumento):** os dois vídeos V7 estão no ar e entregando, conferido ao vivo. Ficam no conjunto "Visitantes 30d | compra" (120257111304900321), ao lado do "RMK A | Leve 2":
  - "RMK V7a | I Like It" 120257219250270321 (criativo 1144476078401813);
  - "RMK V7b | Chama Eterna" 120257219250460321 (criativo 2624613514646165);
  - cada um usa o 9:16 nos stories e reels e o 4:5 no feed e nos demais lugares;
  - o texto vale até 31/12 sem troca: "Levando 2 ou mais camisetas, o desconto entra sozinho no carrinho. No Pix, mais 10% OFF. Frete grátis pra todo o Brasil e troca grátis.";
  - a Meta importou os vídeos de `public/ads/v7/` pelo link, porque a ferramenta de envio direto ainda não está liberada para a conta;
  - o aviso de "feito com IA" ficou desmarcado. Ele só vale fora do Brasil (Europa e alguns estados dos EUA).
- **Lembrete de 15/12** (trig_01RDLHcsZkjQH7nUhtFvHFu5) atualizado: só pausar o "RMK A | Leve 2" e manter os dois V7, sem criar anúncio novo.
- **Checagem dos anúncios (11/12):**
  - Gasto: R$ 8,48 desde 11/12, sendo R$ 6,97 nas duas campanhas e R$ 1,51 da captação antes da pausa. Faltam ~R$ 91,50 dos R$ 100.
  - Resultado: nenhum carrinho e nenhuma venda pelos anúncios.
  - **Problema:** o remarketing quase não roda. Desde 04/12 gastou só R$ 6,94, tudo hoje, em 23 visualizações (~R$ 0,30 cada, CPM ~R$ 300). O catálogo teve 1 visualização desde 09/12.
  - Causa provável: o público é pequeno demais para otimizar por compra.
  - **Proposta ao dono (aguardando o "pode"):**
    - otimizar o remarketing por visitas à página;
    - somar ao público quem assistiu os vídeos dos anúncios;
    - pausar o catálogo, que não entrega;
    - sem aumentar o orçamento.

## 12/12/2026: anúncios só para o público quente
- **Dados da conta desde o início** (R$ 395 gastos — ERRADO: somava ECL e Luminar; o gasto da LENTO até 18/12 é R$ 225,78, ver correção abaixo, 20 carrinhos vindos de anúncio, nenhuma venda por anúncio):
  - os 20 carrinhos foram de homens; as mulheres levaram 52% da verba e não puseram nada no carrinho;
  - todos os carrinhos vieram de 25 a 54 anos, e o melhor grupo é 35 a 54 (70% dos carrinhos com 1/3 da verba);
  - 55 anos ou mais levaram 31% da verba e 18 a 24, 7%, ambos sem nenhum carrinho;
  - o clique em SP saiu a R$ 0,99, e o RS levou 34% da verba com clique 2,5x mais caro.
- **O dono aprovou** (12/12): campanha de visitas à página só para 25 a 54 anos, pausar o remarketing antigo e o catálogo, sem aumentar o orçamento.
- **Meta agora:**
  - ATIVA: "LENTO | Quente | visitas à página (25-54)" 120257228488620321, R$ 8/dia, objetivo Tráfego. Conjunto 120257235623700321: visitantes do site 30d + quem engajou com a Página 90d, sem expansão de público. Anúncio "Quente V7b | Chama Eterna" 120257235650980321 (vídeo 4:5 com o texto válido até 31/12).
  - PAUSADAS: remarketing antigo 120257111303030321, catálogo 120257190988150321, prospecção 120257061461780321.
  - Rascunhos que não devem ser publicados: campanha de vídeo 120257235623980321 e edições pendentes no remarketing antigo. Não gastam.
  - Gasto desde 11/12: R$ 16,38 até a manhã de 12/12. O teto continua R$ 100.
- **Não deu:**
  - a campanha de vídeo de R$ 3/dia para homens 25-54, porque o mínimo da conta é R$ 5,62/dia por campanha e o dono não aprovou passar de R$ 8/dia no total;
  - o público "quem assistiu os vídeos", porque a ferramenta da Meta não cria público de vídeo. Dá para criar à mão no Gerenciador (Públicos → Vídeo).
- **Rotinas atualizadas:** a checagem dos anúncios (trig_01VNS7vzFa68P69qAKjMnV4G) e o lembrete de 15/12 (trig_01RDLHcsZkjQH7nUhtFvHFu5) já apontam para a campanha nova.
- **WhatsApp do progressivo** pronto para o dono mandar em 15/12: `gestao/mensagens/whatsapp-progressivo.md`.
- **Regras da Meta aprendidas, para não repetir:**
  - o orçamento mínimo é R$ 5,62/dia por campanha (ou por conjunto, quando o orçamento é no conjunto);
  - o objetivo e a janela de atribuição de um conjunto não mudam depois de criado: é preciso criar outro;
  - numa campanha com orçamento único, todos os conjuntos precisam do mesmo objetivo;
  - "visitas à página" só aceita a janela de 1 dia após o clique;
  - desde 12/12, criar anúncio reaproveitando um criativo pronto (`creative_id`) dá erro de permissão, e duplicar não está liberado para a conta. O que funciona é montar o anúncio inteiro na hora (vídeo, texto e link);
  - a Meta liga sozinha a expansão de público nos conjuntos novos de Tráfego: desligar quando o público tiver que ficar só no quente;
  - a ferramenta não cria público de quem assistiu vídeo.
- **Dono reclamou do gasto da sessão:** muitos pedidos de autorização (o modo automático tinha sido desligado) e erros por não conferir as regras da Meta antes de propor. Combinado: checar os limites antes e juntar as aprovações numa pergunta só.

## 14/12/2026: vendas como norte e correção dos números de anúncio
- **Diretriz do dono:** o objetivo é vender mais, com margem saudável e CAC sustentável. Seguidor, engajamento e volume de conteúdo não são objetivo. Conteúdo é canal de aquisição e de confiança. Não aumentar verba de aquisição sem evidência de que a jornada converte.
- **Montado:**
  - `gestao/CRESCIMENTO.md`: indicadores e fórmulas, base de hoje, onde a jornada vaza, 3 portões para aumentar verba, fila priorizada por (impacto × confiança) ÷ (esforço + risco) e experimentos;
  - skill `crescimento-lento`, o agente central (roda no chat do gerente e na rotina diária);
  - o norte entrou no `AGENTS.md` e na skill `gerente-lento`.
- **Correção importante:** os "R$ 395 gastos" que informei em 12/12 somavam duas campanhas de outros negócios da mesma conta (ECL, R$ 115,83, e Luminar, R$ 98,59). O gasto real da LENTO é **R$ 198,73** e o CAC misto, R$ 99. Também estavam misturadas as proporções por sexo, idade e estado:
  - na prospecção da LENTO, mulheres levaram 33% da verba (e não 52%) e 55+ levaram 21% (e não 31%);
  - segue valendo: os 20 carrinhos vieram todos de homens de 25 a 54 anos.
- **Diagnóstico:** a prospecção custa R$ 8,62 por carrinho e 14,5% das visitas viram carrinho (bom). O anúncio empata se 16% dos carrinhos virarem pedido pago; em anúncio foram 0 de 20. O vazamento está em fechar a venda (carrinho → checkout → pagamento) e na medição (pixel 20 carrinhos × banco 5 + 8).
- **Teto de R$ 100 desde 11/12:** gastos R$ 27,75, sobram R$ 72,25.
- **Rotina diária:** a checagem dos anúncios (trig_01VNS7vzFa68P69qAKjMnV4G) virou o "Crescimento LENTO: ciclo diário": uma vez por dia, 08:40 de Brasília (antes duas), seguindo a skill `crescimento-lento`. Segue dentro do chat do gerente, porque a organização não libera conectores em rotina de sessão nova (sem eles não há acesso à Meta). A rotina de sessão nova que testei (trig_01XPSEcWF13bMJZ69FXGSU9U) ficou desligada. Para gastar menos do limite de uso: manter o chat enxuto e abrir um chat novo quando ficar longo, avisando que as rotinas continuam presas a este.
- **Decisões do dono (14/12):** descartou o WhatsApp para a lista de 34 contatos (32 depoimentos de antes do site e 2 compradores); aprovou as duas auditorias (medição pixel × banco e jornada carrinho → checkout no celular) e o pedido de foto e avaliação aos 2 compradores. O lembrete de 15/12 já não cita o WhatsApp.
- **Em andamento:** `operador-loja` faz as auditorias em modo só leitura (sem mexer no código, sem pedido, lead ou e-mail). Relatório em `gestao/auditoria-jornada-14-12.md`; o resumo volta ao gerente, que propõe os consertos ao dono.

## 14/12/2026 (noite): auditoria da jornada concluída
- `operador-loja` auditou, só em leitura e medição, a medição de eventos e a jornada de compra no celular. Relatório completo: `gestao/auditoria-jornada-14-12.md`; capturas, scripts e dados em `design/auditoria-jornada/`.
- **Correção minha:** eu havia informado "15% dos carrinhos chegam ao checkout". A conta dividia pessoas do banco (3) por toques do pixel (20). Na mesma unidade, desde 05/12: 15 carrinhos → 7 abriram o checkout (47%) → 1 enviou (provável teste interno) → 0 pagaram. O vazamento está em checkout aberto → botão de pagar.
- **Medição:** não há disparo duplo no código. Pixel (20 toques) × banco (≈ 12 pessoas): ~60% é "toques × pessoas" e ~40% é origem perdida (quem chega só com `fbclid` fica "sem origem"). A compra dispara 3 vezes no pixel; o pixel recebe tráfego de teste; o funil do banco só existe desde 05/12.
- **Custo real por carrinho:** ≈ R$ 15 por pessoa com carrinho (e não R$ 8,62, que era por toque). O anúncio frio só empata com ~27% dos carrinhos virando pedido. Reforça a trava de verba.
- **Atritos do checkout, por impacto:** formulário longo com CPF antes de pagar; zoom e preenchimento automático no iPhone; preço cheio e cadastro com código na InfinitePay; barra fixa e teclado; página mais larga que a tela em 360 a 375 px. Velocidade ok (LCP de 1 a 2 s).
- **Proposta ao dono:** Pacote 1, 11 consertos pequenos num deploy só, sem custo. Ficam de fora, por risco: CPF depois do pagamento e links separados de Pix e cartão (dependem de YouDraw e InfinitePay) e o pop-up do clube (troca captura de e-mail por conversão). Aguardando o ok.

## 14/12/2026 (noite): plano do checkout redondo
- **Pedido do dono:** relatórios mais didáticos e mais assertivos; um plano para o checkout ficar fácil, prático e persuasivo no celular; compra de teste real; e o checkout "redondo" antes da nova rodada de anúncios (semana de 21/12, valor a definir).
- **Aprovado pelo dono:** corrigir as coisas pequenas (Pacote 1). `operador-loja` está aplicando os 11 itens e vai conferir ao vivo.
- **Criado:** `gestao/PLANO-CHECKOUT.md` (8 critérios de pronto, fases e datas, Pacote 2, Pacote 3 condicional, limites) e `gestao/TESTE-DE-COMPRA.md` (roteiro da compra real, feita só pelo dono).
- **Decisões do gerente:**
  - manter o CPF no checkout nesta rodada, porque a YouDraw o exige e um pedido pago sem CPF pararia a produção; só muda se a YouDraw aceitar receber depois;
  - pop-up do clube sai da página do produto (entra no Pacote 2) e continua captando e-mail na lista de produtos e na saída;
  - o preço do Pix passa a aparecer em toda tela do checkout.
- **Dono faz:** responder "ok" ao plano, as compras de teste (15/12 e 18/12), mandar as perguntas à YouDraw e à InfinitePay (textos prontos em `PLANO-CHECKOUT.md`), MEI e e-mail da marca, foto e avaliação dos 2 compradores.
- **Estilo de relatório (pedido do dono):** didático, com cada termo técnico explicado em meia frase, e assertivo: recomendar uma decisão com o porquê, em vez de listar opções soltas.

## 14/12/2026 (madrugada de 15/12): plano aprovado, CPF fica, especialista de UX e e-mail da marca
- **Decisões do dono:** o CPF fica no checkout (é o padrão em qualquer compra no Brasil); o resto do plano do checkout está aprovado ("no demais está tudo certo"); o foco é a experiência no celular, fácil para qualquer idade e rápida; pediu um especialista de UX e UI para desenhar o checkout; e quer ajuda para configurar o e-mail no Resend.
- **Feito:**
  - `PLANO-CHECKOUT.md` atualizado (CPF fora do Pacote 3, especialista de UX na Fase 2, critério de leitura para qualquer idade);
  - criado o `especialista-ux` (`.claude/agents/especialista-ux.md`) e acionado: só lê e especifica, grava `gestao/UX-CHECKOUT.md`; o `operador-loja` implementa depois (Pacote 2, 16 e 17/12);
  - `operador-loja` retomou o Pacote 1 depois de bater no limite de uso (nada tinha sido alterado antes de parar);
  - `gestao/EMAIL-DA-MARCA.md`: passo a passo para receber em `contato@lentoclub.com.br`.
- **Resend (visto nas capturas do dono e no DNS):** o envio funciona, com remetente `pedidos@lentoclub.com.br`, e o e-mail "Chegou!" do pedido #1004 foi entregue em 13/12. O pedido #1004 foi entregue ao cliente em 13/12, então já dá para pedir foto e avaliação. DNS: o endereço principal não tem MX nem SPF; DMARC em `p=none`; o envio usa `send.lentoclub.com.br`. Todos os e-mails já usam o e-mail da empresa das Configurações como "responder para". Falta receber: ligar Receiving no Resend, adicionar o MX, criar a inbox `contato` e trocar o e-mail da empresa nas Configurações.
- **Cuidado:** a captura do Resend mostra o e-mail de um cliente. Nunca copiar esse endereço para arquivos ou ferramentas externas.
- **Correção (e-mail da marca):** eu havia dito que o DNS do domínio fica na Vercel. Fica no Registro.br (NS `f.sec.dns.br` e `d.sec.dns.br`); só o dono consegue adicionar registros. O Resend (Receiving ligado pelo dono) pede: MX, nome `@`, valor `receive-sae1.forge.rmta.net`, prioridade 10. Passo a passo atualizado em `EMAIL-DA-MARCA.md`. Depois de verificado: criar a inbox `contato` no Resend e trocar o e-mail da empresa nas Configurações da loja.
- **E-mail da marca pronto (14/12):** MX adicionado no Registro.br pelo dono; Resend verificado; caixa `contato` criada e testada (recebe e responde); e-mail da empresa trocado nas Configurações. Conferido ao vivo em 14 páginas (início, checkout, 5 institucionais e produtos): todas mostram `contato@lentoclub.com.br` e nenhuma mostra Gmail pessoal. O rodapé ainda mostra CPF e endereço pessoais até sair o MEI. Falta conferir o "responder para" dos e-mails de pedido (entrou no roteiro da compra de teste).
- **Pacote 1:** o commit `aacf4d8` está em `main` e no ar; o `operador-loja` faz as conferências ao vivo e entrega o resumo.

## 14/12/2026 (madrugada): Pacote 1 no ar e conferido
- **Commit `aacf4d8`, no ar em lentoclub.com.br** (12 arquivos; sem mudar preço, promoção, schema nem dependências). Os 11 itens aplicados: `fbclid` vira origem Meta; cookie de reserva da origem e da sessão; `[funil]` com sessões e eventos lado a lado; tráfego de teste fora do pixel; compra contada uma vez; `InitiateCheckout` ao abrir o checkout e `AddPaymentInfo` ao clicar em pagar; letra de 16 px e preenchimento automático; barra fixa que some com campo em foco e mostra "R$ xxx no Pix"; sem rolagem lateral; plano B do CEP (BrasilAPI); alvos de toque de 44 px.
- **Conferência do `operador-loja`:** `tsc`, `eslint` e `test:promo` (75) passaram; 226 checagens no build local; 179 de 180 ao vivo. A única falha: a 320 px, o texto da barra passa 2 px da caixa (largura fora do alvo; fica para o Pacote 2). Só foram testados localmente: `Purchase` uma vez, clique em pagar e rolar até o primeiro erro.
- **Conferência do gerente:** repeti a medida de rolagem lateral em produção: em 360 e 375 px, a largura da página é igual à da tela nas 4 páginas (antes: 379 e 385).
- **Medição agora:** carrinho de anúncio = 18 eventos na loja contra 20 no pixel (−10%). Funil de todas as origens: 126 sessões viram produto, 16 têm carrinho, 7 abrem o checkout, 1 envia (provável teste).
- **Achado novo:** se o navegador recusar o `localStorage`, a loja inteira falha ("página não carregou"). Entra como robustez no Pacote 2 (item 14 da fila).
- **Próximo:** compra de teste nº 1 do dono (`TESTE-DE-COMPRA.md`); especificação do `especialista-ux` (em andamento) e depois o Pacote 2.

## 14/12/2026 (madrugada): especificação de UX entregue
- **`gestao/UX-CHECKOUT.md`** (1.253 linhas, do `especialista-ux`): decisões de (a) a (j), 16 problemas por gravidade, 20 wireframes (iPhone SE e Pixel 7), especificação por componente com textos exatos, 21 conferências, roteiro do que anotar na InfinitePay e 3 pacotes (UX-1, UX-2, UX-3). O especialista não viu a tela da InfinitePay nem testou em aparelho real.
- **5 maiores problemas:** formulário-parede (11 campos, mais de 4 telas, CPF e celular sem motivo); o Pix não é o centro da tela; letra pequena e erro seco (difícil para 55+); pouca confiança no botão (prazo sem data, troca vaga); topo que gasta tela e leva para fora da compra.
- **Conferido pelo gerente:** a política de trocas da página ao vivo bate com o que o documento cita (7 dias para desistir, 1ª troca de tamanho grátis em 30 dias, defeito em 90). O Decreto 7.962/2013 pede identificação do fornecedor, então o rodapé não pode só apagar os dados: com o MEI, CNPJ no lugar do CPF e o endereço continua (corrige o que eu havia dito).
- **Decisões do gerente:** registradas em `PLANO-CHECKOUT.md` (ordem dos campos, frase do CPF sem "nota fiscal", "Concluir" no CPF, CPF não guardado no aparelho, frases de troca iguais à política, botão "Ir para o pagamento", checkout com cabeçalho e rodapé próprios, previsão de entrega com data, Modo 2 desligado até a compra de teste nº 1).
- **Depende do dono:** aviso de Natal e datas de entrega; data da compra de teste nº 1; achar 3 pessoas de 55+ para um teste sem pagar (opcional).
- **Em andamento:** `operador-loja` constrói o UX-1 numa branch isolada (`claude/ux-1`), valida localmente e NÃO publica. A publicação só depois da compra de teste nº 1.
- **Cuidado de datas:** pedido de 21/12 chega entre 06/01 e 13/01 pelo prazo de 10 a 15 dias úteis; o pedido #1004 chegou em 9 dias corridos, então o prazo informado é conservador. Dizer "sem garantia de entrega antes do Natal" é mais exato do que "não chega antes do Natal".

## 14/12/2026 (manhã): limite semanal de uso atingido
- O plano do dono bateu no limite **semanal** de uso (reinicia às 00:00 UTC de 15/12, que são 21:00 de 14/12 em Brasília). O `operador-loja` que construía o UX-1 numa branch isolada parou logo no começo (só tinha instalado dependências; nada a recuperar). Nada no ar foi afetado: o site, os anúncios e o Pacote 1 seguem normais.
- **Retomada:** lembrete agendado para logo depois do reinício, para continuar o UX-1 do ponto onde parou.
- **Regra de economia até 18/12:** briefings enxutos, poucas conferências repetidas, sem reler arquivos grandes sem necessidade. Prioridade pelo impacto no checkout: (1) UX-1, o formulário; (2) pagamento claro, com o Pix à vista e "o que acontece agora" (UX-2 enxuto); (3) prazo com data e "Escolher tamanho" (UX-3 mínimo). Se apertar, cortar: cabeçalho e rodapé próprios do checkout, sugestão de correção do e-mail, teste com pessoas de 55+.

## 14/12/2026 (madrugada): compra de teste nº 1 e plano enxuto
- **Compra de teste do dono (iPhone):** pedidos #1006 (01:05) e #1007 (01:12), origem "teste", criados e levados à InfinitePay, que ofereceu Apple Pay. Ficaram "Aguardando pagamento": **ninguém pagou**. Sem e-mail porque a loja não manda e-mail na criação do pedido (só "pago" e o lembrete de 1 a 48 h depois). A origem "teste" foi gravada (medição de origem ok). Os dois ficam fora das contas de conversão; o lembrete de pedido não pago deve chegar aos e-mails de teste (confere esse e-mail e o "responder para" novo).
- **Decisões do dono:** prazo "até 12 dias úteis"; sem a palavra "produção" (para não parecer impressão sob demanda); o checkout está bom, o foco é não ter erro; a chave Pix que a InfinitePay mostra (e-mail pessoal antigo) ele vai tentar trocar. Não respondeu sobre o aviso de Natal e considera o prazo em dias úteis suficiente: **sem aviso de Natal**; só garantir que os anúncios não prometam presente de Natal.
- **Fato conferido:** o prazo de 13 dias úteis que a loja mostra é um valor fixo das Configurações (igual em 10 regiões), não um dado real por região. O pedido #1004 chegou em 9 dias corridos. "Até 12" tem margem sobre esse caso, mas é uma promessa: acompanhar as primeiras entregas.
- **Palavras de produção nos textos de cliente:** checkout ("Produção + entrega"), página do pedido ("Em produção"), e-mail ("Produzida"), Termos de uso e Política de Privacidade. Regra nova na skill `gerente-lento` e no `especialista-ux`.
- **Plano enxuto:** o desenho completo de UX fica guardado; entra o Pacote Enxuto (prazo, palavras, robustez, CPF, teste de fumaça). Detalhes em `PLANO-CHECKOUT.md`.
- **Ainda falta provar:** uma compra **paga** (pagamento, aviso da InfinitePay, e-mail de confirmação, pedido na YouDraw, `Purchase` contado uma vez).

## 14/12/2026 (madrugada): chave Pix trocada, e-mail imediato aprovado e turno da noite
- **Dono:** trocou a chave Pix no app da InfinitePay para `contato@lentoclub.com.br`; está sem caixa para uma compra paga de teste; aprovou o e-mail imediato "Finalize seu pedido" (pode ser o texto mais persuasivo, sem exagero); disse que há bastante limite de uso para ir além do pacote enxuto e que vai dormir deixando o gerente trabalhando.
- **Teste pago quase sem custo:** o dinheiro do pagamento cai na própria conta InfinitePay do dono; o custo real é só a taxa (estimativa: ~R$ 1 no Pix, R$ 2 a 6 no cartão ou Apple Pay) e só haveria custo de produção se ele pagasse o Pix de produção que a YouDraw cobra por e-mail (se não pagar, nada é produzido). Item mais barato: ecobag, R$ 62,91 no Pix.
- **Turno da noite (`operador-loja`, agente retomado com escopo novo, publica por conta própria depois de validar):** Lote E1 (prazo "até 12 dias úteis", sem "produção", robustez, CPF indolor, teste de fumaça) e Lote E2 (e-mail "Finalize seu pedido"), em commits e pushes separados, sem ferramentas MCP (para não travar em pedido de permissão) e com reversão automática se a conferência ao vivo falhar.
- **Depende do dono, de manhã:** editar nas Configurações o prazo fixo (12) e o prazo sem CEP (de 0 até 12); trocar "produção" nos Termos de uso e na Política de Privacidade; decidir se troca o texto do anúncio ("troca grátis" vira "primeira troca de tamanho grátis em 30 dias", como diz a política: exige criar um anúncio novo, sem aumentar verba).

## 14/12/2026 (madrugada, 2): lotes E1 e E2 no ar
- Commits `18ec915` (E1) e `dacef5c` (E2) na `main`, feitos pelo `operador-loja` sozinho e **conferidos pelo gerente**: o produto mostra "chega em 10 a 15 dias úteis" (sem "cerca de"); as páginas públicas não têm mais "produção"; `npm run smoke:checkout` passou em produção no iPhone SE e no Pixel 7 (produto → tamanho → Comprar → gaveta → checkout → CEP → botão de pagar, sem digitar nada nem pagar).
- **E1:** prazo "até 12 dias úteis" no código (padrão 0 a 12); "Em preparo" no lugar de "Em produção" e "Produzida"; carrinho, rastreio e checkout sem cair quando o navegador recusa armazenamento; avisos de falha com "Tentar de novo"; CPF com frase, tecla "Concluir" e sem ficar guardado (o que já estava guardado é apagado); CPF passou a ser o último campo de "Seus dados".
- **E2:** e-mail "{Nome}, falta só o pagamento do seu pedido #n" na criação do pedido: uma vez por pedido, nunca para pedido pago, nunca atrasa nem quebra o pedido (testado no local; só o deploy foi conferido em produção).
- **Até o dono editar as Configurações:** o painel guarda 10 e 15, então o produto mostra "10 a 15 dias úteis" e o checkout mostra "Entrega: até 15 dias úteis" (antes mostrava 13). Quando ele puser de 0 até 12, tudo passa a "até 12".
- **Aviso do teste de fumaça:** no ambiente de teste o ViaCEP e a BrasilAPI não responderam (bloqueio de CORS do proxy do ambiente), então o endereço não foi preenchido pelo CEP, mas o frete veio normal. Não indica problema para clientes reais; vale o dono conferir no celular.
- **Riscos que o especialista anotou:** quem não paga pode receber dois e-mails (o novo e o lembrete de 1 a 48 h); "Tentar de novo" depois de uma demora pode criar um segundo pedido pendente (já acontecia a cada toque em pagar); um pedido cujo link de pagamento falhou ficava "aguardando" sem botão de pagar (entra no E3-1).
- **Em andamento (E3):** E3-1 pedido sem link de pagamento (botão que gera o link na hora); E3-2 "último passo" do checkout; E3-3 painel "Crescimento" no admin.

## 14/12/2026 (madrugada, 3): lote E3 no ar
- Commits `82564ce` (E3-1), `341f18c` (E3-2) e `9e37f42` (E3-3) na `main`. Conferido pelo gerente em produção: `/pedido/<token inexistente>/pagar` responde 303 para a loja; `/admin/crescimento` redireciona para o login (307); a página inicial responde 200; `npm run smoke:checkout` passou de novo (iPhone SE e Pixel 7).
- **E3-1:** a página do pedido mostra "Finalizar pagamento" quando o pedido ficou sem link ou o link passou de 47 horas; o botão refaz o link no mesmo pedido, de forma idempotente. O botão dos dois e-mails (o novo e o lembrete) vai para `/pedido/<token>/pagar`. Testado só no local, com uma InfinitePay de mentira (`scripts/mock-infinitepay.mjs`). Não se sabe se a InfinitePay aceita um segundo link com o mesmo número de pedido: se recusar, a página mostra o erro com WhatsApp e "Tentar de novo".
- **E3-2:** "último passo" do checkout em linhas da tabela de eventos que já existe (sem mudar o schema e sem dado pessoal); linha "checkout parou em: ..." no `[funil]`, sem a origem "teste".
- **E3-3:** painel "Crescimento" em `/admin/crescimento` com link no menu: pedidos pagos, receita, ticket médio, aguardando pagamento, funil em pessoas por origem com a taxa de cada etapa, onde param no checkout, cupons e últimos 10 pedidos sem nome nem e-mail. Pedidos de teste ficam de fora das contas. Conferido só no admin local, com dados fictícios; em produção só se confirmou o redirecionamento ao login.
- **Tokens da noite:** os lotes E1, E2 e E3 gastaram cerca de 1,3 milhão de tokens em agentes.
- **Pendências do dono (de manhã):** Configurações → Vendas e frete (prazo de 0 até 12); Termos e Privacidade sem "produção"; ok para trocar o texto do anúncio; abrir o painel Crescimento e a compra de teste (o e-mail "falta só o pagamento" e o botão que leva à InfinitePay se veem criando um pedido de teste sem pagar).
- **Fila seguinte (precisa de decisão ou de dado novo):** texto do e-mail "Chegou!" convidando a mandar foto vestindo (ok do dono); dica de Apple Pay no iPhone; reavaliar o desenho completo de UX se, com 20 checkouts, menos de 30% pagarem.


## 18/12 (noite) — ajustes pós-simulação do Pix
- No ar (`86a87df`): aviso no checkout "No Pix, a InfinitePay manda um código no seu WhatsApp..."; campo "Celular com WhatsApp"; preço riscado de R$ 200 da E01 Texture removido (venda segue R$ 149,90). Conferido no ar: vitrine sem preço riscado de R$ 200.
- Ainda existe 1 preço riscado: Camiseta Plano de Sábado (de R$ 179,90 por R$ 119,90). Aguarda decisão do dono (regra: sem "de/por").
- Pendente: perguntar à InfinitePay se dá para desligar o código por WhatsApp no Pix; aba Outlet (decisão do desconto).

- 19/12: campanha ativa "LENTO | Remarketing | Catálogo | Visitantes 30d" (120257341076590321) foi criada pelo dono em outro chat e fica ligada. Entra no teto de R$ 100 (gasto LENTO desde 11/12: R$ 56,27 até a manhã de 19/12). Frio parado em R$ 23,90.

- 19/12: preço riscado da Plano de Sábado removido (cf3cc44, só R$ 119,90). Nenhum produto ativo tem mais "de/por".

- 22/12: gasto LENTO desde 11/12 = R$ 81,60 (Frio 41,86; "LENTO Vendas Claude Duet 20DEZ26" 7,37, campanha do dono criada em outro chat; Quente 15,75; Remarketing antigo 14,99; Teste v2 1,51; Catálogo 0,12; Remarketing catálogo 0). Frio: 65 visitas, 16 carrinhos (R$ 2,62 cada), 3 checkouts e 1 compra na Meta. Aba SALE (2 moletons a 13%) em andamento com o operador-loja.

- 22/12: aba SALE no ar (149ce9e): Moletom E07 Careca R$ 199,90 (Pix R$ 179,91) e Moletom E02 Capuz Boxy R$ 304,90 (Pix R$ 274,41), 13% abaixo do preço anterior, sem preço riscado (mudou no mesmo dia: ver "SALE com preço riscado" no topo). Link /produtos?sale=1, "Sale" no menu e seção na home. Fora do desconto progressivo (src/lib/sale.ts, navegador, servidor e link da InfinitePay); Pix 10% vale. Também ficaram fora do cupom CLUBE10 (já vencido). 20% descartado: sobra cerca de R$ 6 por peça. Prints em gestao/simulacao-18-12/sale/.

- 23/12: lembretes de pedido não pago (3bb0b30): cada e-mail de lembrete aparece no Histórico do pedido; novo lembrete 2 entre 22 h e 48 h (espera 12 h após o 1; 1 por pedido; coluna payment_reminder2_at, migração 0011 aplicada no deploy). Pedido #1020 (Meta, pendente) já recebeu o lembrete 1 e receberá o 2 se continuar sem pagar. Alerta no celular: Gmail com filtro "💰 Pedido" (só avisa pedido pago; aviso de pedido criado ainda não existe, aguardando "pode" do dono).

- 23/12: painel admin com "Resultado e ponto de equilíbrio" no topo de /admin/despesas (f6cebac): cartões gastou/recuperou/falta, barra de progresso, cascata, despesas por tipo, pedidos pagos (só número), cenários. Despesas de anúncio LENTO lançadas em lotes até 23/12 (total R$ 263,64; despesas R$ 373,64). Produção bate: receita R$ 481,35, fábrica R$ 311,37, sobra R$ 136,29, resultado −R$ 237,35 (36%). Imposto 7% e margem R$ 70/pedido em src/lib/breakeven.ts. Pendente: token META_ADS_ACCESS_TOKEN (importação diária), valor do plano Higgsfield, regime MEI/Simples. Página para o vídeo: artefato "Quanto a LENTO gastou e quando empata".

- 23/12: aviso de pedido novo no painel (63475ba): consulta a cada 60 s só com a aba visível, faixa verde piscando para pedido pago e amarela para aguardando pagamento, selo NOVO em /admin/pedidos, balão no menu. Rota /api/admin/pedidos/novos exige login (401 sem). Custo: ~60 chamadas/hora por aba aberta. Com o painel fechado, o aviso é o e-mail "Pedido pago" (Gmail com filtro). Pendentes: valor do Higgsfield (US$ 12/ano + câmbio + IOF), token da Meta (ads_read, app novo no BM Leonardo) e ajuste da leitura de gastos antes de colar o token na Vercel.

- 23/12: (1) leitura de gastos da Meta (d4fcd9d): lê as duas contas, só campanhas com "lento" no nome (nunca ECL/Luminar), troca os lotes por dias reais só se a leitura completa 06–23/12 vier íntegra; log `[meta-gastos]`; conferir no painel (Despesas) depois do cron das 09:17 UTC. (2) imagens da Vercel (5b90d28): deviceSizes [640, 828, 1200], q90 só na foto principal, zoom sem transformar; transformações possíveis no catálogo −70% (1.990 → 597), URLs distintas por visitante −5% a −9%, entre aparelhos −49%. Meta de −40% por visitante não atingida (cada foto na tela pede uma imagem). Prints em gestao/imagens-vercel/. Vigiar o uso de imagens (estava 4,8 mil de 5 mil) na Vercel.

- 24/12: Higgsfield conferido na fatura: R$ 71,89 (476a5d1). Sem CNPJ: imposto estimado 1% (só taxa do Pix) e sobra média por pedido R$ 70, ambos EDITÁVEIS no card "Premissas da conta" do painel (0aefa80). Produção: receita R$ 481,35; fábrica R$ 311,37; sobrou R$ 165,17; despesas R$ 375,53 (anúncios 263,64 · ferramentas 71,89 · domínio 40,00); falta R$ 210,36; 44%; 4/6/22 pedidos. Leitura da Meta: cron das 09:17 UTC não deixou `[meta-gastos]` nos logs; rodar à mão em Vercel → Settings → Cron Jobs → /api/cron/sync → Run e conferir. Dono sem CNPJ (abrir MEI antes de escalar anúncio; CPF aparece no rodapé do site). Página do vídeo atualizada (1% e Higgsfield).

- 24/12: fotos quebradas (402 do limite de Image Optimization da Vercel) consertadas com images.unoptimized (3f10604): a loja serve os originais WebP, sem transformar; 81 imagens conferidas sem erro. Botão "+" nas sugestões do carrinho (d0056dd) e escolha da ecobag de brinde com cartão "Seu brinde" (d0056dd, c49fdd1; 11 ecobags elegíveis, Sabadin padrão; validação no servidor). Gasto da Meta ainda em lote: rodar /api/cron/sync à mão. Social: dono quer operação autônoma (sem depender dele), estilo "canal dark" tipo @nowdays; aguardando prints de referência e OK para pausar as publicações automáticas e montar moldes.

- 24/12 (noite): **decisão do dono sobre o internacional.** Estratégia pensada e registrada em `gestao/INTERNACIONAL.md`: diáspora primeiro, Portugal como laboratório e EUA como escala, Printful pela API (Gelato de reserva), loja internacional como segunda implantação da mesma base de código; achados: IVA com representante fiscal para empresa de fora da UE, MB WAY não existe em conta Stripe do Brasil, entrega da Printful para a Europa é de 5 a 20 dias úteis (não é "em dias"). **O internacional fica parado até o portão: R$ 10 mil de faturamento em um único mês, com sobra positiva.** Antes disso só preparação sem custo (CNPJ, contador, marca no INPI). Fase 0 de Portugal, quando abrir: teto R$ 900 (R$ 300 lista de espera + até R$ 600 amostras), só com "pode".

- 24/12 (madrugada): **dono subiu o teto de anúncios da LENTO de R$ 100 para R$ 190** (somados nas duas contas, desde 11/12) e pediu para não pausar nada por causa do teto de R$ 100 (investe 100% do lucro, quer volume para otimizar o pixel). O valor R$ 190 veio de mensagem encaminhada de outro chat: **confirmar com o dono**. Gasto lido na Meta em 23/12 à noite: R$ 159,01 (conta antiga R$ 124,46; nova R$ 34,55, campanha de R$ 40 até 24/12 às 12h59). Saldo disponível informado pelo dono: R$ 22,09 (orçamento diário ativo na conta antiga: R$ 26). Rotina das 08:40 (`trig_01VNS7vzFa68P69qAKjMnV4G`) atualizada: duas contas, campanhas ativas, teto R$ 190, aviso acima de R$ 170, saldo e plano B se o conector da Meta falhar. O conector da Meta segue com erro de ferramenta desatualizada desde 22/12 (a rotina pode não conseguir ler nem pausar).

- 24/12 (madrugada, depois): **nova regra de teto de anúncios, decidida pelo dono:** R$ 180 por semana (campanhas da LENTO das duas contas) **mais R$ 70 por pedido pago da semana**, semanas de 7 dias contadas a partir de 24/12; semana sem venda não aumenta o teto e o relatório aponta o que travou. Substitui o de R$ 190 (que o dono não confirmou como número) e o de R$ 100. Orçamento diário e saldo não mudam (R$ 26/dia na conta antiga; saldo R$ 22,09). Registrado aqui e em `gestao/CRESCIMENTO.md`. **A troca no texto da rotina das 08:40 foi bloqueada pelo modo automático e está aguardando a aprovação do dono**; até lá a rotina segue com R$ 190 acumulado.

- 24/12 (madrugada, 02:13 UTC): **teto semanal aplicado na rotina das 08:40** depois do "Sim" do dono (R$ 180 por semana nas duas contas, mais R$ 70 por pedido pago da semana; semanas de 24/12 a 30/12, 31/12 a 06/01 etc.; semana sem venda não aumenta o teto e o relatório aponta o que travou). O texto antigo de R$ 190 acumulado saiu. A primeira troca tinha sido bloqueada pelo modo automático e só foi feita depois da aprovação do dono.
