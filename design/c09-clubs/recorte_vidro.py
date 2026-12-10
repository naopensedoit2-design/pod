#!/usr/bin/env python3
"""Recorte para ilustração de copo em fundo branco: fecha o contorno do vidro (o branco do vidro some no fundo
branco), preenche o interior e descarta a sombra clara do chão. Alfa binário (DTF).
Uso: python3 recorte_vidro.py entrada.png saida.png [limiar] [raio_fecho]"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, dst = sys.argv[1], sys.argv[2]
thr = float(sys.argv[3]) if len(sys.argv) > 3 else 30
rad = int(sys.argv[4]) if len(sys.argv) > 4 else 28
im = Image.open(src).convert("RGB"); a = np.asarray(im).astype(np.int16)
mx, mn = a.max(2), a.min(2)
ink = ((255 - mn) > thr) | ((mx - mn) > 40)          # escuro o bastante ou colorido
ink = ndi.binary_opening(ink, iterations=2)
yy, xx = np.ogrid[-rad:rad + 1, -rad:rad + 1]; disk = xx * xx + yy * yy <= rad * rad
m = ndi.binary_closing(ink, structure=disk, iterations=1)
m = ndi.binary_fill_holes(m)
lab, n = ndi.label(m); sizes = ndi.sum(m, lab, range(1, n + 1))
keep = [i + 1 for i, s in enumerate(sizes) if s > 0.01 * m.sum()]
m = np.isin(lab, keep)
ys, xs = np.where(m); y1, y2, x1, x2 = ys.min(), ys.max(), xs.min(), xs.max()
rgba = np.dstack([np.asarray(im), (m * 255).astype(np.uint8)])[y1:y2 + 1, x1:x2 + 1]
Image.fromarray(rgba, "RGBA").save(dst, dpi=(300, 300))
print(dst, rgba.shape[1], "x", rgba.shape[0])
