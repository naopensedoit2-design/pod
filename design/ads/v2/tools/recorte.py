"""Recorta a camiseta da foto plana (fundo branco puro) e salva PNG com transparência."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

def recorte(src, dst, thr=10, gmin=150, ntol=6):
    im = Image.open(src).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    d = (255 - a).max(axis=2)            # distância do branco
    neutral = (a.max(axis=2) - a.min(axis=2)) < ntol  # cinza neutro (sombra)
    bgcand = (d < thr) | (neutral & (d < 200) & (a.mean(axis=2) > gmin))
    m = Image.fromarray(np.where(bgcand, 255, 0).astype(np.uint8)).copy()
    w, h = m.size
    for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]:
        if m.getpixel(p) == 255:
            ImageDraw.floodfill(m, p, 128)
    bg = np.asarray(m) == 128
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8))
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert("RGBA"); out.putalpha(alpha)
    out = out.crop(out.getbbox())
    out.save(dst)

if __name__ == "__main__":
    recorte(sys.argv[1], sys.argv[2], gmin=int(sys.argv[3]) if len(sys.argv) > 3 else 150, ntol=int(sys.argv[4]) if len(sys.argv) > 4 else 6)
