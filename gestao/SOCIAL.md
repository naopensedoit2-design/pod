# SOCIAL — Instagram @lento.oficial (memória da estratégia)

Este arquivo é a memória das redes. A rotina semanal lê aqui, decide, atualiza e agenda. Entradas novas no "Diário" em cima.
Só vale promoção que está em `src/lib/promo.ts`. Nunca "sob demanda". Nada de compra de seguidor, bot ou engajamento falso.
**REGRA Nº 1 DESTE CHAT (dono, 14/12): TUDO DEVE SER AUTOMATIZADO. Depender o mínimo possível do dono; usar ferramentas que automatizem o processo, priorizando as nativas.** Toda proposta nova passa por esta pergunta: "isso roda sem o dono?". Só ficam com o dono o que exige a identidade dele (login, token) e as decisões de marca.
**Regra do dono (14/12): zero assinatura paga** (nada de Metricool, Planoly etc.). Só ferramentas grátis.

## Estado (14/12/2026)
- Perfil `@lento.oficial` (id Instagram `17841474429553402`) criado pelo dono em 14/12, virou Profissional e **está ligado à Página "LENTO Social Club"** (`1458534154017273`). Conferido em 14/12: aparece na conta de anúncios `3765004703782009` e a leitura de posts (`ads_get_ig_media`) responde (lista vazia, ainda sem posts). Já dá para impulsionar posts e, depois, usar o Instagram Shopping.
- Cuidado: a conta de anúncios também enxerga as Páginas "Eu Casei de Lafer" e "Ágil Shop" (outros negócios). Nunca ligar nem impulsionar nada delas pela LENTO.
- **Não existe conector oficial da Meta para postar** (busca de 14/12). O conector Meta ADS só cuida de anúncios (ler posts, impulsionar). Todos os que "postam pelo Claude" são serviços de terceiros (Metricool, Planoly, Blotato, PostFast, Zernio, Windsor.ai); preços não verificados e o dono não quer pagar.
- Metricool: descartado. A conta dele só tem a marca "Eu Casei de Lafer" (outro negócio): **não mexer**.
- Higgsfield (conferido em 15/12, depois das 8 fotos editoriais): plano Lite anual, **17,2 créditos** (eram 27,45 em 14/12; gastos 2,25 em 14/12 e 8 em 15/12 com aprovação do dono). Conferido em 14/12: 27,45 créditos (de 100 no mês). "Renews December 1, 2027" é a renovação anual do plano, não a do crédito mensal. Provável recarga dia 01/01/2027 (assinou em 01/12), **não confirmado**: o dono olha o ícone (i) ao lado de "Monthly credits left". Dono autorizou gastar até 10 créditos; **perguntar antes de cada geração**.

## Como publicamos (grátis)
**Fase 1 (agora): o dono agenda no Meta Business Suite (app) ou no próprio app do Instagram.**
- Eu preparo o pacote (mídia numerada + legendas). Pacote de abertura: 9 posts, `LEGENDAS.txt` dentro do zip.
- Dono leva ~15 min para agendar tudo de uma vez.

**Fase 2 (opcional, só se o volume crescer): publicar pela API oficial do Instagram** (grátis, sem assinatura).
- Lê-se na documentação da Meta (`developers.facebook.com/docs/instagram-platform/content-publishing`): publica imagem, vídeo/Reels, carrossel e Stories; exige conta profissional; a mídia precisa estar em URL pública na hora; **não há parâmetro de horário**, quem chama publica na hora desejada; limite de 24 h entre 50 e 100 posts (a página se contradiz; vale `content_publishing_limit`).
- Permissões (login do Instagram): `instagram_business_basic` e `instagram_business_content_publish`. Para o plano completo adicionar também `instagram_business_manage_insights` (métricas da rotina de domingo), `instagram_business_manage_comments` e `instagram_business_manage_messages` (fase 3). Dono pediu para adicionar todas as de Instagram do caso de uso (14/12); em modo desenvolvimento não precisa de revisão.
- Não confirmado nas páginas: se um app em modo desenvolvimento publica na própria conta sem a revisão da Meta (as páginas de níveis de acesso sugerem que sim, para quem tem papel no app), e quanto dura o token e como renovar.
- Setup do dono (~30 min, uma vez): criar app em developers.facebook.com, adicionar `@lento.oficial` como testador, gerar o token e salvar no formulário seguro (eu nunca vejo a chave). Publicar nos horários: tarefa agendada ou cron diário da loja (Hobby só aceita 1 por dia).
- **Atualização 14/12:** o dono escolheu configurar a API já (regra nº 1: tudo automatizado). Vale a seção "Arquitetura autônoma" abaixo; a Fase 1 manual fica só de contingência.

## Arquitetura autônoma (decidida em 14/12 pela regra nº 1; dono escolheu "configurar a API")
O agendamento manual (Business Suite) vira só contingência. Tudo nativo e grátis:
1. **Publicar:** API oficial do Instagram. **Correção de 14/12:** o painel do app do dono (use case "Gerenciar mensagens e conteúdo no Instagram", app "LENTO posts", empresa "Lento Clothing.") só oferece "API com login unificado" e "API com login do Facebook" (sem "login do Instagram"). Usar o **login unificado**: host `graph.facebook.com`, token de usuário do sistema (SUAT) do portfólio, que **nunca expira** (confirmado no painel do dono em 14/12: "Expiração: Nunca (token de usuário do sistema)"; sem rotina de renovação). Config padrão traz `ads_management` e `ads_read` (opcionais): **deixar de fora**, pois um token que nunca expira com poder sobre anúncios é risco de gasto e o conector Meta ADS já cuida disso. Ativo obrigatório: só a conta `@lento.oficial`. Permissões: `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `instagram_manage_comments`, `instagram_manage_messages`. IDs: `GET /me/assigned_instagram_accounts`. Token só no formulário seguro (`request_credential`, host **`graph.facebook.com`**), nunca no chat nem no repositório. Geração em modo desenvolvimento: "Gerar tokens de acesso" → "Adicionar conta" (convite de testador, aceitar no Instagram web em Configurações → Permissões do site → Apps e sites → Convites de testador) → "Gerar token" (aparece uma vez só). Chamadas: `POST /v27.0/{IG_ID}/media` (`image_url`, ou `media_type=REELS` + `video_url`, ou `CAROUSEL` + `children`) e `POST /v27.0/{IG_ID}/media_publish`.
2. **Horários:** a rotina semanal cria uma tarefa agendada de disparo único por post, na data e hora exatas. Cada uma cria o contêiner (`/{IG_ID}/media`), espera `status_code=FINISHED` (consulta 1x por minuto, até 5 min), chama `/{IG_ID}/media_publish`, confere o link do post e registra no Diário. A confirmar no 1º disparo: sessão agendada enxerga a credencial injetada.
3. **Mídia sem crédito pago:** cartões e carrosséis em HTML→PNG (Chromium) com fotos e preços do catálogo da loja; Reels com ffmpeg (`design/ads/v3/video/render.py` + roteiro JSON); música só a de `design/ads/v3/audio/LICENCA.md`. Higgsfield: a rotina nunca gasta crédito sem "pode".
4. **Hospedagem da mídia:** a API busca o arquivo por URL pública → `public/social/AAAA-MM-DD/` na loja (deploy da Vercel). Isso exige ir para a `main`: pedir ao dono **autorização durável só para essa pasta** (ou outro host público, a decidir).
5. **Rotina de domingo:** lê métricas (API do Instagram: alcance, salvamentos, cliques; loja: `utm_source=instagram`, carrinhos, pedidos), ranqueia, escreve e agenda a semana seguinte, e manda ao dono um resumo de até 5 linhas.
6. **Fase 3:** palavra-chave "CLUBE" nos comentários → resposta com o link (permissões de comentários e mensagens da mesma API); impulsionar o post vencedor pelo conector Meta ADS dentro de um teto de orçamento aprovado.
- **Não automatiza:** criar o app e gerar o token (login do dono); decisão de marca; gasto acima do teto.
- **Guardrails para a autorização durável (a confirmar com o dono):** só promoção vigente de `src/lib/promo.ts`; nunca preço fora do código; no máximo 2 posts por dia; sem ® e sem "sob demanda"; só mídia e música licenciadas; o dono pode vetar qualquer post ou pausar tudo a qualquer hora.

## Perfil (copiar e colar)
- **Nome (decidido pelo dono em 15/12): `LENTO | Streetwear`**, com LENTO em maiúsculas. Sem "Camisetas" no nome porque a marca vai vender mais que camisetas; "Social Club" fora do nome do perfil. **Dono trocou no app em 15/12: o nome já está no ar.** Antes era "Lento Clothing.". O Instagram limita as trocas de nome, então não mexer de novo sem motivo.
- **Bio (escolhida pelo dono em 15/12, registrada em `gestao/STATUS.md`):** `Fundado num domingo às 15h, depois do almoço.` / `De lá pra cá, só aumentou a mesa.` / `Made in Brazil ↓`. (A proposta antiga, `Camisetas oversized com estampa nas costas. Edição limitada. Frete grátis pro Brasil.`, saiu de uso.) Nome do perfil: ver acima. Tom dos posts: o da bio, calmo e com humor de mesa de domingo.
- **Link:** https://lentoclub.com.br?utm_source=instagram&utm_medium=bio
- **Foto (pedido do dono em 14/12: fundo branco, logo vermelho, sem dúvida sobre "Social Club"):** `design/marca/perfil/lento-perfil-branco.png` (só "Lento", vermelho #C4252F sobre branco, 1080×1080, feita do vetor `public/brand/lento-logo.svg`). Alternativa com o texto: `lento-perfil-branco-social-club.png`. As antigas (`lento-perfil-1-creme*.png`, 2 e 3) saíram de uso; a `1-creme` original tinha **®**.
- **"Social Club" não é regra, é vibe (decidido pelo dono em 15/12):** pode aparecer de vez em quando ("clube", "social club", "mesa de domingo") e pode ser trocado por "streetwear", "apparel" etc. conforme o post; **nenhum termo é obrigatório** (nem a hashtag `#lentosocialclub`, nem o rodapé "LENTO SOCIAL CLUB" das peças). O clubismo continua valendo como atmosfera, não como nome fixo. A loja, a Página e as camisetas que já usam o termo ficam como estão; nada a renomear. Para a rotina: variar entre `#lentosocialclub`, `#streetwearbrasil`, `#apparel`, `#camisetaoversized`, `#domingo`, `#devagar`, sem repetir o mesmo conjunto em todo post, e dizer "clube" sem forçar.
- **Nota técnica:** `public/brand/lento-logo.svg` tem a ponta do traço cortada pela `viewBox` (as PNGs com o traço terminando reto vêm daí). Renderizar com `viewBox="0 0 120 70"` mostra a ponta afinando de verdade.
- **Categoria:** Loja de roupas (conta Profissional, ligada à Página do Facebook).
- **Destaques (capas com a logo, creme):** Como comprar · Prazo e frete · Avaliações · Clube · Promoção.

## Linha editorial em vigor desde 23/12/2026 (aprovada pelo dono; substitui a "Domingo, 15h" abaixo)
**TRAVA para a rotina de domingo (`trig_01Et8fSY9Qe3wXquc83fimhr`):** não agende nem publique nada da linha "Domingo, 15h", do banco de peças ou do gerador antigo. O dono deu nota 4 a essa linha e, em 23/12, pediu pra pausar a rotina e os stories agendados ("Pode pausar os quatro"). Se a rotina rodar, só meça e registre no Diário.
**Cada post só sai com o ok do dono naquele post.** A autorização geral de 14/12 não vale mais pra publicar.
- **Moldes:** Colagem (recorte em pontos de impressão), Esticado, Papel (só formas), Palavra (telas de dentro), Peça (foto do produto da loja, sem modelo de IA), Foto (só foto de verdade). A última palavra do título chega atrasada. Se não fica perfeito, não tenta parecer real.
- **Esqueletos:** nota, sinais, leitura (10 telas, curiosidade com fonte, pergunta fácil no fim), peça, uma imagem. Nunca dois seguidos iguais, nem com a mesma cor de capa. 3 posts por semana.
- **Referência:** @nowdays, só a estrutura. Nunca o assunto, a arte, o texto ou a marca.
- **Legenda:** até 220 letras, uma pergunta ou uma informação. Imagem feita com IA leva `is_ai_generated=true` no contêiner do carrossel (nunca nos filhos).
- **Fila com o ok do dono (24/12, "Agendar os 10 / Insta e Tiktok"; Brasília):** Guia do fiapo sáb 26/12 11h (já agendado) · Domingo deu certo dom 27/12 18h · Fica pronto quando ficar ter 29/12 12h · As metas de 2026 ainda tão na embalagem qui 31/12 11h · O ano só começa em março sex 01/01 11h · Só mais cinco minutos dom 03/01 18h · Long Coffee qua 06/01 12h · Tô lendo, deixa recado sex 08/01 12h · O que levar pra praia dom 10/01 9h · A visita não vai embora ter 12/01 18h · Quem inventou o brigadeiro sex 15/01 16h. Textos e horários de cada tarefa em `gestao/social/agendar-10-posts-virada.json`. **A rotina de domingo não encaixa nenhum outro post entre 26/12 e 15/01.**
- **Capas com gente (24/12, pedido do dono):** foto real e retrô de arquivo público (DOCUMERICA, U.S. National Archives), nunca de IA, rosto pouco reconhecível, sem criança como assunto, crédito na legenda.

## Linha editorial "Domingo, 15h" (ENCERRADA em 23/12; era APROVADA pelo dono em 15/12/2026, "Ok"; vale para tudo o que o Instagram publicar daqui em diante)
**Por quê:** o dono viu que o feed de abertura "não tem cara de editorial", só joga banners, criativos de anúncio e capas do site dentro do Instagram. A regra nova: **o Instagram não repete o que já está no site** (nada de banner, preço, desconto ou botão dentro da imagem; a loja entra pela bio e por uma linha na legenda quando fizer sentido).
**Conceito:** uma revista de um domingo devagar, tirada da bio ("Fundado num domingo às 15h, depois do almoço. De lá pra cá, só aumentou a mesa.") e das próprias estampas (E02 "domingão, 7h, pão de queijo depois", Caramelo dormindo, Chess Dept., Torra Lenta, "Nothing to prove. Nowhere to be.").
**Visual (gerador em `design/social/editorial/`, branch `claude/youthful-hopper-59yaal`; README lá):** papel creme #F1E9D8, vermelho #C4252F, azul #1F3D9C, tinta #141210; título em Playfair Display 900, frases em itálico serifado, legendas em Archivo largo caixa-alta; cabeçalho fixo "DOMINGO 15H" + código da peça; moldura fina; grão leve; conteúdo na faixa central 3:4 (a grade do perfil corta as bordas). 1080x1350, JPEG.
**Séries (alternar para a grade formar um xadrez de cores):**
1. **Estampa**: a arte plana como placa de galeria, com meta ("Estampa E03 · Costas") e uma frase em itálico. Sem mockup do site.
2. **Detalhe**: recorte fechado da estampa na peça (foto de estúdio), faixa de papel embaixo com a frase.
3. **Domingo**: cartões só de texto, curtos e compartilháveis ("Domingo, 15h. Ninguém vai a lugar nenhum." / "Sem pressa não é preguiça. É método.").
4. **Enquete** (carrossel de 3): "Qual é o seu domingo?" com 4 estampas como personagens (A Run Club, B Chess, C Caramelo, D Torra Lenta); pede comentário e marcação. É o formato de engajamento da semana.
5. **Regras do clube**: as 3 regras da E01 (Dress code: none. Membership: for life. Arrive late, leave later.) com tradução.
6. **Fotos "Domingo, 15h"** (produzidas em 15/12 com 8 créditos aprovados pelo dono; mais só com novo "pode"): naturezas-mortas sem estampa visível (mesa, pão de queijo, cachorro caramelo, café, xadrez, cadeira vazia, fruta, rua de domingão), para a IA não errar microtexto. Modelo `gpt_image_2_6`, 4:5, 1 crédito por imagem. Cada foto já tem a legenda "hora · tema + frase em itálico" gravada na arte.
7. **Reels** (1 por semana): as placas em movimento lento, música só da `LICENCA.md`.
**Cadência:** 5 a 7 posts por semana, no máximo 2 por dia; 1 enquete ou pergunta por semana; Oferta (15%) só como linha na legenda, nunca como arte.
**Banco pronto (22 peças, 1080x1350, JPEG q92) no ar em `https://lentoclub.com.br/social/editorial/banco/<id>.jpg`** (pasta `public/social/editorial/banco/` na `main`, commit `b2c85ea`; todas conferidas HTTP 200 `image/jpeg` em 15/12 às 15h e 18h). Gerador e fotos de origem em `design/social/editorial/` na branch `claude/youthful-hopper-59yaal` (README lá; `npm install`, `python3 prep_assets.py`, `python3 build.py`, `node render.js`).
| id | o que é | série |
| --- | --- | --- |
| `p01-e03` | placa da estampa E03 "Nothing to Prove. Nowhere to Be." | Estampa |
| `p04-caramelo` · `p07-chess` · `p08-torra` · `p11-manga` | placas de Caramelo, Chess Dept., Torra Lenta, Manga Rosa | Estampa |
| `p03-macro-e02` · `p10-macro-e01` | detalhe fechado da estampa na peça (E02 Run Club, E01) | Detalhe |
| `p02-domingo` · `p09-metodo` · `p12-sabado` | cartões de texto ("Domingo, 15h. Ninguém vai a lugar nenhum." / "Sem pressa não é preguiça. É método." / "Falta pouco pro domingo.") | Domingo |
| `p05-enquete-1/2/3` | carrossel "Qual é o seu domingo?" (A Run Club, B Chess, C Caramelo, D Torra Lenta) | Enquete |
| `p06-regras` | as 3 regras do clube (E01) | Regras |
| `f1-mesa` `f2-pao` `f3-caramelo` `f4-cafe` `f5-xadrez` `f6-cadeira` `f7-manga` `f8-corrida` | fotos ambiente com legenda gravada (15h02 mesa · 15h10 pão de queijo · 15h25 cachorro caramelo · 15h40 café · 16h05 xadrez · 16h30 cadeira vazia · 17h00 fruta · 7h00 corrida) | Foto |
Observação: em f5 e f8 a vegetação lembra outono (folha seca); aceitável, mas preferir f1, f2, f3, f4, f6 em posts de verão.
**Semana 1 agendada em 15/12 (tarefas de disparo único, `initiation human_request`; o dono pode pausar a qualquer hora):**
| Quando (Brasília) | Peça | Tarefa |
| --- | --- | --- |
| qua 16/12 12h | `p02-domingo` (abertura, "Domingo, 15h") | `trig_01J75AgvUaEo55qYpqWaBb7n` |
| qua 16/12 19h | `p01-e03` (única linha de Oferta da semana: "Desconto de fim de ano até 31/12") | `trig_01R7ZBLUBJ7qQyiwtYPB7yYE` |
| qui 17/12 12h | carrossel `p05-enquete-1/2/3` | `trig_012uxAymn5YnoopHAQQfF7pp` |
| qui 17/12 19h | `f3-caramelo` | `trig_01FEsaH9siN1f3YzbHfU82Qq` |
| sex 18/12 12h | `p03-macro-e02` | `trig_017B8W4RtNsAnzDiAsiSBZvc` |
| sáb 19/12 12h | `p12-sabado` | `trig_01CJqDmm2QykcRsyqHdkgxwM` |
| dom 20/12 15h | `f1-mesa` | `trig_015r2YWt6AxN1A8mnqoCKZpR` |
Ainda não usadas (13): `p04-caramelo`, `p06-regras`, `p07-chess`, `p08-torra`, `p09-metodo`, `p10-macro-e01`, `p11-manga`, `f2-pao`, `f4-cafe`, `f5-xadrez`, `f6-cadeira`, `f7-manga`, `f8-corrida`. A rotina de domingo (20/12) planeja a semana 2 a partir delas e produz peças novas com o gerador quando faltar.
**Regras da linha (valem para a rotina):** nada de banner, criativo de anúncio, capa ou foto de produto do site; sem preço nem botão dentro da arte; oferta só como linha de legenda e só se `promo.ts` tiver fase válida; no máximo 1 post de Oferta por semana; alternar séries para a grade formar xadrez; 1 enquete ou pergunta por semana; **crédito Higgsfield só com "pode" explícito do dono**.

## Pilares de conteúdo (todos levam a uma compra)
1. **Estampa** (40%): close na costa, vídeo curto, "o que está escrito". Prova do produto.
2. **Clube** (25%): sábado sem pressa, corrida leve, café. Dá motivo para seguir.
3. **Prova social** (20%): avaliações, fotos de clientes, "como ficou sabendo". Dá confiança.
4. **Oferta** (15%): só a promoção vigente, com data e regra clara.

Regra de ouro: todo post termina com uma ação (link na bio, "marca um amigo", "salva pra escolher depois").

## Posts de abertura (9 posts, 14 a 17/12) — conferidos em 14/12 (horários originais; valem os do calendário revisado abaixo)
Horários de Brasília. Legendas em `LEGENDAS.txt` (no zip) e abaixo no resumo. Fotos 4:5 (1080×1350), Reels 9:16 (1080×1920, 12 a 23 s).

| # | Quando | Formato | Origem da mídia | Pilar |
| --- | --- | --- | --- | --- |
| 1 | seg 14/12, 18h | Reels | `design/ads/v3/video-v4-fundos-9x16.mp4` **sem o ®** (comando abaixo) | Estampa |
| 2 | seg 14/12, 20h | Feed | `design/ads/v3/capa-v5.jpg` recortada em 4:5 (y 270 a 1620) | Estampa |
| 3 | ter 15/12, 9h | Feed (fixar) | `public/banners/hero-1-progressivo-mobile.jpg` | Oferta |
| 4 | ter 15/12, 12h | Feed | `public/products/eco/ecobag-sabadin-1.webp` recortada 4:5 | Oferta |
| 5 | ter 15/12, 19h | Reels | `design/ads/v3/video-v5-texture-9x16.mp4` | Estampa |
| 6 | qua 16/12, 12h | Carrossel (4) | `design/ads/v3/carrossel-1..4` | Estampa |
| 7 | qua 16/12, 19h | Reels | `design/ads/v3/video-v7a-ilikeit-9x16.mp4` | Clube |
| 8 | qui 17/12, 12h | Carrossel (6) | `public/ads/c09b/1..6` | Clube |
| 9 | qui 17/12, 19h | Reels | `design/ads/v3/video-v7b-chama-9x16.mp4` | Clube |

### Calendário revisado (14/12, 20h34 Brasília) — publicado pela API, 1 a 2 posts por dia
Os posts 1 e 2 já passaram do horário. Primeiro vão os que **já estão em endereço público** da loja (`https://lentoclub.com.br/...`); os outros dependem de `public/social/abertura/` ir para a `main`.
| Quando | Post | Mídia (URL pública) | Hospedagem |
| --- | --- | --- | --- |
| seg 14/12, 21h | Reels "I like it slow" (legenda do 7) | `/ads/v7/video-v7a-ilikeit-9x16.mp4` | pronta |
| ter 15/12, 9h | Feed desconto de fim de ano (legenda do 3) | `/banners/hero-1-progressivo-mobile.jpg` | pronta |
| ter 15/12, 12h | Feed ecobag (4) | `/social/abertura/feed-ecobag-sabadin.jpg` | precisa de deploy |
| ter 15/12, 19h | Reels E01 Texture (5) | `/social/abertura/reels-e01-texture.mp4` | precisa de deploy |
| qua 16/12, 12h | Carrossel Clubs (8) | `/ads/c09b/1..6-*.jpg` | pronta |
| qua 16/12, 19h | Reels 6 estampas, sem ® (1) | `/social/abertura/reels-seis-estampas.mp4` | precisa de deploy |
| qui 17/12, 12h | Carrossel E01 + Manga Rosa (6) | `/social/abertura/carrossel-e01-manga-1..4.jpg` | precisa de deploy |
| qui 17/12, 19h | Reels Chama eterna (9) | `/ads/v7/video-v7b-chama-9x16.mp4` | pronta |
| sex 18/12, 12h | Feed E01 Texture Azul (2) | `/social/abertura/feed-e01-texture-azul.jpg` | precisa de deploy |
Obs.: a API não fixa post no perfil (o "fixar" do post 3 fica de fora) e a ecobag `.webp` da loja não serve (a API só aceita JPEG; usar a cópia JPEG).

Conferência dos vídeos (14/12, quadros extraídos e vistos): nenhum cita Black, Leve 2 ou datas; só "Frete grátis pra todo o Brasil" e lentoclub.com.br.
**Achado:** `video-v4-fundos` e `video-v7-fundos15` mostram **"Lento®"** no 1º segundo (a marca não tem registro no INPI; o plano já manda tirar o ®). v5, v7a e v7b estão limpos. Não usar v7-fundos15 sem limpar.
Cópia limpa do v4 (o ® só aparece em t < 1,6 s):
```
ffmpeg -i design/ads/v3/video-v4-fundos-9x16.mp4 -vf "delogo=x=734:y=766:w=48:h=44:enable='lt(t,1.6)'" -c:v libx264 -crf 17 -preset slow -pix_fmt yuv420p -c:a copy -movflags +faststart saida.mp4
```
Música: v4 e v5 = Alge (YouTube Audio Library); v7a e v7b = faixas Magnific do dono (`design/ads/v3/audio/LICENCA.md`). Se o Instagram avisar de direitos, trocar pelo som da biblioteca do app.
Evitei "comenta CLUBE e eu mando o link": exigiria resposta manual a cada comentário. Usar "marca quem vai com você" até ter como responder.

## Rotina semanal (domingo) — automática, sem ferramenta paga
**Criada em 15/12/2026:** tarefa agendada recorrente `trig_01Et8fSY9Qe3wXquc83fimhr`, todo domingo 08h17 (Brasília), sessão nova a cada disparo, sem conectores, com notificação push ao dono. 1º disparo: **dom 20/12/2026**. Prompt completo na própria tarefa (https://claude.ai/code/routines/trig_01Et8fSY9Qe3wXquc83fimhr; atualizado em 15/12 para ler e escrever na `main`); para mudar regras, editar lá e registrar aqui.
O que ela faz sozinha:
1. **Memória:** lê este arquivo, `STATUS.md`, `PLANO.md` e `src/lib/promo.ts` da `main` (a cópia viva é a da `main`; a da branch `claude/youthful-hopper-59yaal` ficou parada em 15/12).
2. **Medir (API do Instagram, só leitura):** seguidores, alcance, visitas ao perfil, cliques no link, e por post alcance, salvamentos, compartilhamentos, interações e visualizações; confere se as tarefas "IG ..." da semana rodaram. Ranking por salvamento + compartilhamento + alcance (não só curtida). Com conta nova, a semana vale como linha de base.
3. **Planejar** de hoje à noite até o domingo seguinte: 5 a 7 posts (mín. 3, máx. 2 por dia), pilares Estampa 40 / Clube 25 / Prova social 20 / Oferta 15, horários 12h e 19h.
4. **Produzir sem crédito, na linha "Domingo, 15h":** usa primeiro o banco `public/social/editorial/banco/` (peças ainda não usadas) e, quando faltar, gera peças novas com o gerador de `design/social/editorial/` (Chromium, mesmas fontes e cores), em `public/social/editorial/AAAA-MM-DD/`. **Não usa banner, criativo de anúncio nem imagem do site.** No máx. 1 Reels novo por semana (as placas em movimento lento, ffmpeg, música só da `LICENCA.md`). Confere ®, texto cortado e proporção; descarta o que não estiver à altura. Higgsfield só com "pode" do dono (sugere no relatório).
5. **Subir a mídia nova:** só dentro de `public/social/` (arquivos novos) na `main`, espera o deploy e confere HTTP 200. Peças do banco já estão no ar.
6. **Agendar:** uma tarefa de disparo único por post (mesmo modelo das 8 de abertura). Se a sessão agendada não tiver `create_trigger`, grava `plano.json` ao lado da mídia e avisa em destaque (plano B: eu agendo ao abrir o chat).
7. **Registrar** no Diário deste arquivo (push na `main`, só este arquivo) e **avisar o dono em até 5 linhas**.
Limites: sem dado da loja (sessões `utm_source=instagram`, carrinhos): precisaria de um conector Vercel na tarefa; sem créditos Higgsfield; sem anúncios (impulsionar post só com "pode" do dono, pela outra rotina); oferta só a de `promo.ts` na data do post (depois de 31/12 não há fase: sem percentuais); sem promessa de entrega no Natal.
Ainda manual (a API não faz): link do perfil (`website`), fixar post, editar bio, Stories e respostas a comentários/DM (fase 3).

## Ideias para testar (por ordem)
- Pedir foto vestindo aos compradores (#1003 e #1004) em troca de cupom → post de prova social.
- Instagram Shopping com o catálogo `2544741019354301` (exige a conta ligada à Página e ao catálogo).
- Reels "o que está escrito nas costas" (uma estampa por vídeo).
- "Comenta CLUBE" → link no direct, só quando houver quem responda (ou uma automação grátis).
- Parcerias com 3 a 5 microcorredores/baristas locais (peça em troca de post), só com o "pode".
- Higgsfield: fotos de estilo de vida **vestindo a peça real** (corrida, café, sábado), pelo método da Manga Rosa. As 8 fotos ambiente de 15/12 já foram feitas; mais só com "pode" do dono e depois de confirmar a recarga mensal.

## Diário
- **24/12:** token da API renovado (app LENTO posts, longa duração, vence 22/02/2027; segredo graph.facebook.com do ambiente pod). Erro 190 resolvido: teste de leitura passou. Reagendados para 24/12, sem legenda: Reels Domingo em movimento 12h, Story Run Club 15h, Story Espresso balcão 19h. **Reels PAUSADO às 5h20 (dono: "não gostei do vídeo"; tarefa trig_01NUuBVFWzNWPvhcDtpyZPx5 desativada, não apagada); só volta com novo ok do dono.** Stories seguem. Renovar o token antes de 22/02/2027.
- **16/12/2026 (manhã, gestor de Instagram assumiu; dono respondeu "ok")**: semana 1 conferida (7 tarefas ativas nos horários certos). **Apagadas as 5 tarefas antigas pausadas** (banners/anúncios). **Semana 2 reforçada com fotos de modelo (Gemini, sem crédito Higgsfield)**, só em Stories e 1 Reels, sem preço nem botão (as fotos já estão nas páginas de produto, então não vão ao feed). Mídia em `public/social/editorial/2026-12-16/` (na `main`): `story-s1-run-club`, `story-s2-espresso`, `story-s3-long-coffee`, `story-s4-low-cortisol` (1080x1920) e `reels-domingo-modelos.mp4` (13 s, 5 fotos, música "Chama Eterna" da `LICENCA.md`). Tarefas (disparo único, Stories via `media_type=STORIES`, sem legenda): seg 21/12 19h Story Run Club `trig_01XdQm6sjAfWnMQzcwdZjkPT` · ter 22/12 19h Reels `trig_01CNkirHWhw3fu98esEt2wQh` · qua 23/12 12h Story Espresso `trig_01G6tMwjrXsDzFv8nHS8Tk55` · sáb 26/12 12h Story Long Coffee `trig_014D3wB2hvUiRxaMqd4JeznS` · dom 27/12 15h Story Low Cortisol `trig_01VxHz6KZYZZ4iVvdFChvBPy`. **A rotina de domingo (20/12) deve planejar o feed da semana 2 em volta destas, sem duplicar horário (máx. 2 itens/dia) e sem repetir o Reels.** Stories pela API: 1º uso, conferir no 1º disparo. Esta sessão não alcança graph.facebook.com nem lentoclub.com.br (proxy); mídia não foi conferida ao vivo.
- **14/12/2026**: perfil criado (@lento.oficial). Plano e 9 posts de abertura montados com mídia existente e conferidos (4:5 e 9:16 certos; ® achado e removido do v4; capa 9:16 virou 4:5). Metricool descartado (sem assinatura). Conector oficial de Instagram não existe; Fase 1 = Business Suite, Fase 2 opcional = API oficial. Higgsfield: 27,45 créditos. Pendente do dono: conta Profissional + Página + portfólio, agendar o pacote, confirmar recarga dos créditos.
- **14/12/2026 (depois)**: dono virou o perfil em Profissional e ligou à Página LENTO Social Club; conferido pela Meta (aparece na conta de anúncios, leitura de posts responde). Próximo: dono agenda os 9 posts no Business Suite (pacote enviado no chat) e põe foto (`lento-perfil-1-creme-sem-r.png`), bio e link.
- **14/12/2026 (20h)**: token do app "LENTO posts" (login unificado, usuário do sistema, nunca expira) salvo no formulário seguro para `graph.facebook.com`; **testado só com leituras**: `/me/assigned_instagram_accounts` devolve `lento.oficial` (id `17841474429553402`); perfil lido (0 seguidores, 0 posts; nome "Lento Clothing.", bio "CALMA, CRL. made in 🇧🇷", **sem link no campo site**: o dono precisa pôr o link da bio, a API não edita perfil); `content_publishing_limit` = 100 por 24 h, usado 0; insights de alcance respondem. Nada foi publicado ainda. Falta a autorização durável do dono (publicar sozinho + levar só `public/social/` para a `main`).
- **14/12/2026 (21h, dono autorizou publicar sozinho dentro das regras e levar só `public/social/` para a `main`)**:
  - `public/social/abertura/` (8 arquivos novos) foi para a `main` no commit `14cc437` e está no ar em `https://lentoclub.com.br/social/abertura/...` (conferido, HTTP 200).
  - **1º post publicado pela API**: Reels "I like it slow" https://www.instagram.com/reel/Dg8pwXvuW-y/ (contêiner → `FINISHED` em ~1 min → `media_publish`). O app em modo desenvolvimento **publica na própria conta sem revisão da Meta** (confirmado na prática).
  - 8 tarefas agendadas de disparo único criadas (uma por post, prompt completo com mídia, legenda e passos, checagem de duplicidade): ter 15/12 09h `trig_01PrVaLVGTCX93BhjsTnqWoX` · 12h `trig_01DsZ67rrBTNgjJLWVpxkPwv` · 19h `trig_01SB8WeM7XhH6AcQgPpqtDC6` · qua 16/12 12h `trig_01DVzQEJ9FoEnNRjyMdc9UcJ` · 19h `trig_018tfQdS3A9daqUnNMFq5WFf` · qui 17/12 12h `trig_01MfRLD1VpgA5ix565zTSKCS` · 19h `trig_01Pk5Jb1Ww8qz5W9V6omieiN` · sex 18/12 12h `trig_01MGog4qpGb4gbtjvuAGbSYX`.
  - **A confirmar no 1º disparo (ter 15/12 09h):** se a sessão agendada enxerga o token injetado. Lembrete para mim às 09h25 (send_later). Se falhar, publico na mão e proponho alternativa.
  - Pendente do dono: pôr o link da bio (`website` do perfil está vazio; a API não edita perfil). Os posts dizem "Link na bio".
  - Outra sessão Claude (Opus) também comita na `main` (e-mail "Chegou"): antes de qualquer outro push na `main`, `git fetch` e partir de `origin/main`; só mexer em `public/social/`.
- **15/12/2026 (01h45, rotina criada, dono pediu "Criar rotina")**:
  - Tarefa recorrente **domingo 08h17 (Brasília)** `trig_01Et8fSY9Qe3wXquc83fimhr`, sessão nova por disparo, push ao dono; 1º disparo dom 20/12. Detalhes na seção "Rotina semanal".
  - Testes de leitura com o token: insights por post (`reach,saved,shares,total_interactions,likes,comments,views`) e da conta (`reach,profile_views,website_clicks,accounts_engaged`, `metric_type=total_value`) respondem; 0 seguidores, 1 post.
  - Convive com a rotina "Crescimento LENTO: ciclo diário" (`trig_01VNS7vzFa68P69qAKjMnV4G`, 08h40, anúncios da conta 3765004703782009, teto R$ 100, campanha "Frio | carrinho" até 22/12): a de Instagram **não mexe em campanha nem orçamento**; só sugere impulsionar.
  - **A confirmar no 1º disparo agendado (hoje 09h):** se sessão agendada enxerga o token injetado, se tem `create_trigger` e se consegue dar push em `public/social/` da `main` (rotina de domingo depende dos três). Lembrete para mim às 09h25 (`trig_01RL4mGC8zUbWv14ora9JJeg`).
  - Pendente: `gestao/SOCIAL.md` só existe nesta branch (não está na `main`); a rotina busca a branch. Levar para a `main` exige OK do dono (autorização atual cobre só `public/social/`).
- **15/12/2026 (dono liberou "Sim, libera": levar `gestao/SOCIAL.md` para a `main`)**: a partir de agora **a cópia viva é a da `main`** (a da branch `claude/youthful-hopper-59yaal` fica parada no commit deste dia). Autorização cobre só este arquivo, além de `public/social/` (arquivos novos). Quem editar: `git fetch`, partir de `origin/main`, mexer só em `gestao/SOCIAL.md`, commit pequeno, `git push origin HEAD:main`, rebase se rejeitado. A rotina de domingo foi ajustada para ler e escrever aqui na `main`. Bio nova do dono incorporada ao Perfil.
- **15/12/2026 (dono confirma bio e link no ar)**: conferido pela API: bio nova e `website` = `http://lentoclub.com.br/?utm_source=instagram&utm_medium=bio`. Rodapé da loja já aponta para `instagram.com/lento.oficial`. Nome do perfil: o dono recusou "Camisetas oversized" (a marca vai vender mais que camisetas) e escolheu **`LENTO | Streetwear`** com LENTO em maiúsculas; troca no app é dele (pendente).
- **15/12/2026 (09h25, 1º disparo agendado conferido)**: a tarefa de 09h (`trig_01PrVaLVGTCX93BhjsTnqWoX`) **publicou sozinha** às 09h00min46 (Brasília), feed do desconto de fim de ano https://www.instagram.com/p/Dg9-qr8F7Mm/ (duplicidade conferida, mídia 200 `image/jpeg`, contêiner → `media_publish`, ~30 s). Ou seja: **sessão agendada enxerga o token injetado** e o modelo de uma tarefa por post funciona. A sessão agendada tinha as ferramentas `create_trigger`, `list_triggers`, `update_trigger`, `add_repo` e Bash (sem conectores MCP; roda com o modelo Opus 5.5, custo ~US$ 0,22 por disparo). Falta confirmar só o **push na `main`** por sessão agendada (1º teste: domingo 20/12).
- **15/12/2026 (14h47, dono pediu linha editorial; "Sim, pausa")**: o dono avaliou que o feed "não tem cara de editorial nem de Instagram de marca", que só estamos jogando material do site/anúncios lá dentro (banners, carrosséis de anúncio, capas cortadas) e que isso é trabalho preguiçoso e bagunçado. **Decisão: o Instagram ganha linha editorial própria, sem repetir o que já está no site.** Foram **pausadas** (enabled=false, nada apagado; dá para reativar) as 5 tarefas de 16 a 18/12: `trig_01DVzQEJ9FoEnNRjyMdc9UcJ` (qua 12h carrossel Clubs), `trig_018tfQdS3A9daqUnNMFq5WFf` (qua 19h Reels 6 estampas), `trig_01MfRLD1VpgA5ix565zTSKCS` (qui 12h carrossel E01/Manga), `trig_01Pk5Jb1Ww8qz5W9V6omieiN` (qui 19h Reels Chama eterna), `trig_01MGog4qpGb4gbtjvuAGbSYX` (sex 12h feed E01 Azul). Seguem ativas só as de hoje (12h ecobag e 19h Reels E01 Texture).
  - **TRAVA para a rotina de domingo (`trig_01Et8fSY9Qe3wXquc83fimhr`)**: enquanto esta seção não tiver "Linha editorial" **aprovada pelo dono** escrita aqui, a rotina NÃO deve agendar posts feitos com banners/criativos de anúncio/imagens do site; só publicar o que estiver em `public/social/editorial/` e estiver listado como aprovado. **A fazer antes de 20/12:** definir a linha editorial, produzir o banco de imagens, e reescrever o passo 4 da rotina para usá-la.
- **15/12/2026 (tarde, proposta editorial entregue)**: montadas 13 peças de amostra e a prévia da grade do perfil (enviadas ao dono no chat); código e amostras na branch `claude/youthful-hopper-59yaal` em `design/social/editorial/`. Saldo Higgsfield 25,2 créditos, 1 crédito por imagem 4:5. **Nada de crédito foi gasto.** Aguardando: aprovar a linha "Domingo, 15h" e o "pode" para até 8 créditos em fotos.
- **15/12/2026 (18h, dono aprovou a linha: "Ok")**: o dono respondeu "Ok" à pergunta "Aprova a linha e os 8 créditos de foto?" e eu tratei como aprovação **dos dois** (linha "Domingo, 15h" + até 8 créditos). Feito:
  - 8 fotos geradas no Higgsfield (`gpt_image_2_6`, 4:5, 1 crédito cada): saldo 25,2 → **17,2**. Revisadas uma a uma; sem estampa nem texto legível dentro da foto; legenda "hora · tema + frase" gravada pelo gerador.
  - Banco de **22 peças** em `public/social/editorial/banco/` na `main` (commit `b2c85ea`), todas 200 `image/jpeg` no ar.
  - **Semana 1 agendada**: 7 tarefas de disparo único (qua 16/12 12h e 19h, qui 17/12 12h e 19h, sex 18/12 12h, sáb 19/12 12h, dom 20/12 15h; ids na seção da linha editorial). Conferidas com `list_triggers`: todas `enabled` com o horário certo.
  - **TRAVA anterior removida**: a linha agora está aprovada, então a rotina de domingo pode agendar posts, **desde que da linha editorial** (banco/gerador) e sem banner, anúncio ou imagem do site. Passo 4 da rotina reescrito para isso.
  - As 5 tarefas antigas continuam **pausadas** (nada apagado): `trig_01DVzQEJ9FoEnNRjyMdc9UcJ`, `trig_018tfQdS3A9daqUnNMFq5WFf`, `trig_01MfRLD1VpgA5ix565zTSKCS`, `trig_01Pk5Jb1Ww8qz5W9V6omieiN`, `trig_01MGog4qpGb4gbtjvuAGbSYX`. Seguem ativas só o Reels de hoje 19h (`trig_01SB8WeM7XhH6AcQgPpqtDC6`, material antigo "E01 Texture") e as de semana 1 acima.
  - Pendente do dono: trocar o nome do perfil no app para `LENTO | Streetwear`; decidir "Social Club" (a Página e o `#lentosocialclub` ainda usam). A linha `AGENTS.md` sobre `gestao/SOCIAL.md` continua só na branch (não vai para a `main` sem OK).
- **15/12/2026 (tarde, dono respondeu)**: **nome do perfil trocado no app** (`LENTO | Streetwear`). Sobre "Social Club": **não é regra, é vibe**; pode alternar com streetwear/apparel e aparecer de vez em quando (ver Perfil). Prompt da rotina de domingo ajustado (hashtags variáveis, "clube" sem forçar). Pendente: só a decisão sobre o Reels antigo de hoje às 19h (`trig_01SB8WeM7XhH6AcQgPpqtDC6`) e a linha do `AGENTS.md` (só na branch).
