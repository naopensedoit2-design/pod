# Diagnóstico — por que a loja está lenta no celular (16/12/2026)

Só leitura: nada foi mudado na loja nem nos anúncios. Medido no navegador do Gestor (computador, rede boa) e no código. Celular de verdade e rede 4G não deu para medir daqui (PageSpeed da Google deu "cota estourada"; o site não abre direto nesta sessão).

## O que está bom (descartado)
- Servidor e entrega: resposta em ~30–130 ms quando já está em cache, HTML vai comprimido (404 KB viram 26 KB). Região gru1 (São Paulo).
- Imagens: hero em AVIF ~70 KB (mobile próprio), fotos pelo otimizador da Vercel em WebP, as de baixo carregam só quando chegam na tela. As 11 fotos de modelo novas pesam 80–196 KB cada e só carregam na página do produto, em tamanho certo (não pesam na home).
- Fontes: 2 arquivos woff2 (88 KB + 47 KB), do próprio site, sem Google Fonts.
- Layout não pula (CLS 0) e sem travadas de tela no computador.

## Causas prováveis, por impacto (todas a confirmar no celular)
1. **Pixel da Meta só começa depois de a página inteira "acordar" (hidratar).** O pixel está como `afterInteractive` em `src/components/store/tracking.tsx`. No celular com 4G ou no navegador do Instagram, o visitante já saiu antes de o pixel disparar. Isso explica bem os 41% de cliques que "não carregam a página" no relatório da Meta (a Meta só conta "visualização da página" quando o pixel dispara). Conserto: colocar o código do pixel logo no `<head>` (carrega em paralelo, sem esperar o React). Ganho: sobe a contagem real de visitas sem mudar a loja.
2. **Peso de JavaScript: ~660 KB (descomprimido) na home, mais ~210 KB do pixel/Meta.** Num celular de entrada isso leva alguns segundos só para executar. Maior pedaço: 1 bloco de 229 KB (React) e outro de 138 KB.
3. **Home pesada de montar: 53 cartões de produto, 55 imagens, 1.628 elementos, 4 fotos marcadas como "prioridade alta" ao mesmo tempo** (brigam com o hero pela rede) e ~166 estrelinhas SVG repetidas (106 KB no HTML). Conserto: prioridade só no hero e no 1º cartão; mostrar 8–12 cartões na home com "ver todos".
4. **Clique de anúncio nunca pega cache.** Cada clique chega com `?fbclid=…` único; testei endereços com texto aleatório na frente: a 1ª resposta demorou 200 ms a 1,5 s (a página é montada na hora), contra 30–90 ms em cache. É o caso de todo visitante pago. Conserto: ignorar os parâmetros de rastreio na chave do cache (regra no `vercel.json`/rota) ou apontar anúncios para um endereço limpo.
5. **Fotos novas: 1º visitante paga a fabricação.** Cada tamanho de foto nova (ex.: modelos/v5) é gerado na 1ª visita (200–500 ms por tamanho, "MISS"). Conserto: "aquecer" as fotos depois de cada deploy (um script que pede cada tamanho uma vez).
6. **Outros pixels:** GA4 e TikTok só carregam se configurados (aqui só a Meta apareceu). Sem problema hoje.

## Correções propostas (nenhuma aplicada)
- A (maior efeito, pequeno risco): pixel da Meta no `<head>` + 1 só `PageView`.
- B: tirar `fetchPriority=high` dos cartões abaixo do hero; reduzir cartões da home; trocar estrelas SVG repetidas por 1 só símbolo.
- C: cache ignorando `fbclid`/`utm_*` (testar com 1 anúncio).
- D: script de aquecimento das fotos no pós-deploy.
- E: medir de verdade no celular: abrir lentoclub.com.br no Chrome do celular e rodar o PageSpeed (pagespeed.web.dev) ou ligar o Vercel Speed Insights (hoje Web Analytics está desligado).

Campanha Frio e anúncios: intocados.

## Aplicado na branch `claude/project-thread-nc18ez` (NÃO na main, aguardando OK do Gestor)
- A: pixel da Meta inline no começo da loja (`src/components/store/meta-pixel-inline.tsx`, usado em `(store)/layout.tsx`); saiu do `tracking.tsx` (sem PageView duplicado). Mesma regra de tráfego interno.
- B: home com 12 produtos em "Todas as camisetas" (eram 60; "Ver tudo" leva a /produtos) e só 2 fotos com prioridade alta em Lançamentos (eram 4).
- Conferido: tipos e lint limpos; prévia da Vercel (commit 7840ea0) pronta: o pixel aparece no começo do HTML (posição 5,8 mil de 351 mil caracteres), 1 execução de PageView (a 2ª cópia é só o texto interno do Next). Prévia exige login Vercel.
