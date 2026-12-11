#!/usr/bin/env python3
"""Variações do vídeo v3 com a mesma música: V4 fundos, V5 texture e V6 corte curto.

Mesmos padrões do render.py (30 fps, H.264 yuv420p BT.709, AAC 192k, corte no quadro que contém o ataque,
zoom-in leve e contínuo, fechamento do v3). Só fotos reais das peças (public/products) e, no V4, os recortes
dessas fotos (design/ads/v2/cut, feitos com design/ads/v2/tools/recorte.py) sobre os fundos do v2.

Tipos de cena (roteiro-*.json):
  abertura-fundo  fundo do v2 desfocado + logo creme grande (V4)
  fundo           fundo do v2 desfocado e escurecido + camiseta recortada com sombra + logo no topo + legenda (V4)
  titulo          creme com "Lançamento / E01 Texture" (V5)
  peca, detalhe   como no v3 (foto inteira na largura / close preenchendo o quadro); 'tag' põe a legenda do tecido
  fecho           igual ao v3
Cenas com o mesmo 'zoom' dividem o mesmo movimento (troca no lugar).

Uso:
  node design/ads/v3/video/variacoes.js design/ads/v3/video/roteiro-v4-fundos.json           # camadas de texto
  python3 design/ads/v3/video/variacoes.py design/ads/v3/video/roteiro-v4-fundos.json [9x16|4x5]
  node design/ads/v3/video/variacoes.js design/ads/v3/video/roteiro-v4-fundos.json --folha   # folha de contato
  python3 design/ads/v3/video/ritmo.py --conferir design/ads/v3/video-v4-fundos-9x16.mp4
"""
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

from render import AQUI, CREME, RAIZ, V3, ZOOM, Camada, Detalhe, Peca, ease

ROT = json.loads(Path(sys.argv[1]).resolve().read_text())
FPS = ROT["fps"]
V2 = RAIZ / "design/ads/v2"
FORMATOS = {  # cy: centro da camiseta nas fotos (v3); fundo: largura da camiseta recortada (fração de W) e centro (V4)
    "9x16": dict(W=1080, H=1920, cy=825, fundo=dict(largura=0.78, cy=902)),
    "4x5": dict(W=1080, H=1350, cy=615, fundo=dict(largura=0.66, cy=640)),
}


def quadro(t):
    return int(math.floor(t * FPS + 0.15))


def montar_cenas():
    cenas = []
    inicios = [quadro(c["de"]) for c in ROT["cenas"]] + [quadro(ROT["fim"])]
    for i, c in enumerate(ROT["cenas"]):
        cenas.append(dict(c, f0=inicios[i], f1=inicios[i + 1]))
    grupos = []
    for c in cenas:
        grupo = [d for d in cenas if c.get("zoom") and d.get("zoom") == c["zoom"]] or [c]
        c["z0"], c["z1"] = min(d["f0"] for d in grupo), max(d["f1"] for d in grupo)
        if (c["z0"], c["z1"]) not in grupos:
            grupos.append((c["z0"], c["z1"]))
        c["deriva"] = 1 if grupos.index((c["z0"], c["z1"])) % 2 else -1
    return cenas


def cover(im, W, H):
    s = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    l, t = (im.width - W) // 2, (im.height - H) // 2
    return im.crop((l, t, l + W, t + H))


class Fundo:
    """Fundo do v2: 'cover' a 1,14x, desfoque, brilho 0,6 e cor 0,85; zoom lento (1 -> 1,07) com deriva lateral."""

    def __init__(self, nome, F):
        W, H = F["W"], F["H"]
        big = cover(Image.open(V2 / "fundos" / nome).convert("RGB"), int(W * 1.14), int(H * 1.14))
        big = big.filter(ImageFilter.GaussianBlur(11 * W / 1080))
        big = ImageEnhance.Brightness(big).enhance(0.6)
        self.big = ImageEnhance.Color(big).enhance(0.85)

    def render(self, u, deriva, F):
        W, H, big = F["W"], F["H"], self.big
        z = 1 + 0.07 * u
        cw, ch = big.width / 1.07 / z, big.height / 1.07 / z
        cx, cy = big.width / 2 + deriva * W * 0.02 * u, big.height / 2
        return big.resize((W, H), Image.BILINEAR, box=(cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2))


def scrim(W, H):
    """Escurece topo e base (leitura do logo e da legenda) + vinheta leve (como no v2)."""
    y = np.linspace(0, 1, H)[:, None]
    x = np.linspace(-1, 1, W)[None, :]
    a = np.clip(np.clip(1 - y / 0.22, 0, 1) ** 1.6 * 0.55 + np.clip((y - 0.70) / 0.30, 0, 1) ** 1.4 * 0.65 + np.clip(x ** 2 * 0.25, 0, 1), 0, 0.8)
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


class Recorte:
    """Camiseta recortada (PNG com alfa) com a sombra suave do v2; cresce 2,5% ao longo da cena (ou do grupo)."""

    MAX = 1.025

    def __init__(self, nome, F):
        im = Image.open(V2 / "cut" / nome).convert("RGBA")
        w = round(F["W"] * F["fundo"]["largura"] * self.MAX)
        self.im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        a = self.im.getchannel("A").filter(ImageFilter.GaussianBlur(self.im.width * 0.03))
        self.sombra = Image.new("RGBA", self.im.size, (0, 0, 0, 0))
        self.sombra.putalpha(a.point(lambda v: int(v * 0.55)))

    def compor(self, fr, u, F):
        k = (1 + (self.MAX - 1) * u) / self.MAX
        w, h = round(self.im.width * k), round(self.im.height * k)
        im, sh = self.im.resize((w, h), Image.BICUBIC), self.sombra.resize((w, h), Image.BICUBIC)
        x, y = round((F["W"] - w) / 2), round(F["fundo"]["cy"] - h / 2)
        fr.alpha_composite(sh, (x, y + round(h * 0.025)))
        fr.alpha_composite(im, (x, y))


def audio(dur, destino):
    m = ROT["musica"]
    ini, fi, fo = m["inicio"], m["fade_in"], m["fade_out"]
    wav = destino.with_suffix(".full.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str((AQUI / m["arquivo"]).resolve()), "-c:a", "pcm_s16le", str(wav)], check=True)
    af = f"atrim=start={ini}:end={ini + dur:.6f},asetpts=N/SR/TB,volume={m['ganho_db']}dB"
    if fi:
        af += f",afade=t=in:st=0:d={fi}"
    af += f",afade=t=out:st={dur - fo:.6f}:d={fo}"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-af", af, "-c:a", "pcm_s16le", str(destino)], check=True)
    wav.unlink()


def render(fmt):
    F = FORMATOS[fmt]
    W, H = F["W"], F["H"]
    cenas = montar_cenas()
    N = cenas[-1]["f1"]
    dur = N / FPS
    tmp = AQUI / ".tmp" / ROT["id"] / fmt
    lay = json.loads((tmp / "layout.json").read_text())
    cam = {k: Camada(tmp / f"{k}.png", v) for k, v in lay.items()}
    wav = tmp / "trecho.wav"
    audio(dur, wav)
    saida = V3 / ROT["saida"][fmt]
    ff = subprocess.Popen([
        "ffmpeg", "-v", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-i", str(wav), "-map", "0:v", "-map", "1:a",
        "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-profile:v", "high", "-level:v", "4.1", "-g", "60",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", str(saida)], stdin=subprocess.PIPE)

    cache = {}

    def obj(chave, fabrica):
        if chave not in cache:
            cache[chave] = fabrica()
        return cache[chave]

    sc = scrim(W, H) if any(c["tipo"] in ("fundo", "abertura-fundo") for c in cenas) else None

    def desenhar(c, f):
        u = min(1.0, max(0.0, (f - c["z0"] + 0.5) / (c["z1"] - c["z0"])))
        t = c["tipo"]
        if t in ("fundo", "abertura-fundo"):
            fr = obj("fundo:" + c["fundo"], lambda: Fundo(c["fundo"], F)).render(u, c["deriva"], F).convert("RGBA")
            fr.alpha_composite(sc)
            if t == "fundo":
                obj("recorte:" + c["recorte"], lambda: Recorte(c["recorte"], F)).compor(fr, u, F)
            fr = np.asarray(fr.convert("RGB")).astype(np.float32) / 255
            if t == "abertura-fundo":
                e = ease((f + 6) / 14)
                cam["abertura"].compor(fr, op=e, dy=14 * (1 - e), esc=0.96 + 0.04 * e)
            else:
                cam["logo-topo"].compor(fr)
                cam[f"legenda-{c['id']}"].compor(fr)
            return fr
        if t in ("titulo", "fecho"):
            fr = np.empty((H, W, 3), np.float32)
            fr[:] = CREME
            r = f - c["f0"]
            if t == "titulo":
                e = ease((r + 6) / 14)
                cam["titulo"].compor(fr, op=e, dy=14 * (1 - e), esc=0.96 + 0.04 * e)
                return fr
            e = ease((r + 2) / 10)
            cam["fecho-f-emblema"].compor(fr, op=e, dy=10 * (1 - e), esc=0.97 + 0.03 * e)
            for k, atraso in (("f-l1", 3), ("f-l2", 5), ("f-regua", 7), ("f-url", 8)):
                if f"fecho-{k}" not in cam:  # linha de texto que o roteiro deixou vazia
                    continue
                e = ease((r - atraso) / 10)
                cam[f"fecho-{k}"].compor(fr, op=e, dy=16 * (1 - e))
            return fr
        img = obj("foto:" + c["foto"], lambda: (Peca if t == "peca" else Detalhe)(c["foto"], F)).render(1 + ZOOM * u, F)
        fr = np.asarray(img).astype(np.float32) / 255
        if c.get("nome"):
            cam[f"legenda-{c['id']}"].compor(fr)
        if c.get("tag"):
            cam["tag"].compor(fr)
        return fr

    for f in range(N):
        c = next(c for c in cenas if c["f0"] <= f < c["f1"])
        fr = desenhar(c, f)
        ff.stdin.write((np.clip(fr, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
    ff.stdin.close()
    ff.wait()
    wav.unlink()
    print(f"{saida.relative_to(RAIZ)}: {N} quadros = {dur:.3f} s")
    for c in cenas:
        print(f"  {c['f0']:4d}-{c['f1']:4d}  {c['f0'] / FPS:6.3f}s  {c['id']}")


if __name__ == "__main__":
    for fmt in sys.argv[2:] or list(FORMATOS):
        render(fmt)
