"""Recorta camisetas das fotos da loja (fundo branco) para PNG transparente. Uso: python3 design/banners/v4/recorta.py"""
import os, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
sys.path.insert(0, os.path.join(R, "design/tools/.pylib"))
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

MOCKUP = os.path.join(R, "design/tools/.cache/mockups/40-off-white-back.png")  # baixado por mockup_file (photos.py)
PECAS = {
    "running-late": "c12/running-late-club-off-white-1-costas.webp",
    "run-club": "c02/v1/camiseta-e02-run-club-off-white-off-white-1-costas.webp",
    "manga-rosa": "c02/v2/camiseta-manga-rosa-botanica-off-white-1-costas.webp",
    "torra-lenta": "c04/v1/torra-lenta-tld3-azul-marinho-1-costas.webp",
    "chess": "c02/v1/camiseta-e07-chess-dept-preta-preta-1-costas.webp",
    "go-slow": "c12/go-slow-off-white-1-costas.webp",
}
ESCURAS = {"torra-lenta", "chess"}
for nome, src in PECAS.items():
    a = np.asarray(Image.open(f"{R}/public/products/{src}").convert("RGB")).astype(np.float32)
    # a sombra da foto é cinza neutro: a malha off-white tem cor e a escura é escura
    f = ndi.gaussian_filter(a, (1.2, 1.2, 0))
    peca = (f.max(2) - f.min(2) > 5.5) if nome not in ESCURAS else (f.max(2) < 120)
    peca = ndi.binary_opening(ndi.binary_fill_holes(ndi.binary_closing(peca, iterations=3)), iterations=6)
    lab, n = ndi.label(peca)
    peca = lab == 1 + np.argmax(ndi.sum(peca, lab, range(1, n + 1)))
    ys, xs = np.where(peca)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    if nome in ESCURAS:
        macia = ndi.gaussian_filter(ndi.binary_erosion(peca, iterations=3).astype(np.float32), 2.6)
    else:
        # malha clara no fundo branco: a silhueta vem do mockup liso da YouDraw, que já é transparente
        m = np.asarray(Image.open(MOCKUP).getchannel("A")) > 127
        my, mx = np.where(m)
        m = Image.fromarray((m[my.min():my.max() + 1, mx.min():mx.max() + 1] * 255).astype(np.uint8))
        cheia = np.zeros(peca.shape, np.float32)
        cheia[y0:y1, x0:x1] = np.asarray(m.resize((x1 - x0, y1 - y0), Image.LANCZOS)) / 255
        macia = ndi.gaussian_filter(ndi.grey_erosion(cheia, size=(5, 5)), 2.6)
    peca = ndi.binary_erosion(macia > 0.5, iterations=4)
    # cor de dentro estendida para fora: sem halo branco na borda
    _, (iy, ix) = ndi.distance_transform_edt(~peca, return_indices=True)
    alfa = np.clip((macia - 0.35) / 0.3, 0, 1) * 255
    im = Image.fromarray(np.dstack([a[iy, ix], alfa]).astype(np.uint8), "RGBA")
    im.crop(im.getchannel("A").getbbox()).save(f"{R}/design/banners/v4/pecas/{nome}.png")

# Ecobag do brinde: bege no fundo branco, com o vão da alça vazado
a = np.asarray(Image.open(f"{R}/public/products/eco/v2/ecobag-sabadin-1-frente.webp").convert("RGB")).astype(np.float32)
f = ndi.gaussian_filter(a, (1.2, 1.2, 0))
bolsa = ndi.binary_opening(ndi.binary_closing(f.max(2) - f.min(2) > 14, iterations=2), iterations=3)
lab, n = ndi.label(bolsa)
bolsa = lab == 1 + np.argmax(ndi.sum(bolsa, lab, range(1, n + 1)))
furos, n = ndi.label(~bolsa)
for i in range(1, n + 1):
    if (furos == i).sum() < 4000:
        bolsa |= furos == i
macia = ndi.gaussian_filter(ndi.binary_erosion(bolsa, iterations=2).astype(np.float32), 2.2)
_, (iy, ix) = ndi.distance_transform_edt(~ndi.binary_erosion(bolsa, iterations=4), return_indices=True)
im = Image.fromarray(np.dstack([a[iy, ix], np.clip((macia - 0.35) / 0.3, 0, 1) * 255]).astype(np.uint8), "RGBA")
im.crop(im.getchannel("A").getbbox()).save(f"{R}/design/banners/v4/pecas/ecobag.png")
