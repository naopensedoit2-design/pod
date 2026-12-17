#!/usr/bin/env python3
"""Fotos de frente do Plano de Sábado (1500x2000) com o peito a 13 cm do meio.

As fotos atuais do Sábado não saíram do photos.py: são a composição do vitrine.py (foto lisa local da YouDraw + luz,
dobra e trama), em 1500x1500 sobre fundo branco 1500x2000 (y = 250), e o detalhe é um recorte 3:4 de 186 x 248 px
do mockup centrado no logo. Conferido contra as fotos de hoje com o placement antigo (diferença média 0,4 na frente,
1,3 no detalhe, numa escala de 0 a 255). Aqui só o placement muda (mapa.json, "front").

Uso (raiz do repositório): python3 design/peito-13cm/fotos/sabado.py
"""
import json, os, sys, types

HERE = os.path.dirname(os.path.abspath(__file__))
DESIGN = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(DESIGN, 'tools', '.pylib'))
import numpy as np
from PIL import Image

# vitrine.py da skill de mockups do Sábado, com a raiz apontando para design/ (ele procura tools/mockups.json e mockups-youdraw/)
SRC = os.path.join(DESIGN, 'c08-plano-de-sabado/mockups-skill/SAB-mockups/ferramentas/vitrine.py')
V = types.ModuleType('vitrine'); V.__file__ = SRC
code = open(SRC, encoding='utf8').read().replace('ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))', f'ROOT = {DESIGN!r}')
exec(compile(code, SRC, 'exec'), V.__dict__)

ARTE = os.path.join(DESIGN, 'c08-plano-de-sabado/arte/arte')
ITENS = [  # (id antigo na YouDraw, cor da base, arte do peito, nome do arquivo)
    ('85e9ba08', 'Off-White', 'SAB-peito-off.png', 'sab-classic-off-laranja'),
    ('f9b11749', 'Off-White', 'SAB-peito-off-verde.png', 'sab-classic-off-verde'),
    ('d725aac3', 'Off-White', 'SAB-peito-off-rosa.png', 'sab-classic-off-rosa'),
    ('0339138a', 'Preta', 'SAB-peito-preta.png', 'sab-classic-preta'),
]


def img(arr):
    return Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8))


def usar_placement(pl):
    V.placement = lambda base, cor, lado, wcm, hcm, item: (pl['x'] * 1000, pl['y'] * 1000, pl['width'] * 1000, pl['height'] * 1000)


def frente(cor, arte, pl):
    usar_placement(pl)
    arr, _ = V.compor(V.foto_lisa('40', cor, 'front'), arte, '40', cor, 'front', {}, esc=2)
    out = Image.new('RGB', (1500, 2000), 'white')
    out.paste(img(arr).resize((1500, 1500), Image.LANCZOS), (0, 250))
    return out


def detalhe(cor, arte, pl, largura=186):
    usar_placement(pl)
    cx, cy = pl['x'] * 1000 + pl['width'] * 500, pl['y'] * 1000 + pl['height'] * 500
    alt = int(round(largura * 4 / 3))
    x0, y0 = int(round(cx - largura / 2)), int(round(cy - alt / 2))
    esc = max(2, int(np.ceil(1500 * 1.6 / largura)))
    arr, _ = V.compor(V.foto_lisa('40', cor, 'front'), arte, '40', cor, 'front', {}, esc=esc, regiao=(x0, y0, x0 + largura, y0 + alt))
    return img(arr).resize((1500, 2000), Image.LANCZOS)


if __name__ == '__main__':
    mapa = json.load(open(os.path.join(HERE, '..', 'mapa.json')))
    por_id = {p['old_id'][:8]: p for p in mapa['produtos']}
    out = os.path.join(HERE, 'out'); os.makedirs(out, exist_ok=True)
    for oid, cor, arte, nome in ITENS:
        pl = por_id[oid]['placements']['front']
        frente(cor, os.path.join(ARTE, arte), pl).save(os.path.join(out, f'{nome}-2-frente.png'))
        detalhe(cor, os.path.join(ARTE, arte), pl).save(os.path.join(out, f'{nome}-4-detalhe-peito.png'))
        print(nome, pl)
