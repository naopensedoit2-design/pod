# Auditoria de medição e da jornada no celular — 14/12/2026

Quem pediu: gerente (dono aprovou em 14/12). Quem fez: `operador-loja`. **Somente leitura e medição:** nada foi alterado no código, nada foi enviado ao Git, nenhum pedido, cobrança, conta, lead ou e-mail foi criado. Tudo o que os testes tentaram mandar para a Meta e para `/api/interesse` e `/api/carrinho/*` foi **abortado** antes de sair (conferido: nenhuma requisição a esses endereços saiu; 0 server actions; o botão de pagar nunca foi tocado). Só passaram leituras: as páginas, a cotação de frete `/api/shipping` e o ViaCEP, estas últimas com o CEP público 01310-100 (Parte B).

Capturas de tela, scripts e dados brutos: `design/auditoria-jornada/` (não commitar).

## 0. Resumo

**Parte A (de onde vem a diferença 20 × (5 + 8)):**
- **Não é disparo duplo do código.** Testei em produção: 1 toque em Comprar = 1 `AddToCart` no pixel e 1 evento no banco (também pela barra fixa, com a gaveta abrindo e fechando, com dois toques rápidos). O pixel só repete em `Purchase` (3 eventos para 1 compra real).
- **Os dois números medem coisas diferentes.** Os 20 são *eventos* que a Meta atribuiu a anúncios (cada toque em Comprar conta), todos em 09 e 10/12. O banco conta *sessões* distintas e só dá "origem Meta" se a URL trouxe `utm_source`.
- **Na mesma janela (09 a 11/12):** pixel 20 eventos atribuídos a anúncio × banco 12 sessões com carrinho, de todas as origens (6 com UTM Meta + 6 sem UTM). Estimativa: **cerca de 60% da diferença é "eventos × sessões"** (a mesma pessoa toca mais de uma vez ou põe 2 peças) e **cerca de 40% é origem perdida** (metade das sessões dessas datas ficou sem UTM). Código duplicando: 0%.
- **Origem some** (medido): visita que chega só com `fbclid` (anúncio sem UTM ou link do Instagram) grava "sem origem" no banco, embora o pedido a chame de Meta. **Origem some** (hipótese, não testável daqui): quem sai do navegador do Instagram para o Safari/Chrome no meio da compra, e navegador que bloqueia `localStorage`.
- Ruído a limpar: eventos de teste no mesmo pixel (3 de Chrome sem cabeça em 09/12 às 02h e 2 de `localhost`), `Purchase` repetido, e o **funil do banco só existe desde 05/12 à tarde**.

**Parte B (atritos, em ordem de impacto):** (1) formulário longo com CPF antes de pagar; (2) iPhone dá zoom nos campos (letra de 15 px) e o preenchimento automático falha; (3) preço cheio e novo cadastro na InfinitePay; (4) barra fixa e teclado escondem campos, e o erro de validação leva ao topo; (5) página mais larga que a tela em celulares de 360 a 375 px. **Velocidade não é o problema** (LCP de 1,0 a 1,8 s no produto e 0,6 a 1,0 s no checkout em 4G lento).

**Correção importante dos números do `CRESCIMENTO.md`:** "15% dos carrinhos chegam ao checkout" divide sessões do banco (3) por eventos do pixel (20). Na mesma unidade (banco, desde 05/12): **15 carrinhos → 7 abriram o checkout (47%) → 1 enviou (e foi provavelmente um teste interno) → 0 pagaram.** O vazamento forte é **checkout aberto → botão de pagar**, não carrinho → checkout.

---

## 1. Como medi (e o que é medido, calculado ou suposto)

| Fonte | Para que usei | Observação |
| --- | --- | --- |
| Código em `/home/user/pod` | mapa dos eventos, da origem e dos campos | leitura |
| Playwright em produção (`https://lentoclub.com.br`), Chromium, celular emulado | contar o que o pixel e o rastreio próprio mandam por ação; jornada nas 3 telas; toques, campos, LCP | `fbevents.js` e `facebook.com` abortados (o pixel não carrega; conto as chamadas `fbq()`, cada uma viraria 1 requisição `/tr`), `sendBeacon` só registra e não envia, `/api/interesse` e `/api/carrinho/*` abortados, qualquer server action abortada, envio de formulário bloqueado por escuta de `submit` |
| Meta (leitura): estatísticas do pixel CD02 `401002402350096` e insights da conta `3765004703782009` | eventos por dia/hora/aparelho/host; carrinhos atribuídos a anúncios | só leitura |
| Log do build da Vercel (deploy de 13/12 21:45) | funil do banco (`[funil]`, `[funil-dia]`, `[pedidos]`) | o banco de produção não é acessível; é a única fonte |
| Documentação: contrato OpenAPI da YouDraw (lido por inteiro o trecho `NovoPedido`) e docs da InfinitePay (leitura resumida) | CPF e preço cheio | InfinitePay: confirmar no checkout real |

Limites: o Chromium emula o tamanho, o toque e o User-Agent do iPhone/Pixel, mas **não é Safari nem WebView do Instagram**. Não dá para ver o teclado real, o zoom automático do iOS nem o navegador interno do Instagram. Onde isso importa, digo "hipótese".

---

## 2. Parte A — Medição

### A.1 Como a loja grava o funil no banco

Tabela `product_events` (`src/db/schema.ts:350-366`): `type`, `session_id` (uuid do navegador), `product_id`, `variant_id` e **só três campos de origem: `utm_source`, `utm_campaign`, `utm_content`** (sem `utm_medium`, sem `fbclid`, sem aparelho).

| Etapa | Onde dispara | Caminho | Como grava | Repetição |
| --- | --- | --- | --- | --- |
| **visto** (`view`) | `produto/[slug]/product-view.tsx:78-80` (`useEffect` ao montar) → `track("ViewContent")` → `tracking.tsx:56` `sendInterest` | `navigator.sendBeacon("/api/interesse")` (cai para `fetch keepalive`) → `src/app/api/interesse/route.ts:54-63` | 1 linha por sessão + produto + dia (insert com `where not exists`) | o navegador manda a cada abertura; o servidor deduplica |
| **carrinho** (`add_to_cart`) | `product-view.tsx:140-146` dentro de `buy()` (botão principal `:287` e barra fixa `:353`) | idem | 1 linha **por toque**, sem deduplicar (`route.ts:73-77`) | cada toque conta |
| **checkout aberto** (`checkout_view`) | `checkout/checkout-form.tsx:87-91` → `trackInterest` (sem pixel) | idem | 1 por sessão a cada 6 h (`route.ts:64-71`) | o navegador manda a cada carga do checkout |
| **pedido enviado** (`checkout`) | `checkout-form.tsx:274-279`, **no clique de "Ir para o pagamento", antes de o servidor validar** | idem | 1 linha por tentativa, sem deduplicar | repete a cada tentativa com erro |
| **pedido criado** | `src/app/(store)/actions.ts` `createOrderAction` (`:105-319`) | server action | linha em `orders`, com `utm` (JSON inteiro do `loja-utm`, inclui `at` e `fbclid`) em `:245` | — |
| **pago** | `src/lib/fulfillment.ts:66-137` `markOrderPaid` | webhook/retorno da InfinitePay | linha `purchase` em `product_events` com **uuid novo** e a `utm` do pedido (`:107-127`); sem ligação com a sessão | uma vez |

O relatório do funil (`scripts/migrate.mjs:534-547`, `584-623`) conta `count(distinct session_id)`: **sessões, não eventos**, agrupadas pelo `utm_source` de cada linha ("sem-utm" quando vazio).

**Como a origem persiste (`src/components/store/tracking.tsx`):**
- `UtmCapture` (`:96-111`) lê `utm_source/medium/campaign/content/term`, `fbclid`, `gclid`, `ttclid` da URL **no primeiro carregamento** e grava em `localStorage["loja-utm"]` com a hora (`at`). **Última origem vence** (qualquer visita nova com parâmetros sobrescreve). Validade de 30 dias na leitura (`readUtm`, `:84-94`).
- A sessão `loja-sid` também é só `localStorage` (`:23-27`).
- Não há cookie, nem registro no servidor. As navegações internas do Next não perdem a origem (testado: `/produtos?utm…` → cartão do produto → Comprar manda `utmSource`, `utmCampaign` e `utmContent` em todos os eventos).
- Os eventos mandam **só `utmSource`, `utmCampaign`, `utmContent`** (`:29`). `fbclid` e `utm_medium` ficam no navegador e só chegam ao banco dentro do pedido.

**Onde a origem se perde:**

| # | Onde | Evidência | Status |
| --- | --- | --- | --- |
| 1 | Visita só com `fbclid` (anúncio sem UTM, link do Instagram): o evento sai sem `utmSource` | teste S2: `loja-utm = {"fbclid":"AUDIT123"}` e beacons sem origem; o pedido, em `getOrderOrigin` (`src/lib/order-origin.ts:26`), chamaria isso de Meta | **medido** |
| 2 | Anúncio com link sem UTM: criativo "C2 \| carrossel modelos" aponta para `https://lentoclub.com.br/produtos` | `ads_get_creatives` | **medido** (não é o caso dos 2 anúncios que geraram os 20 carrinhos; esses têm `utm_source=meta` no link) |
| 3 | Sair do navegador do Instagram ("abrir no Safari/Chrome") depois de navegar: a URL atual do produto **já não tem UTM** e o outro navegador tem armazenamento novo | raciocínio pelo código (a UTM só vive na URL da 1ª página e no `localStorage` do navegador onde caiu) | **hipótese** |
| 4 | Navegador que bloqueia/zera `localStorage` (alguns WebViews, modo privado): `sendInterest` falha dentro do `try` e **nenhum evento chega ao banco, mas o pixel dispara** | `tracking.tsx:21-34` (o `catch` engole) | **hipótese** |
| 5 | Domínio: anúncios de 02/12 apontavam para `lento-social-club.vercel.app` (armazenamento separado de `lentoclub.com.br`). Desde 10/12 o `.vercel.app` redireciona 308 **e mantém a query** (testado com `curl -I`; `www.` e `http://` também) | `next.config.ts` + curl | medido: **sem perda** hoje; havia perda na troca de domínio |
| 6 | Volta do pagamento: o pedido já grava a `utm` na criação, então a origem do pedido **não** se perde na volta. O que se perde é a atribuição do `Purchase` da Meta se a página do pedido abrir em outro navegador (sem os cookies `_fbp/_fbc`) | `actions.ts:245`; `order-effects.tsx` | calculado |
| 7 | Última origem vence: a UTM de um remarketing posterior apaga a do 1º anúncio | `tracking.tsx:105` | medido (código) |

### A.2 Onde o pixel dispara cada evento

Só há pixel de navegador (a Meta mostra `server_last_fired_time` = 1969: **nunca chegou evento de servidor**; correspondência automática desligada; GA4 e TikTok não configurados).

| Evento | Onde | Quando | Repete? |
| --- | --- | --- | --- |
| `PageView` | `tracking.tsx:122` (script `afterInteractive`, `(store)/layout.tsx:42`) | uma vez por **carga completa** do documento | **não** repete em navegação interna (subestima visitas depois do 1º clique) |
| `ViewContent` | `product-view.tsx:78-80` | ao montar a página do produto | repete em F5, "voltar" e a cada entrada no produto; o banco deduplica por dia, o pixel não |
| `AddToCart` | `product-view.tsx:140` (`buy()`) | um por toque válido em Comprar | não duplica sozinho (testado) |
| `InitiateCheckout` | `checkout-form.tsx:274` | **no clique de pagar, antes da validação** (não ao abrir o checkout) | repete a cada tentativa com erro |
| `Purchase` | `pedido/[token]/order-effects.tsx:35-46` | página do pedido pago, uma vez por **navegador** (`localStorage loja-compra-<token>`) | **repete** em qualquer outro navegador/aparelho que abra o link do pedido |
| `Lead` | `newsletter-form.tsx:25` | inscrição no clube | — |

**Prova nos dados da Meta (pixel CD02, 01 a 13/12):** `InitiateCheckout` 3 (todos no host `lento-social-club.vercel.app`: 04/12 20h e dois em 08/12 às 21h e 22h PST, na madrugada de 09/12 BRT, junto ao pedido #1005 de RS cancelado em 7 min: teste interno provável). `Purchase` **3** (04/12 iPhone = #1004 real; 07/12 desktop; 11/12 iPhone) para **1 compra real no período**: os outros dois são a página do pedido aberta em outro navegador. Nenhum evento automático extra (`SubscribedButtonClick`, `Microdata`): só PageView, ViewContent, AddToCart, InitiateCheckout, Purchase e Lead.

### A.3 Teste em produção (celular emulado, tudo abortado)

Página do produto aberta com `?utm_source=auditoria&utm_medium=teste` (iPhone 13), 1 toque em Comprar, ida ao checkout. O que o código tentou mandar:

| Ação | Pixel (`fbq`) | Rastreio próprio (`/api/interesse`) |
| --- | --- | --- |
| Abrir o produto com UTM | `init`, `PageView`, `ViewContent` (1 de cada) | 1× `view` com `utmSource:"auditoria"` (a 1ª visão **já leva** a origem) |
| Escolher tamanho (cor já vem marcada) | nada | nada |
| **1 toque em Comprar** | **1× `AddToCart`** | **1× `add_to_cart`** (`utmSource` junto) |
| Gaveta abre e fecha | nada | nada |
| Abrir checkout (navegação interna) | nada (**sem `InitiateCheckout`**) | 1× `checkout_view` |
| F5 no produto | `init`, `PageView`, `ViewContent` de novo | 1× `view` (o banco deduplica por dia) |
| F5 ou abrir `/checkout` direto | `init`, `PageView` | 1× `checkout_view` (o banco deduplica por 6 h) |
| Voltar (navegação interna) | `ViewContent` (sem `PageView`) | 1× `view` |
| 2 toques em 90 ms no mesmo ponto de Comprar | 1× `AddToCart` | 1× `add_to_cart` (o 2º toque cai no fundo da gaveta e **fecha a gaveta**: quantidade 1) |
| Barra fixa "Comprar" (com tamanho escolhido) | 1× `AddToCart` | 1× |
| Entrar por `/produtos?utm…&fbclid` → cartão → Comprar | `PageView` só na listagem; `ViewContent` e `AddToCart` depois | `view` e `add_to_cart` com `utmSource`, `utmCampaign`, `utmContent` |
| Entrar só com `?fbclid=…` | igual | **sem origem** (S2) |
| Entrar direto | igual | sem origem |

Requisições que chegaram a sair para Meta: **0** (só `fbevents.js` foi tentado e abortado). Erros de console do site: **nenhum** (os únicos são o bloqueio proposital do `fbevents.js` e, em 2 das 4 primeiras rodadas, o ViaCEP bloqueado pelo proxy do ambiente de teste).

### A.4 Conclusão: de onde vem a diferença

Dias em que cada lado registrou (a Meta usa o fuso de São Paulo; as estatísticas do pixel usam Los Angeles, então converti as horas):

| Dia (BRT) | Pixel `AddToCart` (eventos, todos os hosts) | Banco `add_to_cart` (sessões) | Nota |
| --- | --- | --- | --- |
| até 04/12 | 6 | sem registro | o rastreio próprio só entrou no ar em 05/12 (commit `6ec02b2`, 05/12 12:45). Não comparável |
| 05/12 | 1 | 0 | idem |
| 06/12 | 3 (1 de `localhost`) | 2 | |
| 08/12 | 1 | 1 | |
| **09/12** | **10** = 7 de celular + 3 de desktop sem cabeça às 02h (teste interno) | **6** | anúncio: 7 atribuídos |
| **10/12** | **13** (6 Android + 7 iPhone) | **5** | anúncio: 13 atribuídos |
| 11/12 | 1 | 1 | |
| 12 e 13/12 | 0 | 0 | |
| **Janela dos anúncios 09 a 11/12** | **24 = 20 atribuídos a anúncio + 3 teste desktop + 1 outro** | **12 = 6 "meta" + 6 "sem-utm"** | |

Os **20 atribuídos** (Meta, campanha de prospecção `120257061461780321`): 7 em 09/12 e 13 em 10/12, só nos anúncios "V6 vídeo curto stories" (9) e "B vídeo música v3" (11). Por plataforma e aparelho: Instagram iPhone 12, Instagram Android 8. **Zero carrinhos de anúncio entre 02 e 05/12** (R$ 118 gastos): todos os 20 estão dentro da janela em que o banco já registrava.

Por que 20 não vira 5 + 8:

| Causa | Quanto explica (da diferença 20 → 6 "meta") | Como cheguei | Confiança |
| --- | --- | --- | --- |
| **Eventos × sessões** (mesma pessoa toca Comprar mais de uma vez, ou põe 2 peças) | ≈ 8 de 14 (≈ 60%) | 20 eventos viram ≈ 11 a 12 sessões; a mesma razão aparece em `ViewContent` (142 eventos × 64 sessões = 2,2) e em carrinho (1,7 a 1,8), o que indica efeito de unidade e não perda de sinal | média |
| **Origem perdida** (sessões de dia de anúncio gravadas como "sem-utm") | ≈ 6 de 14 (≈ 40%) | das 12 sessões com carrinho em 09 a 11/12, 6 vieram sem UTM; nesses dias o tráfego orgânico é de 1 a 6 visitas por dia | média |
| **Disparo duplo do código** | **0** | teste em produção: 1 toque = 1 evento, em todos os caminhos | alta |
| Ruído de teste/dev no pixel | fora dos 20, mas suja o total bruto: 3 desktop sem cabeça + 2 `localhost` = 5 de 35 `AddToCart` (14%) | host/aparelho/horário das estatísticas do pixel | alta |
| Evento que o pixel viu e o banco perdeu (beacon que não chegou, robô filtrado, `localStorage` bloqueado) | não separável; contido nas duas linhas de cima | sem dado por evento nem por aparelho no banco | **desconhecida** |

Duas observações que mudam a leitura:
1. **06/12:** o banco tem 51 sessões com visualização e a Meta só 26 `ViewContent`. Há tráfego que **não dispara o pixel** (bloqueadores, navegador com privacidade ou robô com User-Agent comum). O funil do banco e o do pixel nunca vão bater 1 a 1.
2. **Aparelho:** 24 dos 35 `AddToCart` são de iPhone e 8 de Android. O Android (todo de 09 e 10/12 e todo do Instagram) é a fatia onde mais suspeito do `localStorage`; hoje o banco não guarda aparelho, então não dá para provar.

**Conserto mínimo (proposto, não aplicado). Esforço e risco:**

1. **`fbclid` sem UTM vira origem Meta** (P, baixo). `src/components/store/tracking.tsx`, em `UtmCapture`, depois de montar `data` e antes de gravar (entre as linhas 104 e 105):
   ```ts
   if (data.fbclid && !data.utm_source) { data.utm_source = "meta"; data.utm_medium ??= "fbclid"; } // origem inferida
   ```
2. **Guardar a origem e a sessão também em cookie** (P, baixo; cobre `localStorage` bloqueado). Mesmo arquivo: ao gravar `loja-utm` e `loja-sid`, gravar `document.cookie = "loja-utm=" + encodeURIComponent(raw) + "; max-age=2592000; path=/; samesite=lax"` e fazer `readUtm()`/`sendInterest()` caírem para o cookie quando o `localStorage` falhar. Versão mais forte (M): gravar o cookie no `src/proxy.ts` (estender o `matcher` além de `/admin`) para o servidor também ler a UTM na primeira requisição e o `/api/interesse` e o `createOrderAction` usarem o cookie quando o JSON vier sem origem.
3. **Contar evento e sessão lado a lado** (P, nenhum risco). `scripts/migrate.mjs:537`: `count(distinct session_id)::int as sessoes, count(*)::int as eventos`, e imprimir os dois (`[funil] meta: carrinho 6 sessões / 11 eventos`). Assim o portão 1 compara evento com evento.
4. **Tirar o tráfego interno do pixel e do banco** (P, baixo). `tracking.tsx`, no começo de `track()`, `sendInterest()` e no texto do script do pixel: `if (navigator.webdriver || location.hostname === "localhost") return;`. Hoje só o `HeadlessChrome` é filtrado no banco (`route.ts:15`); o Playwright com User-Agent de celular passa.
5. **`Purchase` uma vez por pedido** (P, baixo). `pedido/[token]/page.tsx:66`: passar `fresh={Boolean(order.paidAt) && Date.now() - order.paidAt.getTime() < 6 * 3600_000}` e, em `order-effects.tsx:36`, `if (!paid || !fresh) return;`.
6. **`InitiateCheckout` quando o checkout abre; `AddPaymentInfo` no clique de pagar** (P, baixo). `checkout-form.tsx:87-91` chama `track("InitiateCheckout", { value: total, contentIds, contentType: "product_group" })` (sem `items`, para não gerar `checkout` no banco); `:274` troca para `track("AddPaymentInfo", …)` e `tracking.tsx:15` mapeia `AddPaymentInfo: "checkout"`. Hoje a Meta recebe **0** `InitiateCheckout` de anúncio, embora 4 sessões de anúncio tenham aberto o checkout: o algoritmo não vê a etapa.
7. **Diagnóstico por aparelho** (M, baixo): coluna `ua_class` (`ig-android`, `ig-ios`, `android`, `ios`, `desktop`) em `product_events`, preenchida pelo `/api/interesse`. Só isso fecha a pergunta do `localStorage` no Instagram Android.

Depois de aplicar, conferir em 48 h: (a) `sem-utm` entre as sessões de dia de anúncio < 15%; (b) eventos do banco ≈ `AddToCart` do pixel ± 25%; (c) `Purchase` do pixel = pedidos pagos; (d) `InitiateCheckout` ≈ `checkout_view`.

---

## 3. Parte B — Jornada no celular (produto → carrinho → checkout → pagar)

Produto usado: Camiseta E02 Run Club Off-White (R$ 119,90 / Pix R$ 107,91). Telas: iPhone SE 3ª geração (375×667), iPhone 13 (390×664), Pixel 7 (412×839), aparelho emulado sem mexer no `deviceScaleFactor`; capturas em tamanho CSS (1 px por px). Capturas por tela: `*-01-produto-topo`, `*-02-produto-cor-e-tamanho-antes`, `*-03-produto-tamanho-escolhido`, `*-04-gaveta-carrinho`, `*-05-checkout-topo`, `*-06-checkout-pagina-inteira`, `*-07-checkout-cep-endereco-e-frete`, `*-08-checkout-botao-pagar`, `*-09-checkout-botao-pagar-centralizado`; extras: `*-10-popup-clube-no-produto`, `iphone-se-11…teclado-emulado`, `iphone-se-12-comprar-sem-tamanho-erro`.

### B.1 Números da jornada

| Medida | iPhone SE | iPhone 13 | Pixel 7 |
| --- | --- | --- | --- |
| Tamanhos na página (da topo, em telas) | 1,7 | 1,7 | 1,4 |
| Botão principal Comprar (em telas do topo) | 1,9 | 1,9 | 1,5 |
| Barra fixa "Comprar" visível já na 1ª tela | sim (73 px) | sim | sim |
| Altura do checkout / telas até o botão "Ir para o pagamento" | 4079 px / **3,7** | 4047 px / **3,8** | 4016 px / **2,9** |
| Altura da barra fixa de pagar | **87 px** (13% da tela) | 73 px | 73 px |
| Endereço automático (ViaCEP) com CEP 01310-100 | rua, bairro, cidade, UF em 0,4 a 0,6 s | idem | idem |
| LCP produto, 4G lento (1,6 Mbps, 150 ms), cache vazio | 1,05 a 1,11 s | 1,43 a 1,62 s | 1,56 a 1,76 s |
| LCP produto com CPU 4× mais lenta | 1,43 s | 1,78 s | 1,76 s |
| LCP checkout (1× / CPU 4×) | 0,64 a 0,78 s / 0,87 s | 0,63 a 0,68 s / 0,94 s | 0,70 s / 1,02 s |
| Peso transferido (produto / checkout) | 583 KB / 519 KB | 656 KB / 519 KB | 655 KB / 519 KB |
| CLS no checkout | 0,07 | 0,08 | 0,07 |
| Erros de console do site | 0 | 0 | 0 |

**Toques do produto até o botão de pagar** (mínimo): tamanho (1) → Comprar (2) → Finalizar compra (3) → 6 campos (e-mail, nome, CPF, celular, CEP, número) (4 a 9) → Ir para o pagamento (**10**). Se o cliente tocar em Comprar antes do tamanho (a barra fixa convida a isso), são **11** (a página rola até os tamanhos e mostra "Selecione um tamanho."; funciona bem, mas custa 1 toque e 1 salto). Se o ViaCEP falhar, +4 campos (rua, bairro, cidade, UF).

**Campos:** 11 no formulário (+ cupom). **10 obrigatórios** no servidor (e-mail, nome com sobrenome, celular, CPF válido, CEP, rua, número, bairro, cidade, UF); complemento é opcional. O cliente digita **6** (≈ 70 caracteres com valores típicos) quando o CEP preenche o resto. Só o campo e-mail aparece na 1ª tela do checkout no SE.

**O que aparece antes do CEP no checkout:**
- Preço: "Seu pedido · 1 peça — **R$ 107,91** no Pix · R$ 119,90 no cartão" (topo) e na barra fixa.
- Frete: "**Frete grátis para todo o Brasil**" (já antes do CEP, pelo limite do painel).
- Prazo: "chega em cerca de **10 a 15 dias úteis**. Informe o CEP para ver o prazo exato."
- Desconto Pix: "Pix com 10% OFF — aprovação na hora" e, no resumo, "NO PIX · 10% OFF · Você economiza R$ 11,99 · R$ 107,91".
- Aviso do preço cheio da InfinitePay: "Na próxima tela, escolha **Pix** para pagar R$ 107,91" (abaixo do botão do resumo; **não** aparece na barra fixa).
- Depois do CEP: "Entrega padrão · Produção + entrega: até **13 dias úteis** · Grátis" (o bloco "3. Frete" fica **abaixo** de bairro/cidade/UF, fora da tela logo após digitar).

### B.2 Medidas por categoria

**Alvos de toque (mínimo 44 px).** Os principais passam: tamanhos 44×48, Comprar 52, barra fixa 48, Finalizar compra 56, campos 45, botão de pagar 52 e 48. **Abaixo de 44 px:**
- cabeçalho: menu 36×36, buscar 32×32, carrinho 32×32;
- cor (bolinha) 36×36; "Mais formas de pagamento" 199×17; "Não sei meu CEP" 102×15; campo e botão de CEP do produto 42 px;
- gaveta: fechar (×) 28×38, "Remover" 50×16 (toque errado esvazia o carrinho), − e + de quantidade 32×32, "Continuar comprando" 28 px;
- checkout: lista de UF 43, campo de cupom 38, "Aplicar" 38, "Ver peças" 16, links de termos 14;
- pop-up do clube: × 16×24, "Agora não" 59×16.

**Texto cortado ou escondido:**
- **Barra fixa do checkout no SE (375 px):** "R$ 107,91 no / Pix" quebra em 2 linhas e a 2ª linha vira "ou R$ 119,90 no c…" (capturas `iphone-se-05/07/08`). No iPhone 13 também corta ("no cart…").
- Nome do produto cortado na gaveta (183 de 367 px) e no resumo do checkout (157 de 367 px), com reticências.
- O botão flutuante "Ajuda" cobre parte do texto "Chama no WhatsApp" e da lista de confiança na página do produto quando a barra fixa não está ativa (`iphone-se-02`, `iphone-se-12`).
- **Teclado (emulado: janela encolhida em 300 a 330 px, como o WebView do Instagram no Android, que redimensiona):** com a barra fixa de 87 px e o cabeçalho de 68 px, **nome, CPF, CEP e bairro ficam parcial ou totalmente atrás da barra** quando recebem foco (`iphone-se-11`). No iOS e no Chrome padrão a barra fica escondida atrás do teclado (não cobre o campo), então isto é **hipótese de risco** para WebViews que redimensionam, não medida em aparelho real.
- O pop-up "Entre pro clube" abre com ≈ 51% de rolagem na 1ª visita (em ≈ 2.150 px, bem abaixo do botão Comprar), cobre 58% da tela e **tapa a barra fixa "Comprar"** até ser fechado (`*-10-popup-clube-no-produto`).
- Página **mais larga que a tela em 360 e 375 px:** 379 px de largura mínima em todas as páginas (campo de e-mail do rodapé, `newsletter-form.tsx:55`) e **385 px no produto** (campo de CEP do frete, `product-view.tsx:567`; a grade da página não tem `grid-cols-1`, `:150`). Em 390 px ou mais não acontece. Efeito: rolagem lateral de 4 a 25 px, página renderizada ~94 a 97% menor e a barra fixa mais larga que a tela. Celulares de 360 px são comuns no Brasil (não estavam entre as 3 telas pedidas; medi à parte).

**Campos de formulário:** letra de **15 px** em todos os campos do checkout (`.field`, `src/app/globals.css:140`), 14 px no cupom, no CEP do produto e no e-mail do rodapé. **O Safari do iPhone dá zoom ao focar campo com letra menor que 16 px** e a página `viewport` não limita o zoom (`width=device-width, initial-scale=1`). `autocomplete` ausente em CPF, número, bairro e UF; sem `enterkeyhint`; depois do CEP o foco não vai para "Número" (a rua preenche, o número fica vazio e o foco continua no CEP: `iphone-13-07`). Com `address-line1` na rua, o preenchimento do navegador põe "Rua X, 123" na rua e deixa o número vazio (hipótese, não testei autofill).

**Desempenho:** não é gargalo. LCP do produto 1,0 a 1,8 s e do checkout 0,6 a 1,0 s em 4G lento, mesmo com CPU 4× mais lenta. O checkout baixa o arquivo original da foto (93 KB) para uma miniatura de 56 px (`checkout-form.tsx:512`, `<img>` sem otimização): 18% do peso da página.

**Erros no envio (só código, não testei o botão):** com erro, `createOrderAction` devolve `fieldErrors` e a tela **rola para o topo** (`checkout-form.tsx:296-300`) em vez de ir ao primeiro campo com erro. Em desktop passa despercebido; em tela de 6 telas de altura o cliente precisa caçar o campo vermelho. Mas **ninguém real chegou a tocar em pagar desde 05/12** (nenhum `InitiateCheckout` fora de testes), então o abandono acontece **antes** desse ponto.

### B.3 Atritos por impacto provável no abandono

Funil do banco desde 05/12 (mesma unidade, sessões): ≈ 126 viram produto (86 "meta" + 40 "sem-utm", pode repetir sessão) → **15 carrinhos → 7 abriram o checkout → 1 enviou (provável teste) → 0 pagaram.**

| # | Atrito | Tela | Evidência | Conserto sugerido | Esforço | Risco |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Formulário longo e CPF antes de pagar**: 10 obrigatórios, 6 digitados (≈ 70 caracteres), 3 a 4 telas de rolagem, só o e-mail aparece na 1ª tela, sem etapas | checkout | DOM (campos), capturas `*-05`/`*-06`, 7 checkouts abertos → 0 cliques em pagar | (a) **CPF depois do pagamento** (ver B.4): `checkout-form.tsx` e `actions.ts:63` (CPF opcional), `fulfillment.ts:213-242` (esperar o CPF antes de criar o pedido na YouDraw), formulário novo em `/pedido/[token]`; (b) celular opcional (a InfinitePay pede contato e código de verificação de qualquer jeito); (c) pedir e-mail e CEP primeiro e o resto em seguida | M | M (pedido pago sem CPF trava a produção; cupom de 1ª compra usa o CPF como trava) |
| 2 | **iPhone dá zoom ao tocar nos campos** (letra 15 px) e **preenchimento automático falha** (CPF, número, bairro, UF sem `autocomplete`; sem `enterkeyhint`; foco não vai ao Número) | checkout, produto (CEP), rodapé | computed style 15 px/14 px; viewport sem limite; 24 de 35 carrinhos do pixel são de iPhone | `globals.css:140` `.field` para `text-[16px]`; `text-base` no cupom (`checkout-form.tsx:564`), CEP (`product-view.tsx:567`) e e-mail do rodapé (`newsletter-form.tsx:55`); `autoComplete`/`enterKeyHint="next"` nos campos; após o ViaCEP `document.getElementById("number")?.focus()` (`:218-225`) | P | baixo |
| 3 | **Preço cheio e novo cadastro na InfinitePay**: o link abre com o total cheio até tocar em Pix; a InfinitePay mostra a própria etapa de contato com código, mesmo com os dados que mandamos (pela documentação; confirmar no checkout real) | pagamento | `actions.ts:292-310`; `infinitepay.ts:66-99` (`options.discounts.pix`); docs InfinitePay | **nosso lado:** escolher Pix/Cartão na própria tela e criar **2 tipos de link**: Pix com `payment_methods_enabled:["pix"]` e itens já com o preço do Pix; cartão com `["credit_card"]` e parcelas. **Da InfinitePay:** abrir já em Pix ou mostrar o preço do Pix antes de escolher; remover o código de verificação | M | M (ajustar `fulfillment.ts:170` e os totais, senão gera aviso de "valor diferente") |
| 4 | **Barra fixa e teclado**: barra de 87 px (SE) desde o 1º campo, texto cortado em 375 px, esconde campos quando a janela encolhe; erro de validação rola ao topo | checkout | capturas `iphone-se-05/07/08/11`; `checkout-form.tsx:642-668`, `:300` | esconder a barra enquanto um campo tem foco (`form:has(:focus)`), `scroll-margin-bottom` nos campos (`.field`), texto da barra mais curto ("R$ 107,91 Pix"), rolar até o 1º campo com erro | P | baixo |
| 5 | **Página mais larga que a tela em 360 a 375 px** (CEP do produto e e-mail do rodapé) | todas | `scrollWidth` 379/385 × 375; `overflow3.js` | `product-view.tsx:150` somar `grid-cols-1`; `w-0` nos `input` com `flex-1` (`:567`, `newsletter-form.tsx:55`, `checkout-form.tsx:564`) | P | baixo |
| 6 | **ViaCEP é ponto único de falha** (sem plano B): se falhar, o cliente digita rua, bairro, cidade, UF | checkout | em 2 das 4 primeiras rodadas o ViaCEP falhou no ambiente de teste (proxy); falha real em produção não medida | tentar BrasilAPI (`brasilapi.com.br/api/cep/v1/{cep}`) se o ViaCEP falhar (`checkout-form.tsx:213-229`) | P | baixo |
| 7 | **Pop-up do clube** abre na 1ª visita, tapa a barra Comprar; × 16×24 | produto | `*-10-popup`; `club-popup.tsx:30-62` | não abrir em `/produto` na 1ª visita (listagem ou saída); alvo de fechar ≥ 44 px | P | baixo |
| 8 | **Alvos pequenos na gaveta** (− / + 32 px, "Remover" 16 px, × 28 px) e no cabeçalho | gaveta | auditoria de DOM | `h-11 w-11` nos botões; área de toque maior no "Remover" | P | baixo |
| 9 | **Confiança**: o rodapé mostra CPF pessoal, endereço e Gmail do dono em todas as páginas; sem avaliação real por produto ("Ainda sem avaliações") | todas | capturas `*-08` e `*-10`; HTML | já está na fila (#4 e #6 do `CRESCIMENTO.md`: avaliação dos 2 compradores, MEI e e-mail da marca) | — | — |
| 10 | **Prazo longo** (10 a 15 dias úteis, ≈ 13 pelo CEP), em letra pequena abaixo do botão no produto | produto | texto da página | é da YouDraw; só dá para melhorar a comunicação ("feita sob demanda para você") | P | baixo |

Impacto estimado é julgamento meu a partir das evidências acima (não há teste A/B); o item 1 é o único que ataca diretamente o número do funil (7 abertos → 0 cliques em pagar).

### B.4 CPF obrigatório e preço cheio na InfinitePay: de quem é a decisão

**CPF**
- **YouDraw exige.** No contrato OpenAPI (`NovoPedido`): `customer.required: [name, document, address]`, `document: "CPF ou CNPJ do destinatário"` (`src/lib/youdraw.ts:165-170` espelha isso). Sem CPF, o pedido de produção não é aceito. **Depende da YouDraw** (perguntar se aceitam criar o pedido sem documento ou com documento depois). Nunca usar CPF de outra pessoa para preencher.
- **InfinitePay não recebe o nosso CPF.** `createCheckoutLink` manda só nome, e-mail, celular e endereço (`infinitepay.ts:75-85`), e a documentação lista esses campos como opcionais, sem CPF do comprador.
- **O que dá para mudar do nosso lado:** o pedido na YouDraw só é criado **depois do pagamento** (`processPaidOrder` → `submitOrderToYouDraw`, `fulfillment.ts:213-291`). Então o CPF pode ser pedido depois de pagar, na página do pedido, com a produção esperando. Também usamos o CPF no cupom de 1ª compra (`first-order.ts:19-39`); dá para cair só no e-mail. Alternativa mais barata e fraca: manter o campo e explicar o motivo em uma linha ("para a transportadora").
- **Risco:** cliente que paga e some sem informar o CPF (mitigar com e-mail e WhatsApp automáticos e prazo no texto).

**Preço cheio**
- A InfinitePay mostra o total cheio e aplica o desconto só quando se escolhe Pix (a documentação não diz se dá para abrir já em Pix). Nosso aviso existe, mas só no botão do resumo, **não na barra fixa**.
- **Do nosso lado:** oferecer a escolha Pix × Cartão na nossa tela e gerar links diferentes (item 3). **Da InfinitePay:** abrir em Pix ou mostrar o desconto antes; confirmar no suporte.

---

## 4. O que depende do dono e próximos passos (nada foi aplicado)

1. **Decidir** se o CPF passa para depois do pagamento (item B.3 #1) e **perguntar à YouDraw** se há como criar o pedido sem documento.
2. **Perguntar à InfinitePay:** abrir o link já em Pix, mostrar o preço do Pix antes de escolher, tirar o código de verificação.
3. **Aprovar** os consertos de P (A.4 #1 a #6 e B.3 #2, #4, #5, #6, #7, #8) em um único deploy; depois conferir em 48 h pelos 4 critérios de A.4. Eu aplico quando o gerente liberar.
4. **Meta (só o dono):** ligar a correspondência avançada automática no Gerenciador de Eventos (hoje desligada) e, mais adiante, a API de Conversões.
5. **Atualizar o `CRESCIMENTO.md`:** trocar "15% dos carrinhos chegam ao checkout" por "7 de 15 sessões (47%) abriram o checkout" e "1 pedido em 5 checkouts" por "1 envio (provável teste) em 7 checkouts abertos; 0 cliques de cliente real em pagar desde 05/12".

## 5. Reproduzir

Scripts em `design/auditoria-jornada/scripts/` (rodar com `node`, Playwright global; `lib.js` abate todo rastreio): `a3-tracking.js` e `a3b-origin.js` (Parte A.3), `a3c-sticky.js`, `bot-ua.js` (regex do robô contra User-Agents reais), `b-journey.js` (jornada, capturas e medidas), `b-perf.js` (LCP; `CPU=4` para CPU lenta), `b-popup.js`, `b-kbd.js`, `b-nosize.js`, `overflow3.js`. Dados brutos: `journey-*.json`, `perf-cpu*.json`.
