<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Projeto: loja (Next.js 16 + Cache Components)

- Loja em `src/app/(store)`, painel em `src/app/admin` (`instant = false`, sessão por cookie JWT em `src/lib/auth.ts`).
- Dados da vitrine vêm de funções `"use cache"` com `cacheTag` (`products`, `categories`, `banners`, `pages`, `settings`) em `src/lib/catalog.ts` e `src/lib/settings.ts`. Toda server action do painel que muda esses dados chama `updateTag(...)`; rotas de webhook usam `revalidateTag(tag, "max")`.
- Ciclo do pedido (pagamento → YouDraw → status/rastreio → e-mails) em `src/lib/fulfillment.ts`.
- Promoções: `src/lib/promo.ts` é a fonte única (fases com datas em horário de Brasília, Pix da fase, regra "leve 2", 1º slide do hero) para o servidor (`createOrderAction`, link da InfinitePay, `orders.promo`) e o navegador (`promo-client.tsx`, `promo-bar.tsx`). A virada é sozinha: o navegador troca na hora, o cache da tag `promo` vence na virada e o cron `/api/cron/promo` (00:01) invalida. Simulação só fora de produção: `PROMO_NOW=2026-12-11T12:00:00-03:00 next dev`. Contas: `npm run test:promo`.
- Integrações: `src/lib/infinitepay.ts` (Checkout Integrado) e `src/lib/youdraw.ts` (API Comercial v1, idempotência obrigatória, webhooks HMAC).
- Banco: Drizzle (`src/db/schema.ts`). Após mudar o schema: `npm run db:generate` e `npm run db:migrate`.
- Toda server action do painel deve começar com `await requireAdmin()`.

## Estampas e drops

- Qualquer trabalho de estampa (criar, refazer, avaliar, produzir) segue a skill `.claude/skills/designer-lento/SKILL.md`, o Designer da LENTO: de um assunto sai uma coleção (tendência, lista de ideias, arte plana primeiro em vetor, checagem de DTF/DTG por base, folha para o dono escolher), e só depois vitrine e produto. Crítica funda na lista curta: agente `diretor-de-arte` (`.claude/agents/`).
- Ferramentas em `design/tools/` (rode `bash design/tools/setup.sh` no início da sessão). Cada projeto fica em `design/<projeto>/`.
- Na YouDraw: criar arte e produto só com aprovação do usuário; nunca criar pedidos ou cobranças. A chave é injetada pelo proxy (`Bearer proxy-injected`).
- Higgsfield (créditos pagos): SEMPRE perguntar ao dono e esperar confirmação explícita antes de gastar qualquer crédito, mesmo quando ele pedir uma imagem. Modelo oficial: `design/modelos/MODELO-OFICIAL.md`.

## Gestão da marca (leia primeiro)

- Em qualquer conversa sobre a loja ou a marca, comece lendo `gestao/STATUS.md` e `gestao/PLANO.md` e siga a skill `.claude/skills/gerente-lento/SKILL.md` (o chat atua como gerente: organiza, delega, confere, pede aprovação e atualiza esses arquivos no fim).
- Especialistas (subagentes): `diretor-de-arte` (crítica de estampas), `operador-youdraw` (produtos na YouDraw), `operador-loja` (código, deploy e conferência da loja no ar).
- Aprovação do dono antes de criar/apagar na YouDraw ou na loja, gastar créditos ou dinheiro, publicar ou mudar preço. Nunca criar pedidos nem cobranças.
