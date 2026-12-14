# Plano: checkout redondo (fácil, prático e persuasivo no celular)

Criado em 14/12/2026, a pedido do dono. **Prazo: pronto e testado até sexta 18/12**, antes da nova rodada de anúncios (semana de 21/12).

## Por que isso vem antes de qualquer anúncio novo

Desde 05/12, 7 pessoas abriram o checkout e nenhuma tocou em "pagar". Cada pessoa com carrinho custou cerca de R$ 15 em anúncio. Se o checkout continuar assim, mais verba só traz mais gente que desiste no mesmo lugar.

## O que significa "redondo" (critérios de pronto)

O checkout só está pronto quando os 8 itens passam. Cada um se mede, não é opinião.

| # | Critério | Como se confere | Quem |
| --- | --- | --- | --- |
| 1 | **Rápido:** do produto ao botão de pagar em menos de 90 segundos no celular | cronômetro na compra de teste | dono |
| 2 | **Sem surpresa de preço:** o preço do Pix aparece em todas as telas do checkout e bate com o valor cobrado | conferir na compra de teste | dono + gerente |
| 3 | **Preenchimento fácil:** sem zoom no iPhone; o autopreenchimento do celular preenche nome, e-mail, celular e endereço; teclado certo em cada campo | compra de teste + auditoria | dono + `operador-loja` |
| 4 | **Nada escondido:** barra fixa e teclado não tapam campos; o erro leva ao campo errado; sem rolagem lateral de 360 a 430 px | auditoria nos 3 tamanhos de tela | `operador-loja` |
| 5 | **Confiança:** selos, prazo exato, troca grátis e WhatsApp perto do botão; rodapé sem dados pessoais | revisão das capturas | gerente; dono (MEI e e-mail da marca) |
| 6 | **Pagamento completo:** pedido criado → pago → confirmação na tela → e-mail → pedido no painel → pedido na YouDraw → rastreio, no iPhone, no Android e no navegador do Instagram | duas compras reais de teste (15/12 e 18/12) | dono + gerente |
| 7 | **Medição certa:** carrinho, checkout, pagar e compra contados uma vez só, com a origem preservada | relatório [funil] do build | `operador-loja` |
| 8 | **Resultado:** com 20 ou mais checkouts abertos, pelo menos 30% chegam a pagar (hoje 0 de 7) | relatório [funil] | gerente |

## Fases e datas

| Fase | Quando | O que acontece |
| --- | --- | --- |
| 1. Pacote 1 | 14 a 15/12 | 11 consertos pequenos (medição e checkout no celular) publicados num deploy só, com conferência ao vivo. **Aprovado pelo dono em 14/12.** |
| 2. Compra de teste nº 1 | 15/12 | o dono faz uma compra real de teste (`TESTE-DE-COMPRA.md`); o gerente confere todo o caminho por trás |
| 3. Pacote 2: checkout enxuto | 16 a 17/12 | mudanças de aparência e ordem (abaixo), testadas antes de publicar |
| 4. Compra de teste nº 2 | 18/12 | a versão final, mais a auditoria final nos 3 tamanhos de tela. Resultado: "pronto" ou "não pronto" para cada critério |
| 5. Congelar | 19 e 20/12 | nenhuma mudança no checkout; só conferir medição, e-mails de carrinho abandonado e entrega dos anúncios |
| 6. Liberar a verba | 21/12 | a nova rodada de anúncios só entra se os critérios 1 a 7 passaram |

## Pacote 2: checkout enxuto (decisões do gerente)

Eu decido e executo estes itens, dentro das regras da seção "Limites".

1. **Pix sempre à vista.** A barra fixa e o topo do pagamento mostram "R$ 107,91 no Pix" (hoje o preço do Pix só aparece perto do botão). *Por quê:* a pessoa precisa saber quanto vai pagar antes de decidir.
2. **Ordem dos campos pensada para o celular:** e-mail → CEP (já preenche o endereço e mostra frete grátis e prazo) → nome → número → celular → CPF por último. *Por quê:* as boas notícias (frete grátis, prazo) aparecem cedo, e o campo que mais pesa fica no fim, quando a pessoa já se comprometeu.
3. **Uma frase de explicação ao lado do CPF e do celular:** "para a nota fiscal e a entrega" e "só para avisar da entrega". *Por quê:* pedir um dado sem dizer para quê gera desconfiança.
4. **Caixa de confiança colada no botão:** prazo exato, troca grátis, compra segura e botão de WhatsApp. *Por quê:* é no momento de pagar que a dúvida aparece.
5. **Botão claro:** "Pagar com Pix · R$ 107,91" em vez de um texto genérico.
6. **Pop-up do clube fora da página do produto:** passa a abrir na lista de produtos e na hora de sair. *Por quê:* hoje ele tapa o botão Comprar na primeira visita. O e-mail continua sendo captado, em outro momento.

## Pacote 3: depende de terceiros (só entra se eles responderem a tempo)

- **CPF só depois do pagamento.** *Minha decisão:* **manter o CPF no checkout nesta rodada.** A YouDraw exige o CPF para criar o pedido de produção. Pagar sem informar o CPF deixaria o pedido parado esperando o cliente voltar, e isso é um risco maior que o ganho antes de termos os números do Pacote 1. Se a YouDraw responder que aceita receber o CPF depois, eu implemento com avisos automáticos por e-mail e entra no Pacote 3.
- **Pix e cartão em links separados**, para o cliente ver o preço certo já na InfinitePay. Hoje o link abre com o preço cheio e o desconto do Pix só aparece depois de tocar em Pix. A auditoria diz que a documentação da InfinitePay talvez permita; uma investigação anterior concluiu que não. Eu releio a documentação (sem criar nenhum link nem cobrança) e conto o resultado. Se não der, o preço do Pix já fica visível na nossa tela (item 1 do Pacote 2).

Mensagens prontas para o dono mandar:

> **Para o suporte da YouDraw:** "Olá! Minha loja cria os pedidos pela API. Hoje o campo `customer.document` (CPF/CNPJ) é obrigatório. É possível criar o pedido sem o documento e informá-lo depois, antes da produção? Se sim, como (atualizar o pedido, campo opcional)?"
>
> **Para o suporte da InfinitePay:** "Uso o Checkout Integrado por API. 1) É possível abrir o link já na aba Pix, ou limitar o link ao Pix? 2) Dá para mostrar o preço do Pix antes de o cliente escolher o método? 3) Como evitar o cadastro e o código de verificação quando já mando nome, e-mail e telefone?"

## Limites (o gerente executa sem pedir de novo, exceto nestes casos)

Peço antes de fazer: mudar preço, desconto ou texto de promoção; qualquer gasto (anúncio ou créditos); mandar e-mail ou mensagem a clientes; criar ou apagar produto; mover o CPF para depois do pagamento.

Nunca: criar pedido ou cobrança. Compras de teste são sempre feitas pelo dono.

Cada pacote é um único commit na `main`, com conferência ao vivo logo depois e volta atrás (`git revert`) se algo quebrar.

## O que o dono faz

1. Responder "ok" a este plano (uma vez).
2. Fazer as 2 compras de teste (15/12 e 18/12), uns 10 minutos cada, seguindo `TESTE-DE-COMPRA.md`.
3. Mandar as duas mensagens acima para a YouDraw e a InfinitePay.
4. Confiança: abrir o MEI e criar o e-mail da marca (para tirar CPF, endereço e Gmail pessoais do rodapé) e pedir foto e avaliação aos 2 compradores.
