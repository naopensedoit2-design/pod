#!/usr/bin/env python3
"""Prepara assets/ (artes planas e recortes de detalhe) a partir dos arquivos de design do repositório."""
import os
from PIL import Image

D = os.path.dirname(os.path.abspath(__file__))
R = os.path.abspath(D + '/../../..') + '/'
os.makedirs(D + '/assets', exist_ok=True)
arts = {
    'e03': 'design/c01-lancamento/max/E03-costas-off.png', 'e07': 'design/c01-lancamento/max/E07-costas-off.png',
    'e02': 'design/c01-lancamento/max/E02-costas-off.png', 'car': 'design/c02-brasiliano/CAR-costas.png',
    'mrb': 'design/c02-brasiliano/MRB-costas.png', 'tl': 'design/c01-lancamento/max/TL-costas.png',
    'e01': 'design/e01-social-club/E01-costas-600dpi.png',
}
for k, p in arts.items():
    im = Image.open(R + p).convert('RGBA'); im.thumbnail((1800, 1800), Image.LANCZOS); im.save(f'{D}/assets/{k}.png')

def macro(src, out, w, cx, cy=None, y0=None, size=(1080, 1040)):
    im = Image.open(R + 'design/modelos/out/' + src + '.png').convert('RGB')
    h = int(w * size[1] / size[0])
    if y0 is None: y0 = cy - h // 2
    x0 = cx - w // 2
    im.crop((x0, y0, x0 + w, y0 + h)).resize(size, Image.LANCZOS).save(f'{D}/assets/{out}', quality=93)

# E02 Run Club (preta): emblema inteiro. E01 (off-white): estampa e regras, sem o rosto.
macro('pack-02-e02-preta-2x', 'macro-e02.jpg', 1300, 1791, cy=1607 - 85)
macro('pack-01-e01-classic-off-2x', 'macro-e01.jpg', 960, 1792, y0=716)
# fotos de ambiente (Higgsfield, 15/12/2026): 896x1120 -> 1080x1350
from PIL import ImageFilter
for f in sorted(os.listdir(D + '/fotos')):
    if f.endswith('.jpg'):
        im = Image.open(D + '/fotos/' + f).convert('RGB').resize((1080, 1350), Image.LANCZOS)
        im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
        im.save(D + '/assets/foto-' + f[1:], quality=94)
print('assets ok')
