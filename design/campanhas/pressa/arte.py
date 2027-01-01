"""Gera as artes da campanha (PNG transparente) em design/campanhas/pressa/arte/. Uso: python3 design/campanhas/pressa/arte.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from picole import *
from concurrent.futures import ProcessPoolExecutor
AQUI = os.path.dirname(os.path.abspath(__file__)); os.makedirs(AQUI + "/arte", exist_ok=True)
SABORES = {"go-slow": 7, "manga-rosa": 4, "caipirinha": 9, "caramelo": 12, "creative-juice": 15, "torra-lenta": 18}


def um(j):
    nome, peca, larg, tipo, q, tempo = j
    if tipo == "gota": salva(gota_solta(larg), f"{AQUI}/arte/{nome}.png"); return nome, larg
    p = Picole(f"{AQUI}/pecas/{peca}.png", larg, topo=80 if tipo == "gelo" else 30, semente=SABORES[peca])
    a = sobrou(p) if tipo == "sobrou" else p.quadro(q, tempo, poca=tipo == "poca", caindo=tipo == "poca")
    if tipo == "gelo": a = gelo(p, a)
    im = Image.fromarray((a * 255 + .5).astype(np.uint8), "RGBA"); im.save(f"{AQUI}/arte/{nome}.png", compress_level=4); return nome, im.size


if __name__ == "__main__":
    J = [(n, n, 1500 if n == "go-slow" else 1100, "livre", 1.0, 1.3 + s * .37) for n, s in SABORES.items()]
    J += [("go-slow-cheio", "go-slow", 1000, "livre", .16, 1.3), ("go-slow-meio", "go-slow", 1000, "livre", .62, 2.1), ("go-slow-gelo", "go-slow", 1500, "gelo", .42, 1.3), ("sobrou", "go-slow", 1500, "sobrou", 1, 0), ("gota", "", 520, "gota", 0, 0)]
    with ProcessPoolExecutor(4) as e:
        for r in e.map(um, J): print(*r)
