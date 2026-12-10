#!/usr/bin/env python3
"""Vetoriza as estampas geradas em 1K no Nano Banana 3 (dono, 10/12/2026) para impressão nas costas.

Para cada estampa:
1. separa as tintas (cada pixel vai para a cor da marca mais próxima; a Espresso, que veio com fundo creme, tem o fundo
   tirado pela distância até a cor do papel);
2. amplia cada camada 4× com interpolação e corta em 50%, o que refaz bordas lisas sem semitransparência;
3. contorna com o potrace (vetor), em cores exatas da marca;
4. recorta justo no conteúdo e grava um SVG, depois renderizado a 300 DPI no tamanho final (render.js).

Uso: PYTHONPATH=../tools/.pylib python3 vetorizar.py [nome]
"""
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image
from scipy import ndimage

AQUI = os.path.dirname(os.path.abspath(__file__))
F = 4  # ampliação antes do contorno
NAVY, RED, BRICK = "#1F3D9C", "#C4252F", "#8E1D20"

ESTAMPAS = {
    "running-late-club": {"src": "originais/running-late-club.png", "cores": [NAVY]},
    "long-coffee-zero-hurry": {"src": "originais/long-coffee-zero-hurry.png", "cores": [NAVY, RED]},
    "low-endurance-culture": {"src": "originais/low-endurance-culture.png", "cores": [RED, NAVY]},
    "go-slow": {"src": "originais/go-slow.png", "cores": [RED, NAVY]},
    # "be brewed." (itálico de traço finíssimo) some no traçado e não imprime em DTF: é apagado aqui e reescrito em
    # Playfair Display Itálica pelo render.js, no mesmo lugar (caixa em px do original: x0, y0, x1, y1).
    "espresso-yourself": {"src": "originais/espresso-yourself.webp", "cores": [BRICK], "fundo": True, "apagar": [[660, 418, 1215, 518]]},
}


def hex2rgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)


def camadas(arr, cores, fundo):
    """Devolve uma máscara de cobertura (0–1) por cor."""
    rgb = arr[:, :, :3]
    if fundo:
        # fundo = mediana da borda; cobertura = projeção do pixel no segmento fundo→tinta
        borda = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
        bg = np.median(borda, axis=0)
        ink = hex2rgb(cores[0])
        v = ink - bg
        t = ((rgb - bg) @ v) / float(v @ v)
        return [np.clip(t, 0, 1)], bg
    alpha = arr[:, :, 3] / 255.0
    centros = np.stack([hex2rgb(c) for c in cores])
    if len(cores) == 1:
        return [alpha], None
    d = ((rgb[:, :, None, :] - centros[None, None]) ** 2).sum(-1)
    lab = d.argmin(-1)
    return [alpha * (lab == i) for i in range(len(cores))], None


def ampliar(m):
    im = Image.fromarray(m.astype(np.float32), mode="F")
    up = im.resize((m.shape[1] * F, m.shape[0] * F), Image.BICUBIC)
    return np.asarray(up) >= 0.5


def potrace(binaria):
    with tempfile.TemporaryDirectory() as tmp:
        pbm, svg = os.path.join(tmp, "c.pbm"), os.path.join(tmp, "c.svg")
        Image.fromarray(np.where(binaria, 0, 255).astype(np.uint8)).convert("1").save(pbm)
        subprocess.run(["potrace", pbm, "-s", "-o", svg, "-t", str(3 * F * F), "-a", "1.0", "-O", "0.3", "--flat"], check=True)
        s = open(svg).read()
    i, j = s.index("<g "), s.index("</g>") + 4
    return s[i:j]


def vetorizar(nome, cfg):
    arr = np.asarray(Image.open(os.path.join(AQUI, cfg["src"])).convert("RGBA")).astype(np.float32)
    ms, bg = camadas(arr, cfg["cores"], cfg.get("fundo"))
    for x0_, y0_, x1_, y1_ in cfg.get("apagar", []):
        for m in ms:
            m[y0_:y1_, x0_:x1_] = 0
    H, W = arr.shape[0] * F, arr.shape[1] * F
    bins = [ampliar(m) for m in ms]
    # sem frestas entre cores vizinhas: a camada de baixo cresce 1 px (a 4×) por baixo da de cima
    for k in range(len(bins) - 1):
        bins[k] = ndimage.binary_dilation(bins[k]) & ~np.logical_or.reduce(bins[k + 1 :]) | bins[k]
    uniao = np.logical_or.reduce(bins)
    ys, xs = np.where(uniao)
    x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    grupos = []
    for cor, b in zip(cfg["cores"], bins):
        g = potrace(b).replace('fill="#000000"', f'fill="{cor}"')
        grupos.append(g)
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {x1 - x0} {y1 - y0}" '
        f'width="{x1 - x0}" height="{y1 - y0}">' + "".join(grupos) + "</svg>"
    )
    os.makedirs(os.path.join(AQUI, "vetor"), exist_ok=True)
    out = os.path.join(AQUI, "vetor", f"{nome}.svg")
    open(out, "w").write(svg)
    info = {
        "svg": f"vetor/{nome}.svg",
        "caixa_4x": [x0, y0, x1, y1],
        "proporcao": round((x1 - x0) / (y1 - y0), 4),
        "fundo_removido": None if bg is None else "#%02X%02X%02X" % tuple(int(v) for v in bg),
    }
    print(nome, json.dumps(info))
    return info


if __name__ == "__main__":
    so = sys.argv[1:] or list(ESTAMPAS)
    res = {n: vetorizar(n, ESTAMPAS[n]) for n in so}
    p = os.path.join(AQUI, "vetor", "info.json")
    old = json.load(open(p)) if os.path.exists(p) else {}
    old.update(res)
    json.dump(old, open(p, "w"), indent=1)
