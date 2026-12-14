# UX do checkout da LENTO: especificação de redesenho

Data: 14/12/2026. Autor: `especialista-ux`. Pedido do dono: "um checkout bem elaborado, fácil para qualquer pessoa de qualquer idade, principalmente no celular, e rápido, para a pessoa não desistir de comprar". Para quem implementa: `operador-loja`. Quem decide e prioriza: gerente.

**Base analisada:** código no commit `aacf4d8` (Pacote 1 já aplicado) e as capturas de `design/auditoria-jornada/` (iPhone SE 375x667, iPhone 13 e Pixel 7 412x839, tiradas **antes** do Pacote 1; onde o Pacote 1 já mudou algo, está dito). Plano e critérios: `PLANO-CHECKOUT.md`. Números: `auditoria-jornada-14-12.md`.

**Já resolvido no Pacote 1 e que esta especificação NÃO repete:** letra de 16 px e `autoComplete`/`enterKeyHint` nos campos; barra fixa escondida enquanto um campo tem foco; sem rolagem lateral de 320 a 430 px; plano B do CEP (BrasilAPI); alvos de 44 px na gaveta e no cabeçalho; medição (`InitiateCheckout`, `AddPaymentInfo`, origem). Trato tudo isso como aplicado.

**O que eu não fiz:** não alterei `src/`, não fiz commit nem push, não criei pedido, cobrança, conta ou lead, não digitei dados no site, não toquei em preço, desconto nem texto de promoção. **O que eu não consegui ver:** a tela da InfinitePay (só o dono vê, na compra de teste de 15/12) e aparelho real (teclado, zoom do iOS, navegador do Instagram). Onde isso pesa, digo "hipótese" e dou o teste que decide.

---

## 0. Resumo (20 linhas)

**Os 5 maiores problemas**
1. Formulário-parede: 11 campos, mais de 4 telas de rolagem, e CPF e celular pedidos sem dizer para quê.
2. O Pix não é o centro da tela: a InfinitePay abre com o total cheio e o aviso ("toque em Pix") é pequeno e nem aparece na barra fixa.
3. Letra pequena e erro seco: 77 usos de texto de 9 a 12 px no caminho de compra. Difícil para quem tem 55 anos ou mais.
4. Pouca confiança no botão: prazo sem data (compra de 21/12 não chega antes do Natal), troca descrita de forma vaga, selos de 11 px.
5. O topo gasta a tela (112 px) e leva para fora da compra; o endereço mostra 4 campos que o CEP já preencheu.

**Fluxo proposto**
1. Produto: a barra de baixo diz "Escolher tamanho" até haver tamanho; Pix e data de entrega ficam à vista.
2. Gaveta: total no Pix em destaque, botão "Finalizar compra".
3. Checkout numa página só, 3 blocos: contato e entrega (e-mail, CEP; endereço, frete e data aparecem sozinhos) > quem recebe (nome, celular, CPF, cada um com uma frase de motivo) > pagamento.
4. Pagamento: Pix e cartão explicados, cupom recolhido, "O que acontece agora" em 3 passos, botão "Ir para o pagamento".
5. InfinitePay e volta: aviso "toque em Pix"; a confirmação mostra o valor pago no Pix, a data e o e-mail.

**Pacotes:** UX-1 formulário (M, risco baixo a médio) 16/12 · UX-2 pagamento, barra, confiança e cabeçalho enxuto (M a G, risco médio) 16 e 17/12 · UX-3 produto e gaveta (M, risco baixo) 17/12.

**Precisa do dono:** (1) texto do CPF sem "nota fiscal"; (2) avisar o Natal e mostrar datas; (3) rodapé com CNPJ do MEI e e-mail da marca (a lei pede identificação); (4) confirmar a política de troca que vou citar; (5) 3 pessoas de 55+ para um teste sem pagar.

---

## 1. Decisões de (a) a (j)

### Onde eu discordo do plano ou acrescento (para o gerente)

| # | Item do plano | O que eu proponho | Motivo |
| --- | --- | --- | --- |
| 1 | Ordem: e-mail, CEP, nome, número, celular, CPF | **e-mail, CEP, (endereço automático), número, complemento, nome, celular, CPF** | O nome no meio separa dois campos de endereço e quebra o salto do foco para o Número depois do CEP. Mantenho o resto: e-mail primeiro (captura o lead), CEP em 2º (boa notícia cedo), CPF por último. |
| 2 | Frase do CPF: "para a nota fiscal e a entrega" | **"Para registrar o envio no seu nome."** | Não há nota fiscal na operação hoje (MEI ainda não aberto; rodapé mostra CPF pessoal). Prometer nota que não sai é informação enganosa (CDC) e vira reclamação. Só volta se o dono confirmar que emite. |
| 3 | Botão "Pagar com Pix · R$ 107,91" | Só quando a InfinitePay abrir **já em Pix** (Modo 2). Com um link só (Modo 1): botão **"Ir para o pagamento"**, preço do Pix colado em cima e instrução embaixo | Com um link só, a tela seguinte mostra R$ 119,90 até a pessoa tocar em Pix. Um botão que diz "com Pix" e uma tela que mostra o preço cheio é a mesma surpresa que queremos acabar. |
| 4 | Na tecla do teclado do último campo, "o Enter envia como antes" (Pacote 1) | No CPF a tecla vira **"Concluir"**: fecha o teclado e leva ao pagamento; **não envia** | Quem aperta "Ir" por hábito é levado a outro site sem ter visto o resumo. Para quem tem 55+, mudança de página sem aviso assusta. |
| 5 | (não estava) | **Cabeçalho e rodapé próprios do checkout**, sem faixa de promoção, menu, busca nem carrinho | 112 px fixos no topo e três saídas para fora da compra, num funil onde 7 abriram e 0 pagaram. |
| 6 | "Troca grátis" na caixa de confiança | **"Troca de tamanho grátis em até 30 dias"** e **"Pode desistir em até 7 dias depois de receber"** | É o que a política de trocas diz (1ª troca de tamanho em 30 dias; arrependimento de 7 dias, CDC art. 49). "Troca grátis" solto promete mais do que a política. |

Aceito sem discussão: CPF fica no checkout; Pix à vista o tempo todo (com a exceção do teclado aberto, explicada em (b)); pop-up do clube fora do produto.

### (a) Uma página ou etapas?

**Decisão: uma página só, com 3 blocos numerados** ("1. Contato e entrega", "2. Quem recebe", "3. Pagamento"). Sem etapas separadas.

Por quê:
- O preenchimento automático do celular (Safari, Chrome, Samsung) preenche o formulário inteiro de uma vez quando ele está numa página só. Em etapas, o aparelho não alcança campos que ainda não existem e a pessoa digita de novo.
- Etapas custam toques ("Continuar" duas vezes) e risco no navegador do Instagram (botão voltar, recarga). A auditoria já conta 10 toques do produto ao pagamento.
- O problema não é "campo demais numa página", é "campo demais". Com 7 campos visíveis (6 digitados) o botão de pagar chega a ≈ 1.640 px do topo contra ≈ 2.470 px hoje (SE). Dividir 11 campos em etapas esconderia o tamanho; cortar para 7 resolve (Baymard: menos campos, endereço ligado ao CEP).
- O "sentimento de etapa" vem dos 3 blocos numerados, de "São só 3 passos." e do cartão que fecha o endereço.

Quando reabrir: com 20 ou mais checkouts abertos na versão nova, se menos de 30% tocarem em pagar **e** a medição por passo (5.16) mostrar a queda já na 1ª tela, testar 2 etapas.

Não fazer: bloco que se fecha sozinho, avanço automático de campo, foco no e-mail ao abrir a página (o teclado sobe e esconde a tela), botão de pagar desligado (a pessoa não sabe por quê).

### (b) O que fica fixo na tela

| Elemento | Decisão |
| --- | --- |
| Topo | **Nada fixo.** Cabeçalho enxuto de 56 px que rola junto: "‹ Voltar", logo, "Compra segura". Hoje: faixa promocional 44 px + cabeçalho fixo 68 px. |
| Base | **Barra de ≈ 76 px** (+ área segura; botão de 52 px): à esquerda "R$ 107,91" (20 px negrito) e embaixo "no Pix · faltam 4 dados" (14 px); à direita o botão "Ir para o pagamento". Some com o teclado aberto (Pacote 1) e quando o botão grande está na tela. |
| Botão "Ajuda" flutuante | **Não aparece** no checkout nem na página do produto (os dois já têm link de WhatsApp dentro). Hoje ele cobre o texto "Chama no WhatsApp". |
| Resumo do pedido | Fechado, no topo, **sem grudar**: foto, nome, variação e "R$ 107,91 no Pix". |

**Exceção à regra "Pix o tempo todo" (explícita, para o dono decidir):** com o teclado aberto a SE tem só ≈ 255 a 290 px úteis; qualquer barra tira de 25% a 30% do que sobra, e a auditoria já viu a barra cobrir campo quando a janela encolhe (emulador, hipótese em aparelho real). A pessoa viu o preço segundos antes e ele volta na hora que o teclado fecha (a barra reaparece) e no topo. Se o dono quiser a regra literal: faixa fina de 36 px com o preço, fixa no topo **só** com o teclado aberto. Não recomendo: custa de 12% a 14% da área que sobra.

**"Faltam N dados" na barra:** conta os campos obrigatórios ainda não válidos (e-mail, CEP, número, nome, celular, CPF; máximo 6). Dá sensação de progresso e explica por que o toque leva a um campo (Nielsen 1: visibilidade do estado). Atualiza ao sair de cada campo, não a cada letra.

### (c) Como mostrar o Pix, antes e depois da ida à InfinitePay

**Regra única:** o número do Pix vem de uma só conta (`pixTotal`, a mesma do servidor) e é escrito sempre como **"R$ 107,91 no Pix"** (P maiúsculo; hoje a página do produto escreve "no pix"). O preço do cartão é sempre o menor destaque: "R$ 119,90 no cartão".

| Onde | Antes de sair (nossa tela) |
| --- | --- |
| Produto | "R$ 107,91 no Pix" (28 px) + linha "R$ 119,90 no cartão, em até 3x de R$ 39,97 sem juros" (15 px) |
| Barra do produto | "R$ 107,91 no Pix" |
| Gaveta | "Total no Pix R$ 107,91", "Você economiza R$ 11,99", "No cartão: R$ 119,90 em 3x de R$ 39,97" |
| Checkout, topo | resumo fechado: "R$ 107,91 no Pix" (18 px verde) |
| Checkout, barra | "R$ 107,91" + "no Pix · …" |
| Checkout, bloco 3 | duas linhas lado a lado: **Pix R$ 107,91** ("10% de desconto · aprovação na hora") e Cartão de crédito R$ 119,90 ("em até 3x de R$ 39,97 sem juros") |
| Botão | "Ir para o pagamento" com "O que acontece agora" logo abaixo |
| Depois da ida | Página do pedido pago: "Pagamento aprovado no Pix. R$ 107,91 · economizou R$ 11,99"; esperando: botão "Pagar agora · R$ 107,91 no Pix" (wireframe 4.15) |

**Dois modos de implementar o pagamento** (um único componente, escolhido por um interruptor):

- **Modo 1, um link só (como hoje; é a base do Pacote UX-2).** A InfinitePay abre com o total cheio e o Pix só tem desconto depois de tocar em Pix. Por isso o bloco 3 vira uma **prévia honesta da tela seguinte** (não são botões de escolha: são duas linhas informativas, sem bolinha de rádio) e o "O que acontece agora" diz, no passo 2, "Lá, toque em Pix: o valor cai para R$ 107,91".
- **Modo 2, dois links (Pix e cartão).** A escolha passa para a nossa tela: duas linhas selecionáveis (Pix já marcado, 56 px de altura), botão "Pagar com Pix · R$ 107,91" (ou "Pagar com cartão · R$ 119,90"), barra "Pagar com Pix". O link do Pix sai só com Pix e **com o preço já descontado dentro do link** (sem depender do desconto da InfinitePay); o do cartão sai só com cartão e parcelas. A pessoa vê na InfinitePay o mesmo número que viu aqui. Também some a conta do desconto: hoje o servidor manda um % para a InfinitePay aplicar sobre o total do link; com frete grátis o % é inteiro e o valor bate, mas com frete pago o % vira decimal e a InfinitePay pode arredondar diferente do que mostramos. O código já manda `payment_methods_enabled`; o que falta é ajustar a conferência do valor em `fulfillment.ts` (a linha que avisa "valor do link diferente do total do pedido") e gravar o método escolhido no pedido. **Não depende de a InfinitePay mudar nada**; depende de a tela dela mostrar só Pix quando o link é só Pix, o que se confirma com uma compra (ver 9.3). **Como entra sem risco:** o código do Modo 2 fica escrito e **desligado** (variável de ambiente `CHECKOUT_PAYMENT_MODE`, padrão `1`). O dono liga o Modo 2 na compra de teste de 18/12; se a InfinitePay mostrar só Pix com o valor certo e o pedido fechar de ponta a ponta (pago, e-mail, painel, YouDraw), fica ligado; senão volta para `1` sem novo deploy. Se o gerente achar arriscado mexer no caminho do dinheiro nesta janela, o Modo 2 vai para o "Pacote 3" do plano, depois do congelamento.

**Textos que dependem da compra de teste de 15/12** (o dono anota o que a InfinitePay mostra): ver 9.3. Se pedir cadastro ou código, entra uma linha: "Se a InfinitePay pedir um código, ele chega por SMS ou e-mail: é a confirmação de segurança dela." Se a tela não voltar sozinha ao nosso site, o passo 3 passa a "Depois de pagar, toque em Voltar para a loja."

### (d) CPF e celular, com a explicação curta

- **Onde fica:** bloco 2 "Quem recebe", na ordem nome, celular, **CPF por último**. O CPF é "de quem recebe": o título do bloco já explica metade do motivo.
- **No celular a frase fica entre o rótulo e o campo** (14 px, cinza escuro), porque ao lado não cabe em 375 px. Em tela larga (640 px ou mais) pode ir ao lado.

| Campo | Rótulo | Frase de apoio | Dica dentro do campo |
| --- | --- | --- | --- |
| Celular | "Celular com DDD" | "Para avisar sobre a entrega." | "(11) 98765-4321" |
| CPF | "CPF" | "Para registrar o envio no seu nome." | "000.000.000-00" |

- A dica dentro do campo passa de `neutral-400` (contraste 2,5:1, abaixo do mínimo de 4,5:1) para `neutral-500` (4,7:1), e a máscara já coloca pontos e traço sozinha.
- **Sem "nota fiscal"** (ver tabela acima). **Sem "só para…"**: o CPF também confere o cupom de 1ª compra, então "só" seria falso. Se o dono confirmar que emite nota, a frase pode virar "Para o envio e para a nota fiscal."
- **Erro:** "O CPF não parece certo. Confira os 11 números." (validar o dígito verificador no navegador, ao sair do campo; hoje só o servidor valida, depois do toque em pagar.)
- **Privacidade:** a política de privacidade já diz que os dados da compra (nome, CPF, e-mail, telefone e endereço) são compartilhados só com os parceiros da compra (pagamento, produção e transportadora); o texto legal do bloco 3 leva o link (5.7).

### (e) Cupom sem distrair

- **Recolhido por padrão:** no lugar do campo com botão preto, um link de texto "**Tem cupom de desconto?**" (16 px, sublinhado, 48 px de altura), dentro do bloco 3, **acima** dos totais e longe do botão de pagar.
- Ao tocar: abre o campo na mesma posição, com o foco e o botão "Aplicar cupom". Aplicado: vira uma tarja verde "Cupom PRIMEIRA10 aplicado · − R$ 11,99" com "Remover" (44 px).
- Erros no lugar: "Digite o código do cupom." (vazio); mensagem do servidor, reescrita em 15 px, quando inválido.
- **Cupom e promoção não somam**: o texto atual ("O cupom não acumula com o Desconto progressivo: aplicamos o maior desconto") passa a "Você já tem o Desconto progressivo (15% OFF). O cupom não soma: vale o maior desconto." Sem mudar a regra nem o nome da promoção.
- Por quê: campo de cupom sempre aberto convida a sair para procurar código (prática recomendada pelo Baymard; é um vazamento conhecido do pagamento). O cupom continua existindo para quem o tem.
- Ideia que corta o problema pela raiz (fica para depois, em 11): aplicar sozinho o cupom que a pessoa acabou de ganhar (clube, lembrete VOLTA10).

### (f) Estados de erro, carregando e CEP fora do ar

Resumo da regra; os textos exatos e os estados estão na seção 6.

- **Erro de campo:** só ao **sair** do campo (nunca enquanto digita; nunca vermelho antes de a pessoa tentar). Ícone "!" + texto de 15 px em vermelho escuro (`red-700`, 6,5:1) + borda de 2 px. A mensagem diz o que fazer. Ao tocar em pagar com erro: foco e rolagem para o 1º campo com erro (Pacote 1) **e** "Faltam N dados" na barra.
- **Erro geral** (promoção virou, estoque, InfinitePay fora): aparece **logo acima do botão** e na barra, não só no topo da página (onde, a 3 telas de distância, ninguém vê).
- **Carregando:** cada espera tem altura reservada e um texto. CEP: "Buscando o endereço…" (cartão do endereço já com a altura final, para nada pular). Frete: "Calculando o prazo…". Envio: botão "Abrindo o pagamento seguro…" e tela cheia por cima, sem fechar.
- **CEP fora do ar:** depois de 3 s sem resposta, aparece "Está demorando. Você já pode digitar o endereço abaixo." com o botão "Digitar agora"; sem resposta dos dois serviços, os 4 campos (rua, bairro, cidade, UF) abrem sozinhos com o aviso "Não encontramos o endereço deste CEP. Confira os números ou preencha o endereço abaixo." O frete e o prazo continuam (consulta própria, outra).
- **Pior caso hoje:** ViaCEP espera até 4 s e a BrasilAPI até 5 s, **em sequência**: 9 s olhando "nada". Pedir os dois ao mesmo tempo (`Promise.any`) e ter limite total de 4 s corta isso pela metade.

### (g) A transição para a InfinitePay (expectativa certa)

Três camadas, com a mesma linguagem:
1. **Antes do toque** (bloco 3): "Na InfinitePay, nossa parceira, você escolhe como pagar:" + as duas linhas Pix e Cartão + o botão + **"O que acontece agora"** em 3 linhas curtas (15 px): "1. Abre a tela segura da InfinitePay. 2. Lá, toque em Pix: o valor cai para R$ 107,91. 3. Depois de pagar, você volta para cá." Hoje isto é uma frase de 12 px debaixo do botão do resumo e não existe na barra.
2. **No toque:** o botão e a barra viram "Abrindo…" com giro, desligados; uma tela cheia por cima diz "Abrindo o pagamento seguro…" e repete "Lá, toque em Pix." Se passar de 8 s: "Está demorando um pouco mais. Aguarde só mais um instante." Se falhar: erro geral com botão do WhatsApp (wireframe 4.14).
3. **Se a pessoa voltar sem pagar** (botão voltar, ou trocou para o app do banco e retornou): o checkout mostra no topo "Você já começou o pedido #1007. Quer ver como ele está? [Ver pedido]" (texto neutro, que serve para pago e não pago) e a página do pedido tem "Se você já pagou, espere alguns segundos" e "Pagou pelo app do banco? Pode levar até 1 minuto". Evita o 2º pedido duplicado (hoje cada toque em pagar cria um pedido novo).

Nome sempre "InfinitePay"; evitar "gateway", "checkout externo". Não dizer "você sai do nosso site" (assusta); dizer "abre a tela segura da InfinitePay".

### (h) Gaveta do carrinho para o checkout

- **O que já funciona e fica:** a barra de progresso da promoção no alto, as sugestões "Complete o pedido", a quantidade com − e +.
- **Rodapé de 297 px para ≈ 236 px** (ocupa 35% da SE em vez de 45%): o Pix vem **primeiro** ("Total no Pix R$ 107,91", 24 px), depois "Você economiza R$ 11,99" e "No cartão: R$ 119,90 em 3x de R$ 39,97". Hoje o "Subtotal R$ 119,90" é o número grande e o Pix é um quadro verde menor embaixo.
- **Uma linha de confiança legível no lugar dos três selos de 11 px:** "Frete grátis · chega em 10 a 15 dias úteis" (14 px). A linha de promoção minúscula do rodapé sai (a barra do topo já fala dela).
- **Nome do produto em até 2 linhas** com o nome curto (sem " — Oversized Classic"); hoje fica "Camiseta E02 Run Club …" cortado.
- **"Remover" com desfazer:** depois de tocar, uma faixa de 6 s "Peça removida. Desfazer" (hoje, um toque errado esvazia o carrinho; Nielsen 3 e 5).
- **Toque em "Finalizar compra" responde na hora:** o botão vira "Abrindo…" com giro enquanto o checkout carrega (hoje o toque parece não fazer nada por 0,6 a 1 s, o tempo de abrir o checkout). Usar o indicador de navegação pendente do Next (`useLinkStatus`; ler `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-link-status.md`).
- **SE:** no máximo 1 sugestão enquanto a altura da tela for menor que 700 px.

### (i) Da caixa de compra do produto até o botão Comprar

Ordem proposta (wireframe 4.1): título > **preço do Pix** > cartão e parcelas > avaliações > cor > **tamanho** > **prazo com data** > **Comprar** > confiança.

- **Tamanho:** 6 botões de 48 px de altura (hoje 44), rótulo "Tamanho" em 16 px, e o link "**Qual é o meu tamanho?**" na mesma linha, à direita. O botão grande "TABELA DE MEDIDAS" (que tem o mesmo peso visual do Comprar) some; o link abre a mesma tabela. Cor única: só o texto "Cor: Off-White", sem bolinha de 36 px (quando há várias cores, bolinhas de 44 px).
- **Barra fixa de baixo** diz "**Escolher tamanho**" até haver tamanho e "Comprar" depois. Hoje diz "Comprar" mesmo sem tamanho, a página dá um salto e mostra o erro (+1 toque; 11 toques em vez de 10). O toque em "Escolher tamanho" rola até os tamanhos e destaca a linha.
- **Erro de tamanho:** "Escolha o tamanho para continuar." colado nos botões de tamanho (borda vermelha de 2 px e ícone), não só abaixo do botão Comprar.
- **Prazo, perto do botão e com data:** "Chega entre 29/12 e 06/01" (16 px negrito, calculada em dias úteis, no fuso de Brasília, no navegador depois de carregar, para não congelar a data no cache) e "Feita para você, em 10 a 15 dias úteis. Frete grátis." Antes de carregar, aparece só o texto de hoje. Hoje o prazo é uma linha de 12 px debaixo do botão.
- **Confiança, 3 linhas de 15 px:** "Troca de tamanho grátis em até 30 dias", "Pagamento seguro: Pix ou cartão", "Dúvida? Chama no WhatsApp" (+ horário). "Edição limitada" sai desta lista (é desejo, não confiança) e fica nas etiquetas do título.
- "MAIS FORMAS DE PAGAMENTO" (11 px, caixa alta) vira o link "Ver parcelas do cartão" (16 px).
- O pop-up do clube não abre em `/produto/*` (decidido). Regra em 5.13.

### (j) Leitura por quem tem 55 anos ou mais

Padrão para **todo** o caminho de compra (produto, gaveta, checkout, pedido). Detalhe e conferência na seção 8.
- Texto de corpo 16 px, apoio 15 px, ajuda 14 px, **mínimo 13 px** (só para o texto legal). Hoje há 77 usos de 9 a 12 px nesses arquivos.
- Rótulos em caixa mista, 15 px negrito. Hoje: 11 px, caixa alta, espaçamento largo, cinza.
- Campos e botões com **52 px** de altura; links de texto com 44 px de área de toque; 8 px de respiro entre alvos.
- Contraste mínimo 4,5:1 no texto e 3:1 nas bordas (a dica do campo está em 2,5:1; a borda do campo em 1,5:1; erro em `red-600` sobre fundo rosa dá 4,4:1; o creme da marca com `neutral-500` dá 4,1:1).
- Palavras simples: "Pix", "cartão", "frete grátis", **data** no lugar de "dias úteis" sozinho, "CEP" e "CPF" com a razão ao lado. Nada de "checkout", "gateway" nem as expressões vetadas pela marca.
- Nada que se mexa sozinho: a faixa do topo que troca de frase a cada 3,5 s não existe no checkout; sem contagem regressiva no checkout; sem pop-up.
- Tudo que o ícone diz, o texto também diz. Cor nunca é a única pista (erro = ícone + texto + borda de 2 px).
- Zoom liberado; testar com a fonte do Android em 150%.

---

## 2. Problemas por gravidade

Escala de Nielsen: 4 = catástrofe (corrigir já), 3 = grande, 2 = pequeno, 1 = cosmético. A coluna "Corrige" aponta a seção da especificação e o pacote.

| # | Grav. | Problema | Tela e evidência | Referência | Corrige |
| --- | --- | --- | --- | --- | --- |
| P01 | **4** | **Formulário-parede.** 11 campos, 4.079 px de página (SE), só o e-mail aparece na 1ª tela, sem sinal de quanto falta e sem nenhuma "boa notícia" cedo | `iphone-se-05`, `-06`; 7 abriram o checkout e 0 pagaram | Baymard: poucos campos, frete e prazo cedo; Nielsen 8 | 5.5 e 5.6 · UX-1 |
| P02 | **4** | **O Pix não é o personagem da tela e a InfinitePay abre com o total cheio.** O aviso existe, mas em 12 px (sob o botão do resumo) e 14 px (bloco "4. Pagamento", longe do botão), e não está na barra fixa | `iphone-se-09`; `checkout-form.tsx` (blocos "4. Pagamento" e botão) | Nielsen 1, 2; Baymard: sem surpresa de preço | 5.7 e 5.8 · UX-2 (Modo 2: pronto e desligado no UX-2; liga na compra de 18/12 se passar) |
| P03 | 3 | **CPF e celular sem motivo.** CPF em 3º lugar, antes de a pessoa se comprometer; nenhuma frase diz para quê | `iphone-se-05`/`-06` (sem texto de apoio) | Baymard: justificar dado sensível; LGPD (finalidade) | 5.6 · UX-1 |
| P04 | 3 | **Leitura difícil para 55+.** 77 usos de texto de 9 a 12 px; rótulos de 11 px em caixa alta; erro de 12 px; dica do campo a 2,5:1; borda do campo a 1,5:1 (mínimo 3:1); botão da barra com letra de 11 px | `globals.css` `.label`; `trust-seals.tsx`; `promo-bar.tsx`; `checkout-form.tsx` (`text-xs` ×15) | WCAG 1.4.3, 1.4.4, 1.4.11; guia do projeto (14 a 16 px) | 5.0 em todos · UX-1, 2, 3 |
| P05 | 3 | **Endereço:** 4 campos (rua, bairro, cidade, UF) visíveis mesmo com o CEP já tendo preenchido; sem estado de "buscando"; plano B pode demorar 9 s sem aviso | `iphone-se-07`; `lookupCep` (4 s + 5 s em sequência) | Baymard: endereço ligado ao CEP; Nielsen 1 | 5.5 · UX-1 |
| P06 | 3 | **Erros secos, em lote, só no envio.** "CPF inválido.", "Telefone inválido." (12 px) não dizem o que fazer; erro geral rola ao topo | `actions.ts` (mensagens); `checkout-form.tsx` | Nielsen 9; WCAG 3.3.1, 3.3.3 | 5.1 e seção 6 · UX-1 |
| P07 | 3 | **Topo do checkout gasta a tela e leva para fora.** Faixa promocional (44 px, é um link) + cabeçalho fixo de 68 px com menu, busca e carrinho; a faixa troca de frase sozinha | `iphone-se-05`; `header.tsx`, `promo-bar.tsx` | Baymard: checkout enxuto; WCAG 2.4.11 | 5.2 · UX-2 |
| P08 | 3 | **Confiança fraca no ponto do botão.** Selos de 11 px; "Troca grátis" mais forte que a política; prazo só em "dias úteis" e longe do botão; rodapé com CPF, endereço e e-mail pessoais | `iphone-se-09`, `-08`; política de trocas (seed) | Baymard: reforço no pagamento | 5.7 e 5.10 · UX-2 |
| P09 | 3 | **Prazo e Natal.** 10 a 15 dias úteis sem data; a nova rodada de anúncios de 21/12 cai na semana do Natal e quem compra presente espera a data. Pedido de 21/12 chega entre 06/01 e 13/01 | PDP e checkout dizem só "cerca de 10 a 15 dias úteis" | Nielsen 2; CDC (informação clara) | 5.5 e 5.12 · UX-3 |
| P10 | 3 | **Sem dado do ponto de abandono dentro do formulário.** Só existem "abriu o checkout" e "tocou em pagar"; não dá para saber em que campo a pessoa parou | `product_events` (tipos atuais) | decisão com dado | 5.16 · UX-2 |
| P11 | 2 | **Cupom sempre aberto**, campo cheio com botão preto acima do total | `iphone-se-09` | Baymard (cupom recolhido) | 5.7 · UX-2 |
| P12 | 2 | **Gaveta:** rodapé de 297 px (45% da SE); total cheio em destaque e Pix em segundo; selos 11 px; nome cortado; "Remover" sem desfazer; sem prazo | `iphone-se-04` | Nielsen 3, 5 | 5.11 · UX-3 |
| P13 | 2 | **Caixa de compra:** barra fixa diz "Comprar" sem tamanho (+1 toque e um salto); "Tabela de medidas" com peso de botão; prazo e confiança em 12 px; bolinha de cor de 36 px; "Ajuda" cobre o texto | `iphone-se-02`, `-12` | Nielsen 1, 6; WCAG 2.5.8 | 5.12 · UX-3 |
| P14 | 2 | **Volta do pagamento:** voltar da InfinitePay mostra o checkout de novo e cada toque cria outro pedido; carrinho vazio sem saída para quem acabou de pagar | `createOrderAction`; `localStorage loja-ultimo-pedido` | Nielsen 3, 5 | 5.14 · UX-3 |
| P15 | 2 | **Lembretes por e-mail sem aviso na hora:** o e-mail é gravado ao sair do campo, mas a explicação só existe na política | `saveLead`; política de privacidade | LGPD (transparência); Nielsen 1 | 5.7 (texto legal) · UX-2 |
| P16 | 1 | "Pix" e "pix" misturados; resumo e barra só aparecem depois do carrinho carregar (CLS 0,07) | PDP "no pix"; checkout "no Pix" | consistência (Nielsen 4) | 5.0, 5.4 · UX-1, 3 |

**O que já está bom e não se mexe:** velocidade (LCP de 0,6 a 1,8 s em 4G lento); caixa verde do Pix; consulta de CEP em 0,4 a 0,6 s; rolar até o primeiro campo com erro; carrinho guardado no aparelho; `expected` que protege contra preço diferente; WhatsApp com a peça já escrita na mensagem; barra de progresso da promoção na gaveta.

---

## 3. Fluxo ideal

```
ANÚNCIO ──> PRODUTO ──> GAVETA ──> CHECKOUT (1 página) ──> INFINITEPAY ──> PEDIDO
            │             │          │                       │              │
            │             │          ├ bloco 1: e-mail, CEP,  │              ├ pago: valor no Pix,
            │             │          │  (endereço, frete e    │              │  data, e-mail
            │             │          │  data aparecem),       │              └ esperando: "Pagar
            │             │          │  número                │                 agora" + ajuda
            │             │          ├ bloco 2: nome,         │
            │             │          │  celular, CPF          │
            │             │          └ bloco 3: resumo,       │
            │             │             cupom, Pix/cartão,    │
            │             │             "O que acontece",     │
            │             │             botão                 │
            │             │                                   │
            │             └ total no Pix primeiro; prazo      └ aviso "toque em Pix"
            └ barra "Escolher tamanho" > "Comprar"; Pix e data à vista
```

**Toques e campos, caminho feliz (1 peça, sem autopreenchimento):**

| Etapa | Hoje | Proposto |
| --- | --- | --- |
| Produto | tamanho (1) + Comprar (2). Se tocar em Comprar antes do tamanho: +1 e um salto | tamanho (1) + Comprar (2). A barra já diz "Escolher tamanho" |
| Gaveta | Finalizar compra (3) | Finalizar compra (3) |
| Checkout | 6 campos digitados (e-mail, nome, CPF, celular, CEP, número) + 4 de rua/bairro/cidade/UF se o CEP falhar | 6 digitados (e-mail, CEP, número, nome, celular, CPF); o cartão do endereço cobre rua, bairro, cidade e UF; "Sem número" e "Complemento" opcionais |
| Pagar | Ir para o pagamento (10º toque) | Ir para o pagamento (10º toque, igual: o ganho não é em número de toques) |
| Campos visíveis | 11 (+ cupom sempre aberto) | 7 (+ 4 só no modo manual; cupom recolhido) |
| Botão de pagar | ≈ 2.470 px do topo (3,7 telas na SE) | ≈ 1.640 px do topo (≈ 3 telas na SE; ≈ 2 no Pixel 7) |
| Página inteira (SE) | 4.079 px | ≈ 2.110 px |

Com autopreenchimento do aparelho: e-mail, nome, celular e CEP entram juntos; sobram número e CPF (2 campos; estimativa de ≈ 25 s no total).

---
## 4. Wireframes

**Como ler.** Escala de ≈ 8,9 px por caractere: a SE (375 px) tem 42 colunas e o Pixel 7 (412 px) tem 46. As frases quebram como quebrariam na tela de verdade. A régua à esquerda é a distância, em px, do topo da **página** (não da tela). Altura útil: **SE ≈ 555 px** (667 menos as barras do Safari ou do Instagram) e **Pixel 7 ≈ 800 px** (915 menos a barra do Chrome). `(cad.)` é o ícone de cadeado, `(giro)` é o indicador de carregamento. Cores vão nas anotações (verde = Pix; vermelho escuro = erro; cinza escuro = apoio). As medidas são alvo de projeto, não medição.

### 4.1 Produto: caixa de compra (SE e Pixel 7)

Mudanças em relação a hoje: preço do Pix em 28 px; avaliações, prazo e confiança em 15 px (hoje 12 e 13 px); cor única sem bolinha; link "Qual é o meu tamanho?" no lugar do botão grande de tabela; **prazo com data** logo acima do botão; confiança em 3 linhas legíveis; sem botão "Ajuda" flutuante.

```text
PRODUTO · iPhone SE 375x667 · página rolada até a caixa de compra
     ┌──────────────────────────────────────────┐
     │ ≡              LENTO               ⌕ [1] │  68 · cabeçalho, como hoje
     ├──────────────────────────────────────────┤
     │ CAMISETA E02 RUN CLUB OFF-WHITE —        │  título 16 px
     │ OVERSIZED CLASSIC                        │
     │                                          │
     │ R$ 107,91 no Pix                         │  28 px negrito; Pix verde
     │ R$ 119,90 no cartão, em até 3x de        │  15 px (hoje 13 px)
     │ R$ 39,97 sem juros                       │
     │ ★ 4,7 · 32 avaliações da loja            │  15 px; alvo de 44 px
     ├──────────────────────────────────────────┤
     │ Cor: Off-White                           │  16 px; cor única = só texto
     │                                          │
     │ Tamanho            Qual é o meu tamanho? │  16 px negrito | link 16 px
     │ [ P ] [ M ] [ G ] [ GG ] [ G1 ] [ G2 ]   │  50x48 cada, vão de 8
     │ Escolha o tamanho para continuar.        │  15 px (no erro: vermelho)
     │                                          │
     │ (caminhão) Chega entre 29/12 e 06/01     │  16 px negrito
     │   Feita para você, em 10 a 15 dias úteis.│  15 px
     │   Frete grátis.                          │
     │                                          │
     │ ┌──────────────────────────────────────┐ │
     │ │              COMPRAR                 │ │  56 px
     │ └──────────────────────────────────────┘ │
     │ ✓ Troca de tamanho grátis em 30 dias     │  15 px, 1 por linha
     │ ✓ Pagamento seguro: Pix ou cartão        │
     │ ✓ Dúvida? Chama no WhatsApp              │
     │ Ver parcelas do cartão                   │  link 16 px, alvo 44 px
     └──────────────────────────────────────────┘
```

```text
PRODUTO · Pixel 7 412x915 · página rolada até a caixa de compra
     ┌──────────────────────────────────────────────┐
     │ ≡                LENTO                 ⌕ [1] │  68 · cabeçalho, como hoje
     ├──────────────────────────────────────────────┤
     │ CAMISETA E02 RUN CLUB OFF-WHITE — OVERSIZED  │  título 16 px
     │ CLASSIC                                      │
     │                                              │
     │ R$ 107,91 no Pix                             │  28 px; Pix verde
     │ R$ 119,90 no cartão, em até 3x de R$ 39,97   │  15 px
     │ sem juros                                    │
     │ ★ 4,7 · 32 avaliações da loja                │
     ├──────────────────────────────────────────────┤
     │ Cor: Off-White                               │  cor única: só texto
     │                                              │
     │ Tamanho                Qual é o meu tamanho? │
     │ [ P ]  [ M ]  [ G ]  [ GG ]  [ G1 ]  [ G2 ]  │  52x48 cada
     │ Escolha o tamanho para continuar.            │  15 px
     │                                              │
     │ (caminhão) Chega entre 29/12 e 06/01         │  16 px negrito
     │   Feita para você, em 10 a 15 dias úteis.    │  15 px
     │   Frete grátis.                              │
     │                                              │
     │ ┌──────────────────────────────────────────┐ │
     │ │                COMPRAR                   │ │  56 px
     │ └──────────────────────────────────────────┘ │
     │ ✓ Troca de tamanho grátis em 30 dias         │
     │ ✓ Pagamento seguro: Pix ou cartão            │
     │ ✓ Dúvida? Chama no WhatsApp                  │
     │ Ver parcelas do cartão                       │  link 16 px
     └──────────────────────────────────────────────┘
```

### 4.2 Produto: barra fixa

```text
PRODUTO · barra fixa (aparece quando o botão sai da tela)
     ┌──────────────────────────────────────────┐
     │ Sem tamanho escolhido:                   │
     │ ┌──────────────────────────────────────┐ │  76 px + área segura
     │ │ R$ 107,91         [ESCOLHER TAMANHO] │ │  preço 20 px negrito
     │ │ no Pix                               │ │  14 px verde
     │ └──────────────────────────────────────┘ │
     │ Com tamanho escolhido:                   │
     │ ┌──────────────────────────────────────┐ │
     │ │ R$ 107,91            [   COMPRAR   ] │ │
     │ │ no Pix                               │ │
     │ └──────────────────────────────────────┘ │
     └──────────────────────────────────────────┘
```

### 4.3 Gaveta do carrinho (SE)

Rodapé de ≈ 236 px (hoje 297 px). O Pix vem primeiro. A linha de prazo substitui os três selos de 11 px.

```text
GAVETA · iPhone SE 375x667
     ┌──────────────────────────────────────────┐
     │ CARRINHO (1)                         [×] │  56 · × com alvo de 44 px
     ├──────────────────────────────────────────┤
     │ Adicione mais 1 peça e ganhe 30% OFF na  │  texto da promoção: o de hoje
     │ de menor valor                           │
     │ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░             │  barra de progresso
     ├──────────────────────────────────────────┤
     │ ┌────┐ Camiseta E02 Run Club Off-White   │  nome em até 2 linhas
     │ │foto│ Off-White · P        [Remover]    │  foto 84x112; Remover 44 px
     │ │    │ [−] 1 [+]            R$ 119,90    │  − e + com 44x44
     │ └────┘                                   │
     ├──────────────────────────────────────────┤
     │ COMPLETE O PEDIDO                        │  abaixo da dobra na SE
     ╎╌╌╌╌ rodapé fixo da gaveta · ~236 px ╌╌╌╌╌╎
     │ Total no Pix                   R$ 107,91 │  24 px negrito
     │ Você economiza R$ 11,99                  │  15 px verde-escuro
     │ No cartão: R$ 119,90 em 3x de R$ 39,97   │  15 px cinza escuro
     │ ┌──────────────────────────────────────┐ │
     │ │         FINALIZAR COMPRA             │ │  56 px
     │ └──────────────────────────────────────┘ │
     │Frete grátis · chega em 10 a 15 dias úteis│  14 px
     │          Continuar comprando             │  link 16 px, alvo 44 px
     └──────────────────────────────────────────┘
```

### 4.4 Gaveta do carrinho (Pixel 7)

```text
GAVETA · Pixel 7 412x915
     ┌──────────────────────────────────────────────┐
     │ CARRINHO (1)                             [×] │  56
     ├──────────────────────────────────────────────┤
     │ Adicione mais 1 peça e ganhe 30% OFF na      │  como hoje
     │ de menor valor                               │
     │ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░               │
     ├──────────────────────────────────────────────┤
     │ ┌────┐ Camiseta E02 Run Club Off-White       │  132
     │ │foto│ Off-White · P            [Remover]    │
     │ │    │ [−] 1 [+]                R$ 119,90    │
     │ └────┘                                       │
     ├──────────────────────────────────────────────┤
     │ COMPLETE O PEDIDO                            │  mostra 1 sugestão inteira
     │ ┌──────────────────────────────────────────┐ │
     │ │ [foto] Camiseta E01 Social Club          │ │  sem mudança
     │ │        R$ 167,63 no Pix         VER      │ │
     │ └──────────────────────────────────────────┘ │
     ╎╌╌╌╌╌╌ rodapé fixo da gaveta · ~236 px ╌╌╌╌╌╌╌╎
     │ Total no Pix                       R$ 107,91 │
     │ Você economiza R$ 11,99                      │
     │ No cartão: R$ 119,90 em 3x de R$ 39,97       │
     │ ┌──────────────────────────────────────────┐ │
     │ │           FINALIZAR COMPRA               │ │  56
     │ └──────────────────────────────────────────┘ │
     │ Frete grátis · chega em 10 a 15 dias úteis   │
     │             Continuar comprando              │
     └──────────────────────────────────────────────┘
```

### 4.5 Checkout (SE), tela 1: ainda sem CEP

A 1ª tela já mostra o preço do Pix, o e-mail e o CEP, e a boa notícia do frete grátis **antes** de a pessoa digitar qualquer coisa. O próximo campo (Número) aparece cortado de propósito: indica que há mais, mas o formulário parece curto.

```text
CHECKOUT · SE · tela 1 (rolagem 0) · estado inicial
     ┌──────────────────────────────────────────┐
   0 │ ‹ Voltar       LENTO       (cad.) Seguro │  56 · cabeçalho próprio
     ├──────────────────────────────────────────┤
  56 │ Finalizar compra                         │  22 px negrito, 1 linha
     │ São só 3 passos.                         │  15 px
 138 │ ┌──────────────────────────────────────┐ │  RESUMO FECHADO · 88 px
     │ │ [foto] Camiseta E02 Run Club        ▾│ │  foto 48x64
     │ │        Off-White · P · 1 peça        │ │
     │ │        R$ 107,91 no Pix              │ │  18 px negrito verde
 226 │ └──────────────────────────────────────┘ │
 250 │ (1) Contato e entrega                    │  18 px negrito
 292 │ E-mail                                   │  rótulo 15 px negrito
     │ ┌──────────────────────────────────────┐ │
     │ │                                      │ │  campo 52 px, letra 16 px
     │ └──────────────────────────────────────┘ │
 392 │ CEP                      Não sei meu CEP │  linha de 44 px; link 15 px
     │ ┌──────────────────────────────────────┐ │
     │ │                                      │ │  campo 52 px
     │ └──────────────────────────────────────┘ │
 488 │ ✓ Frete grátis para todo o Brasil.       │  15 px verde-escuro
 536 │ Número       Complemento (opcional)      │  2 colunas (120 px | resto)
     │ ┌─────────┐ ┌──────────────────────────┐ │  campos 52 px
     ╎╌╌╌ fim da área útil na SE (≈ 555 px) ╌╌╌╌╎
     │ │         │ │                          │ │
     │ └─────────┘ └──────────────────────────┘ │
     └──────────────────────────────────────────┘
```

### 4.6 Checkout (SE), tela 2: CEP preenchido

O cartão do endereço substitui rua, bairro, cidade e UF e já traz frete e previsão de entrega. O foco vai sozinho para o Número (Pacote 1).

```text
CHECKOUT · SE · tela 2 (rolagem ≈ 392) · CEP preenchido
     ┌──────────────────────────────────────────┐
 392 │ CEP                      Não sei meu CEP │
     │ ┌──────────────────────────────────────┐ │
     │ │ 01310-100                            │ │
     │ └──────────────────────────────────────┘ │
 536 │ ┌──────────────────────────────────────┐ │  CARTÃO DO ENDEREÇO · ~120 px
     │ │ Avenida Paulista           [Alterar] │ │  17 px negrito; link 44 px
     │ │ Bela Vista · São Paulo - SP          │ │  15 px
     │ │ - - - - - - - - - - - - - - - - - - -│ │
     │ │ ✓ Frete grátis · chega até 04/01     │ │  15 px verde-escuro
 656 │ └──────────────────────────────────────┘ │
 676 │ Número       Complemento (opcional)      │
     │ ┌─────────┐ ┌──────────────────────────┐ │
     │ │ 1578    │ │ Apto, bloco, casa        │ │  dica na caixa vazia
     │ └─────────┘ └──────────────────────────┘ │
 756 │ [ ] Sem número                           │  linha de 44 px
     ╎╌╌╌ fim da área útil na SE (≈ 555 px) ╌╌╌╌╎
 824 │ (2) Quem recebe                          │  18 px negrito
 866 │ Nome completo                            │
     │ ┌──────────────────────────────────────┐ │
     │ │ Maria da Silva                       │ │
     │ └──────────────────────────────────────┘ │
     └──────────────────────────────────────────┘
```

### 4.7 Checkout (SE), tela 3: pagamento

```text
CHECKOUT · SE · tela 3 (rolagem ≈ 1.100) · pagamento
     ┌──────────────────────────────────────────┐
1086 │ CPF                                      │
     │ Para registrar o envio no seu nome.      │  ajuda 14 px, cinza escuro
     │ ┌──────────────────────────────────────┐ │
     │ │ 123.456.789-09                     ✓ │ │  campo 52 px; ✓ ao validar
     │ └──────────────────────────────────────┘ │
1218 │ (3) Pagamento                            │  18 px negrito
1260 │ Seu pedido: 1 × Camiseta E02 Run Club,   │  conferência, 15 px
     │ Off-White, P                   [Alterar] │
1316 │ Produtos (1 peça)              R$ 119,90 │  15 px
     │ Frete                             Grátis │
1372 │ Tem cupom de desconto?                   │  link 16 px, alvo 48 px
1428 │ Na InfinitePay, nossa parceira, você     │  15 px
     │ escolhe como pagar:                      │
1478 │ ┌──────────────────────────────────────┐ │  PIX · ~72 px
     │ │ Pix                        R$ 107,91 │ │  valor em 22 px negrito
     │ │ 10% de desconto · aprovação na hora  │ │  14 px
1550 │ └──────────────────────────────────────┘ │
1558 │ ┌──────────────────────────────────────┐ │  CARTÃO · ~64 px
     │ │ Cartão de crédito          R$ 119,90 │ │
     │ │ em até 3x de R$ 39,97 sem juros      │ │
1622 │ └──────────────────────────────────────┘ │
1638 │ ┌──────────────────────────────────────┐ │
     │ │        IR PARA O PAGAMENTO           │ │  BOTÃO 56 px (y ≈ 1.638)
     │ └──────────────────────────────────────┘ │
     │ O que acontece agora                     │  16 px negrito
     │ 1. Abre a tela segura da InfinitePay.    │  15 px
     │ 2. Lá, toque em Pix: o valor cai para    │
     │    R$ 107,91.                            │
     │ 3. Depois de pagar, você volta para cá.  │
     └──────────────────────────────────────────┘
```

### 4.8 Checkout (SE), teclado aberto

Sem barra fixa, sem cabeçalho fixo: sobram ≈ 255 a 290 px, que mostram o campo, a frase de apoio e o campo anterior para a pessoa se situar.

```text
CHECKOUT · SE · teclado aberto no CPF (área visível ≈ 255 a 290 px; SEM barra fixa, SEM cabeçalho fixo)
     ┌──────────────────────────────────────────┐
     │ Celular com DDD                          │
     │ Para avisar sobre a entrega.             │
     │ ┌──────────────────────────────────────┐ │
     │ │ (11) 98765-4321                    ✓ │ │
     │ └──────────────────────────────────────┘ │
     │ CPF                                      │  campo focado: rola até aqui
     │ Para registrar o envio no seu nome.      │
     │ ┌──────────────────────────────────────┐ │
     │ │ 123.456.789-0|                       │ │  cursor
     │ └──────────────────────────────────────┘ │
     ╎╌╌╌ TECLADO (~290 px) · tecla Concluir ╌╌╌╎
     └──────────────────────────────────────────┘
```

### 4.9 Checkout, barra fixa de pagar

```text
CHECKOUT · barra fixa de pagar (some com teclado aberto e com o botão grande na tela)
     ┌──────────────────────────────────────────┐
     │ Formulário incompleto:                   │
     │ ┌──────────────────────────────────────┐ │  76 px + área segura
     │ │ R$ 107,91               [Ir para o ] │ │  preço 20 px negrito
     │ │ no Pix · faltam 4 dados [pagamento ] │ │  14 px; botão ≥ 118x52
     │ └──────────────────────────────────────┘ │
     │ Formulário completo:                     │
     │ ┌──────────────────────────────────────┐ │
     │ │ R$ 107,91               [Ir para o ] │ │
     │ │ no Pix · tudo pronto ✓  [pagamento ] │ │
     │ └──────────────────────────────────────┘ │
     │ Enviando:                                │
     │ ┌──────────────────────────────────────┐ │
     │ │ R$ 107,91                [Abrindo… ] │ │  botão desligado + giro
     │ │ no Pix · preparando o pagamento      │ │
     │ └──────────────────────────────────────┘ │
     └──────────────────────────────────────────┘
```

### 4.10 Checkout (Pixel 7), tela 1

```text
CHECKOUT · Pixel 7 412x915 · tela 1 (rolagem 0) · CEP já preenchido
     ┌──────────────────────────────────────────────┐
   0 │ ‹ Voltar         LENTO         (cad.) Seguro │  56
     ├──────────────────────────────────────────────┤
  56 │ Finalizar compra                             │
     │ São só 3 passos.                             │
 138 │ ┌──────────────────────────────────────────┐ │  RESUMO FECHADO · 88 px
     │ │ [foto] Camiseta E02 Run Club           ▾ │ │
     │ │        Off-White · P · 1 peça            │ │
     │ │        R$ 107,91 no Pix                  │ │
 226 │ └──────────────────────────────────────────┘ │
 250 │ (1) Contato e entrega                        │
 292 │ E-mail                                       │
     │ ┌──────────────────────────────────────────┐ │
     │ │ maria@gmail.com                          │ │
     │ └──────────────────────────────────────────┘ │
 392 │ CEP                          Não sei meu CEP │
     │ ┌──────────────────────────────────────────┐ │
     │ │ 01310-100                                │ │
     │ └──────────────────────────────────────────┘ │
 488 │ ┌──────────────────────────────────────────┐ │  CARTÃO DO ENDEREÇO
     │ │ Avenida Paulista               [Alterar] │ │
     │ │ Bela Vista · São Paulo - SP              │ │
     │ │ - - - - - - - - - - - - - - - - - - - - -│ │
     │ │ ✓ Frete grátis · chega até 04/01         │ │
 608 │ └──────────────────────────────────────────┘ │
 628 │ Número       Complemento (opcional)          │
     │ ┌──────────┐ ┌─────────────────────────────┐ │
     │ │ 1578     │ │ Apto, bloco, casa           │ │
     │ └──────────┘ └─────────────────────────────┘ │
 708 │ [ ] Sem número                               │
 776 │ (2) Quem recebe                              │
     ╎╌╌╌ fim da área útil no Pixel 7 (≈ 800 px) ╌╌╌╎
 818 │ Nome completo                                │
     └──────────────────────────────────────────────┘
```

### 4.11 Checkout (Pixel 7), telas 2 e 3

```text
CHECKOUT · Pixel 7 412x915 · telas 2 e 3 (rolagem ≈ 800 a 1.650)
     ┌──────────────────────────────────────────────┐
 818 │ Nome completo                                │
     │ ┌──────────────────────────────────────────┐ │
     │ │ Maria da Silva                         ✓ │ │
     │ └──────────────────────────────────────────┘ │
 918 │ Celular com DDD                              │
     │ Para avisar sobre a entrega.                 │
     │ ┌──────────────────────────────────────────┐ │
     │ │ (11) 98765-4321                        ✓ │ │
     │ └──────────────────────────────────────────┘ │
1018 │ CPF                                          │
     │ Para registrar o envio no seu nome.          │
     │ ┌──────────────────────────────────────────┐ │
     │ │ 123.456.789-09                         ✓ │ │
     │ └──────────────────────────────────────────┘ │
1170 │ (3) Pagamento                                │
1212 │ Seu pedido: 1 × Camiseta E02 Run Club,       │
     │ Off-White, P                       [Alterar] │
1268 │ Produtos (1 peça)                  R$ 119,90 │
     │ Frete                                 Grátis │
1324 │ Tem cupom de desconto?                       │
1380 │ Na InfinitePay, nossa parceira, você escolhe │
     │ como pagar:                                  │
1430 │ ┌──────────────────────────────────────────┐ │
     │ │ Pix                            R$ 107,91 │ │
     │ │ 10% de desconto · aprovação na hora      │ │
1502 │ └──────────────────────────────────────────┘ │
1510 │ ┌──────────────────────────────────────────┐ │
     │ │ Cartão de crédito              R$ 119,90 │ │
     │ │ em até 3x de R$ 39,97 sem juros          │ │
1574 │ └──────────────────────────────────────────┘ │
1590 │ ┌──────────────────────────────────────────┐ │
     │ │           IR PARA O PAGAMENTO            │ │  BOTÃO 56 px
     │ └──────────────────────────────────────────┘ │
     │ O que acontece agora                         │
     │ 1. Abre a tela segura da InfinitePay.        │
     │ 2. Lá, toque em Pix: o valor cai para        │
     │    R$ 107,91.                                │
     │ 3. Depois de pagar, você volta para cá.      │
     └──────────────────────────────────────────────┘
```

### 4.12 Estados do CEP (SE)

```text
ESTADO · CEP · A (até 3 s)
     ┌──────────────────────────────────────────┐
     │ CEP                                      │
     │ ┌──────────────────────────────────────┐ │
     │ │ 01310-100                            │ │
     │ └──────────────────────────────────────┘ │
     │ ┌──────────────────────────────────────┐ │  A. BUSCANDO (altura reservada)
     │ │ (giro) Buscando o endereço…          │ │  Número continua livre
     │ │                                      │ │
     │ │ - - - - - - - - - - - - - - - - - - -│ │
     │ │ (cinza) Calculando o prazo…          │ │
     │ └──────────────────────────────────────┘ │
     └──────────────────────────────────────────┘
```

```text
ESTADO · CEP · B (3 s sem resposta)
     ┌──────────────────────────────────────────┐
     │ CEP                                      │
     │ ┌──────────────────────────────────────┐ │
     │ │ 01310-100                            │ │
     │ └──────────────────────────────────────┘ │
     │ Está demorando. Você já pode digitar     │  B. DEMORA (3 a 6 s)
     │ o endereço abaixo.       [Digitar agora] │  link 44 px
     └──────────────────────────────────────────┘
```

```text
ESTADO · CEP · C (ViaCEP e BrasilAPI sem resposta)
     ┌──────────────────────────────────────────┐
     │ CEP                                      │
     │ ┌──────────────────────────────────────┐ │
     │ │ 01310-100                            │ │
     │ └──────────────────────────────────────┘ │
     │ ┌──────────────────────────────────────┐ │  C. NÃO ACHOU / FORA DO AR
     │ │ (!) Não encontramos o endereço deste │ │  aviso neutro (âmbar)
     │ │     CEP. Confira os números ou       │ │  15 px
     │ │     preencha o endereço abaixo.      │ │
     │ └──────────────────────────────────────┘ │
     │ Rua                                      │
     │ ┌──────────────────────────────────────┐ │
     │ │                                      │ │  4 campos manuais:
     │ └──────────────────────────────────────┘ │
     │ Bairro               Cidade          UF  │  Rua, Bairro, Cidade, UF
     │ ┌────────────┐ ┌─────────────┐ ┌──────┐  │
     │ │            │ │             │ │  —   │  │
     │ └────────────┘ └─────────────┘ └──────┘  │
     │ ✓ Frete grátis · chega até 04/01         │  o frete segue (outra consulta)
     └──────────────────────────────────────────┘
```

### 4.13 Erro de campo e envio (SE)

```text
ESTADO · erro de campo (ao sair do campo; nunca enquanto digita)
     ┌──────────────────────────────────────────┐
     │ CPF                                      │
     │ Para registrar o envio no seu nome.      │
     │ ┌──────────────────────────────────────┐ │  borda vermelha 2 px
     │ │ 123.456.789-00                       │ │
     │ └──────────────────────────────────────┘ │
     │ (!) O CPF não parece certo. Confira os   │  ícone + texto 15 px
     │     11 números.                          │
     └──────────────────────────────────────────┘
```

```text
ESTADO · enviando (toque em Ir para o pagamento)
     ┌──────────────────────────────────────────┐
     │ ┌──────────────────────────────────────┐ │
     │ │ (giro) Abrindo o pagamento seguro…   │ │  botão desligado
     │ └──────────────────────────────────────┘ │
     │ Preparando o seu pedido. Não feche       │  aviso 15 px
     │ esta tela.                               │
     │                                          │  depois de 8 s:
     │ Está demorando um pouco mais. Aguarde    │
     │ só mais um instante.                     │
     └──────────────────────────────────────────┘
```

### 4.14 Mensagens gerais (SE)

```text
ESTADOS · mensagens gerais (perto do botão, nunca só no topo da página)
     ┌──────────────────────────────────────────┐
     │ ┌──────────────────────────────────────┐ │  ERRO GERAL · acima do botão
     │ │ (!) Não conseguimos abrir o pagamento│ │  vermelho escuro, 15 px
     │ │     agora. Seus dados estão salvos.  │ │
     │ │     Toque em “Ir para o pagamento” de│ │
     │ │     novo ou fale com a gente:        │ │
     │ │     [Chamar no WhatsApp]             │ │  botão 48 px
     │ └──────────────────────────────────────┘ │
     │ ┌──────────────────────────────────────┐ │  PROMOÇÃO VIROU (meia-noite)
     │ │ (i) Os valores mudaram porque a      │ │  azul/neutro, não vermelho
     │ │     promoção virou. O novo total já  │ │
     │ │     está na tela: confira e toque em │ │
     │ │     “Ir para o pagamento” de novo.   │ │
     │ └──────────────────────────────────────┘ │
     │ ┌──────────────────────────────────────┐ │  PEDIDO JÁ ABERTO (volta)
     │ │ Você já começou o pedido #1007.      │ │  faixa no topo do checkout
     │ │ Quer ver como ele está? [Ver pedido] │ │  texto neutro: vale p/ pago e não pago
     │ └──────────────────────────────────────┘ │
     └──────────────────────────────────────────┘
```

### 4.15 Volta do pagamento (SE)

```text
VOLTA · /pedido/[token] · pago (topo da página)
     ┌──────────────────────────────────────────┐
     │ Pedido #1007                             │
     │ Valeu, Maria!                            │  título 26 px
     │ ┌──────────────────────────────────────┐ │
     │ │ ✓ Pagamento aprovado no Pix          │ │  verde, 20 px negrito
     │ │   R$ 107,91 · economizou R$ 11,99    │ │  15 px
     │ │   Chega até 04/01                    │ │
     │ │   Enviamos a confirmação para        │ │
     │ │   maria@gmail.com                    │ │
     │ └──────────────────────────────────────┘ │
     │ [Etapas: Recebido > Pago > Produção]     │  como hoje
     └──────────────────────────────────────────┘
```

```text
VOLTA · /pedido/[token] · aguardando pagamento
     ┌──────────────────────────────────────────┐
     │ Pedido #1007                             │
     │ Aguardando pagamento                     │
     │ Se você já pagou, espere alguns segundos:│  15 px
     │ a confirmação aparece aqui sozinha.      │
     │ ┌──────────────────────────────────────┐ │
     │ │   PAGAR AGORA · R$ 107,91 no Pix     │ │  botão 56 px (o de hoje)
     │ └──────────────────────────────────────┘ │
     │ Pagou pelo app do banco? Pode levar      │  ajuda p/ quem trocou de app
     │ até 1 minuto para o pagamento chegar.    │
     └──────────────────────────────────────────┘
```

### 4.16 Mapa de alturas do checkout (SE, 1 peça, endereço resolvido)

É a conta por trás dos wireframes; serve de referência para a conferência V2 (seção 9).

| y (px) | Altura | Bloco |
| --- | --- | --- |
| 0 | 56 | Cabeçalho do checkout |
| 56 | 82 | Título "Finalizar compra" + "São só 3 passos." |
| 138 | 88 | Resumo fechado |
| 250 | 42 | Título do bloco 1 |
| 292 | 100 | E-mail (rótulo 22 + 6 + campo 52 + respiro 20) |
| 392 | 144 | CEP (linha do rótulo 44 + campo 52 + ajuda 30 + respiro 18) |
| 536 | 140 | Cartão do endereço (120 + 20) |
| 676 | 148 | Número e complemento (80) + "Sem número" (44) + respiro (24) |
| 824 | 42 | Título do bloco 2 |
| 866 | 100 | Nome |
| 966 | 120 | Celular (rótulo + frase de apoio + campo) |
| 1.086 | 132 | CPF |
| 1.218 | 42 | Título do bloco 3 |
| 1.260 | 56 | Conferência do pedido (2 linhas) |
| 1.316 | 56 | Produtos e frete (soma 28 px por linha de desconto) |
| 1.372 | 56 | Link do cupom |
| 1.428 | 50 | "Na InfinitePay, nossa parceira, você escolhe como pagar:" |
| 1.478 | 80 | Linha do Pix |
| 1.558 | 80 | Linha do cartão |
| **1.638** | 56 | **Botão "Ir para o pagamento"** |
| 1.694 | 114 | "O que acontece agora" |
| 1.808 | 90 | Confiança (3 linhas) |
| 1.898 | 66 | Texto legal |
| 1.964 | 150 | Rodapé enxuto |
| ≈ 2.110 | | fim da página |

Hoje (SE): botão a ≈ 2.470 px, página de 4.079 px, últimos campos (UF) a ≈ 1.420 px. Proposto: botão a ≈ 1.640 px, página de ≈ 2.110 px, últimos campos (CPF) a ≈ 1.190 px.

---
## 5. Especificação por componente

Convenções: medidas em px; classes Tailwind são **sugestões** (o projeto usa Tailwind 4); onde digo "hoje" é o código no commit `aacf4d8`. **Antes de escrever código, ler as docs do Next em `node_modules/next/dist/docs/`** (o `AGENTS.md` avisa que esta versão tem mudanças): `01-app/03-api-reference/03-file-conventions/route-groups.md` e `layout.md` (layout próprio do checkout), `04-functions/use-link-status.md` (botão com giro na gaveta).

### 5.0 Padrões globais (todo o caminho de compra)

| Item | Valor | Hoje | Classe sugerida |
| --- | --- | --- | --- |
| Corpo | 16 px, linha 1,5 | misto | `text-base` |
| Apoio | 15 px | 11 a 13 px | `text-[15px]` |
| Ajuda e legenda | 14 px; **mínimo 13 px, só texto legal** | 9 a 12 px | `text-sm` / `text-[13px]` |
| Rótulo de campo | 15 px, `font-semibold`, caixa mista, `neutral-900` | 11 px, caixa alta, espaçamento largo, `neutral-600` | troca o `.label` de `globals.css` |
| Título de bloco | 18 px, `font-wide font-extrabold uppercase tracking-[0.04em]` ("1. CONTATO E ENTREGA" cabe em 1 linha a partir de 360 px) | 14 px | `text-lg` |
| Preço em destaque | 20 a 28 px negrito, `tabular-nums` | 15 a 24 px | |
| Campo | altura **52 px**, letra 16 px, borda 1 px `neutral-500` (4,7:1), foco: borda 2 px preta; erro: borda 2 px `red-700` | 46 px; borda `neutral-300` a 1,5:1 (mínimo 3:1) | `h-[52px] border-neutral-500` |
| Botão principal | 56 px (na página), 52 px (na barra); texto 16 px negrito; caixa alta só com até 20 caracteres | 52 px; texto de 11 px na barra | `h-14` |
| Link de texto | área de toque 44 px de altura, sublinhado, 15 a 16 px | 12 a 16 px de altura | `inline-flex min-h-11 items-center underline underline-offset-4` |
| Respiro | 20 px entre campos, 24 a 32 px entre blocos, 8 px entre alvos | 16 px | |
| Texto de apoio | `neutral-600` (7,8:1); nunca `neutral-400`; `neutral-500` só sobre branco | `neutral-400` e `500` sobre creme | |
| Erro | `red-700` (6,5:1) + ícone "!" + borda 2 px | `red-600` 12 px, só cor | |
| Sucesso e Pix | `green-700` (5,0:1) e caixa `emerald-50` com texto `emerald-900` (9,2:1) | ok | |
| Foco visível | `focus-visible:outline-2 outline-offset-2 outline-black` em links e botões | padrão do navegador | |
| Movimento | só giro de carregamento e rolagem suave; respeitar `prefers-reduced-motion` | faixa que troca de frase sozinha | |
| Escrita | "Pix" sempre com P maiúsculo; "R$ 107,91"; data no lugar de "dias úteis" sozinho; sem as expressões vetadas pela marca | "no pix" no produto | |

Onde estão hoje os textos pequenos (para o implementador achar): `.label` (11 px) em `globals.css`; `TrustSeals` e `PixHighlight` (11 e 12 px); `PromoLine`, `BundleProgress`, `TiersBadge` em `promo-bar.tsx` (9 a 11 px; 28 usos); erros e "ver", "Remover", linha do prazo em `checkout-form.tsx` (`text-xs`, 15 usos); `TrustLine`, linha do prazo e "Mais formas de pagamento" em `product-view.tsx` (10 a 12 px); `WhatsAppHelp` (12,5 px). **Os textos de promoção não mudam de palavra**; só sobem de tamanho e perdem o espaçamento largo.

### 5.1 Campo (padrão dos 7 campos e do cupom)

Estrutura, sempre nesta ordem: **rótulo** (15 px negrito; "(opcional)" em peso normal) > **frase de apoio** (só onde houver; 14 px) > **campo** (52 px) > **erro** (15 px, ícone + texto).

| Estado | Aparência | Regra |
| --- | --- | --- |
| Vazio | borda `neutral-500`, dica `neutral-500` | dica só como exemplo, nunca no lugar do rótulo |
| Foco | borda 2 px preta | rolar o campo para ficar acima do teclado (`scroll-mt`/`scroll-mb`, Pacote 1) |
| Digitando | sem erro, sem ✓ | nada vermelho enquanto digita |
| Válido | ✓ verde dentro do campo, à direita (24 px, `aria-hidden`) | só depois de sair do campo, e só em e-mail, nome, celular, CPF e CEP |
| Erro | borda 2 px `red-700` + mensagem abaixo com ícone "!" | aparece ao **sair** do campo se não estiver vazio; campo vazio só vira erro depois do 1º toque em pagar; some quando a pessoa volta a digitar |
| Carregando | giro 20 px à direita (só CEP) | texto de estado abaixo |
| Desativado | fundo `neutral-100`, texto cinza (só "Número" com "Sem número") | mostra "S/N" |

Acessibilidade: `<label for>`; `aria-describedby` apontando para a frase de apoio e para a mensagem de erro; `aria-invalid`; mensagem com `role="alert"` só no 1º campo com erro (os outros, `aria-live="polite"`) para o leitor de tela não repetir 6 avisos. Texto de erro **sempre diz o que fazer** (seção 6).

### 5.2 Cabeçalho do checkout

- 56 px, **não gruda** (sem `sticky`), fundo branco com linha de 1 px embaixo. Três colunas: à esquerda "‹ Voltar" (link de 44 px, 15 px, vai para `/produtos`); no centro o logo (altura de `brand.logoHeight`, no máximo 32 px, link para `/`); à direita o cadeado e "Compra segura" (14 px, não é link).
- **Fora:** faixa promocional, menu, busca, ícone do carrinho, "Meus pedidos".
- **Como:** o checkout ganha **layout próprio** (grupo de rotas). Esse layout precisa montar **`PromoProvider`** (os preços dependem da fase), **`TrackingScripts`** (sem ele o pixel some do checkout e `InitiateCheckout` e `AddPaymentInfo` deixam de sair) e **`CartDrawer`** (o "Alterar pedido" abre a gaveta). Não monta `ClubPopup` nem `HelpButton`. Atenção: o `ClubPopup` do `StoreLayout` usa `usePathname` dentro de `Suspense` por causa do Cache Components; seguir o mesmo cuidado se o novo layout precisar do caminho da página. Plano B se faltar tempo: manter o cabeçalho global e só tirar `position: sticky` e a faixa de promoção em `/checkout` (ganha ≈ 112 px, perde as saídas para fora).

### 5.3 Título

- `h1` "Finalizar compra" (22 px, `font-wide`, extrabold, caixa alta, tracking 0,04em, 1 linha na SE; hoje, com 24 px e 0,1em, quebra em 2 linhas) e, abaixo, "São só 3 passos." (15 px, `neutral-700`).
- **Saem do topo:** "Compra 100% segura. Você paga no ambiente protegido da InfinitePay." (a ideia vai para o bloco 3), a linha de promoção minúscula e o link de WhatsApp (vão para a confiança do bloco 3 e para os blocos de erro).

### 5.4 Resumo do pedido (só no celular; no computador fica a coluna da direita)

- **Fechado (padrão), 88 px, no alto, sem grudar:** foto 48x64 | nome curto em até 2 linhas (sem " — Oversized Classic") | "Off-White · P · 1 peça" (14 px) | "R$ 107,91 no Pix" (18 px, negrito, `green-700`). À direita, o texto "Detalhes" com seta (14 px, sublinhado; **seta sem texto não vale**). É um `<details>`; o `<summary>` ocupa a linha toda.
- **Aberto:** uma linha por peça (foto, nome, variação, quantidade, preço); a frase da promoção em vigor em 15 px **só a mensagem** (ex.: "Você ganhou 15% OFF. Falta 1 peça para 20% OFF + ecobag de brinde", **sem** a barra e **sem** a tabela de faixas de 9,5 px; `BundleProgress` ganha uma opção `compact`); o brinde da ecobag, se houver; link "Alterar pedido" (abre a gaveta).
- Antes de o carrinho carregar do aparelho: esqueleto com a mesma altura (88 px) e, embaixo, a barra com 76 px reservados, para a página não pular (CLS hoje 0,07).

### 5.5 Bloco 1, "1. Contato e entrega"

**E-mail.** Rótulo "E-mail". Sem frase de apoio (a 1ª tela fica curta). `type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}`. Ao sair do campo: grava o lead (já existe). **Sugestão de correção** (não bloqueia): se o domínio parece um erro comum (gmial.com, gmai.com, gmail.con, hotmial.com, hotmai.com, outlok.com, icloud.con, yahoo.con) mostra "Você quis dizer maria@gmail.com?" e o botão "Corrigir" (44 px). Por quê: o e-mail leva o recibo, o rastreio e os lembretes; um erro aqui perde o cliente depois.

**CEP.** Linha do rótulo de 44 px: "CEP" à esquerda e "Não sei meu CEP" à direita (15 px, sublinhado, abre os Correios em outra aba). Campo com `inputMode="numeric" autoComplete="postal-code"`. Embaixo, 30 px de ajuda: "✓ Frete grátis para todo o Brasil." (quando houver frete grátis; senão "O frete aparece quando você digita o CEP."). Com o 8º dígito começa a busca e o cartão aparece **na hora** (altura reservada; o aparecer é consequência do toque, não um salto).

**Cartão do endereço** (~120 px, `neutral-50` com borda `neutral-300`): parte de cima, endereço: rua em 17 px negrito, "Bairro · Cidade - UF" em 15 px, link "Alterar" (44 px); linha divisória; parte de baixo, entrega: "✓ Frete grátis · chega até 04/01". Estados:

| Estado | Mostra |
| --- | --- |
| A. Buscando (0 a 3 s) | "Buscando o endereço…" com giro; na parte de baixo "Calculando o prazo…" em cinza; o campo Número já aceita digitação |
| B. Demora (3 a 6 s) | "Está demorando. Você já pode digitar o endereço abaixo." e o link "Digitar agora" (44 px); a busca continua em segundo plano e, se chegar, só preenche o que estiver vazio |
| C. Manual (sem resposta dos dois serviços, ou depois de "Digitar agora", ou "Alterar") | 4 campos: Rua, Bairro, Cidade, UF (lista); aviso neutro (`amber-900` sobre `amber-50`, 8,8:1; 15 px) "Não encontramos o endereço deste CEP. Confira os números ou preencha o endereço abaixo." |
| D. Encontrado | o cartão acima; o foco vai para o Número (Pacote 1); leitor de tela ouve "Endereço encontrado: Avenida Paulista, Bela Vista, São Paulo, SP" (`aria-live="polite"`) |

Regras: (1) cada parte do endereço que o CEP **não** trouxe vira campo (CEP geral sem rua: aparece "Rua"; sem bairro: "Bairro"); (2) trocar o CEP volta ao estado A; (3) erro do servidor em campo escondido (rua, bairro, cidade, UF) **abre o modo manual e foca o campo**; (4) os 4 campos só são renderizados quando necessários (modo manual); o valor continua no estado do formulário (`form.street` etc.) e vai no envio.

**Frete e prazo** (parte de baixo do cartão):

| Situação | Texto |
| --- | --- |
| Calculando | "Calculando o prazo…" |
| Frete grátis | "✓ Frete grátis · chega até 04/01" |
| Frete pago | "Frete R$ 18,90 · chega até 04/01" |
| Cotação sem prazo | "✓ Frete grátis · chega entre 29/12 e 06/01" (intervalo das configurações) |
| Falhou | "Não conseguimos calcular o prazo agora. O frete é grátis e a entrega leva de 10 a 15 dias úteis." + botão "Tentar de novo" (44 px). Sem frete grátis: "Não conseguimos calcular o frete agora." + "Tentar de novo" |

A data = hoje + `quote.days` dias úteis (ver 5.12, regra de dias úteis). Escrever sempre "até" (é um teto) e, na página do produto sem CEP, "entre … e …".

**Número e complemento.** Linha com duas colunas (`grid-cols-1 min-[360px]:grid-cols-[120px_1fr] gap-3`; abaixo de 360 px empilha). "Número" (`inputMode="numeric"`, `autoComplete="off"`, erro "Digite o número da casa ou marque “Sem número”.") e "Complemento (opcional)" com dica "Apto, bloco, casa…". Abaixo, a caixa **"Sem número"** (24 px dentro de uma linha de 44 px): marcada, o campo Número mostra "S/N" desativado e vale "S/N"; desmarcada, limpa. Por quê: muitos endereços de cidade pequena são "s/n" e o teclado numérico não deixa digitar letra.

### 5.6 Bloco 2, "2. Quem recebe"

- **Nome completo.** `autoComplete="name"`. Erro: "Digite nome e sobrenome."
- **Celular com DDD.** Frase de apoio "Para avisar sobre a entrega." `type="tel" inputMode="tel" autoComplete="tel"`, dica "(11) 98765-4321". Erro: "Confira o celular: digite o DDD e o número. Exemplo: (11) 98765-4321."
- **CPF.** Frase de apoio "Para registrar o envio no seu nome." `inputMode="numeric" autoComplete="off"`, dica "000.000.000-00" (já com `neutral-500`). `enterKeyHint="done"`: a tecla vira "Concluir": **fecha o teclado e rola até o botão de pagar, sem enviar**. Ao sair do campo valida o dígito verificador (`isValidCpf`, já existe em `format.ts`) e mostra "O CPF não parece certo. Confira os 11 números."; com 11 dígitos válidos mostra o ✓.

### 5.7 Bloco 3, "3. Pagamento"

Ordem de cima para baixo (alturas em 4.16):

1. **Conferência do pedido** (15 px): "Seu pedido: 1 × Camiseta E02 Run Club, Off-White, P" e o link "Alterar" (abre a gaveta). Última chance de ver o tamanho certo (WCAG 3.3.4).
2. **Linhas** (rótulo 15 px, valor 16 px): "Produtos (1 peça)" R$ 119,90; se houver promoção: "Desconto progressivo (15% OFF)" − R$ 17,99 (valor em `green-700`; o nome da promoção vem do que já existe); se houver cupom: "Cupom PRIMEIRA10" − R$ 11,99; "Frete" Grátis. **Não há linha "Total" única**: o total depende do método, então as duas linhas abaixo fazem esse papel.
3. **Cupom recolhido** (decisão (e)).
4. **Frase:** "Na InfinitePay, nossa parceira, você escolhe como pagar:" (15 px).
5. **Linha do Pix** (caixa `emerald-50`, borda `emerald-300`, ≈ 72 px): "Pix" (16 px negrito) e "R$ 107,91" (22 px negrito, à direita); "10% de desconto · aprovação na hora" (14 px); "Você economiza R$ 11,99" (14 px, `emerald-900`). A porcentagem vem do `pricing.pixDiscountPercent` (não escrever 10 à mão).
6. **Linha do cartão** (borda `neutral-300`, ≈ 64 px): "Cartão de crédito" e "R$ 119,90"; "em até 3x de R$ 39,97 sem juros" (14 px). **No Modo 1 as duas linhas não são botões e não têm bolinha de rádio.** No Modo 2 viram `radiogroup`, 56 px, Pix marcado.
7. **Botão** "Ir para o pagamento": 56 px, largura total, `bg-btn`, texto 16 px, `font-wide`, tracking 0,08em. Desligado só enquanto envia. (Modo 2: "Pagar com Pix · R$ 107,91" ou "Pagar com cartão · R$ 119,90".)
8. **"O que acontece agora"** (título 16 px negrito + 3 itens de 15 px numerados): "1. Abre a tela segura da InfinitePay." / "2. Lá, toque em Pix: o valor cai para R$ 107,91." / "3. Depois de pagar, você volta para cá." (O valor vem de `pixTotal`.) Condicional, só depois da compra de teste: linha extra "Se a InfinitePay pedir um código, ele chega por SMS ou e-mail: é a confirmação de segurança dela."
9. **Confiança**, 3 linhas de 15 px com ícone: "Troca de tamanho grátis em até 30 dias." / "Pode desistir em até 7 dias depois de receber." / "Dúvida? Chame no WhatsApp (seg. a sex., 10h às 16h)." (o horário vem das configurações; se não houver, omitir). O WhatsApp abre a conversa com a peça já escrita (já existe).
10. **Texto legal**, 13 px, `neutral-600`, alinhado à esquerda: "Ao ir para o pagamento, você concorda com os termos de uso e com a política de trocas. Se sair antes de pagar, podemos mandar até 2 lembretes por e-mail (dá para parar quando quiser). Veja como usamos seus dados na política de privacidade." (os três trechos em negrito são links.)

### 5.8 Barra fixa de pagar (celular)

- `fixed inset-x-0 bottom-0 z-40`, fundo branco, linha de 1 px em cima, sombra leve, `px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]`; altura ≈ **76 px** + área segura.
- **Esquerda** (`min-w-0 flex-1`): linha 1 "R$ 107,91" (20 px negrito); linha 2 (14 px): "no Pix · faltam 4 dados" / "no Pix · falta 1 dado" / "no Pix · tudo pronto ✓" / "no Pix · preparando o pagamento". Sem Pix: o total e "frete grátis" ou "frete pelo CEP".
- **Direita:** botão `h-[52px] min-w-[118px] max-w-[150px] px-3`, 15 px negrito, 2 linhas permitidas: "Ir para o pagamento". Enviando: "Abrindo…" com giro e desligado.
- Some (`translate-y-full`, **e** `inert`/`aria-hidden`, e fora da ordem de Tab) quando um campo tem foco (Pacote 1) e quando o botão grande está na tela. O contador atualiza ao sair de cada campo, não a cada letra (`aria-live="polite"`).
- Toque com campos faltando: rola e foca o 1º campo com erro (Pacote 1) e os erros aparecem.

### 5.9 Estados e mensagens

Ver seção 6 (textos exatos e onde aparecem).

### 5.10 Rodapé enxuto do checkout

Sem boletim "Entre pro clube" e sem as colunas de loja. Só: "Trocas e devoluções · Prazos e entregas · Política de privacidade · Termos de uso" (links de 44 px, em 2 colunas na SE); "Atendimento: WhatsApp · e-mail de contato"; "LENTO Social Club". A identificação do fornecedor segue no rodapé completo da loja (decisão D3, seção 11).

### 5.11 Gaveta do carrinho (`cart-drawer.tsx`)

| Item | Mudança |
| --- | --- |
| Rodapé | ≈ 236 px (hoje 297). Ordem: "Total no Pix" (15 px) + "R$ 107,91" (24 px negrito); "Você economiza R$ 11,99" (15 px, `emerald-900`); "No cartão: R$ 119,90 em 3x de R$ 39,97" (15 px, `neutral-700`); botão "Finalizar compra" 56 px; "Frete grátis · chega em 10 a 15 dias úteis" (14 px); "Continuar comprando" (44 px). Sai o quadro verde separado (o Pix vira o total) e a linha de promoção de 9,5 px (a barra do topo já cobre). Com desconto da promoção: as duas linhas "Subtotal" e "Desconto…" (já existem) ficam acima, em 15 px |
| Item | nome curto em até 2 linhas (`line-clamp-2`), variação 14 px, preço 16 px negrito |
| Remover | ao tocar, a linha some e aparece uma faixa de 6 s: "Peça removida. [Desfazer]" (44 px) |
| Finalizar compra | giro e "Abrindo…" enquanto o `/checkout` carrega (`useLinkStatus`) |
| SE | `max 1` sugestão em telas com menos de 700 px de altura; título "Complete o pedido" em 15 px |
| Texto | "Pix" e "no Pix" nas sugestões (hoje "no pix") |

### 5.12 Caixa de compra do produto e barra fixa (`product-view.tsx`)

- **Preço:** "R$ 107,91" em 28 px negrito + "no Pix" 18 px `green-700` na mesma linha; abaixo "R$ 119,90 no cartão, em até 3x de R$ 39,97 sem juros" (15 px, `neutral-700`); avaliações em 15 px (alvo de 44 px). O "de R$" riscado, quando existir, continua.
- **Cor:** com uma cor só, mostrar "Cor: Off-White" sem bolinha. Com várias: bolinhas de 44 px (anel de 2 px na escolhida) e o nome ao lado do rótulo.
- **Tamanho:** rótulo "Tamanho" (16 px negrito) com o link "Qual é o meu tamanho?" à direita (abre a tabela). Botões `h-12 min-w-12 text-base`, borda `neutral-500`, selecionado em preto com texto branco e `aria-pressed`, esgotado riscado com `aria-label="G, esgotado"`. **Remover** o botão "Tabela de medidas" de largura total (hoje com peso igual ao Comprar).
- **Erro de tamanho:** "Escolha o tamanho para continuar." (15 px, `red-700`, ícone) logo abaixo dos tamanhos, com borda de 2 px nos botões; o texto some quando a pessoa escolhe.
- **Prazo com data** (acima do botão): ícone de caminhão; "Chega entre 29/12 e 06/01" (16 px negrito) e "Feita para você, em 10 a 15 dias úteis. Frete grátis." (15 px). Antes de carregar no navegador: só a 2ª frase (a mesma de hoje). Reservar 2 linhas de altura. **Regra de dias úteis:** conta a partir do dia útil seguinte; segunda a sexta; fora os feriados nacionais (para 2026 e 2027: 01/01, Sexta-feira Santa [03/04/2026 e 26/03/2027], 21/04, 01/05, 07/09, 12/10, 02/11, 15/11, 20/11, 25/12; Carnaval e Corpus Christi como ponto facultativo contam como dia útil, mas a transportadora pode parar, por isso a data é "previsão"); fuso de Brasília; calculado **no navegador** (a página do produto fica em cache e uma data fixa envelhece). Usar o `deliveryDaysMin` e o `deliveryDaysMax` das configurações. Exemplos (para o teste V21): pedido em 14/12: 10 dias úteis = 29/12, 13 = 04/01, 15 = 06/01; pedido em 21/12: 10 = 06/01, 13 = 11/01, 15 = 13/01.
- **Aviso de Natal (decisão D2):** entre 01/12 e 25/12, se a data máxima passar de 25/12, uma linha de 15 px logo abaixo: "Pedido de hoje não chega antes do Natal." Texto e ligação: com o dono.
- **Botão Comprar:** 56 px (hoje 52). **Confiança** (3 linhas de 15 px, com ícone de visto): "Troca de tamanho grátis em até 30 dias" / "Pagamento seguro: Pix ou cartão" / "Dúvida? Chama no WhatsApp" (+ horário). "Pix com 10% off" e "Parcele em 3x" saem da lista (já estão no preço). "Edição limitada" vai para as etiquetas do título.
- **Links:** "MAIS FORMAS DE PAGAMENTO" (11 px) vira "Ver parcelas do cartão" (16 px, 44 px de alto). Na calculadora de frete: título em 15 px, "Não sei meu CEP" em 15 px com 44 px de alto, campo de 52 px.
- **Linha da promoção** (`PromoLine`): mesma frase, em 13 px no mínimo, sem espaçamento largo, abaixo do bloco de prazo.
- **Barra fixa do produto:** ≈ 76 px; esquerda "R$ 107,91" (20 px) e "no Pix" (14 px, verde); direita botão de 52 px com o texto **"Escolher tamanho"** enquanto não há tamanho (toque: rola até os tamanhos, centraliza e destaca a linha, e mostra a mensagem de erro) e **"Comprar"** depois. Sem tamanhos (peça de tamanho único): sempre "Comprar".

### 5.13 Pop-up do clube e botão "Ajuda"

- **Pop-up:** não abre em `/produto/*`, `/checkout`, `/carrinho/*`, `/pedido/*` (hoje `club-popup.tsx` só bloqueia `/checkout` e `/pedido`). Abre em listas (`/produtos`, `/colecao/*`) depois de 50% de rolagem ou 25 s, e na saída (computador). Alvo de fechar de 44 px e "Agora não" em 15 px com 44 px de alto (hoje 16x24 e 59x16). O e-mail continua sendo captado, em outro momento (decidido).
- **Ajuda flutuante:** não aparece em `/produto/*` nem em `/checkout` (os dois já têm WhatsApp dentro). No resto do site, fica.

### 5.14 Volta do pagamento (`/pedido/[token]` e checkout)

- **Pago (topo da página):** "Valeu, Maria!" > caixa com "Pagamento aprovado no Pix", "R$ 107,91 · economizou R$ 11,99" (só se foi Pix), "Chega até 04/01" (a data do pedido) e "Enviamos a confirmação para maria@gmail.com". Cartão: "Pagamento aprovado no cartão · R$ 119,90 em 3x de R$ 39,97". O resto da página (etapas, itens, rastreio) fica como hoje.
- **Esperando:** "Aguardando pagamento" + "Se você já pagou, espere alguns segundos: a confirmação aparece aqui sozinha." (a página já atualiza a cada 8 s) + botão "Pagar agora · R$ 107,91 no Pix" (o link de hoje, com o valor) + "Pagou pelo app do banco? Pode levar até 1 minuto para o pagamento chegar."
- **Faixa no topo do checkout** quando há um pedido criado há menos de 48 h neste aparelho e o carrinho não está vazio: "Você já começou o pedido #1007. Quer ver como ele está?" e o botão "Ver pedido". Texto neutro de propósito: serve para pago e não pago, e a página do pedido mostra o estado verdadeiro. Para isso, `loja-ultimo-pedido` passa a guardar também o número e a hora (JSON; ler o formato antigo, que é só o token, e ajustar `order-effects.tsx`, que compara a chave com o token). Versão completa (depois): consulta o estado, mostra "Falta o pagamento. [Pagar agora]" e esconde a faixa se já foi pago.
- **Carrinho vazio no checkout:** "Seu carrinho está vazio." [Ver produtos] e "Já fez um pedido? Acompanhe aqui." (link para `/rastreio`).

### 5.15 Computador (1024 px ou mais)

Duas colunas como hoje (`lg:grid-cols-[1fr_400px]`): formulário à esquerda (largura máxima 560 px), resumo aberto à direita e grudado; sem barra fixa; mesmo cabeçalho enxuto; mesmos campos, cartão do endereço e textos; as frases de apoio de CPF e celular podem ir ao lado do rótulo em ≥ 640 px.

### 5.16 Medição por passo (para saber **onde** as pessoas param)

Hoje só existem "abriu o checkout" e "tocou em pagar". Acrescentar 4 etapas ao rastreio próprio (sem dado pessoal; mesma sessão anônima; 1 vez por sessão a cada 6 h, como `checkout_view`; carregam o `productId` do 1º item): `checkout_start` (1º campo recebeu foco), `checkout_cep` (CEP com 8 dígitos), `checkout_cpf` (CPF recebeu foco: a pessoa chegou ao último campo), `checkout_blocked` (tocou em pagar com campos faltando). O relatório `[funil]` do build ganha as linhas: "abriu > começou > CEP > CPF > tocou em pagar > pagou". Mudanças: tipo em `trackInterest`, `z.enum` e ramo em `src/app/api/interesse/route.ts`, relatório em `scripts/migrate.mjs`. Não há mudança de tabela (`product_events.type` é texto); conferir `/admin/interesse` e os relatórios que somam por tipo. Por quê: com 20 checkouts por semana, "0 a 30%" não diz **onde** consertar; isto diz.

### 5.17 Classes Tailwind sugeridas (ponto de partida, não código final)

| Peça | Classes |
| --- | --- |
| Rótulo | `mb-1.5 block text-[15px] font-semibold text-neutral-900` |
| Frase de apoio | `mb-1.5 text-sm text-neutral-600` |
| Campo (`.field`) | `block h-[52px] w-full rounded-none border border-neutral-500 bg-white px-3 text-[16px] text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-900 focus:ring-1 focus:ring-neutral-900 aria-[invalid=true]:border-red-700 aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-red-700` (o anel de 1 px simula a borda de 2 px sem mexer no tamanho) |
| Erro | `mt-2 flex items-start gap-2 text-[15px] leading-snug font-medium text-red-700` + ícone `h-[18px] w-[18px] shrink-0` |
| Aviso neutro (CEP, valores mudaram) | `flex gap-2 border border-neutral-300 bg-neutral-50 p-3 text-[15px] text-neutral-900` (CEP: `border-amber-300 bg-amber-50 text-amber-900`) |
| Link de texto | `inline-flex min-h-11 items-center text-[15px] underline underline-offset-4` |
| Botão principal | `font-wide flex h-14 w-full items-center justify-center bg-btn text-base font-bold tracking-[0.08em] text-btn-ink uppercase disabled:opacity-60` |
| Barra fixa | `fixed inset-x-0 bottom-0 z-40 border-t border-neutral-300 bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.08)] lg:hidden` |
| Botão da barra | `h-[52px] min-w-[118px] max-w-[150px] bg-btn px-3 text-[15px] leading-tight font-bold text-btn-ink` |
| Cartão do endereço | `min-h-[120px] border border-neutral-300 bg-neutral-50 p-3` |
| Linha do Pix | `border border-emerald-300 bg-emerald-50 p-3 text-emerald-900` |
| Linha do cartão | `border border-neutral-300 p-3` |
| Botão de tamanho (produto) | `h-12 min-w-12 border border-neutral-500 px-3 text-base font-medium` (escolhido: `border-black bg-black text-white`; erro: `border-2 border-red-700`) |
| Tarja do cupom aplicado | `flex min-h-12 items-center justify-between border border-emerald-300 bg-emerald-50 px-3 text-[15px] text-emerald-900` |

---

## 6. Estados e mensagens (textos exatos)

Regras de escrita: frases com até 15 palavras; "você"; começar o botão por verbo; dizer o que fazer e dar um exemplo quando ajudar; não culpar ("não parece certo", não "inválido"); data concreta; "Pix" com P maiúsculo; nunca só cor.

| Situação | Quando | Texto | Onde |
| --- | --- | --- | --- |
| E-mail vazio | ao tocar em pagar | "Digite seu e-mail." | abaixo do campo |
| E-mail sem @ | ao sair do campo | "Falta o @ no e-mail. Exemplo: maria@gmail.com" | idem |
| E-mail sem final | ao sair do campo | "Confira o final do e-mail, por exemplo .com ou .com.br." | idem |
| E-mail com erro comum | ao sair do campo | "Você quis dizer maria@gmail.com?" + botão "Corrigir" | idem (não bloqueia) |
| CEP incompleto | ao sair do campo | "O CEP tem 8 números." | idem |
| CEP buscando | 8º dígito | "Buscando o endereço…" | cartão do endereço |
| CEP demora | 3 s sem resposta | "Está demorando. Você já pode digitar o endereço abaixo." + "Digitar agora" | abaixo do CEP |
| CEP não achado ou fora do ar | sem resposta dos dois serviços | "Não encontramos o endereço deste CEP. Confira os números ou preencha o endereço abaixo." | aviso âmbar acima dos 4 campos |
| Frete calculando | com o CEP | "Calculando o prazo…" | cartão |
| Frete falhou | consulta com erro | "Não conseguimos calcular o prazo agora. O frete é grátis e a entrega leva de 10 a 15 dias úteis." + "Tentar de novo" | cartão |
| Número vazio | ao tocar em pagar | "Digite o número da casa ou marque “Sem número”." | abaixo do campo |
| Rua, bairro, cidade, UF (modo manual) | ao tocar em pagar | "Digite a rua." / "Digite o bairro." / "Digite a cidade." / "Escolha o estado." | abaixo do campo |
| Nome | ao sair do campo | "Digite nome e sobrenome." | idem |
| Celular | ao sair do campo | "Confira o celular: digite o DDD e o número. Exemplo: (11) 98765-4321." | idem |
| CPF vazio | ao tocar em pagar | "Digite o CPF." | idem |
| CPF errado | ao sair do campo | "O CPF não parece certo. Confira os 11 números." | idem |
| Cupom vazio | tocou em "Aplicar cupom" | "Digite o código do cupom." | abaixo do campo do cupom |
| Cupom recusado | resposta do servidor | a mensagem do servidor, em 15 px | idem |
| Cupom aplicado | sucesso | "Cupom PRIMEIRA10 aplicado · − R$ 11,99" + "Remover" | tarja verde |
| Cupom não soma | regra da fase vence | "Você já tem o Desconto progressivo (15% OFF). O cupom não soma: vale o maior desconto." | abaixo da tarja |
| Faltam dados | tocou em pagar | barra: "no Pix · faltam 4 dados"; foco no 1º campo com erro | barra e campo |
| Enviando | depois do toque | botão e barra "Abrindo…"; tela cheia "Abrindo o pagamento seguro…" e "Preparando o seu pedido. Não feche esta tela." | tela cheia |
| Enviando, demora | 8 s | "Está demorando um pouco mais. Aguarde só mais um instante." | tela cheia |
| InfinitePay recusou ou fora do ar | resposta com erro | "Não conseguimos abrir o pagamento agora. Seus dados estão salvos. Toque em “Ir para o pagamento” de novo ou fale com a gente:" + botão "Chamar no WhatsApp" | bloco logo acima do botão |
| Sem internet | exceção na rede | "Sem conexão agora. Seus dados continuam aqui: toque em “Ir para o pagamento” de novo quando a internet voltar." | idem |
| Valores mudaram | `refresh` do servidor | "Os valores do seu pedido mudaram (promoção ou preço). O novo total já está na tela: confira e toque em “Ir para o pagamento” de novo." | bloco azul/neutro (não vermelho) acima do botão |
| Estoque ou peça fora | resposta do servidor | a mensagem do servidor ("Só temos 2 unidade(s) …") + botão "Ajustar o pedido" (abre a gaveta) | bloco logo acima do botão |
| Pedido já aberto | pedido criado neste aparelho há menos de 48 h | "Você já começou o pedido #1007. Quer ver como ele está?" + "Ver pedido" | faixa no topo do checkout |
| Carrinho vazio | sem peças | "Seu carrinho está vazio." + "Ver produtos" + "Já fez um pedido? Acompanhe aqui." | página |
| Tamanho (produto) | tocou em Comprar sem tamanho | "Escolha o tamanho para continuar." | abaixo dos tamanhos |
| Peça removida (gaveta) | tocou em "Remover" | "Peça removida." + "Desfazer" | faixa de 6 s |

---

## 7. Quadro de textos (o que está escrito em cada tela)

| Tela | Elemento | Texto |
| --- | --- | --- |
| Checkout | cabeçalho | "‹ Voltar" · logo · "Compra segura" |
| | título | "Finalizar compra" / "São só 3 passos." |
| | resumo fechado | nome curto · "Off-White · P · 1 peça" · "R$ 107,91 no Pix" · "Detalhes" |
| | bloco 1 | "1. Contato e entrega" · "E-mail" · "CEP" · "Não sei meu CEP" · "✓ Frete grátis para todo o Brasil." · "Alterar" · "Número" · "Complemento (opcional)" · "Apto, bloco, casa…" · "Sem número" |
| | bloco 2 | "2. Quem recebe" · "Nome completo" · "Celular com DDD" · "Para avisar sobre a entrega." · "CPF" · "Para registrar o envio no seu nome." |
| | bloco 3 | "3. Pagamento" · "Seu pedido: …" · "Alterar" · "Produtos (1 peça)" · "Frete" · "Grátis" · "Tem cupom de desconto?" · "Aplicar cupom" · "Na InfinitePay, nossa parceira, você escolhe como pagar:" · "Pix" · "10% de desconto · aprovação na hora" · "Você economiza R$ 11,99" · "Cartão de crédito" · "em até 3x de R$ 39,97 sem juros" · "Ir para o pagamento" |
| | "O que acontece agora" | "1. Abre a tela segura da InfinitePay." · "2. Lá, toque em Pix: o valor cai para R$ 107,91." · "3. Depois de pagar, você volta para cá." |
| | confiança | "Troca de tamanho grátis em até 30 dias." · "Pode desistir em até 7 dias depois de receber." · "Dúvida? Chame no WhatsApp (seg. a sex., 10h às 16h)." |
| | legal | "Ao ir para o pagamento, você concorda com os termos de uso e com a política de trocas. Se sair antes de pagar, podemos mandar até 2 lembretes por e-mail (dá para parar quando quiser). Veja como usamos seus dados na política de privacidade." |
| | barra | "R$ 107,91" · "no Pix · faltam 4 dados" · "Ir para o pagamento" |
| Gaveta | rodapé | "Total no Pix" · "Você economiza R$ 11,99" · "No cartão: R$ 119,90 em 3x de R$ 39,97" · "Finalizar compra" · "Frete grátis · chega em 10 a 15 dias úteis" · "Continuar comprando" |
| Produto | preço | "R$ 107,91 no Pix" · "R$ 119,90 no cartão, em até 3x de R$ 39,97 sem juros" |
| | tamanho | "Tamanho" · "Qual é o meu tamanho?" · "Escolha o tamanho para continuar." |
| | prazo | "Chega entre 29/12 e 06/01" · "Feita para você, em 10 a 15 dias úteis. Frete grátis." |
| | confiança | "Troca de tamanho grátis em até 30 dias" · "Pagamento seguro: Pix ou cartão" · "Dúvida? Chama no WhatsApp" · "Ver parcelas do cartão" |
| | barra | "R$ 107,91 no Pix" · "Escolher tamanho" / "Comprar" |
| Pedido | pago | "Valeu, Maria!" · "Pagamento aprovado no Pix" · "R$ 107,91 · economizou R$ 11,99" · "Chega até 04/01" · "Enviamos a confirmação para maria@gmail.com" |
| | esperando | "Aguardando pagamento" · "Se você já pagou, espere alguns segundos: a confirmação aparece aqui sozinha." · "Pagar agora · R$ 107,91 no Pix" · "Pagou pelo app do banco? Pode levar até 1 minuto para o pagamento chegar." |

---

## 8. Leitura por quem tem 55 anos ou mais

**Quadro de metas** (aplica-se a produto, gaveta, checkout e pedido):

| Aspecto | Meta | Hoje | Como se mede |
| --- | --- | --- | --- |
| Tamanho do texto | corpo 16 px, apoio 15, ajuda 14; nada abaixo de 13 | 77 usos de 9 a 12 px em 8 arquivos | script que lista o `font-size` de todo nó de texto visível (V4) |
| Rótulos | 15 px, caixa mista | 11 px, caixa alta | V4 |
| Contraste | 4,5:1 no texto e 3:1 nas bordas de campo e botão | dica 2,5:1; bordas 1,5:1; erro sobre rosa 4,4:1 | axe-core + conta manual (V6) |
| Alvos | campos e botões 52 px; links 44 px | campo 46; vários links 14 a 28 px | V5 |
| Textos que se mexem | nenhum no checkout | faixa do topo troca de frase a cada 3,5 s | olhar |
| Erro | diz o que fazer, tem ícone e texto | "CPF inválido." 12 px vermelho | V11 |
| Palavras | simples; data concreta; "Pix"/"cartão" | "dias úteis" sozinho; "pix" minúsculo | V15 |
| Zoom e fonte do sistema | zoom liberado; fonte do Android em 150% sem cortar | zoom liberado | V18 |
| Revisão antes de pagar | conferência do pedido no bloco 3 | só o resumo, longe | olhar |
| Pessoa de verdade | 3 pessoas de 55+ chegam ao botão sozinhas em até 3 min | nunca testado | V17 |

**Lembrete de leitura:** texto alinhado à esquerda (nunca centralizado em mais de 1 linha); no máximo 3 linhas por bloco de texto; um assunto por linha.

---

## 9. Como cada item será conferido

Cada conferência tem número (V1 a V21). A coluna "Critério" é o número do critério de pronto em `PLANO-CHECKOUT.md` (1 rápido, 2 sem surpresa de preço, 3 preenchimento fácil, 4 nada escondido, 5 confiança, 6 pagamento completo, 7 medição, 8 resultado). Os scripts de `design/auditoria-jornada/scripts/` (`b-journey.js`, `b-kbd.js`, `b-perf.js`, `overflow3.js`) servem de base.

### 9.1 Conferências objetivas (Playwright e leitura de código; `operador-loja`)

| ID | O que se confere | Como | Passa se | Critério |
| --- | --- | --- | --- | --- |
| V1 | Campos visíveis | contar `input, select` visíveis em `/checkout` (SE e Pixel 7), antes e depois do CEP | no máximo 7; com CEP achado, 0 campos de rua, bairro, cidade e UF; no modo manual, 11 | 3 |
| V2 | Altura | em 375, 390 e 412 px: `top + scrollY` do botão grande e `scrollHeight` | botão a no máximo 1.700 px; página até 2.300 px (hoje ≈ 2.470 e 4.079) | 1, 3 |
| V3 | 1ª tela da SE | captura 375x555 sem rolar | aparecem o preço do Pix, o campo de e-mail, o campo de CEP e "Frete grátis" | 2, 3 |
| V4 | Tamanho do texto | listar `font-size` dos nós de texto visíveis no checkout, na gaveta aberta e na caixa de compra | 0 abaixo de 14 px, exceto o texto legal (13 px) | 3, 5 |
| V5 | Alvos de toque | caixa de todo `a, button, input, select, summary, [role=button]` visível | 0 abaixo de 44x44; campos e botões principais com 52 px de altura; links dentro de frase ficam isentos | 4 |
| V6 | Contraste | axe-core (`color-contrast`, `target-size`, `label`, `aria-*`) e conta das bordas e da dica | 0 violações sérias ou críticas; borda de campo 3:1; dica 4,5:1 | 3, 5 |
| V7 | Rolagem lateral | `scrollWidth <= innerWidth` em 320, 360, 375, 390, 412 e 430, em produto, gaveta e checkout | 0 ocorrências | 4 |
| V8 | Teclado | `b-kbd.js` com janela de 300 px; no aparelho, tocar em cada campo | campo 100% visível acima do teclado; barra escondida; sem zoom no iPhone; Concluir não envia | 3, 4 |
| V9 | Preço do Pix igual em todo lugar | ler o valor de "no Pix" em: resumo, barra, linha do Pix, texto do passo 2; comparar com `quoteCart`; repetir com 2 peças, com cupom e com `PROMO_NOW` nas 3 fases | mesmo valor em todos e igual ao do servidor; `npm run test:promo` continua passando | 2 |
| V10 | CEP | (a) normal; (b) resposta atrasada 4 s; (c) bloquear viacep.com.br e brasilapi.com.br | (a) cartão em menos de 1 s; (b) "Digitar agora" em 3 s; (c) 4 campos abertos em até 6 s e o frete continua | 3 |
| V11 | Erros | enviar vazio; e-mail sem @; CPF errado; celular curto | foco no 1º erro; textos iguais aos da seção 6; `aria-invalid`; contador da barra certo | 3, 4 |
| V12 | Cupom | recolhido ao abrir; abre; aplica; recusa; não soma | textos e estados da seção 6; total e Pix recalculam | 2 |
| V13 | Envio lento ou com falha | interceptar a ação do servidor com atraso de 3 s, de 10 s e com erro | tela cheia, aviso aos 8 s, erro acima do botão, dados mantidos, nenhum pedido a mais | 4, 6 |
| V14 | Promoção virou | em desenvolvimento, `PROMO_NOW=2026-12-14T23:59:30-03:00`, abrir o checkout e esperar a virada | aviso neutro com o novo total; sem erro vermelho; nenhum pedido criado com o valor velho | 2 |
| V15 | Textos | buscar nos arquivos alterados e conferir por captura | todos os textos das seções 6 e 7; 0 ocorrência das expressões e símbolos vetados pela marca, de "no pix" em minúsculo e de "inválido." sozinho | 5 |
| V19 | Velocidade e salto | `b-perf.js`, 4G lento, CPU 4x | LCP até 1,5 s; CLS até 0,05 (hoje 0,07) | 1, 4 |
| V20 | Medição por passo e pixel | build `[funil]`; Gerenciador de Eventos da Meta depois do deploy | cada passo conta 1 vez por sessão; `InitiateCheckout` e `AddPaymentInfo` continuam saindo do checkout com layout próprio | 7, 8 |
| V21 | Datas de entrega | teste da função de dias úteis | 14/12 +10 = 29/12; 14/12 +13 = 04/01; 14/12 +15 = 06/01; 21/12 +10 = 06/01; 21/12 +15 = 13/01; fuso de Brasília | 5 |

### 9.2 Conferências com pessoas

| ID | O que se confere | Como | Passa se | Critério | Quem |
| --- | --- | --- | --- | --- | --- |
| V16 | Compra de teste (15/12 e 18/12) | roteiro de `TESTE-DE-COMPRA.md` + as anotações de 9.3 | do produto ao botão de pagar em até 90 s; preço do Pix igual ao da InfinitePay depois de tocar em Pix; sem zoom; autopreenchimento anotado | 1, 2, 3, 6 | dono e gerente |
| V17 | Teste com 3 pessoas de 55+ | roteiro de 9.4 | cada uma chega ao botão sozinha em até 3 min; no máximo 1 dúvida sobre o CPF; nenhuma pergunta "quanto vou pagar?" | 1, 5 | dono |
| V18 | Aparelhos reais | iPhone (Safari e Instagram) e Android (Chrome, Instagram, Samsung Internet); fonte do sistema em 150% no Android | sem texto cortado ou sobreposto; teclado certo em cada campo; sem zoom | 3, 4 | dono |

### 9.3 O que o dono anota na InfinitePay (compra de teste de 15/12)

Isto decide os textos do passo 2 e a viabilidade do Modo 2. Só anotar o que aparece:
1. Qual é o **primeiro preço** que aparece (R$ 119,90 ou R$ 107,91)?
2. Abre **direto em Pix** ou numa tela de escolha (Pix, cartão)? Depois de tocar em Pix, o preço muda para quanto?
3. Pede **cadastro, código por SMS ou e-mail, ou CPF**? Em que momento?
4. Se usar o botão **voltar** do celular, onde cai (checkout, pedido, página em branco)? Os dados continuam preenchidos?
5. Depois de pagar, **volta sozinho** para a loja? Em quantos segundos?
6. (Na compra de 18/12, com `CHECKOUT_PAYMENT_MODE=2` ligado) Com o link só de Pix, abre direto no código ou no QR Code, sem pedir cadastro? O valor é o do Pix?

Pergunta a acrescentar à mensagem para o suporte da InfinitePay (além das do plano): "Se eu criar o link só com Pix e o valor já com o desconto dentro, a tela abre direto no QR Code e no copia e cola, sem pedir cadastro?"

### 9.4 Teste com 3 pessoas de 55 anos ou mais (e 1 ou 2 de 30 a 45 para comparar)

- **Quem:** pessoas que não conhecem a loja. **Tarefa:** "Compre a camiseta E02, tamanho M, e me diga quando chegar ao pagamento." Sem ajuda.
- **Pare antes de tocar em "Ir para o pagamento"** (pedido de teste só nas duas compras combinadas, feitas pelo dono).
- **Anotar:** tempo; pausas de mais de 5 segundos (onde); perguntas ("o que é isso?", "por que pedem CPF?"); erros; se tocaram em algo que levou para fora.
- **Pergunta final:** "Quanto você acha que vai pagar e quando acha que chega?" Resposta esperada: "R$ 107,91 no Pix, entre 29/12 e 06/01".

---

## 10. Pacotes de implementação

Ordem por impacto. Esforço: P = menos de meio dia, M = de meio dia a um dia, G = mais de um dia. Os pacotes UX-1 e UX-2 mexem no mesmo arquivo (`checkout-form.tsx`): fazer em sequência, não em paralelo, e só depois do deploy conferido do Pacote 1 (commit `aacf4d8`). Cada pacote é um commit único, com conferência ao vivo e volta atrás possível (`git revert`), como o plano manda.

### UX-1: Formulário curto, claro e sem erro (16/12)

**Esforço M. Risco baixo a médio.** Ataca P01, P03, P04 (campos), P05, P06, P16.
- Ordem nova e 3 blocos numerados, "São só 3 passos." (5.3, 5.5, 5.6).
- Padrão de campo 55+ (5.0 e 5.1): `.field` e `.label` em `globals.css`, erro com ícone, ✓, validação ao sair do campo.
- Cartão do endereço e estados do CEP, busca nos dois serviços ao mesmo tempo, "Alterar" (5.5).
- Frete e data no cartão, com a função de dias úteis (5.5 e 5.12) em arquivo próprio e testável.
- "Sem número", complemento ao lado do número, sugestão de correção do e-mail.
- Frases do celular e do CPF; CPF com "Concluir"; validação do CPF no navegador.
- "Pix" com P maiúsculo nas telas tocadas.

Arquivos prováveis: `checkout-form.tsx`, `globals.css`, `src/lib/format.ts` ou novo `src/lib/dates.ts`. **Conferência:** V1, V3, V4, V5, V6, V7, V8, V10, V11, V15, V21.
**Riscos:** `FIELD_ORDER` e `onFormKeyDown` mudam com a ordem; campos escondidos não recebem o autopreenchimento (por isso só os 4 do endereço se escondem, e só com o CEP resolvido); erro do servidor em campo escondido precisa abrir o modo manual (regra 3 em 5.5).
**Se faltar tempo, cortar:** sugestão de correção do e-mail e "Alterar" detalhado. **Não cortar:** ordem, cartão do endereço, padrão de campo, frases de CPF e celular.

### UX-2: Pagamento, barra, confiança e cabeçalho enxuto (16 e 17/12)

**Esforço M a G (G se o layout próprio do checkout e o Modo 2 entrarem). Risco médio.** Ataca P02, P07, P08, P10, P11, P15.
- Resumo fechado no topo, conferência e linhas no bloco 3, sem lista repetida (5.4, 5.7).
- Cupom recolhido (5.7 e decisão (e)).
- Bloco de pagamento no Modo 1, "O que acontece agora", botão, confiança em 3 linhas, texto legal com os lembretes (5.7).
- Barra fixa nova de ≈ 76 px com "faltam N dados" (5.8).
- Envio: tela cheia, aviso aos 8 s; erro geral acima do botão; "valores mudaram"; sem internet (seção 6).
- **Cabeçalho e rodapé próprios do checkout** (5.2, 5.10). Separável: se faltar tempo, plano B de 5.2.
- Medição por passo e linha nova no `[funil]` (5.16).
- **Modo 2** (links separados): escrito e **desligado** (`CHECKOUT_PAYMENT_MODE`, padrão `1`), com o ajuste da conferência em `fulfillment.ts` e o método gravado no pedido. O dono liga na compra de 18/12; se não passar, volta para `1` sem novo deploy. O gerente decide se o caminho do dinheiro pode mudar nesta janela; se não, vai para depois do congelamento.

Arquivos prováveis: `checkout-form.tsx`, `trust-seals.tsx`, `promo-bar.tsx` (`BundleProgress compact`), layout novo do checkout, `tracking.tsx`, `src/app/api/interesse/route.ts`, `scripts/migrate.mjs`. **Conferência:** V2, V9, V12, V13, V14, V16, V19, V20.
**Riscos:** layout próprio sem `TrackingScripts`, `PromoProvider` ou `CartDrawer` (o pixel some ou os preços ficam errados); duplicar a conta de preço (usar só `quoteCart` e `pixTotal`); texto do passo 2 deixa de ser verdade se a InfinitePay mudar (refazer a conferência de 9.3 a cada mudança dela).
**Se faltar tempo, cortar:** o layout próprio (usar o plano B) e a medição por passo. **Não cortar:** pagamento, "O que acontece agora", barra, cupom recolhido, confiança.

### UX-3: Produto, gaveta e volta do pagamento (17/12)

**Esforço M. Risco baixo.** Ataca P09, P12, P13, P14 e o fim de P04.
- Caixa de compra (5.12): tamanhos e link de medidas, barra "Escolher tamanho", prazo com data e aviso de Natal (se o dono aprovar), confiança em 3 linhas, textos de 15 px, cor única sem bolinha, "Ver parcelas do cartão".
- Gaveta (5.11): rodapé de ≈ 236 px com o Pix primeiro, nome em 2 linhas, desfazer, botão com giro, 1 sugestão na SE.
- Pop-up do clube fora do produto e "Ajuda" fora do produto e do checkout (5.13).
- Volta do pagamento (5.14): faixa "Você já começou o pedido" (versão simples), textos das duas páginas do pedido, carrinho vazio com saída.

Arquivos prováveis: `product-view.tsx`, `cart-drawer.tsx`, `club-popup.tsx`, `help-button.tsx`, `pedido/[token]/page.tsx`, `checkout-form.tsx` (só a faixa). **Conferência:** V4, V5, V6, V7, V15, V16, V18, V21.
**Riscos:** data de entrega vira promessa (por isso "previsão", teto e teste V21); a página do produto fica em cache (calcular no navegador); mexer na barra do produto muda o que o anúncio mostra ao cair ali (testar na compra de 18/12).
**Mínimo viável se faltar tempo** (cada um é P): pop-up fora do produto; barra "Escolher tamanho"; prazo com data; rodapé da gaveta com o Pix primeiro.

### Fica para depois, ou depende de decisão ou de terceiros

1. **Modo 2** (links separados Pix e cartão), se não entrar no UX-2. Pacote 3 do plano.
2. Cupom que se aplica sozinho (clube, `VOLTA10`) e e-mail do pop-up já preenchido no checkout.
3. Busca de endereço por rua e cidade, para quem não sabe o CEP.
4. Faixa "pedido aberto" com consulta do estado (esconde se já pagou).
5. "Último passo alcançado" gravado em cada lead de checkout (diz onde cada pessoa com e-mail parou).
6. Duas etapas, **só se** os dados de 5.16 mandarem.
7. Não guardar o CPF no aparelho (`loja-checkout`): privacidade contra conveniência em celular compartilhado. Decisão do dono.

### Calendário sobre o plano

| Dia | O que entra |
| --- | --- |
| 15/12 | Compra de teste nº 1 (dono), com o roteiro e as anotações de 9.3; 1ª rodada do teste com pessoas **na versão de hoje**, para ter base de comparação |
| 16/12 | UX-1 de manhã; UX-2 à tarde |
| 17/12 | fim do UX-2; UX-3; conferências V1 a V15 e V19 a V21; 2ª rodada do teste com pessoas na versão nova |
| 18/12 | Compra de teste nº 2 com a versão final; V16, V17, V18 |
| 19 e 20/12 | congelado |

---

## 11. Riscos, dúvidas e o que precisa de decisão do dono

### Decisões do dono

| # | Decisão | Minha recomendação | Por quê |
| --- | --- | --- | --- |
| D1 | Texto do CPF | "Para registrar o envio no seu nome." Só usar "nota fiscal" se a loja emite nota | não prometer o que não existe |
| D2 | Natal | mostrar datas de entrega (produto, carrinho, checkout) e a linha "Pedido de hoje não chega antes do Natal."; alinhar os anúncios de 21/12 para não prometerem presente de Natal | pedido de 21/12 chega entre 06/01 e 13/01; quem descobre isso depois cancela ou pede estorno |
| D3 | Rodapé | trocar CPF, endereço e Gmail pessoais pelo CNPJ do MEI, endereço e e-mail da marca. **Não só apagar:** o Decreto 7.962/2013 (art. 2º) pede nome empresarial, CNPJ ou CPF e endereço em local de destaque. Conferir com o contador | confiança e obrigação legal |
| D4 | Política de troca | confirmar: "1ª troca de tamanho grátis em 30 dias" e "desistir em 7 dias depois de receber" (é o que a política da loja diz hoje) | as frases da caixa de confiança citam isso |
| D5 | Teste com pessoas | achar 3 pessoas de 55+ e 1 ou 2 de 30 a 45 para o teste de 9.4 (sem pagar) | única evidência real de leitura para esse público |
| D6 | InfinitePay e Modo 2 | acrescentar a pergunta do link só de Pix (9.3) à mensagem ao suporte e decidir se o Modo 2 pode ser testado em 18/12 | um link só de Pix com o valor já descontado é a forma de a pessoa ver o mesmo número aqui e lá |
| D7 | CPF guardado no aparelho | decidir se o CPF continua gravado em `loja-checkout` | celular compartilhado em família |

### Riscos

| # | Risco | Como reduzir |
| --- | --- | --- |
| R1 | Layout próprio do checkout sem pixel, preços ou gaveta | checar `InitiateCheckout` e `AddPaymentInfo` na Meta no mesmo dia do deploy (V20); plano B de 5.2 |
| R2 | Data de entrega vira promessa; feriados; fuso; cache | "previsão", usar o teto, calcular no navegador, teste V21 |
| R3 | Esconder campos de endereço (CEP sem rua ou bairro; autopreenchimento; erro do servidor em campo escondido) | regras 1 a 3 de 5.5; V10 e V11 |
| R4 | Modo 2 altera a conferência do valor pago (`fulfillment.ts`) | desligado por padrão; liga só depois de validado com compra real |
| R5 | Frases de troca e arrependimento diferentes da política | D4 antes do deploy |
| R6 | O ganho do Pacote 1 e o meu se misturam na medição | marcar a data de cada deploy no `[funil]`; comparar por semana |
| R7 | Avaliações "4,7 · 32 avaliações da loja" são depoimentos de antes do site, sem selo de compra verificada | manter o rótulo "da loja" (nunca "do produto") e conferir que as pessoas são reais e autorizaram |
| R8 | Lembretes por e-mail: o e-mail é gravado ao sair do campo | texto legal de 5.7 e política de privacidade (já tem a seção) |
| R9 | Conflito de arquivo com o Pacote 1 | começar só depois do deploy conferido |
| R10 | O baixo número de pessoas por semana (≈ 20 checkouts) não prova nada sozinho | usar V17 (pessoas reais) e a medição por passo para decidir |

### O que eu não sei

- Como é a tela da InfinitePay hoje (preço de entrada, cadastro, código, volta). Só a compra de teste mostra.
- Como o teclado e o zoom se comportam em aparelho real e no navegador do Instagram (as capturas são de navegador emulado).
- Se o gargalo é o **formulário** ou a **confiança e o prazo** de uma marca nova (a amostra é de 7 checkouts). O desenho ataca as duas coisas de propósito; V17 e a medição por passo dizem qual pesa mais.
- Se o público que paga é de 55+: hoje o público que põe no carrinho é de homens de 25 a 54 anos (`CRESCIMENTO.md`). O pedido do dono é "qualquer idade", e o padrão 55+ também melhora a leitura para quem está com sol na tela.

---

## 12. Referências aplicadas

- **Baymard Institute (checkout):** poucos campos; endereço ligado ao CEP; frete e total cedo; compra sem conta; erro específico ao lado do campo; autopreenchimento; cupom recolhido; checkout sem navegação que leva para fora; reforço de confiança no ponto de pagar.
- **Heurísticas de Nielsen** (1 visibilidade do estado, 2 linguagem do usuário, 3 controle e liberdade, 4 consistência, 5 prevenção de erro, 6 reconhecimento, 7 flexibilidade, 8 design minimalista, 9 ajuda a recuperar de erro): citadas por problema na seção 2.
- **WCAG 2.2 AA:** 1.3.5 finalidade do campo; 1.4.3 contraste do texto; 1.4.4 redimensionar texto; 1.4.10 reflow; 1.4.11 contraste de componentes (borda do campo a 3:1); 2.4.7 foco visível; 2.4.11 foco não encoberto (barra e cabeçalho fixos); 2.5.8 tamanho do alvo; 3.3.1 identificação de erro; 3.3.2 rótulos; 3.3.3 sugestão de correção; 3.3.4 prevenção de erro em transação financeira (conferir antes de pagar); 3.3.7 entrada redundante (nada é pedido duas vezes na nossa tela).
- **Projeto:** botões e campos de 48 px ou mais (aqui 52 px), letra de 16 px nos campos, 14 a 16 px no apoio.
- **Legislação citada, sem parecer jurídico:** Código de Defesa do Consumidor art. 49 (arrependimento em 7 dias); Decreto 7.962/2013 art. 2º (identificação do fornecedor no site); LGPD, Lei 13.709/2018 (finalidade e transparência). Confirmar com o contador ou advogado antes de publicar o rodapé e a política.
- **Dados do projeto:** `auditoria-jornada-14-12.md` (capturas e medidas), `PLANO-CHECKOUT.md` (critérios), `CRESCIMENTO.md` (público e funil), `src/lib/promo.ts` (fases e Pix), `src/lib/infinitepay.ts` e `actions.ts` (link de pagamento).
