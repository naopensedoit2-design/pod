"""Recorta as camisetas da campanha das fotos da loja (fundo branco) para PNG transparente.
Uso: python3 design/campanhas/pressa/recorta.py → design/campanhas/pressa/pecas/*.png"""
import os, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
sys.path.insert(0, os.path.join(R, "design/tools/.pylib"))
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

AQUI = os.path.dirname(os.path.abspath(__file__)); os.makedirs(AQUI + "/pecas", exist_ok=True)
MOCKUP = os.path.join(R, "design/tools/.cache/mockups/40-off-white-back.png")
PECAS = {
    "go-slow": "c12/go-slow-off-white-1-costas.webp",
    "manga-rosa": "c03/v2/camiseta-manga-rosa-brasiliano-mrb2-off-white-1-costas.webp",
    "caipirinha": "c09/caip-off-white-1-costas.webp",
    "caramelo": "c03/v1/camiseta-caramelo-car2-off-white-1-costas.webp",
    "creative-juice": "c09/cj2-off-white-1-costas.webp",
    "torra-lenta": "c04/v1/torra-lenta-tld3-azul-marinho-1-costas.webp",
}
m0 = np.asarray(Image.open(MOCKUP).getchannel("A")) > 127
my, mx = np.where(m0); m0 = Image.fromarray((m0[my.min():my.max() + 1, mx.min():mx.max() + 1] * 255).astype(np.uint8))
for nome, src in PECAS.items():
    a = np.asarray(Image.open(f"{R}/public/products/{src}").convert("RGB")).astype(np.float32)
    f = ndi.gaussian_filter(a, (1.2, 1.2, 0))
    if nome == "torra-lenta": peca = f.max(2) < 120
    else: peca = f.max(2) - f.min(2) > 5.5
    peca = ndi.binary_opening(ndi.binary_fill_holes(ndi.binary_closing(peca, iterations=3)), iterations=6)
    lab, n = ndi.label(peca); peca = lab == 1 + np.argmax(ndi.sum(peca, lab, range(1, n + 1)))
    ys, xs = np.where(peca); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    print(nome, (x1 - x0, y1 - y0), "proporção", round((x1 - x0) / (y1 - y0), 3), "mockup", round(m0.width / m0.height, 3))
    if nome == "torra-lenta":
        macia = ndi.gaussian_filter(ndi.binary_erosion(peca, iterations=3).astype(np.float32), 2.6)
    else:
        cheia = np.zeros(peca.shape, np.float32)
        cheia[y0:y1, x0:x1] = np.asarray(m0.resize((x1 - x0, y1 - y0), Image.LANCZOS)) / 255
        macia = ndi.gaussian_filter(ndi.grey_erosion(cheia, size=(5, 5)), 2.6)
    peca = ndi.binary_erosion(macia > 0.5, iterations=4)
    _, (iy, ix) = ndi.distance_transform_edt(~peca, return_indices=True)
    alfa = np.clip((macia - 0.35) / 0.3, 0, 1) * 255
    im = Image.fromarray(np.dstack([a[iy, ix], alfa]).astype(np.uint8), "RGBA"); im.crop(im.getchannel("A").getbbox()).save(f"{AQUI}/pecas/{nome}.png")
