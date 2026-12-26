# E-mail da marca com o Resend (contato@lentoclub.com.br)

> **Concluído em 14/12.** O dono ligou o Receiving, adicionou o MX no Registro.br, criou a caixa `contato`, testou e trocou o e-mail da empresa nas Configurações. Conferido ao vivo: o rodapé, o checkout, as 5 páginas institucionais e as páginas de produto mostram `contato@lentoclub.com.br`, e nenhum Gmail pessoal aparece nelas. Falta conferir o "responder para" dos e-mails de pedido (entra na compra de teste) e, se ainda não foi feito, ligar o encaminhamento de cópia para o Gmail.

## Ler e responder pelo painel (25/12)

Painel → **E-mails** (`/admin/emails`). As duas caixas da Resend ficam em abas: **Contato** (respostas dos clientes) e **Admin**. O que se faz ali aparece também no site da Resend, e o contrário vale igual.

- **Cliente com pedido:** o cartão do pedido aparece em cima da conversa. O botão "Mandar link de pagamento" (ou de rastreio, ou do carrinho) já escreve o link na resposta; falta só completar e enviar.
- **Nome que o cliente vê:** botão de ajustes, ao lado de "Escrever". Sem nome, chega só o endereço. A assinatura de cada caixa também se muda ali.
- **Aviso de golpe:** faixa vermelha quando o e-mail não veio de verdade do endereço que mostra. Não tocar nos links.
- **Limites:** anexos até 4 MB somados. O plano grátis da Resend conta 100 e-mails por dia e 3.000 por mês, somando enviados e recebidos, com os da loja junto. O dia da Resend vira às 21h de Brasília.

**Chave que lê as caixas:** "e-mail painel" (Full access), na Vercel em `RESEND_INBOX_KEY` desde 25/12/2026. É separada da `RESEND_API_KEY`, que manda os e-mails dos pedidos. **Se a tela disser "Falta 1 passo":** criar outra chave com Full access em https://resend.com/api-keys, trocar o valor de `RESEND_INBOX_KEY` na Vercel (Production) e fazer um Redeploy.

## Onde estamos (conferido em 14/12)

- **Enviar já funciona.** Os e-mails da loja saem de `pedidos@lentoclub.com.br` pelo Resend. O e-mail "Chegou!" do pedido #1004 foi entregue em 13/12 (visto na tela do Resend). O domínio está verificado e tem DMARC ligado em modo de observação.
- **Receber não existe.** O endereço principal do domínio não tem serviço de e-mail. Quando um cliente responde a um e-mail da loja, a resposta vai para o e-mail cadastrado nas Configurações da loja (hoje, o Gmail pessoal do dono), e o rodapé do site mostra esse mesmo Gmail.

## O que queremos

Um endereço da marca, `contato@lentoclub.com.br`, que receba as respostas, apareça no rodapé e nos e-mails e deixe o Gmail pessoal fora da vista.

## Passo a passo

1. **Resend → Domains → lentoclub.com.br:** ligar **Receiving** (receber e-mails). Aparece um quadro com um registro **MX** (um "endereço" que diz para onde entregar os e-mails recebidos). Copiar e mandar para o gerente (print ou texto).
2. **O dono adiciona esse registro no Registro.br.** O DNS do domínio fica lá (conferido em 14/12: os servidores são `f.sec.dns.br` e `d.sec.dns.br`; a Vercel só recebe o site), então o gerente não tem acesso. O registro que o Resend mostrou em 14/12: tipo **MX**, nome **@** (o domínio principal), valor `receive-sae1.forge.rmta.net`, prioridade **10**. Não mexer nas outras linhas, principalmente nas que começam com `send` (envio) e na que leva ao site. Já conferi que o endereço principal não tem nenhum registro de e-mail, então não há conflito. Depois de salvar, o gerente confirma por uma consulta pública ao DNS, e o Resend muda o status de "Not Started" para verificado (de minutos a algumas horas).
3. **Resend → Inboxes → Create inbox:** endereço `contato`, domínio `lentoclub.com.br`.
4. **Painel da loja → Configurações → e-mail da empresa:** trocar para `contato@lentoclub.com.br`. Isso muda o rodapé e o "responder para" de todos os e-mails de uma vez.
5. **Teste:** mandar um e-mail de outro endereço para `contato@` e ver chegar na Inbox do Resend. Responder por lá: a resposta sai como `contato@`.
6. **Opcional:** encaminhar uma cópia para o Gmail, para ser avisado no celular (o Inboxes do Resend tem a opção de encaminhar).

## Outras conferências

- Manter o DMARC (já existe) e olhar a aba **Metrics** do Resend de vez em quando: devoluções (bounces) e reclamações de spam precisam ficar perto de zero.
- Os e-mails de carrinho abandonado e do pedido usam o mesmo remetente. Se algum for parar no spam do Gmail, avisar o gerente para revisar o texto e o domínio.
- A chave do Resend fica só na Vercel. Ninguém precisa colá-la em conversa; o gerente nunca lê nem grava chaves.
