# STATUS — LENTO Social Club

O gerente lê este arquivo no começo de cada conversa e atualiza no fim. Entradas novas em cima.

## 30/11/2026 — primeiro alinhamento (conferido ao vivo)

**Loja** (lento-social-club.vercel.app): no ar, deploy `READY` (commit `43b756c`).
- Preço de todos os produtos: de R$ 179,90 por R$ 109,90 (39% off; R$ 104,41 no Pix). Aplicado por patch em `scripts/migrate.mjs`.
- Faixa de benefícios: "Edição limitada & troca grátis" (saiu "Produzido sob demanda").
- Fotos: fundo branco, zoom em tela cheia, capa = costas (para produtos novos).
- **10 produtos na vitrine:** E01 ×3 e 7 das versões ANTIGAS (E02, E03, E07 em duas cores, Torra Lenta), importadas antes das artes no tamanho máximo. Essas têm fotos copiadas da YouDraw (`/media/…`) e estampa menor.

**YouDraw:** 21 produtos, todos `Ativo` com mockup pronto.
- 3 do E01 (mantidos).
- 8 ANTIGOS para apagar: `d52bf3f0` Torra Lenta (Off-White), `be363105` Torra Lenta (Off-White, tamanho máx.), `91ee8753` E02 Off, `85dc397e` E02 Preta, `569b7b52` E03 Off, `7e4a45fc` E03 Preta, `b1e86dc9` E07 Off, `24eebdc7` E07 Preta.
- 10 NOVOS, prontos para importar (lista com IDs em `design/PRODUTOS-YOUDRAW.md`): E02 ×2, E03 ×2, E07 ×2, Torra Lenta (Azul Marinho, Preta, Branca) `6945747e`, Manga Rosa Brasiliano `f2747595`, Caramelo `7da44587`, Manga Rosa Botânica `7aa083e2`.

**Higgsfield:** 10 créditos. O dono autorizou 5 fotos com modelo (Caramelo, Manga Rosa Botânica, Torra Lenta, E01, E02) e depois pediu para **não usar por enquanto**. Em espera.

**Esperando o dono (só ele faz no painel):**
1. Apagar os 7 produtos antigos na loja (Admin → Produtos, exclusão em massa) e os 8 antigos na YouDraw.
2. Admin → Produtos → Importar da YouDraw → "Importar todos" (109,90 / 179,90). Já vem preenchido.

**Riscos e prazos**
- O banner "BLACK LENTO COM ATÉ 40% OFF" tem contagem regressiva que acaba **hoje, 30/11, 23:59**. O desconto real é 39%, então a frase é verdadeira; depois do prazo a contagem fica zerada. Decidir: prorrogar (`promoEndsAt` em `src/lib/settings-schema.ts`) ou trocar o banner.
- Primeira venda real ainda não testada de ponta a ponta com produto novo (checkout → InfinitePay → YouDraw). Fazer um teste antes de patrocinar.

## Decisões já tomadas
- Cores: só branco, off-white e preto (e o verde militar só no E01). Torra Lenta na Cotton (Azul Marinho, Preta, Branca).
- Preço único R$ 109,90, "de" R$ 179,90. Descrições só com características da peça e "Edição limitada".
- Fundo das fotos: branco. Capa da vitrine: costas.
- Artes sempre no tamanho máximo da base. Sem bandeira do Brasil nas artes (Lei 5.700).
- Nunca criar pedidos nem cobranças; criar na YouDraw e gastar créditos só com "pode".
