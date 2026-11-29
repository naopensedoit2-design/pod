#!/usr/bin/env python3
"""C02 Brasiliano: prepara as 3 artes do usuário para DTF no tamanho máximo da YouDraw (40 x 50 cm, base 40).

- Manga Rosa Brasiliano (foto) e Manga Rosa Botânica: PNG com transparência.
- Caramelo: veio com fundo branco; o fundo sai pela "brancura", e a borda antisserrilhada é limpa (sem halo branco).
- Botânica: a bandeira do Brasil do rodapé sai (Lei 5.700; regra da skill de estampas).
- Recorte das margens vazias, ampliação 3x (cor premultiplicada e alfa separados), alfa binário, DPI gravado para caber em 40 x 50.
- Logo do peito (Lento Social Club) recolorido numa tinta só, a cor da tipografia de cada arte.
Uso: PYTHONPATH=../tools/.pylib python3 prep.py
"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../tools/.pylib'))
from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage as ndi

I = os.path.join(HERE, 'origem/')
UP = 3


def from_rgba(f):
    a = np.asarray(Image.open(I + f).convert('RGBA')).astype(np.float32)
    return a[..., :3], a[..., 3] / 255


def from_white(f):
    rgb = np.asarray(Image.open(I + f).convert('RGB')).astype(np.float32)
    mn = rgb.min(axis=2)
    nonwhite = mn < 235
    lab, n = ndi.label(nonwhite)
    sz = ndi.sum(nonwhite, lab, range(1, n + 1))
    body = ndi.binary_fill_holes(ndi.binary_dilation(lab == (np.argmax(sz) + 1), iterations=6))
    al = np.clip((255 - mn) / 45.0, 0, 1)
    al = np.where(body, np.maximum(al, ndi.binary_erosion(body, iterations=8) * 1.0), al)
    c = (rgb - (1 - al[..., None]) * 255) / np.maximum(al[..., None], 1e-3)
    return np.clip(c, 0, 255), al


def remove_flag(rgb, al):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    H = al.shape[0]
    Y = np.arange(H)[:, None]
    flagish = (Y > H * 0.8) & (al > 0) & (((g > r + 30) & (g > b + 30)) | ((r > 180) & (g > 160) & (b < 90)) | ((b > r + 30) & (b > g + 10)))
    lab, n = ndi.label(ndi.binary_dilation(flagish, iterations=4))
    if n:
        sz = ndi.sum(flagish, lab, range(1, n + 1))
        box = ndi.find_objects(lab)[int(np.argmax(sz))]
        m = np.zeros_like(al, bool)
        m[box] = True
        al = np.where(ndi.binary_dilation(m, iterations=3), 0, al)
        print('bandeira removida em', box)
    return rgb, al


def finish(rgb, al, name, maxcm=(40, 50)):
    op = al >= 0.5
    ys, xs = np.nonzero(op)
    rgb, al = rgb[ys.min():ys.max() + 1, xs.min():xs.max() + 1], al[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    h, w = al.shape
    W, Hh = w * UP, h * UP
    pm = Image.fromarray((rgb * al[..., None]).astype(np.uint8)).resize((W, Hh), Image.LANCZOS)
    pm = pm.filter(ImageFilter.UnsharpMask(radius=2.5, percent=60, threshold=2))
    A = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).resize((W, Hh), Image.LANCZOS)).astype(np.float32) / 255
    c = np.asarray(pm).astype(np.float32) / np.maximum(A[..., None], 1e-3)
    op = A >= 0.5
    lab, n = ndi.label(op, structure=np.ones((3, 3)))
    sz = ndi.sum(op, lab, range(1, n + 1))
    op = np.isin(lab, np.nonzero(sz >= 60)[0] + 1)
    out = np.dstack([np.clip(c, 0, 255).astype(np.uint8), (op * 255).astype(np.uint8)])
    s = min(maxcm[0] / (W / 300 * 2.54), maxcm[1] / (Hh / 300 * 2.54)) * 0.994
    dpi = 300 / s
    Image.fromarray(out, 'RGBA').save(os.path.join(HERE, name), dpi=(dpi, dpi))
    print(name, W, 'x', Hh, '->', round(W / dpi * 2.54, 1), 'x', round(Hh / dpi * 2.54, 1), 'cm a', round(dpi), 'DPI')
    return out


def logo(hexcolor, name):
    src = Image.open(os.path.join(HERE, 'origem/logo-peito.png')).convert('RGBA')
    a = np.asarray(src).copy()
    rgb = tuple(int(hexcolor[i:i + 2], 16) for i in (1, 3, 5))
    a[..., :3] = rgb
    a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
    Image.fromarray(a, 'RGBA').save(os.path.join(HERE, name), dpi=(300, 300))


if __name__ == '__main__':
    finish(*from_rgba('manga-brasiliano.webp'), 'MRB-costas.png')
    finish(*from_white('caramelo.webp'), 'CAR-costas.png')
    finish(*remove_flag(*from_rgba('manga-botanica.webp')), 'MRV-costas.png')
    # tintas: azul do título (MRB), azul do script (CAR), bordô do script (MRV) — amostradas das artes
    logo('#002F93', 'MRB-frente.png')
    logo('#436AE2', 'CAR-frente.png')
    logo('#6A0F12', 'MRV-frente.png')
