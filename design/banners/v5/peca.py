"""Camiseta New Luxury com fundo transparente para o banner. Uso: python3 design/banners/v5/peca.py"""
import os, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
sys.path.insert(0, os.path.join(R, "design/tools"))
import numpy as np
from PIL import Image
import photos

J = os.path.join(R, "design/c17-janeiro/new-luxury")
os.makedirs(f"{R}/design/banners/v5/pecas", exist_ok=True)
PL = {"back": {"x": .356, "y": .245, "width": .288, "height": .428}, "front": {"x": .345, "y": .318, "width": .312, "height": .0385}}
for nome, cor, lado, arte in [("costas-off", "Off-White", "back", "costas-off"), ("costas-chumbo", "Chumbo", "back", "costas-chumbo"), ("frente-off", "Off-White", "front", "frente-off")]:
    m = photos.mockup_file("43", cor, lado)
    q = (0, 0, 1000, 1000)
    rgb = np.asarray(photos.render(m, f"{J}/artes/{arte}.png", PL[lado], q, (2000, 2000), cor == "Chumbo", shadow=False))
    _, a = photos.smooth_shirt(Image.open(m).convert("RGBA"), (2000, 2000), 2.0)
    base, _ = photos.smooth_shirt(Image.open(m).convert("RGBA"), (2000, 2000), 2.0)
    out = np.where(a > 0.98, rgb, base)  # na borda, a cor do tecido sem o branco do fundo
    im = Image.fromarray(np.dstack([out, a[..., 0] * 255]).clip(0, 255).astype(np.uint8), "RGBA")
    im.crop(im.getchannel("A").getbbox()).save(f"{R}/design/banners/v5/pecas/{nome}.png")
