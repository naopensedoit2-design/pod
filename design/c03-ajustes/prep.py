#!/usr/bin/env python3
"""C03: ajustes pedidos pelo dono em 01/12.
- Caramelo: só o cachorro sai da arte original (o texto será digitado de novo, reto e com as letras vazadas).
- Manga Rosa Brasiliano: sai a palavra solta "BRASILIANO" do rodapé (entra "COLEÇÃO “BRASILIANO”").
- Torra Lenta clara: as letras creme viram café escuro, para ler em camiseta branca, off-white e bege. A ilustração não muda.
"""
import os, sys
H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(H, '../tools/.pylib'))
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS = None
O = os.path.join(H, '../c02-brasiliano/origem/')
W = os.path.join(H, 'work/')
EIGHT = np.ones((3, 3))

def up3(rgb, al, name):
    op = al >= 0.5
    ys, xs = np.nonzero(op)
    rgb, al = rgb[ys.min():ys.max() + 1, xs.min():xs.max() + 1], al[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    h, w = al.shape
    pm = Image.fromarray((rgb * al[..., None]).astype(np.uint8)).resize((w * 3, h * 3), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.5, 60, 2))
    A = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).resize((w * 3, h * 3), Image.LANCZOS)).astype(np.float32) / 255
    c = np.asarray(pm).astype(np.float32) / np.maximum(A[..., None], 1e-3)
    out = np.dstack([np.clip(c, 0, 255).astype(np.uint8), ((A >= 0.5) * 255).astype(np.uint8)])
    Image.fromarray(out, 'RGBA').save(W + name, dpi=(300, 300))
    print(name, out.shape[1], 'x', out.shape[0])

# Caramelo: fundo branco -> alfa pela brancura; fica só o maior componente (o cachorro)
rgb = np.asarray(Image.open(O + 'caramelo.webp').convert('RGB')).astype(np.float32)
mn = rgb.min(axis=2)
# o "Caramelo" original encosta na orelha: tudo que é azul (o texto) sai antes de achar o cachorro
azul = (rgb[..., 2] > rgb[..., 0] + 25) & (rgb[..., 2] > rgb[..., 1] + 5)
azul = ndi.binary_dilation(azul, iterations=2)
rgb[azul] = 255
mn = rgb.min(axis=2)
lab, n = ndi.label(mn < 235)
sz = ndi.sum(mn < 235, lab, range(1, n + 1))
dog = ndi.binary_fill_holes(ndi.binary_dilation(lab == (np.argmax(sz) + 1), iterations=6))
al = np.clip((255 - mn) / 45.0, 0, 1)
al = np.where(dog, np.maximum(al, ndi.binary_erosion(dog, iterations=8) * 1.0), 0)
c = (rgb - (1 - al[..., None]) * 255) / np.maximum(al[..., None], 1e-3)
up3(np.clip(c, 0, 255), al, 'car-cachorro.png')

# Manga Rosa Brasiliano: tira tudo abaixo da fruta (a palavra BRASILIANO)
a = np.asarray(Image.open(O + 'manga-brasiliano.webp').convert('RGBA')).astype(np.float32)
op = a[..., 3] > 127
lab, n = ndi.label(op, structure=EIGHT)
sz = ndi.sum(op, lab, range(1, n + 1))
fruta = lab == (np.argmax(sz) + 1)
fundo_fruta = np.nonzero(fruta.any(axis=1))[0].max()
al = a[..., 3] / 255
al[fundo_fruta + 8:, :] = 0
up3(a[..., :3], al, 'mrb-sem-rodape.png')

# Torra Lenta clara: componentes creme fora da ilustração viram café escuro
T = os.path.join(H, '../c01-lancamento/max/')
for nome in ('TL-costas.png', 'TL-frente.png'):
    im = Image.open(T + nome)
    dpi = im.info.get('dpi', (300, 300))
    a = np.asarray(im.convert('RGBA')).copy()
    op = a[..., 3] > 127
    lab, n = ndi.label(op, structure=EIGHT)
    sz = ndi.sum(op, lab, range(1, n + 1))
    big = np.argmax(sz) + 1 if nome == 'TL-costas.png' else -1   # na frente só há texto
    rgbf = a[..., :3].astype(np.float32)
    creme = (rgbf.min(axis=2) > 150) & (rgbf.max(axis=2) - rgbf.min(axis=2) < 70)
    alvo = op & (lab != big) & ~ndi.binary_dilation(lab == big, iterations=2) if big > 0 else op
    # dentro dos componentes de texto, tudo que é claro vira café (antisserrilhado incluído)
    comp_texto = np.isin(lab, np.unique(lab[alvo & creme]))
    if big > 0:
        comp_texto &= lab != big
    if big > 0:
        # o título "Torra Lenta" encosta nas folhas (vira parte da ilustração): recolore o creme na faixa do título inteira,
        # usando a altura do maior componente de texto (o "T" solto) como faixa
        ids = [i for i in np.unique(lab[comp_texto]) if i > 0]
        tam = {i: int((lab == i).sum()) for i in ids}
        t_id = max(ids, key=lambda i: tam[i])
        ys = np.nonzero((lab == t_id).any(axis=1))[0]
        m = int((ys.max() - ys.min()) * 0.15)
        faixa = np.zeros_like(op)
        faixa[0:ys.max() + m, :] = True  # do topo até o pé do título: a laçada do "L" sobe mais que o "T"
        # só o creme quente das letras (vermelho >= verde); o brilho das folhas é esverdeado e fica como está
        quente = (rgbf[..., 0] >= rgbf[..., 1]) & (rgbf[..., 0] - rgbf[..., 2] > 8)
        comp_texto |= faixa & op & creme & quente
    cafe = np.array([59, 38, 25], np.uint8)  # #3B2619
    a[comp_texto, :3] = cafe
    Image.fromarray(a, 'RGBA').save(W + nome.replace('.png', '-clara.png'), dpi=dpi)
    print(nome, 'componentes recoloridos:', len(np.unique(lab[comp_texto])), 'px', int(comp_texto.sum()))
