#!/usr/bin/env python3
"""Separa a folha de 5 emblemas da família Run Club (Nano Banana 3, 10/12/2026) em arquivos de impressão: cores exatas da marca,
sem semitransparência (amplia 4× e vetoriza com potrace), uma marca por arquivo. Saída: marcas.json + vetor.svg;
o render.js grava os PNGs a 300 DPI. Uso: PYTHONPATH=../../tools/.pylib python3 separar.py"""
import json, os, subprocess, tempfile
import numpy as np
from PIL import Image
from scipy import ndimage

F = 4
CORES = ["#C4252F", "#1F3D9C"]
NOMES = ["nap-club", "coffee-club", "beach-club", "pedal-club", "slow-run-club"]
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
arr = np.asarray(Image.open("lento-run-club-variacoes-2k.png").convert("RGBA")).astype(np.float32)
alpha = arr[:, :, 3] / 255
cent = np.stack([rgb(c) for c in CORES])
lab = ((arr[:, :, None, :3] - cent[None, None]) ** 2).sum(-1).argmin(-1)
ms = [alpha * (lab == i) for i in range(len(CORES))]
H, W = alpha.shape
def ampliar(m):
    return np.asarray(Image.fromarray(m.astype(np.float32), mode="F").resize((W * F, H * F), Image.BICUBIC)) >= 0.5
bins = [ampliar(m) for m in ms]
bins[0] = ndimage.binary_dilation(bins[0]) & ~bins[1] | bins[0]  # sem fresta entre vermelho e azul
grupos = []
for cor, b in zip(CORES, bins):
    with tempfile.TemporaryDirectory() as t:
        Image.fromarray(np.where(b, 0, 255).astype(np.uint8)).convert("1").save(f"{t}/c.pbm")
        subprocess.run(["potrace", f"{t}/c.pbm", "-s", "-o", f"{t}/c.svg", "-t", str(3 * F * F), "-a", "1.0", "-O", "0.3", "--flat"], check=True)
        s = open(f"{t}/c.svg").read()
    grupos.append(s[s.index("<g "):s.index("</g>") + 4].replace('fill="#000000"', f'fill="{cor}"'))
open("vetor.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W*F} {H*F}" width="{W*F}" height="{H*F}">' + "".join(grupos) + "</svg>")
# cada marca = um aglomerado (letras juntas por dilatação grande); ordem: linha de cima e depois a de baixo, da esquerda p/ direita
uniao = (ms[0] + ms[1]) > 0.5
lab2, n = ndimage.label(ndimage.binary_dilation(uniao, iterations=30))
caixas = []
for i in range(1, n + 1):
    ys, xs = np.where((lab2 == i) & uniao)
    if len(xs) > 500:
        caixas.append([int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1])
caixas.sort(key=lambda c: (0 if (c[1] + c[3]) / 2 < H / 2 else 1, c[0]))
assert len(caixas) == 5, caixas
json.dump({nome: [v * F for v in c] for nome, c in zip(NOMES, caixas)}, open("marcas.json", "w"), indent=1)
print(json.dumps(dict(zip(NOMES, caixas))))
