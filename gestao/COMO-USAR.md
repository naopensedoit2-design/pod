# Como usar o gerente (guia rápido)

## A ideia em 3 camadas
1. **Memória = esta pasta.** A conversa com a IA esquece; os arquivos não. `STATUS.md` diz onde estamos, `PLANO.md` diz o que falta.
2. **Gerente = o chat onde você digitou `/gerente-lento`.** Ele lê a memória, prioriza, delega, confere e atualiza os arquivos. Ele não faz tudo sozinho: reparte o trabalho.
3. **Especialistas = subagentes.** Cada um trabalha num contexto próprio e devolve só um resumo. Isso evita que o chat do gerente encha e perca o fio.

| Especialista | Para quê |
| --- | --- |
| `diretor-de-arte` | critica estampas (já existia) |
| `operador-youdraw` | criar e conferir produtos na YouDraw |
| `operador-loja` | código da loja, preço, deploy, conferir a loja no ar |

## Rotina diária (5 minutos)
1. Abra um chat **neste repositório**.
2. Digite `/gerente-lento`. Ele responde em até 12 linhas: o que foi feito, o que depende de você, o plano de hoje e os riscos.
3. Responda só o que ele perguntar. Diga "pode" para o que ele pedir aprovação.
4. No fim, diga "fecha o dia". Ele atualiza `STATUS.md`, salva no repositório e diz o que fica para amanhã.

## Regras que valem sempre
- Ele nunca cria pedidos nem cobranças.
- Ele pede o seu "pode" antes de criar/apagar algo, gastar créditos ou dinheiro, publicar ou mudar preço.
- Se o chat ficar longo, ele sugere abrir outro. Sem perda: o estado está nos arquivos.

## Mudar o plano
Edite `PLANO.md` à mão ou peça ao gerente ("coloca no plano: …"). Ele organiza a prioridade.
