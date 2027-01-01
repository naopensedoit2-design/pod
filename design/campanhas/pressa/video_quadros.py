"""Quadros do vídeo da campanha (a camiseta derretendo e depois congelando). Uso: python3 video_quadros.py <pasta de saída>"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from picole import *
from concurrent.futures import ProcessPoolExecutor
AQUI = os.path.dirname(os.path.abspath(__file__)); FPS = 30; CONGELA = 6.2; FIM = 8.5
P = None


def quanto(t):
    return float(np.interp(t, [0, 2.6, CONGELA], [0.36, 0.55, 0.76]))


def inicia():
    global P
    P = Picole(AQUI + "/pecas/go-slow.png", 760, topo=80, semente=7)


def um(a):
    saida, i = a; t = min(i / FPS, CONGELA)
    q = P.quadro(quanto(t), 0.9 + t * 1.25, poca=True, caindo=i / FPS <= CONGELA)
    if i / FPS > CONGELA: q = gelo(P, q, float(np.clip((i / FPS - CONGELA) / 0.30, 0, 1)) ** 0.6, baixo=276)
    Image.fromarray((q * 255 + .5).astype(np.uint8), "RGBA").save(f"{saida}/p{i:03d}.png", compress_level=1); return i


if __name__ == "__main__":
    saida = sys.argv[1]; os.makedirs(saida, exist_ok=True); n = int((CONGELA + 0.34) * FPS) + 1
    with ProcessPoolExecutor(4, initializer=inicia) as e: print(len(list(e.map(um, [(saida, i) for i in range(n)], chunksize=4))), "quadros")
