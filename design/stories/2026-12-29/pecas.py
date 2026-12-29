"""Peças com fundo transparente (≈2000 px de largura) para os stories: mockup liso + arte de impressão da YouDraw, em artes/
(new-luxury, pace, lucky, e08: baixar de lá, não ficam no repositório). Uso: python3 design/stories/2026-12-29/pecas.py"""
import os, sys
A = os.path.dirname(os.path.abspath(__file__)); R = os.path.abspath(os.path.join(A, "../../.."))
sys.path.insert(0, os.path.join(R, "design/tools"))
import numpy as np
from PIL import Image
import photos

os.makedirs(f"{A}/pecas", exist_ok=True)
for nome, base, cor, pl, escuro, franja in [
    ("new-luxury", "43", "Off-White", (.356, .245, .288, .428), False, 0),
    ("pace", "81", "Off White", (.326, .2418, .349, .3992), False, 3),
    ("lucky", "81", "Azul Mediterrâneo", (.324, .2417, .352, .3985), True, 0),
    ("e08", "34", "Marrom", (.296, .1788, .406, .2123), True, 0),
]:
    m = photos.mockup_file(base, cor, "back"); q = (0, 0, 1000, 1000)
    f = np.asarray(photos.render(m, f"{A}/artes/{nome}.png", dict(zip(("x", "y", "width", "height"), pl)), q, (2000, 2000), escuro, shadow=False, fringe=franja)).astype(np.float32)
    tecido, a = photos.smooth_shirt(Image.open(m).convert("RGBA"), (2000, 2000), 2.0, franja)
    im = Image.fromarray(np.dstack([np.where(a > 0.985, f, tecido), a[..., 0] * 255]).clip(0, 255).astype(np.uint8), "RGBA")
    im = im.crop(im.getchannel("A").getbbox()); im.save(f"{A}/pecas/{nome}.png"); print(nome, im.size)
