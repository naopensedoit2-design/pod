# Simulação da jornada de compra (18/12/2026)

**Como foi feita:** robô (Playwright) em lentoclub.com.br, no caminho home → E02 Run Club Off-White → tamanho M → Comprar → sacola → checkout → Seus dados → Entrega (CEP 01310-100). Rodou em três perfis: iPhone 13 com rede boa, iPhone 13 com 4G lento (1,6 Mbps, 150 ms e CPU 4x mais lenta) e desktop 1440 px.
- **Dados:** fictícios (`@example.com`, CPF de teste).
- **Isolamento:** Meta, TikTok e Google bloqueados; `/api/interesse` e `/api/carrinho/lead` interceptados, então nada chegou ao banco nem ao pixel.
- **Parada:** antes de "Ir para o pagamento". Nenhum pedido foi criado.

Prints nesta pasta (`celular-*`, `desktop-*`); tempos e textos em `medidas-*.json`.

**Resumo:** o caminho funciona e é rápido. Não houve erro, trava ou toque perdido, nem no 4G lento. O que derruba a venda dos anúncios não é o checkout quebrado: é uma falha de pagamento real, o prazo de entrega em dezembro e o pouco tráfego que chega ao fim. As 2 vendas pagas do site (01/12 e 04/12) vieram sem UTM, não dos anúncios.

## Funil real (anúncios × banco)

| Etapa | Anúncios (pixel, desde o início) | Banco, origem Meta (desde 29/11; log do build de 18/12) |
|---|---|---|
| Cliques / páginas | 243 / 187 | 108 sessões viram produto (161 vistas) |
| Carrinho | 29 | **11 sessões** (27 toques em Comprar) |
| Checkout | 1 | **5 sessões** abriram o checkout |
| Pagar | 0 | 0 tocaram em "Ir para o pagamento" |

## Pixel `InitiateCheckout`: quando dispara

- **Hoje** dispara ao **abrir** o checkout, não no envio (`src/app/(store)/checkout/checkout-form.tsx`, efeito com `hydrated` e `lines`). Medido: 0,1 s depois do toque em "Finalizar compra" (0,3 s no 4G lento).
- **Até 14/12, por volta de 00:50** (horário de Brasília; commit `aacf4d8`), disparava **só no envio** (função `submit`). A suspeita vale para esse período. Pelo banco, 7 sessões abriram o checkout em 09–11/12 (todas as origens) e nenhuma da Meta enviou; por isso o pixel mostra "1".
- **Depois de 14/12** quase ninguém chegou ao checkout, somando todas as origens: 1 sessão em 16/12 e nenhuma em 17 e 18/12. O "1" bate com o banco.
- **Os 29 carrinhos** são toques, não pessoas. O pixel conta cada toque em Comprar: 27 toques de 11 sessões no banco. São cerca de **11 pessoas**; a diferença de 2 é a janela de atribuição da Meta.
- **Conclusão:** a medição enganou até 14/12 e já foi corrigida, mas não explica a falta de vendas. O funil real é **11 pessoas → 5 no checkout → 0 pagamento**.

## Problemas, do que mais custa venda para o que menos

1. **Pagamento que não abriu para uma pessoa real.** O pedido #1011 (15/12, R$ 139,90, sem marca de teste) foi criado, mas a InfinitePay não devolveu o link (`checkout_error`). Desde 29/11, houve 4 pedidos reais, todos sem UTM, nenhum vindo dos anúncios:
   - #1003 e #1004 pagos (01/12 e 04/12);
   - #1005 não pago;
   - #1011 com o link falhando. É 1 em cada 4 tentativas de pagar.
   **Correção sugerida:**
   - ler o motivo no histórico do #1011, no painel;
   - mandar um aviso por e-mail ao dono a cada `checkout_error`;
   - incluir no teste de fumaça diário a criação do link, sem pagar.

2. **Prazo em dezembro.** "Chega em até 12 dias úteis" aparece no produto e na Entrega. Quem compra hoje (18/12) recebe por volta de 06/01. No fim de ano, quem pensa em presente desiste ao ler isso, e os anúncios rodam justamente agora.
   **Correção sugerida:**
   - dizer de frente, no anúncio e no produto, que a peça chega em janeiro;
   - oferecer um cartão-presente digital para entregar no Natal;
   - ou tirar o apelo de presente dos anúncios até 25/12.

3. **Do carrinho ao pagamento (11 → 5 → 0).** A etapa 1 pede e-mail, nome, celular e **CPF** antes de mostrar o endereço. Depois, o pagamento abre em outro site, a InfinitePay. Pela medição por passo, desde 14/12 abriram o checkout só 2 sessões que não eram teste: uma parou no endereço e outra tocou em pagar. A amostra ainda é pequena.
   **Correção sugerida:**
   - levar o CPF para a Entrega, perto do botão de pagar, com "para a nota e o envio";
   - avisar na tela que o pagamento abre na página segura da InfinitePay.

4. **Do produto ao carrinho: 10% (108 → 11), com uma peça sem desconto.** O progressivo só começa em 2 peças. Quem leva 1 camiseta vê R$ 119,90 (R$ 107,91 no Pix) e a barra "Falta 1 peça para 15% OFF".
   **Correção sugerida:**
   - anúncio do kit de 2 peças, com link para a coleção;
   - testar uma oferta de 1ª compra para 1 peça.
   - Preço só com aprovação do dono.

5. **Medição.** O `AddToCart` sai a cada toque, então os "carrinhos" do Gerenciador de Anúncios inflam o funil. Sugestões, só para relatar:
   - ler carrinho em sessões, pelo `[funil]` do log;
   - opcional: `AddToCart` uma vez por produto e sessão;
   - anotar 14/12 como a data da troca do `InitiateCheckout` ao comparar períodos.

6. **Pequenos:**
   - o pop-up do clube aparece aos 25 s também na página do produto e interrompe a escolha do tamanho; sugestão: só na home ou na saída;
   - o selo vermelho "00" no carrinho vazio parece uma notificação; sugestão: esconder quando estiver vazio;
   - a sacola diz "Frete grátis acima de R$ 90,00", mas a faixa diz "pra todo o Brasil"; a ecobag, de R$ 69,90, paga frete.

## O que está bom (não mexer)

- **Velocidade.** Celular com rede boa: home em 0,5 s (LCP); 4G lento: 2,6 s (LCP) e 3,8 s até carregar.
  - Home → produto: 1,0 a 1,4 s.
  - Cada toque responde de primeira: 0,05 a 0,3 s.
  - Da home ao botão de pagar, o robô levou 5,5 s no celular, 11,7 s no 4G lento e 7,8 s no desktop.
- **Erros:** nenhum na página. O único foi o ViaCEP bloqueado por CORS no ambiente do robô; o BrasilAPI preencheu o endereço, e com o `curl` o ViaCEP responde normalmente.
- **Frete grátis** aparece cedo: no produto, na sacola e no checkout antes do CEP.
- **Total claro:** R$ 107,91 no Pix ou R$ 119,90 em 3x; o botão de pagar fica visível no celular, na barra fixa, também durante a digitação.

## Item de teste e cupom (conferido no ar)

- `/produto/item-de-teste`: R$ 5,00 (R$ 4,50 no Pix), `noindex`, fora da vitrine, da busca, das coleções e dos 3 feeds. Na sacola, conta como 0 camisetas (sem progressivo e sem brinde).
- Cupom `TESTE18`: o frete de R$ 19,90 cai para grátis e o total fica R$ 5,00 no cartão ou R$ 4,50 no Pix (prints `teste18-*`). Vale 1 uso, até 31/12; o uso só é contado quando o pedido é pago.
