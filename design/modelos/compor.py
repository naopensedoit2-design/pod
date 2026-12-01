#!/usr/bin/env python3
"""Aplica a arte REAL de impressão sobre uma foto de modelo vestindo camiseta lisa.

Por que assim: a IA gera bem a pessoa e a camiseta, mas erra texto e detalhe de estampa. A estampa que vai
na foto é o próprio PNG de impressão, com o sombreado e a trama da foto (a foto mostra o que o cliente recebe).

Uso: python3 design/modelos/compor.py design/modelos/jobs.json [--only=id]
jobs.json: [ { "id": "e02-off-m1", "foto": "origem/m1-homem-offwhite.png", "arte": "../c01-lancamento/max/E02-costas-off.png",
               "base": "40", "cor": "Off-White", "placement": {x,y,width,height},   # o enviado à YouDraw (0-1, mockup de 1000 px)
               "gola": [cx, y_costura], "barra_y": 1760, "mult": 1.0 } ]
 gola = centro (x) das costas e y da costura da gola na foto (px); barra_y = y da barra; mult ajusta a escala fina.
Saída: design/modelos/out/<id>.png (mesmo tamanho da foto).
"""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../tools/.pylib'))
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage as ndi

Image.MAX_IMAGE_PIXELS = None
BASES = json.load(open(os.path.join(HERE, '../tools/mockups.json')))


def slug(s):
    import unicodedata, re
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def mockup_hem(base, cor, lado='back'):
    f = os.path.join(HERE, '../tools/.cache/mockups', f'{base}-{slug(cor)}-{lado}.png')
    a = np.asarray(Image.open(f).convert('RGBA'))[..., 3] > 40
    if a.shape[0] != 1000:
        a = np.asarray(Image.open(f).convert('RGBA').resize((1000, 1000)))[..., 3] > 40
    return np.nonzero(a.any(axis=1))[0].max()


def compor(j):
    foto_im = Image.open(os.path.join(HERE, j['foto'])).convert('RGB')
    up = j.get('up', 1)  # >1: amplia a foto antes de compor (estampa nítida para recortes de detalhe)
    if up != 1:
        foto_im = foto_im.resize((round(foto_im.width * up), round(foto_im.height * up)), Image.LANCZOS)
        sc = lambda v: [x * up for x in v]
        j = {**j, 'gola': sc(j['gola']), 'barra_y': j['barra_y'] * up}
        if j.get('ombros'): j['ombros'] = sc(j['ombros'])
        if j.get('manual'): j['manual'] = {**j['manual'], 'cx': j['manual']['cx'] * up, 'top': j['manual']['top'] * up, 'w': j['manual']['w'] * up}
    foto_u8 = np.asarray(foto_im).copy()
    H, W = foto_u8.shape[:2]
    if j.get('flip'):
        foto_u8 = foto_u8[:, ::-1].copy()
        j = {**j, 'gola': [W - j['gola'][0], j['gola'][1]]}
    # "limpar": caixas [x0,y0,x1,y1] (px da foto ORIGINAL, antes do flip) com defeito da IA (texto torto): pinta com a camiseta ao redor
    for (x0, y0, x1, y1) in j.get('limpar', []):
        if j.get('flip'):
            x0, x1 = W - x1, W - x0
        box = np.zeros((H, W), np.uint8)
        box[y0:y1, x0:x1] = 1
        lum = foto_u8.astype(np.float32).mean(axis=2)
        ref = np.median(lum[y0:y1, x0:x1])
        bad = (box > 0) & (np.abs(lum - ref) > j.get('limpar_tol', 28))
        bad = cv2.dilate(bad.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        foto_u8 = cv2.inpaint(foto_u8, (bad * 255).astype(np.uint8), 6, cv2.INPAINT_TELEA)
    foto = foto_u8.astype(np.float32)
    arte = Image.open(os.path.join(HERE, j['arte'])).convert('RGBA')
    lado = j.get('lado', 'back')  # 'back' (costas) ou 'front' (frente, logo do peito)
    g = BASES[j['base']]['colors'][j['cor']][lado]
    seam_m, cx_m = g['seam'], g['cx']
    hem_m = mockup_hem(j['base'], j['cor'], lado)
    cx, seam = j['gola']
    s = (j['barra_y'] - seam) / (hem_m - seam_m) * j.get('mult', 1.0)
    p = j['placement']
    aw = p['width'] * 1000 * s
    ah = aw * arte.height / arte.width
    x0 = cx + (p['x'] * 1000 + p['width'] * 500 - cx_m) * s - aw / 2
    y0 = seam + (p['y'] * 1000 - seam_m) * s
    art = arte.resize((max(1, round(aw * j.get('sx', 1.0))), max(1, round(ah))), Image.LANCZOS)
    aw = art.width
    # "manual": {"cx": centro x, "top": topo y, "w": largura px, "rot": graus (+ = horário)} para poses fora do eixo (sentado, inclinado)
    if j.get('manual'):
        m = j['manual']
        aw = m['w']; ah = aw * arte.height / arte.width
        art = arte.resize((round(aw), round(ah)), Image.LANCZOS)
        if m.get('rot'):
            art = art.rotate(-m['rot'], resample=Image.BICUBIC, expand=True)
        x0 = m['cx'] - art.width / 2
        y0 = m['top'] - (art.height - ah) / 2
    # "ombros": [x_costura_esq, x_costura_dir] na altura do peito/escápulas. Escala pela largura entre as costuras do ombro
    # (o que a IA erra menos), na proporção real da peça: a estampa tem width_cm de largura numa camiseta de ~60 cm entre
    # costuras; 1.1 compensa as laterais que somem ao envolver o corpo. Lados com larguras diferentes (corpo girado) = perspectiva.
    if j.get('ombros'):
        b = BASES[j['base']]
        cmpp = b['cm_per_px']
        cores = b['colors']
        gm = (cores.get(j['cor']) or next(iter(cores.values())))[lado]
        xl, xr = j['ombros']
        cxs, seam = j['gola']
        k = j.get('k', 1.25)
        pl_ = (cxs - xl) * k / 30.0  # px/cm do lado esquerdo (meia largura ~30 cm)
        pr_ = (xr - cxs) * k / 30.0
        pm = (pl_ + pr_) / 2
        wcm = p['width'] * 1000 * cmpp
        hcm = wcm * arte.height / arte.width
        topcm = (p['y'] * 1000 - gm['seam']) * cmpp
        ccm = (p['x'] * 1000 + p['width'] * 500 - gm['cx']) * cmpp  # deslocamento do centro da arte (cm, + = direita)
        left_cm, right_cm = wcm / 2 - ccm, wcm / 2 + ccm  # da coluna até cada borda da arte
        wl, wr = left_cm * pl_, right_cm * pr_
        ah = hcm * pm
        sl = arte.width * left_cm / wcm  # ponto da arte que cai na coluna
        aL = arte.crop((0, 0, round(sl), arte.height)).resize((max(1, round(wl)), max(1, round(ah))), Image.LANCZOS)
        aR = arte.crop((round(sl), 0, arte.width, arte.height)).resize((max(1, round(wr)), max(1, round(ah))), Image.LANCZOS)
        art = Image.new('RGBA', (aL.width + aR.width, aL.height), (0, 0, 0, 0))
        art.paste(aL, (0, 0)); art.paste(aR, (aL.width, 0))
        aw, ah = art.width, art.height
        x0 = cxs - aL.width
        y0 = seam + topcm * pm
    A = np.zeros((H, W, 4), np.float32)
    xi, yi = round(x0), round(y0)
    sx0, sy0 = max(0, -xi), max(0, -yi)
    ex, ey = min(art.width, W - xi), min(art.height, H - yi)
    A[yi + sy0:yi + ey, xi + sx0:xi + ex] = np.asarray(art)[sy0:ey, sx0:ex].astype(np.float32)
    alpha = A[..., 3:4] / 255
    # cabelo (ou qualquer coisa escura) por cima da estampa, em camisetas claras: "oclusao_escura" = limite de luminância
    if j.get('oclusao_escura'):
        Lf = foto.mean(axis=2)
        thr = j['oclusao_escura']
        occ = np.clip((thr + 25 - Lf) / 50, 0, 1)
        occ = ndi.gaussian_filter(cv2.dilate(occ, np.ones((3, 3), np.uint8)), 1.0)[..., None]
        alpha = alpha * (1 - occ)
    # sombreado e trama da camiseta, vindos da própria foto
    L = foto.mean(axis=2)
    base = ndi.gaussian_filter(L, 45 * j.get('up', 1))
    shade = np.clip(L / np.maximum(base, 1), 0.78, 1.18)
    shade = ndi.gaussian_filter(shade, 1.2)[..., None]
    hp = (L - ndi.gaussian_filter(L, 1.6))[..., None]
    ink = A[..., :3] * (1 + (shade - 1) * 0.95) + hp * 0.55
    # luz geral da foto (lado da sombra mais escuro), que o sombreado fino acima não pega
    if j.get('luz', True):
        m = A[..., 3] > 128
        if m.any():
            ref = np.percentile(base[m], 92)
            light = np.clip(base / max(ref, 1), 0.62, 1.04)[..., None]
            ink = ink * light ** j.get('luz_gama', 0.9)
    # leve dessaturação para a tinta conversar com o tratamento de cor da foto
    ds = j.get('desat', 0.06)
    if ds:
        g = ink.mean(axis=2, keepdims=True)
        ink = ink * (1 - ds) + g * ds
    ink = np.clip(ink, 0, 255)
    out = foto * (1 - alpha) + ink * alpha
    print(j['id'], f'arte {aw:.0f}x{ah:.0f}px em ({xi},{yi}), escala {s:.3f}')
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


if __name__ == '__main__':
    jobs = json.load(open(os.path.join(HERE, sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'jobs.json')))
    only = next((a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')), None)
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
    for j in jobs:
        if only and j['id'] not in only:
            continue
        compor(j).save(os.path.join(HERE, 'out', j['id'] + '.png'))
