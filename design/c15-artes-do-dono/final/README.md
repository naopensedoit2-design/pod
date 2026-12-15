# C15 · Arquivos de impressão das artes 09, 04 e 11 (15/12/2026)

Mesma estética das artes do dono, só com as correções obrigatórias. PNG a 300 DPI, fundo transparente, alfa binário (sem
semitransparência) e só as cores exatas abaixo. Os arquivos de moto (enduro-125, moto-125, moto-lt350) que também estão
nesta pasta são de outra tarefa e não entram aqui.

| Arquivo | Origem | Tamanho nas costas | Cores |
| --- | --- | --- | --- |
| `run-club-varsity.png` | `originais/09` | 28,6 × 40,0 cm (3373 × 4724 px) | vermelho #C72533, azul #264195 |
| `run-club-pista-cafe.png` | `originais/04` | 23,5 × 40,0 cm (2771 × 4723 px) | vermelho #B82434, azul #0C3479 |
| `life-happens-coffee.png` | `originais/11` | 30,0 × 37,5 cm (3543 × 4431 px) | creme #F1E8D7, vermelho #BF242E, azul #1E3C98 |

Regra de tamanho: largura até 30 cm e altura até 40 cm, o que bater primeiro. A 09 e a 04 são altas e param nos 40 cm.
Cada uma tem uma prévia na Oversized Classic (base 40) Off-White: `<nome>-previa-offwhite.jpg`.

As cores foram amostradas no miolo das áreas chapadas de cada arte (mediana, longe das bordas). Na 09 e na 04, o creme do
fundo virou transparente: os números das raias, o recheio dos corredores e outros vazados mostram a malha. Na 11, o creme é
tinta.

## Correções
- **09 Run Club varsity:** as raias iam 01 02 03 05 / 04 05 e agora vão **01 02 03 04 / 05 06**. Os números foram
  recortados da própria arte: o "04" e o "05" trocaram de lugar e foram girados no ângulo de cada raia. O "6" é o de
  "EST. 2026", com o mesmo desenho condensado, na altura e no ângulo do 5 que saiu. **"400M METRIC" virou "400M TRACK"**:
  T, R, A e C saíram da própria linha. A arte não tem K, então ele veio da FreeSans Bold, com a mesma altura e a mesma
  haste. A linha voltou ao centro.
- **04 Run Club pista café:** **"FOR RUNNERS WHO'D RATHER TALK THAN TIME"**, montada com as letras da frase original,
  com o mesmo espaçamento e centralizada no mesmo fio. A linha não tinha D: ele foi feito com a haste do I e a metade do O
  da própria fonte. O apóstrofo é um traço reto da espessura da haste. Na pista, saiu só a ponta solta óbvia: a curva que
  saía da caixa 1|2 e morria no ar. A curva que some atrás do corredor da raia 2 ficou, porque ele a esconde.
- **11 Life happens:** saiu o "®" ao lado de "Lento", e o "Lento" da arte ficou. Também foi fechado um furinho
  transparente na junção das xícaras. Os contornos foram refeitos em vetor.
- **Nas três:** a arte foi ampliada 4×, as tintas foram separadas e cada uma foi contornada no potrace. Os pingos de i e j
  e os pontinhos ganharam 1 px a 4× para não sumir. Os furos de menos de 0,18 mm² foram fechados com `qa.py --fill-holes`,
  que só preenche e manteve as cores exatas. O `--fix` não foi usado.

## QA (`design/tools/qa.py`)
| Arquivo | Semitransp. | Ilhas | Furos | Traços < 0,4 mm | Tinta |
| --- | --- | --- | --- | --- | --- |
| run-club-varsity | 0 | 0 | 0 | 0,006% | 53% |
| run-club-pista-cafe | 0 | 0 | 0 | 0,14% | 11% |
| life-happens-coffee | 0 | 0 | 0 | 0,03% | 31% |

Avisos que ficaram:
- **04:** os 0,14% de traço fino são a ponta do fio vermelho sob a frase e trechos das linhas da pista, onde o original
  afina. A pista inteira é feita de linhas de cerca de 0,7 mm e imprime.
- **11:** os pontos mais finos são os fios das letras cursivas ("Coffee", "Happens"). É o desenho original e não foi
  engrossado.
- **Microtexto:** a menor letra fica perto de 2,5 a 3 mm de altura. Entram aqui o selo "MEMBERS ONLY" e o rodapé da 11,
  as notas da pista na 04 e as coordenadas na 09. Imprime, mas só se lê de perto.

## Conferência
Lido letra por letra no PNG final ampliado:
- **09:** raias 01-02-03-04 / 05-06 e "400M TRACK • HIGH-END ATHLETIC SOCIETY".
- **04:** "WHO'D RATHER TALK THAN TIME", com os pingos de "breaking", "estimated finish" e "just running".
- **11:** nenhum ® restante.

Não foi criado nada na YouDraw nem na loja.

## Refazer
```bash
cd design/c15-artes-do-dono
PYTHONPATH=../tools/.pylib python3 vetorizar.py   # vetor/*.svg + info.json
node render.js                                    # final/*.png a 300 DPI
PYTHONPATH=../tools/.pylib python3 cores.py       # cores exatas, alfa binário
PYTHONPATH=../tools/.pylib python3 ../tools/qa.py --fill-holes final/run-club-pista-cafe.png final/life-happens-coffee.png
```
