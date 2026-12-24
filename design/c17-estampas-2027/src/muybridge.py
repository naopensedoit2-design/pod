#!/usr/bin/env python3
"""Recorta os 10 quadros do corredor da prancha de Muybridge (domínio público), isola a figura e
monta uma grade em tons de cinza (fundo preto) no tamanho final, 300 DPI, pronta para a retícula."""
import os, sys
_lib = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools', '.pylib')
if os.path.isdir(_lib): sys.path.insert(0, _lib)
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS = None
here = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(here, '..', 'fontes', 'hi', 'Man_in_pelvis_cloth_running_at_a_half-mile_gait__rbm-QP301M8-1887-060_.jpg')
img = Image.open(src).convert('L')
crop = img.crop((940, 690, 2900, 1650))
A = np.asarray(crop).astype(np.float32)
# caixas dos quadros no recorte (x0, x1) e linha do chão de cada fileira
xs = [(42, 399), (410, 780), (791, 1158), (1169, 1536), (1547, 1918)]
rows = [(35, 418), (497, 874)]  # topo, corte no chão
PXMM = 300 / 25.4
# Oito dos dez quadros: nos quadros 4 e 5 a perna de apoio some atrás da sombra da prancha original e a segmentação quebra.
# Grade final 4 x 2 (quadros 1, 2, 3, 6 / 7, 8, 9, 10 da prancha).
SEL = [(0, 0), (0, 1), (0, 2), (1, 0), (1, 1), (1, 2), (1, 3), (1, 4)]
cw_mm, ch_mm, gx_mm, gy_mm = 78, 88, 10, 14
cw, ch = round(cw_mm * PXMM), round(ch_mm * PXMM)
W = round((4 * cw_mm + 3 * gx_mm) * PXMM); H = round((2 * ch_mm + gy_mm) * PXMM)
out = Image.new('L', (W, H), 0)
frames = {}
for r, (y0, yg) in enumerate(rows):
    for c, (x0, x1) in enumerate(xs):
        if (r, c) not in SEL:
            continue
        gi = SEL.index((r, c))
        box = A[y0:yg, x0:x1]
        box = ndi.median_filter(box, size=(5, 1))
        bg = float(np.percentile(box, 45))
        strong = box > bg + 62
        sm = ndi.gaussian_filter(box, 2.2)
        weak = sm > bg + 17
        strong = ndi.binary_opening(strong, structure=np.ones((3, 3)))
        m = ndi.binary_propagation(strong, mask=weak)
        m = ndi.binary_opening(m, structure=np.ones((3, 3)))
        m = ndi.binary_closing(m, structure=np.ones((5, 5)))
        m = ndi.binary_fill_holes(m)
        lab, n = ndi.label(m)
        if n > 1:
            sizes = np.array(ndi.sum(m, lab, range(1, n + 1)))
            keep = []
            for i, z in enumerate(sizes):
                ys, xs_ = np.where(lab == i + 1)
                touches = xs_.min() == 0 or xs_.max() == m.shape[1] - 1
                hh = ys.max() - ys.min() + 1
                low = ys.max() >= m.shape[0] - 8 and hh < 0.12 * m.shape[0]
                if z >= 0.03 * sizes.max() and (not touches or z >= 0.12 * sizes.max()) and not low:
                    keep.append(i + 1)
            m = np.isin(lab, keep)
        mf = ndi.gaussian_filter(m.astype(np.float32), 1.1) > 0.5
        tone = np.clip((box - bg) / (225 - bg), 0, 1) ** 0.8
        tone = np.where(mf, 0.18 + 0.82 * tone, 0).astype(np.float32)
        # alinha pelo chão: o corte inferior fica na base da célula
        h0, w0 = tone.shape
        scale = (ch * 0.96) / h0
        im = Image.fromarray((tone * 255).astype(np.uint8)).resize((round(w0 * scale), round(h0 * scale)), Image.LANCZOS)
        ox = (gi % 4) * (cw + round(gx_mm * PXMM)) + (cw - im.width) // 2
        oy = (gi // 4) * (ch + round(gy_mm * PXMM)) + (ch - im.height)
        out.paste(im, (ox, oy))
        frames[(r, c)] = (im, ox, oy)
out.save(os.path.join(here, '..', 'fontes', 'muy-grade.png'), dpi=(300, 300))
# um quadro isolado para o peito (quadro 8), 9 cm de altura
im = frames[(1, 2)][0]
side = round(9 * 10 * PXMM)
im2 = im.resize((round(im.width * side / im.height), side), Image.LANCZOS)
im2.save(os.path.join(here, '..', 'fontes', 'muy-q8.png'), dpi=(300, 300))
print('ok', W, H, im2.size)


def tinta(path_in, path_out, ink=(241, 230, 204), cut=0.36, blur=1.6):
    """Cinza -> silhueta de uma tinta só (alfa binário): o claro vira tinta, as sombras fundas viram corte (linoleogravura)."""
    g = np.asarray(Image.open(path_in).convert('L')).astype(np.float32) / 255
    g = ndi.gaussian_filter(g, blur)
    b = g > cut
    b = ndi.binary_opening(b, structure=np.ones((3, 3)))
    lab, n = ndi.label(b)
    if n:
        sizes = np.array(ndi.sum(b, lab, range(1, n + 1)))
        objs = ndi.find_objects(lab)
        # cisco da prancha (pontos, traços finos de régua, pedaços de número) sai; mão e pé soltos, que são maiores, ficam
        def ok(i, z):
            sl = objs[i]; hh = sl[0].stop - sl[0].start; ww = sl[1].stop - sl[1].start
            return z >= 400 and not (hh <= 14 and ww >= 3 * hh)
        b = np.isin(lab, [i + 1 for i, z in enumerate(sizes) if ok(i, z)])
    rgba = np.zeros(b.shape + (4,), np.uint8)
    rgba[..., 0], rgba[..., 1], rgba[..., 2] = ink
    rgba[..., 3] = b * 255
    Image.fromarray(rgba, 'RGBA').save(path_out, dpi=(300, 300))

fo = os.path.join(here, '..', 'fontes')
tinta(os.path.join(fo, 'muy-grade.png'), os.path.join(fo, 'muy-grade-tinta.png'))
tinta(os.path.join(fo, 'muy-q8.png'), os.path.join(fo, 'muy-q8-tinta.png'))
