"""New Luxury no corpo: a estampa REAL de impressão sobre as fotos de modelo com camiseta lisa que já temos (design/modelos/origem), em
estúdio claro. Tamanho da estampa na proporção da peça (46% da largura do corpo da camiseta). Uso: python3 modelo.py [saida]"""
import os, sys
A = os.path.dirname(os.path.abspath(__file__)); R = os.path.abspath(os.path.join(A, "../../.."))
sys.path.insert(0, os.path.join(R, "design/tools/.pylib"))
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

UP = 1.6
J = {
    # corpo: costuras laterais (x) na altura do peito; topo: y do começo da estampa; corte 3:4 (x0, y0, largura)
    "branca": dict(foto="m2-homem-branca", arte="costas-branco", corpo=(458, 1128), cx=792, topo=640, rot=0.6, corte=(214, 24, 1108), sat=.35, alvo=248, tom=(246, 246, 247)),
    "off-white": dict(foto="m1-homem-offwhite", arte="costas-off", corpo=(445, 1132), cx=783, topo=668, rot=0.4, corte=(222, 74, 1116), sat=.8, alvo=243, tom=(253, 246, 236)),
}
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(A, "modelo")
os.makedirs(out, exist_ok=True)
for nome, j in J.items():
    im = Image.open(f"{R}/design/modelos/origem/{j['foto']}.png").convert("RGB")
    im = im.resize((round(im.width * UP), round(im.height * UP)), Image.LANCZOS)
    f = np.asarray(im).astype(np.float32); H, W = f.shape[:2]
    # luz do estúdio: branco medido no fundo (cantos de cima) e na camiseta
    u = lambda v: int(v * UP)
    fundo = np.median(f[u(60):u(330), u(1150):u(1480)].reshape(-1, 3), 0)
    f = f * (fundo.mean() / fundo) ** (0.95 if nome == "branca" else 0.7)
    lum = f.mean(2, keepdims=True); claro = np.clip((lum - 120) / 60, 0, 1)
    f = lum + (f - lum) * (1 - claro * (1 - j["sat"]))
    peito = f[u(700):u(1300), u(j["corpo"][0] + 40):u(j["corpo"][1] - 40)].mean(2)
    g = j["alvo"] / np.percentile(peito, 88)
    # sobe os claros e preserva a pele e o cabelo
    k = 1 + (g - 1) * np.clip((lum - 40) / 130, 0.25, 1); f = f * k
    f = np.where(f > 225, 225 + 30 * (1 - np.exp(-(f - 225) / 30)), f)
    # malha no tom certo da peça (a neutralização deixa a off-white esverdeada)
    c = np.median(f[u(700):u(1300), u(j["corpo"][0] + 40):u(j["corpo"][1] - 40)].reshape(-1, 3), 0); tom = np.array(j["tom"], np.float32)
    f = f * (1 + ((tom / tom.mean()) / (c / c.mean()) - 1) * claro)
    # estampa
    arte = Image.open(f"{A}/artes/{j['arte']}.png").convert("RGBA")
    w = (j["corpo"][1] - j["corpo"][0]) * 0.46 * 1.09 * UP; h = w * arte.height / arte.width
    a = arte.convert("RGBa").resize((round(w), round(h)), Image.LANCZOS).convert("RGBA").rotate(j["rot"], Image.BICUBIC, expand=True)
    cam = np.zeros((H, W, 4), np.float32); x = round(j["cx"] * UP - a.width / 2); y = round(j["topo"] * UP)
    b = np.asarray(a.convert("RGBa")).astype(np.float32); cam[y:y + a.height, x:x + a.width] = b
    L = f.mean(2); suave = ndi.gaussian_filter(L, 7 * UP)
    gx, gy = ndi.sobel(suave, 1), ndi.sobel(suave, 0); m = 5.0 * UP / max(np.percentile(np.abs(np.hypot(gx, gy)[y:y + a.height, x:x + a.width]), 97), 1e-3)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    cam = np.dstack([ndi.map_coordinates(cam[..., c], [yy + np.clip(gy * m, -7 * UP, 7 * UP), xx + np.clip(gx * m, -7 * UP, 7 * UP)], order=1) for c in range(4)])
    al = ndi.gaussian_filter(cam[..., 3], .55)[..., None] / 255; cor = cam[..., :3] / np.maximum(cam[..., 3:], 1) * 255
    ref = np.percentile(L[y:y + a.height, x:x + a.width], 85); luz = np.clip(ndi.gaussian_filter(L, 1.2) / ref, .55, 1.06)[..., None]
    trama = (L - ndi.gaussian_filter(L, 1.8))[..., None]
    tinta = np.clip(cor * luz ** .9 + 10 * luz + trama * .9, 0, 255)
    f = f * (1 - al * .965) + tinta * al * .965
    rng = np.random.default_rng(7); f += ndi.gaussian_filter(rng.normal(0, 1, (H, W)), .7)[..., None] * 2.2
    cx0, cy0, cw = [u(v) for v in j["corte"]]
    Image.fromarray(f.clip(0, 255).astype(np.uint8)).crop((cx0, cy0, cx0 + cw, cy0 + round(cw * 4 / 3))).resize((1500, 2000), Image.LANCZOS).save(f"{out}/new-luxury-{nome}-modelo-costas.jpg", quality=95)
