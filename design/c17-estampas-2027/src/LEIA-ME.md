# Kit das estampas 2027 (desenho em código)

Tudo aqui desenha as artes planas da coleção em **milímetros**, com texto convertido em vetor (acento certo, sem depender de fonte). Cada estampa sai em PNG de impressão (300 DPI, alfa binário, recortado) e SVG ao lado.

## Como rodar
```bash
bash design/tools/setup.sh            # uma vez por sessão (fontes, opentype.js, sharp, numpy)
cd design/c17-estampas-2027/src
PXMM=4 node build.js S27-06           # esboço rápido (~100 DPI) em ../esboco/ (não vai para o repositório)
node build.js S27-06                  # arte final em ../arte/
TEXTCHK=1 node build.js S27-06        # também mostra a menor altura de letra (mm) de costas e peito
node ficha.js && node mosaico.js && node galeria.js && node colecao.js && node textos.js > ../textos.md
```
Depois de gerar a arte final: `python3 design/tools/qa.py arte/*.png`; para traço fino `python3 design/tools/min_stroke.py in.png out.png --mm 0.4`; para furinhos `qa.py arte/*.png --fill-holes`. Não rode o `--fix` sem olhar: ele apaga pingo de "i" e ponto final.

## Arquivos
- `kit.js`: texto (`tx`, com `maxw` para encolher sozinho), arco (`arc`), recorte vazado (`knock`), formas, `doc`.
- `conceitos-1..6.js`: uma estampa por objeto (`back()`, `chest()`, `bg`, `nome`, `peitoCm` opcional).
- `build.js`: monta PNG + SVG + prévia. O peito é ajustado para ~9 cm de largura (ou `peitoCm`).
- `meta.js`: ideia em uma frase, malha mais próxima e linguagem de cada estampa (alimenta fichas e `colecao.md`).
- `muybridge.py`: segmenta a placa de Muybridge (domínio público) em 8 quadros em uma tinta; a grade vai para `fontes/`.

## Armadilhas que já custaram tempo
- **Altura de maiúscula da Anton é 0,859 do corpo**, não 0,7. Use `cap()`; com 0,7 as linhas se sobrepõem. Acento em maiúscula (Á, É, Ã) precisa de folga extra na linha de cima.
- **Texto em arco (`arc`):** o texto normal tem a base no raio `r` e cresce para fora. O texto virado (`flip`) ocupa de `r` até `r + 0,72 × corpo`, com a base no raio maior. Em arco de baixo, use `r` menor, senão bate no anel.
- **Fonte mono com zero pontilhado** deixa uma ilha minúscula dentro do zero em tamanho pequeno. No peito, use fonte proporcional.
- **A tela de recorte (`knock`) é lenta** em artes com granulado (18 e 20 levam cerca de um minuto cada em 300 DPI). Rode essas por último e use `PXMM=4` para olhar.
- **Cuidado ao confiar em "ponto solto"**: pingo, ponto final e interpunct são ilhas legítimas.
- Peito de uma linha só (23) fica com 7 mm de altura: o traço fino de serifa precisa passar pelo `min_stroke.py`.
