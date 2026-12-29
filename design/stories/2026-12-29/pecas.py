"""Peças com fundo transparente para os stories, a partir das fotos da loja (1500x2000) e da silhueta do mockup.
Uso: python3 design/stories/2026-12-29/pecas.py"""
import os, sys
A = os.path.dirname(os.path.abspath(__file__)); R = os.path.abspath(os.path.join(A, "../../.."))
sys.path.insert(0, os.path.join(R, "design/tools"))
import numpy as np
from PIL import Image
import photos

for nome, foto, base, cor, franja in [
    ("new-luxury", "new-luxury-off-white-1-costas", "43", "Off-White", 0),
    ("pace", "ninguem-perguntou-o-pace-v2-off-white-1-costas", "81", "Off White", 3),
    ("lucky", "lucky-azul-mediterraneo-1-costas", "81", "Azul Mediterrâneo", 0),
    ("e08", "e08-marrom-1-costas", "34", "Marrom", 0),
]:
    m = photos.mockup_file(base, cor, "back")
    x0, y0, x1, y1 = photos.full_frame(m)
    s = Image.open(m).convert("RGBA")
    pad = Image.new("RGBA", (int(round(x1 - x0)), int(round(y1 - y0))), (0, 0, 0, 0))
    pad.paste(s.crop((max(0, int(x0)), max(0, int(y0)), min(1000, int(x1)), min(1000, int(y1)))), (max(0, -int(x0)), max(0, -int(y0))))
    tecido, a = photos.smooth_shirt(pad, (1500, 2000), 1500 / (x1 - x0), franja)
    f = np.asarray(Image.open(f"{R}/public/products/c17/v1/{foto}.webp").convert("RGB")).astype(np.float32)
    rgb = np.where(a > 0.985, f, tecido)
    im = Image.fromarray(np.dstack([rgb, a[..., 0] * 255]).clip(0, 255).astype(np.uint8), "RGBA")
    im = im.crop(im.getchannel("A").getbbox()); im.save(f"{A}/pecas/{nome}.png"); print(nome, im.size)
