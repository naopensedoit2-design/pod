# Diagnóstico da campanha Frio — 16/12/2026 (somente leitura)

Campanha `120257261654170321`, conta **3765004703782009** (C01 090124). A conta `1389184311350430` citada no pedido é outra (sem essa campanha).

## Números (Meta, 14 a 16/12; a campanha só começou a gastar em 14/12, são 3 dias, não 7)
Gasto R$ 17,83 · 1.049 impressões · 832 pessoas · 65 cliques (todos) · 32 cliques no link · 19 visitas à página carregada · 34 "ver produto" · 4 carrinhos · 0 checkout · 0 compra.
CPM R$ 17 · CTR 6,2% (todos os cliques) · custo por clique no link R$ 0,55.

## Conclusão
1. **O anúncio não é o problema.** CTR de 6% e clique de R$ 0,27 (todos) / R$ 0,55 (no link) estão bons para público frio. Quem clica, vê.
2. **Amostra pequena demais para culpar a página.** 19 visitas e 4 carrinhos (21%, razoável). Com R$ 17 e 3 dias, o normal em loja de R$ 120 é 0 compras (custo por compra esperado R$ 60 a R$ 150).
3. **Vazamento real no começo:** 32 cliques no link viram 19 páginas carregadas (59%). 4 em cada 10 saem antes de a página abrir (navegador do Instagram/Facebook lento ou fecham). Vale medir a velocidade no celular.
4. **Pouca informação para a Meta aprender:** o conjunto otimiza para carrinho e fez 4 em 3 dias (a Meta quer ~50 por semana). Está em aprendizado, vai demorar.
5. **Verba concentrada em 1 anúncio:** o V6 curto levou quase tudo (R$ 9,29 + R$ 8,38 do V6 "Leve 2" já pausado). O V7a e o novo "Frio B vídeo música v3" quase não entregaram (R$ 0,04 e R$ 0,05). Na prática testamos 1 criativo só.
6. **Público amplo demais:** Advantage+ com expansão, idade até 65 (nome diz 25-54), todos os posicionamentos (inclui Audience Network, WhatsApp, Threads, colunas). Parte dos 41% que não carregam pode vir daí.

## Pixel e CAPI (Meta)
- Pixel `401002402350096` recebe tudo (9 a 16/12): PageView, ViewContent, AddToCart, InitiateCheckout, AddPaymentInfo. Dia 14: 6 checkouts abertos, 7 AddPaymentInfo (teste do dono). Purchase: 1 só (11/12). Compras de teste de 14 e 16/12 não aparecem como Purchase.
- **Nenhum evento chega pelo servidor ainda** (só "BROWSER"). Esperado: o `META_CAPI_TOKEN` entrou na noite de 16/12. Conferir em 24 h se a compra paga chega como "Servidor".
- Tráfego do site (PageView 97 e 139 por dia em 14 e 15/12) é bem maior que o da campanha (3 e 11 visitas): a maior parte do movimento vem de outras fontes.
- Código: `tracking.tsx` dispara PageView/ViewContent/AddToCart/InitiateCheckout/AddPaymentInfo com `eventID`; `meta-capi.ts` manda Purchase com o mesmo id. Sem defeito achado. Esta sessão não alcança lentoclub.com.br (proxy), então não medi velocidade ao vivo.

## Recomendações
Sem mexer até 22/12. Depois (cada item precisa de "pode"):
- Se a Meta ainda estiver sem aprender: trocar a otimização de carrinho para **visualização de página/ver produto** em verba pequena, ou manter carrinho e juntar mais verba só em 1 conjunto.
- Limitar posicionamentos a Instagram e Facebook (feed, Stories, Reels) e idade 25-54.
- Dar chance aos outros 2 criativos (ou pausar o que não entrega).
- Medir velocidade da página de produto no celular (PageSpeed) para recuperar os 41% que somem entre clique e página.
- Só julgar a campanha com 100+ visitas e pelo menos 15 carrinhos, ou no fim (22/12).
