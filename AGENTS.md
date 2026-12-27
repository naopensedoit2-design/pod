<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Norte: vender (vale para todo agente, rotina e estratégia)

- O objetivo da LENTO é **vender mais, com margem saudável e CAC sustentável**. Seguidor, curtida, alcance e volume de conteúdo não são objetivo; conteúdo é canal de aquisição e de confiança, medido por visita, carrinho e pedido.
- Toda decisão considera margem de contribuição, CAC, conversão, ticket médio, receita e ROI (`gestao/CRESCIMENTO.md`). Não se aumenta verba de aquisição enquanto os 3 portões de lá não passarem.
- A pergunta que decide: **o que podemos fazer agora, com os recursos disponíveis, para gerar mais vendas?** O agente central de crescimento é a skill `.claude/skills/crescimento-lento/SKILL.md` (usada pelo gerente e pela rotina diária).
- A conta de anúncios da Meta é compartilhada com outros negócios (campanhas ECL e Luminar): some só as campanhas da LENTO.

## Projeto: loja (Next.js 16 + Cache Components)

- Loja em `src/app/(store)`, painel em `src/app/admin` (`instant = false`, sessão por cookie JWT em `src/lib/auth.ts`).
- Dados da vitrine vêm de funções `"use cache"` com `cacheTag` (`products`, `categories`, `banners`, `pages`, `settings`) em `src/lib/catalog.ts` e `src/lib/settings.ts`. Toda server action do painel que muda esses dados chama `updateTag(...)`; rotas de webhook usam `revalidateTag(tag, "max")`.
- Ciclo do pedido (pagamento → YouDraw → status/rastreio → e-mails) em `src/lib/fulfillment.ts`.
- Promoções: `src/lib/promo.ts` é a fonte única (fases com datas em horário de Brasília, Pix da fase, regra da fase: "leve 2" ou faixas do desconto progressivo, 1º slide do hero) para o servidor (`createOrderAction`, link da InfinitePay, `orders.promo`) e o navegador (`promo-client.tsx`, `promo-bar.tsx`). A virada é sozinha: o navegador troca na hora, o cache da tag `promo` vence na virada e o cron `/api/cron/promo` (00:01) invalida. Simulação só fora de produção: `PROMO_NOW=2026-12-15T12:00:00-03:00 next dev`. Contas: `npm run test:promo`.
- Lançamentos com data: `src/lib/lancamentos.ts` é a fonte única (dia, preços que mudam, 1º banner da home, peças da página `/colecao/300g` e peças fora dos catálogos de anúncio). O produto entra como rascunho na publicação (`applyLinha300g` em `scripts/migrate.mjs`) e `src/lib/programacao.ts` põe no ar no dia, uma vez só, chamado pelo cron `/api/cron/promo` e pelas visitas (`/api/interesse`). `hold` segura um lançamento até alguém conferir. Simulação: `PROMO_NOW`, a mesma das promoções. Testes: `npm run test:lancamentos`.
- Integrações: `src/lib/infinitepay.ts` (Checkout Integrado) e `src/lib/youdraw.ts` (API Comercial v1, idempotência obrigatória, webhooks HMAC).
- Pix na loja (Mercado Pago, API de Orders): existe só com `MERCADOPAGO_ACCESS_TOKEN` na Vercel e a InfinitePay configurada (`isPixInStore`); sem a chave, tudo segue pela InfinitePay, que sempre fica com o cartão e é o plano B do Pix. `src/lib/pix-charges.ts` cria e confere (tabela `pix_charges`, um código vivo por pedido); o valor sai do pedido no banco e "pago" só existe quando a API deles diz que o valor inteiro entrou (`judgePaid`): webhook, tela e cron só pedem para conferir. Telas: escolha Pix ou cartão em `checkout-form.tsx`, código em `pedido/[token]/pix-panel.tsx`; abrir a página nunca cria cobrança, só os botões (`startPaymentAction`). Quem volta do pagamento precisa achar o botão solto (`use-on-return.ts`): o navegador e o Next guardam a tela como estava. Log da publicação: `[mercadopago]` e `[pix]`. Testes: `npm run test:pix` (com Postgres local e `node scripts/mock-mercadopago.mjs`, `-- --banco`). Nunca testar com a chave de verdade nem num preview (o banco é o da loja). O conector oficial deles (MCP, `https://mcp.mercadopago.com/mcp`) serve para criar a aplicação, configurar o aviso de pagamento e ler os registros: nunca chamar `get_credentials`, que mostra as chaves da conta na conversa.
- Pixel do TikTok (desligado até existir o ID): o dono cola o ID em Vercel → projeto `lento-social-club` → Settings → Environment Variables → `NEXT_PUBLIC_TIKTOK_PIXEL_ID` (Production) e faz um Redeploy (a variável entra no build). Eventos em `src/components/store/tracking.tsx` (ViewContent, AddToCart, InitiateCheckout, CompletePayment com `event_id` `pedido-<número>`); `utm_source=tiktok` (ou `ttclid`) aparece como TikTok na Origem do pedido.
- Saldo e gasto dos anúncios na hora: `src/lib/meta-ads-live.mjs` lê as duas contas da LENTO na Meta (só leitura, `META_ADS_ACCESS_TOKEN` na Vercel) e serve o cartão "Anúncios agora" do `/admin`, `GET /api/relatorio/anuncios` e a linha `[meta-anuncios]` do log do build. A rota entra com a sessão do painel ou com o cabeçalho `X-Lento-Key` (chave gerada no cartão; no banco só o hash, `src/lib/report-key.ts`). No ambiente `pod` o proxy põe a chave sozinho, depois que o dono gera e guarda a chave (401 = ainda falta ou foi trocada): `curl -s https://lentoclub.com.br/api/relatorio/anuncios`. O que não foi lido vem `null`, nunca zero. O filtro de campanha (`isLentoCampaign`) é o mesmo da importação de gastos (`meta-spend.ts`). Essa importação (`importarGastos`) roda no cron `/api/cron/sync` e de carona quando o cartão ou a rota são lidos, no máximo 1 vez por hora; como foi a última fica na linha `meta-gastos` de `settings`, no campo `importacao` do relatório e em `[meta-gastos] última importação` no log do build. Testes: `npm run test:checkout`.
- Checkout abandonado: `src/lib/checkout-leads.ts`. O checkout grava o lead ao sair do campo de e-mail (`/api/carrinho/lead`); até 2 lembretes (~1 h; ~24 h com VOLTA10) pelo cron diário `/api/cron/carrinho` e "de carona" em `/api/interesse` (o Hobby só aceita cron diário); `/carrinho/[token]` refaz o carrinho e `/api/carrinho/parar` desliga. Sem provedor de e-mail em dev, `EMAIL_DEV_DIR` salva o HTML.
- Caixa de e-mail do painel (`/admin/emails`): lê e escreve na Resend ao vivo (`src/lib/caixa-email.ts`; contas puras em `caixa-email-texto.ts`; pedido e carrinho de quem escreveu em `caixa-email-cliente.ts`). No banco ficam só as assinaturas (linha `caixa-email` de `settings`). Precisa de chave com "Full access": vale `RESEND_INBOX_KEY` e, sem ela, `RESEND_API_KEY`; a linha `[caixa-email]` do log do build diz se a chave lê as caixas ou só envia. O HTML recebido passa por `emails/limpar-html.ts` e abre num quadro isolado, sem script: não afrouxar. Em dev, `node scripts/mock-resend.mjs` faz o papel da Resend (modo de usar no topo do arquivo; `RESEND_API_URL` não vale em produção). Testes: `npm run test:emails`.
- Banco: Drizzle (`src/db/schema.ts`). Após mudar o schema: `npm run db:generate` e `npm run db:migrate`.
- Toda página e toda server action do painel começam com `await requireAdmin()`, e toda rota de `/api/admin` confere `getAdmin()`, sem contar com a moldura. `npm run test:painel` confere no código e, com `-- https://lentoclub.com.br`, na loja no ar.

## Estampas e drops

- Qualquer trabalho de estampa (criar, refazer, avaliar, produzir) segue a skill `.claude/skills/estampas-lento/SKILL.md`: briefing, leitura precisa das referências, conceitos, direção de arte, crítica do agente `diretor-de-arte` (`.claude/agents/`) e produção.
- Ferramentas em `design/tools/` (rode `bash design/tools/setup.sh` no início da sessão). Cada projeto fica em `design/<projeto>/`.
- Na YouDraw: criar arte e produto só com aprovação do usuário; nunca criar pedidos ou cobranças. A chave é injetada pelo proxy (`Bearer proxy-injected`).
- Higgsfield (créditos pagos): SEMPRE perguntar ao dono e esperar confirmação explícita antes de gastar qualquer crédito, mesmo quando ele pedir uma imagem. Modelo oficial: `design/modelos/MODELO-OFICIAL.md`.

## Gestão da marca (leia primeiro)

- Em qualquer conversa sobre a loja ou a marca, comece lendo `gestao/STATUS.md` e `gestao/PLANO.md` e siga a skill `.claude/skills/gerente-lento/SKILL.md` (o chat atua como gerente: organiza, delega, confere, pede aprovação e atualiza esses arquivos no fim).
- Especialistas (subagentes): `diretor-de-arte` (crítica de estampas), `operador-youdraw` (produtos na YouDraw), `operador-loja` (código, deploy e conferência da loja no ar).
- Aprovação do dono antes de criar/apagar na YouDraw ou na loja, gastar créditos ou dinheiro, publicar ou mudar preço. Nunca criar pedidos nem cobranças.
