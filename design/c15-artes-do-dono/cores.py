#!/usr/bin/env python3
"""Leva cada pixel opaco do PNG final à cor exata da tinta mais próxima (a suavização do render mistura as cores na
divisa vermelho/azul) e deixa o alfa binário, 300 DPI. Paleta de cada arte em vetor/info.json.

Uso: PYTHONPATH=../tools/.pylib python3 cores.py [nome ...]
"""
import json
import os
import sys

import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
info = json.load(open(os.path.join(AQUI, "vetor", "info.json")))
for nome in sys.argv[1:] or list(info):
    f = os.path.join(AQUI, "final", f"{nome}.png")
    a = np.asarray(Image.open(f).convert("RGBA")).copy()
    C = np.array([[int(h[i : i + 2], 16) for i in (1, 3, 5)] for h in info[nome]["cores"].values()], np.int32)
    op = a[..., 3] >= 128
    px = a[..., :3][op].astype(np.int32)
    idx = ((px[:, None, :] - C[None]) ** 2).sum(-1).argmin(-1)
    a[..., :3][op] = C[idx]
    a[..., :3][~op] = 0
    a[..., 3] = np.where(op, 255, 0)
    Image.fromarray(a).save(f, dpi=(300, 300), optimize=True)
    usadas = {"#%02X%02X%02X" % tuple(c): int(n) for c, n in zip(*np.unique(a[..., :3][op], axis=0, return_counts=True))}
    print(nome, a.shape[1], "x", a.shape[0], "px", usadas)
