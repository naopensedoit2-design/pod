# Plano: checkout redondo (fácil, prático e persuasivo no celular)

Criado em 14/12/2026, a pedido do dono, e **aprovado por ele no mesmo dia**. **Prazo: pronto e testado até sexta 18/12**, antes da nova rodada de anúncios (semana de 21/12).

## Por que isso vem antes de qualquer anúncio novo

Desde 05/12, 7 pessoas abriram o checkout e nenhuma tocou em "pagar". Cada pessoa com carrinho custou cerca de R$ 15 em anúncio. Se o checkout continuar assim, mais verba só traz mais gente que desiste no mesmo lugar.

**Atualização 15/12:** o dono pediu o mínimo de atrito, para qualquer pessoa conseguir comprar. O Pacote 2 virou **checkout em 3 etapas** (Seus dados → Entrega → Pagamento), pronto no ramo `claude/fervent-edison-zt0z19` e **ainda não publicado** (detalhes em `STATUS.md`, 15/12). A pedido do dono, a etapa 3 foi juntada à Entrega: o botão do endereço já é "Ir para o pagamento" e leva direto à InfinitePay (2 etapas). Prints em `design/checkout-3-etapas/`. Depois da aprovação: publicar, rodar `npm run smoke:checkout` no ar e fazer a compra de teste no iPhone.

## Plano enxuto (decisão de 14/12, depois da compra de teste do dono)

**Status (14/12, madrugada): E1 e E2 no ar** (commits `18ec915` e `dacef5c`), conferidos ao vivo pelo `operador-loja` e pelo gerente: prazo sem "cerca de", sem "produção" nas páginas públicas, teste de fumaça (`npm run smoke:checkout`) passando em produção. Faltam as edições do dono nas Configurações (prazo de 0 até 12) e nos Termos e na Privacidade. **Lote E3 também no ar** (`82564ce`, `341f18c`, `9e37f42`): botão "Finalizar pagamento" para pedido sem link ou com link vencido, "último passo" do checkout no `[funil]` e painel "Crescimento" em `/admin/crescimento`.

O dono fez a compra de teste nº 1 no iPhone: a experiência foi tranquila, a InfinitePay ofereceu Apple Pay, e ele comparou com os checkouts da Nike e da Gymshark e achou o nosso bom. Direção dele: **só evitar erros na hora da compra.** O Pacote 1 já tirou os atritos medidos. O desenho completo do especialista (`UX-CHECKOUT.md`, pacotes UX-1, UX-2 e UX-3) fica **guardado**: só se reabre se, com 20 ou mais checkouts abertos, menos de 30% chegarem a pagar.

**Pacote Enxuto (E1): sem erro e sem a palavra "produção"**
1. **Prazo "até 12 dias úteis"** (decisão do dono) no produto, no checkout e na página do pedido. O número vem das Configurações (hoje 13, fixo; não é dado real por região). Ajustar a frase para "chega em até 12 dias úteis". Acompanhar as primeiras entregas: se alguma passar de 12, subir o número.
2. **Tirar "produção/produzida" dos textos para clientes:** no checkout ("Produção + entrega" vira "Entrega: até 12 dias úteis"), na página do pedido ("Em produção" vira "Em preparo"), no e-mail ("Produzida" vira "Em preparo"), nos Termos de uso ("pagamento, produção, entrega" vira "pagamento, preparo, entrega") e na Política de Privacidade ("a empresa de produção" vira "o parceiro que prepara e envia o pedido"; continua dizendo a verdade sobre o compartilhamento de dados). As duas páginas se editam no painel.
3. **Robustez:** acesso seguro ao armazenamento do navegador (hoje, se o navegador recusar, a loja inteira falha); mensagens claras quando algo falha no envio (sem internet, demora, valores mudaram, falha ao criar o link de pagamento) com botão "Tentar de novo"; o erro leva ao campo certo.
4. **CPF indolor:** frase "Para registrar o envio no seu nome.", tecla "Concluir" (não envia o pedido) e CPF não guardado no aparelho.
5. **Teste de fumaça do checkout, só leitura:** um script que abre produto, escolhe tamanho, compra, vai ao carrinho e ao checkout, digita um CEP público e confere que o botão de pagar existe, **sem pagar**. Roda depois de cada publicação para pegar erro antes do cliente.

**Lote E2 (aprovado pelo dono em 14/12): e-mail imediato "Finalize seu pedido".** Hoje só existe o lembrete de pedido não pago de 1 a 48 horas depois. Passa a sair um e-mail na hora em que o pedido é criado e ainda não pago: assunto "{Nome}, falta só o pagamento do seu pedido #{n}", resumo, botão "Finalizar pagamento", três garantias (frete grátis, até 12 dias úteis, troca de tamanho grátis em 30 dias), "Já pagou? Pode ignorar" e o WhatsApp. Sem urgência falsa. Uma só vez por pedido, e uma falha no e-mail nunca impede o pedido.

**Fila da noite 2 (depois do E1 e do E2, em ordem):** (a) "último passo alcançado" em cada checkout, para saber em que campo cada pessoa para; (b) painel "Crescimento" no admin (funil por origem, pedidos, receita, ticket, cupons), para o dono ver os números no celular; (c) dica de Apple Pay no iPhone perto do botão, só onde o aparelho aceita; (d) texto de agradecimento do e-mail "Chegou!" convidando a mandar uma foto vestindo (precisa do ok do dono).

**Pendências que dependem do dono:** compra de teste **paga** (para provar pagamento, aviso da InfinitePay, e-mail de confirmação e pedido na YouDraw); chave Pix que aparece na InfinitePay (hoje é o e-mail pessoal antigo); MEI.

**Resultado da compra de teste nº 1 (14/12, 01:05 e 01:12 de Brasília):** os pedidos #1006 e #1007 foram criados e levaram à InfinitePay, mas ficaram "Aguardando pagamento": **ninguém pagou**. Por isso não houve e-mail: hoje **não existe e-mail na criação do pedido**; o "pedido confirmado" só sai depois do pagamento, e o lembrete de pedido não pago sai de 1 a 48 horas depois. A origem "teste" foi gravada (a medição de origem funciona). Os dois pedidos de teste ficam fora das contas de conversão.

## O que significa "redondo" (critérios de pronto)

O checkout só está pronto quando os 8 itens passam. Cada um se mede, não é opinião.

| # | Critério | Como se confere | Quem |
| --- | --- | --- | --- |
| 1 | **Rápido:** do produto ao botão de pagar em menos de 90 segundos no celular | cronômetro na compra de teste | dono |
| 2 | **Sem surpresa de preço:** o preço do Pix aparece em todas as telas do checkout e bate com o valor cobrado | conferir na compra de teste | dono + gerente |
| 3 | **Preenchimento fácil:** sem zoom no iPhone; o autopreenchimento do celular preenche nome, e-mail, celular e endereço; teclado certo em cada campo | compra de teste + auditoria | dono + `operador-loja` |
| 4 | **Nada escondido e legível para qualquer idade:** letra de pelo menos 16 px, botões de pelo menos 48 px, contraste que passa no padrão de acessibilidade (WCAG AA); barra fixa e teclado não tapam campos; o erro leva ao campo errado; sem rolagem lateral de 360 a 430 px | auditoria nos 3 tamanhos de tela | `operador-loja` + `especialista-ux` |
| 5 | **Confiança:** selos, prazo exato, troca grátis e WhatsApp perto do botão; rodapé sem dados pessoais | revisão das capturas | gerente; dono (MEI e e-mail da marca) |
| 6 | **Pagamento completo:** pedido criado → pago → confirmação na tela → e-mail → pedido no painel → pedido na YouDraw → rastreio, no iPhone, no Android e no navegador do Instagram | duas compras reais de teste (15/12 e 18/12) | dono + gerente |
| 7 | **Medição certa:** carrinho, checkout, pagar e compra contados uma vez só, com a origem preservada | relatório [funil] do build | `operador-loja` |
| 8 | **Resultado:** com 20 ou mais checkouts abertos, pelo menos 30% chegam a pagar (hoje 0 de 7) | relatório [funil] | gerente |

## Fases e datas

| Fase | Quando | O que acontece |
| --- | --- | --- |
| 1. Pacote 1 | 14 a 15/12 | 11 consertos pequenos (medição e checkout no celular) publicados num deploy só, com conferência ao vivo. **Aprovado pelo dono.** |
| 2. Especificação de UX | **feita em 14/12** | o `especialista-ux` entregou `UX-CHECKOUT.md` (1.253 linhas): fluxo, 20 wireframes, textos, medidas, 21 conferências e 3 pacotes (UX-1, UX-2 e UX-3) |
| 3. Compra de teste nº 1 | 15/12 | o dono faz uma compra real de teste (`TESTE-DE-COMPRA.md`); o gerente confere todo o caminho por trás |
| 4. Pacote 2: checkout enxuto | 16 a 17/12 | o `operador-loja` implementa o desenho do especialista, em pacotes pequenos, cada um testado antes de publicar |
| 5. Compra de teste nº 2 | 18/12 | a versão final, mais a auditoria final nos 3 tamanhos de tela. Resultado: "pronto" ou "não pronto" para cada critério |
| 6. Congelar | 19 e 20/12 | nenhuma mudança no checkout; só conferir medição, e-mails de carrinho abandonado e entrega dos anúncios |
| 7. Liberar a verba | 21/12 | a nova rodada de anúncios só entra se os critérios 1 a 7 passaram |

## Pacote 2: checkout enxuto (decisões do gerente, a refinar pelo especialista de UX)

1. **Pix sempre à vista.** A barra fixa e o topo do pagamento mostram "R$ 107,91 no Pix" (hoje o preço do Pix só aparece perto do botão). *Por quê:* a pessoa precisa saber quanto vai pagar antes de decidir.
2. **Ordem dos campos pensada para o celular:** e-mail → CEP (já preenche o endereço e mostra frete grátis e prazo) → nome → número → celular → CPF por último. *Por quê:* as boas notícias (frete grátis, prazo) aparecem cedo, e o campo que mais pesa fica no fim, quando a pessoa já se comprometeu.
3. **Uma frase de explicação ao lado do CPF e do celular:** "para a nota fiscal e a entrega" e "só para avisar da entrega". *Por quê:* pedir um dado sem dizer para quê gera desconfiança.
4. **Caixa de confiança colada no botão:** prazo exato, troca grátis, compra segura e botão de WhatsApp. *Por quê:* é no momento de pagar que a dúvida aparece.
5. **Botão claro:** "Pagar com Pix · R$ 107,91" em vez de um texto genérico.
6. **Pop-up do clube fora da página do produto:** passa a abrir na lista de produtos e na hora de sair. *Por quê:* hoje ele tapa o botão Comprar na primeira visita. O e-mail continua sendo captado, em outro momento.

## Decisões fechadas

- **CPF fica no checkout.** O dono confirmou em 14/12: é o padrão em qualquer compra no Brasil, e a YouDraw o exige para criar o pedido de produção. O trabalho é deixá-lo indolor (uma frase de explicação, teclado numérico, máscara).
- **Decisões do gerente sobre a especificação de UX** (`UX-CHECKOUT.md`, 14/12), todas conferidas:
  - Ordem dos campos: e-mail, CEP, endereço automático, número, complemento, nome, celular, CPF (o nome no meio do endereço quebrava o salto do cursor para o Número).
  - Frase do CPF: "Para registrar o envio no seu nome." Sem "nota fiscal", porque a loja não emite nota hoje e prometer o que não existe é informação enganosa.
  - Tecla do CPF vira "Concluir" (fecha o teclado, não envia o pedido). O CPF deixa de ser guardado no aparelho (privacidade).
  - Frases de confiança só como a política de trocas (conferida na página ao vivo): "Troca de tamanho grátis em até 30 dias" e "Pode desistir em até 7 dias depois de receber".
  - Botão: "Ir para o pagamento", com o preço do Pix colado em cima (enquanto o link da InfinitePay for um só). "Pagar com Pix" só se a InfinitePay abrir já em Pix.
  - Checkout com cabeçalho e rodapé próprios, sem faixa de promoção, menu, busca nem carrinho (menos saídas num funil onde 7 abriram e 0 pagaram). Plano B se der problema com o pixel ou os preços.
  - Entrega: mostrar "previsão" com data, usando o teto de 15 dias úteis. A frase sobre o Natal depende do dono (pergunta feita em 14/12).
  - Modo 2 (links separados de Pix e cartão): escrito e desligado (`CHECKOUT_PAYMENT_MODE`). Só se decide testar depois da compra de teste nº 1, que mostra a tela real da InfinitePay.
  - Rodapé: não é só apagar. O Decreto 7.962/2013 (art. 2º) exige nome empresarial, CPF ou CNPJ e endereço físico e eletrônico em local de destaque. Com o MEI, o CPF vira CNPJ e o endereço continua. Conferir com o contador.
- **Pix e cartão em links separados**, para o cliente ver o preço certo já na InfinitePay. Hoje o link abre com o preço cheio e o desconto do Pix só aparece depois de tocar em Pix. A auditoria diz que a documentação da InfinitePay talvez permita; uma investigação anterior concluiu que não. O `operador-loja` relê a documentação (sem criar nenhum link nem cobrança). Se não der, o preço do Pix já fica visível na nossa tela (item 1 do Pacote 2).

Mensagem pronta para o dono mandar ao suporte da InfinitePay:

> "Uso o Checkout Integrado por API. 1) É possível abrir o link já na aba Pix, ou limitar o link ao Pix? 2) Dá para mostrar o preço do Pix antes de o cliente escolher o método? 3) Como evitar o cadastro e o código de verificação quando já mando nome, e-mail e telefone? 4) Na tela de pagamento aparece a chave Pix da minha conta (um e-mail pessoal antigo). Como trocar por um e-mail da empresa ou mostrar o nome da marca?"

## Limites (o gerente executa sem pedir de novo, exceto nestes casos)

Peço antes de fazer: mudar preço, desconto ou texto de promoção; qualquer gasto (anúncio ou créditos); mandar e-mail ou mensagem a clientes; criar ou apagar produto; mexer no DNS do domínio.

Nunca: criar pedido ou cobrança. Compras de teste são sempre feitas pelo dono.

Cada pacote é um único commit na `main`, com conferência ao vivo logo depois e volta atrás (`git revert`) se algo quebrar.

## O que o dono faz

1. Compras de teste (15/12 e 18/12), uns 10 minutos cada, seguindo `TESTE-DE-COMPRA.md`.
2. Mandar a mensagem acima à InfinitePay.
3. E-mail da marca no Resend (`EMAIL-DA-MARCA.md`) e abrir o MEI, para tirar CPF, endereço e Gmail pessoais do rodapé.
4. Pedir foto e avaliação aos 2 compradores. O pedido #1004 foi entregue em 13/12: é a hora.
