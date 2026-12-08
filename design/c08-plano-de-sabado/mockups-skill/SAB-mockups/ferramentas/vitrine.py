#!/usr/bin/env python3
"""Vitrine realista sem crédito: estampa sobre as fotos lisas da YouDraw, com luz, dobra e trama do tecido.

Para cada item (arte de costas e/ou peito + base + cor), gera imagens 1080 x 1080 para carrossel:
  <nome>-costas.jpg, <nome>-frente.jpg, <nome>-detalhe-costas.jpg, <nome>-detalhe-peito.jpg

Uso:
  python3 design/tools/vitrine.py lote.json --out pasta/        (lote = lista de itens, ver abaixo)
  python3 design/tools/vitrine.py --costas a.png --peito b.png --base 40 --cor Off-White --nome X --out pasta/

Item do lote: {"nome": "SAB-off-classic-off-white", "grupo": "off", "costas": "...png", "peito": "...png", "base": "40", "cor": "Off-White"}
Opcional no item: "back_top" (cm abaixo da gola, padrão 8), "front_top" (7.8), "front_offset" (cm; padrão da base).

Posição igual à do preview.js/produce.js (mockups.json): o que se vê aqui é o que vai para a YouDraw.
Realismo: a arte é colocada no tamanho real (cm por px da foto), escurece e clareia com a luz da foto,
entorta de leve nas dobras e herda a trama do tecido. A tinta continua opaca, como no DTF.
"""
import argparse, json, os, sys, unicodedata, re
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # design/
BASES = json.load(open(os.path.join(ROOT, "tools", "mockups.json")))
LISOS = os.path.join(ROOT, "mockups-youdraw")
OUT_PX = 1080


def slug(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def foto_lisa(base, cor, lado):
    """Foto lisa local (design/mockups-youdraw/<categoria>/<base>/<cor>-<frente|costas>.jpg)."""
    for root, _, files in os.walk(LISOS):
        if "info.json" in files:
            info = json.load(open(os.path.join(root, "info.json")))
            if str(info.get("id")) != str(base):
                continue
            for c in info["cores"]:
                if slug(c["nome"]) == slug(cor):
                    if not c.get("disponivel_para_criar", True):
                        print(f"aviso: {cor} na base {base} não está disponível para criar produto", file=sys.stderr)
                    return os.path.join(root, c["frente" if lado == "front" else "costas"])
    raise SystemExit(f"sem foto lisa para base {base} / {cor}")


def geometria(base, cor, lado):
    b = BASES[str(base)]
    cores = b["colors"]
    nome = next((k for k in cores if slug(k) == slug(cor)), None)
    c = cores.get(nome) if nome else None
    # cor sem medição: herda da cor irmã indicada, ou da Off-White da mesma base
    while c is not None and "geometry_from" in c and lado not in c:
        c = cores[c["geometry_from"]]
    if c is None or lado not in c:
        irma = next((k for k in cores if slug(k) in ("off-white",)), next(iter(cores)))
        c = cores[irma]
        while "geometry_from" in c and lado not in c:
            c = cores[c["geometry_from"]]
    return c[lado], b


def arte_cm(path):
    im = Image.open(path)
    dpi = im.info.get("dpi", (300, 300))[0] or 300
    if dpi < 30:
        dpi = 300
    return im, im.width / dpi * 2.54, im.height / dpi * 2.54


def placement(base, cor, lado, wcm, hcm, item):
    g, b = geometria(base, cor, lado)
    s = b["cm_per_px"]
    wpx, hpx = wcm / s, hcm / s
    if lado == "front":
        off = item.get("front_offset", b.get("front_offset_cm", 10.0))
        left = g["cx"] + off / s - wpx / 2
        top = g["seam"] + item.get("front_top", 7.8) / s
    else:
        left = g["cx"] + item.get("back_offset", 0) / s - wpx / 2
        top = g["seam"] + item.get("back_top", 8.0) / s
    return left, top, wpx, hpx


def gauss(a, sigma):
    k = int(sigma * 3) * 2 + 1
    return cv2.GaussianBlur(a, (k, k), sigma)


def mapas_de_luz(ph):
    """Mapas na resolução da foto (1000 px): relevo para as dobras, luz local e trama. Leves de calcular."""
    lum = ph @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    eps = 0.035
    rel = gauss(lum, 9)
    gy, gx = np.gradient(rel)
    sombra = np.clip((gauss(lum, 0.8) + eps) / (gauss(lum, 55) + eps), 0.55, 1.35)
    trama = np.clip((lum + eps) / (gauss(lum, 2.0) + eps), 0.85, 1.15)
    return lum, gx, gy, sombra, trama


def compor(foto, arte_path, base, cor, lado, item, esc=2, regiao=None):
    """Compõe a arte sobre a foto lisa. esc = px de saída por px da foto; regiao = (x0, y0, x1, y1) em px da foto
    (None = foto inteira). Devolve (RGB float 0-1, caixa da estampa em px da foto)."""
    # a geometria (mockups.json) vale para a foto em 1000 px; algumas fotos locais vêm em 1254 ou 2000 px
    nat = np.asarray(Image.open(foto).convert("RGB"), dtype=np.float32) / 255.0
    f = nat.shape[1] / 1000.0
    ph = cv2.resize(nat, (1000, 1000), interpolation=cv2.INTER_AREA) if f != 1 else nat
    H0, W0 = 1000, 1000
    rx0, ry0, rx1, ry1 = regiao or (0, 0, W0, H0)
    lum, gx, gy, sombra, trama = mapas_de_luz(ph)

    im, wcm, hcm = arte_cm(arte_path)
    left, top, wpx, hpx = placement(base, cor, lado, wcm, hcm, item)
    if left < 0 or top < 0 or left + wpx > W0 or top + hpx > H0:
        raise SystemExit(f"a arte sai do mockup: base {base} {cor} {lado}")

    # intensidade das dobras: até ~2 px da foto (ou seja, ~2 mm no tecido) onde o relevo é mais forte
    bx0, by0, bx1, by1 = int(left), int(top), int(left + wpx) + 1, int(top + hpx) + 1
    gmag = np.hypot(gx, gy)[by0:by1, bx0:bx1]
    amp = 2.0 / max(1e-5, float(np.percentile(gmag, 98)))
    dx = np.clip(gx * amp, -2.0, 2.0)
    dy = np.clip(gy * amp, -2.0, 2.0)
    escura = float(np.median(lum[by0:by1, bx0:bx1])) < 0.35

    def sobe(m, interp=cv2.INTER_CUBIC):
        c = m[ry0:ry1, rx0:rx1]
        return cv2.resize(c, ((rx1 - rx0) * esc, (ry1 - ry0) * esc), interpolation=interp)

    # fundo: recorte da foto na resolução nativa (mais trama de verdade quando a foto é maior)
    nc = nat[int(ry0 * f):int(ry1 * f), int(rx0 * f):int(rx1 * f)]
    alvo = ((rx1 - rx0) * esc, (ry1 - ry0) * esc)
    base_img = cv2.resize(nc, alvo, interpolation=cv2.INTER_AREA if nc.shape[1] > alvo[0] else cv2.INTER_LANCZOS4).clip(0, 1)
    Hh, Ww = base_img.shape[:2]

    aw, ah = int(round(wpx * esc)), int(round(hpx * esc))
    art = np.asarray(im.convert("RGBA").resize((aw, ah), Image.LANCZOS), dtype=np.float32) / 255.0
    ox, oy = int(round((left - rx0) * esc)), int(round((top - ry0) * esc))
    layer = np.zeros((Hh, Ww, 4), np.float32)
    sx0, sy0 = max(0, -ox), max(0, -oy)
    tx0, ty0 = max(0, ox), max(0, oy)
    tx1, ty1 = min(Ww, ox + aw), min(Hh, oy + ah)
    if tx1 > tx0 and ty1 > ty0:
        layer[ty0:ty1, tx0:tx1] = art[sy0:sy0 + (ty1 - ty0), sx0:sx0 + (tx1 - tx0)]

    # 1. dobras: desloca a arte seguindo o relevo da luz, só dentro da área da estampa
    mx, my = np.meshgrid(np.arange(Ww, dtype=np.float32), np.arange(Hh, dtype=np.float32))
    layer = cv2.remap(layer, mx - sobe(dx) * esc, my - sobe(dy) * esc,
                      interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)

    # 2. luz local + trama do tecido aparecendo de leve através da película (tinta opaca, como no DTF)
    k = 0.75 if escura else 1.0
    luz = (sobe(sombra) ** k) * (sobe(trama) ** 0.35)
    rgb = layer[..., :3] * 0.97 * luz[..., None]
    a = gauss(layer[..., 3], 0.35 * esc)[..., None]
    out = base_img * (1 - a) + np.clip(rgb, 0, 1) * a
    return out, (left, top, wpx, hpx)


def salvar(arr, path):
    im = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8))
    im = im.resize((OUT_PX, OUT_PX), Image.LANCZOS)
    im.save(path, quality=92, subsampling=0)


def quadrado(cx, cy, lado, W=1000, H=1000):
    lado = int(round(min(lado, W, H)))
    x = int(round(min(max(0, cx - lado / 2), W - lado)))
    y = int(round(min(max(0, cy - lado / 2), H - lado)))
    return (x, y, x + lado, y + lado)


def gerar(item, out):
    """Quatro imagens 1080 x 1080: costas, detalhe das costas, frente, detalhe do peito."""
    out = os.path.join(out, item.get("grupo", ""))  # "grupo" opcional: subpasta (ex.: uma por combinação de cor)
    os.makedirs(out, exist_ok=True)
    nome, base, cor = item["nome"], str(item["base"]), item["cor"]
    feitos = []
    for lado, chave, rotulo in (("back", "costas", "costas"), ("front", "peito", "frente")):
        if not item.get(chave):
            continue
        foto = foto_lisa(base, cor, lado)
        img, (x, y, w, h) = compor(foto, item[chave], base, cor, lado, item, esc=2)
        p = os.path.join(out, f"{nome}-{rotulo}.jpg"); salvar(img, p); feitos.append(p)
        if lado == "back":  # terço de cima da estampa: o "sábado" e o horário riscado
            lado_px = w * 0.78
            reg = quadrado(x + w * 0.42, y + lado_px * 0.42, lado_px)
        else:
            reg = quadrado(x + w / 2, y + h / 2, w * 2.6)
        esc = max(2, int(np.ceil(OUT_PX * 1.6 / (reg[2] - reg[0]))))  # detalhe montado em alta, depois reduzido
        det, _ = compor(foto, item[chave], base, cor, lado, item, esc=esc, regiao=reg)
        p = os.path.join(out, f"{nome}-detalhe-{chave}.jpg"); salvar(det, p); feitos.append(p)
    return feitos


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("lote", nargs="?")
    ap.add_argument("--costas"); ap.add_argument("--peito"); ap.add_argument("--base", default="40")
    ap.add_argument("--cor", default="Off-White"); ap.add_argument("--nome", default="vitrine")
    ap.add_argument("--out", default="vitrine")
    a = ap.parse_args()
    itens = json.load(open(a.lote)) if a.lote else [dict(nome=a.nome, costas=a.costas, peito=a.peito, base=a.base, cor=a.cor)]
    for it in itens:
        for p in gerar(it, a.out):
            print(p)
