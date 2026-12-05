#!/usr/bin/env python3
"""Vídeo de anúncio v3 (Reels/Stories 9:16 e Feed 4:5) com música, cortando na batida.

Só fotos reais das peças (public/products): foto inteira na largura do quadro, com o fundo estendido
na cor da borda da própria foto, e closes da estampa (detalhe) preenchendo o quadro. Zoom-in leve e
contínuo (1,00 -> 1,04) em cada foto; as 4 cores do Texture dividem um zoom só (troca de cor no lugar).

Uso:
  python3 design/ads/v3/video/ritmo.py          # BPM e ataques da música (origem dos tempos do roteiro.json)
  node design/ads/v3/video/overlays.js          # camadas de texto (fontes do site)
  python3 design/ads/v3/video/render.py [9x16|4x5]   # sem argumento: os dois formatos
  node design/ads/v3/video/folha.js             # folha de contato do 9:16
  python3 design/ads/v3/video/ritmo.py --conferir design/ads/v3/video-reels-9x16.mp4
Saída: design/ads/v3/video-reels-9x16.mp4 e video-feed-4x5.mp4 (30 fps, H.264 yuv420p BT.709, AAC 192k).
"""
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

AQUI = Path(__file__).resolve().parent
V3 = AQUI.parent
RAIZ = AQUI.parents[3]
ROT = json.loads((AQUI / "roteiro.json").read_text())
FPS = ROT["fps"]
CREME = np.array([0xF1, 0xE9, 0xD8], np.float32) / 255
ZOOM = 0.04
FORMATOS = {  # cy: centro vertical da camiseta (âncora do zoom) no quadro
    "9x16": dict(W=1080, H=1920, cy=825, saida="video-reels-9x16.mp4"),
    "4x5": dict(W=1080, H=1350, cy=615, saida="video-feed-4x5.mp4"),
}
XFADE = (29, 33)  # dissolve curtinho (4 quadros) da abertura para a 1ª peça, com o meio no acento de 1,03 s


def quadro(t):
    """Quadro do corte: o que contém o ataque (o corte entra até 1 quadro antes do som, nunca depois)."""
    return int(math.floor(t * FPS + 0.15))


def montar_cenas():
    cenas = []
    inicios = [quadro(c["de"]) for c in ROT["cenas"]] + [quadro(ROT["fim"])]
    for i, c in enumerate(ROT["cenas"]):
        cenas.append(dict(c, f0=inicios[i], f1=inicios[i + 1]))
    for c in cenas:  # janela do zoom: a cena, ou o grupo (Texture) inteiro
        grupo = [d for d in cenas if c.get("zoom") and d.get("zoom") == c["zoom"]] or [c]
        c["z0"], c["z1"] = min(d["f0"] for d in grupo), max(d["f1"] for d in grupo)
    return cenas


def ease(u):
    u = min(1.0, max(0.0, u))
    return 1 - (1 - u) ** 3


class Peca:
    """Foto inteira: ocupa a largura do quadro; o resto do quadro é a cor da borda da foto (sem emenda)."""

    def __init__(self, caminho, F):
        im = Image.open(RAIZ / caminho).convert("RGB")
        a = np.asarray(im)
        borda = np.concatenate([a[:4].reshape(-1, 3), a[-4:].reshape(-1, 3), a[:, :4].reshape(-1, 3), a[:, -4:].reshape(-1, 3)])
        if borda.std(axis=0).max() > 3:
            raise SystemExit(f"borda não uniforme (o fundo estendido teria emenda): {caminho}")
        cor = tuple(int(v) for v in np.median(borda, axis=0))
        ys = np.where((np.abs(a.astype(int) - cor).sum(2) > 24).any(1))[0]
        self.s = F["W"] / im.width  # escala da foto no quadro (zoom 1)
        self.m = 64  # margem da placa, em px da foto (suporte do filtro nas bordas)
        dy = round((F["cy"] - (ys.min() + ys.max()) / 2 * self.s) / self.s)  # topo da foto, em px da foto
        pw = math.ceil(F["W"] / self.s) + 2 * self.m
        ph = math.ceil(F["H"] / self.s) + 2 * self.m
        self.placa = Image.new("RGB", (pw, ph), cor)
        self.placa.paste(im, (self.m, self.m + dy))
        self.ancora = (F["W"] / 2, F["cy"])
        self.cor = cor

    def render(self, z, F):
        W, H = F["W"], F["H"]
        ax, ay = self.ancora
        fx0, fy0 = ax - ax / z, ay - ay / z
        fx1, fy1 = ax + (W - ax) / z, ay + (H - ay) / z
        m, s = self.m, self.s
        return self.placa.resize((W, H), Image.LANCZOS, box=(m + fx0 / s, m + fy0 / s, m + fx1 / s, m + fy1 / s))


class Detalhe:
    """Close da estampa: preenche o quadro (cover), centrado."""

    def __init__(self, caminho, F):
        self.im = Image.open(RAIZ / caminho).convert("RGB")
        self.s = max(F["W"] / self.im.width, F["H"] / self.im.height)

    def render(self, z, F):
        W, H = F["W"], F["H"]
        cx, cy = self.im.width / 2, self.im.height / 2
        hw, hh = W / 2 / (self.s * z), H / 2 / (self.s * z)
        return self.im.resize((W, H), Image.LANCZOS, box=(cx - hw, cy - hh, cx + hw, cy + hh))


class Camada:
    """PNG transparente do overlays.js, composto com alfa pré-multiplicado (sem halo nas bordas)."""

    def __init__(self, png, box):
        a = np.asarray(Image.open(png).convert("RGBA")).astype(np.float32) / 255
        self.al = a[..., 3:4]
        self.rgbp = a[..., :3] * self.al
        self.x, self.y = box["x"], box["y"]
        self.h, self.w = a.shape[:2]

    def compor(self, fr, op=1.0, dy=0.0, esc=1.0):
        if op <= 0:
            return
        if abs(dy) < 1e-3 and abs(esc - 1) < 1e-4:
            rgbp, al, x, y = self.rgbp, self.al, self.x, self.y
        else:  # deslocamento/escala sub-pixel (bicúbico), em torno do centro do elemento
            p = 24
            w2, h2 = self.w + 2 * p, self.h + 2 * p
            dados = (1 / esc, 0, self.w / 2 - (p + self.w / 2) / esc, 0, 1 / esc, self.h / 2 - (p + self.h / 2 + dy) / esc)
            canais = [Image.fromarray(np.ascontiguousarray(c)) for c in (*np.moveaxis(self.rgbp, 2, 0), self.al[..., 0])]
            out = np.stack([np.asarray(c.transform((w2, h2), Image.AFFINE, dados, resample=Image.BICUBIC)) for c in canais], -1)
            al = np.clip(out[..., 3:4], 0, 1)
            rgbp = np.clip(out[..., :3], 0, al)
            x, y = self.x - p, self.y - p
        h, w = rgbp.shape[:2]
        x0, y0 = max(0, -x), max(0, -y)  # recorta o que sair do quadro
        x1, y1 = min(w, fr.shape[1] - x), min(h, fr.shape[0] - y)
        rgbp, al = rgbp[y0:y1, x0:x1], al[y0:y1, x0:x1]
        reg = fr[y + y0:y + y1, x + x0:x + x1]
        reg[:] = rgbp * op + reg * (1 - al * op)


def audio(dur, destino):
    m = ROT["musica"]
    ini, fo = m["inicio"], m["fade_out"]
    wav = destino.with_suffix(".full.wav")
    # Decodifica a faixa inteira e corta por amostra (o mesmo caminho da análise de ritmo: sem desvio de fase).
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str((AQUI / m["arquivo"]).resolve()), "-c:a", "pcm_s16le", str(wav)], check=True)
    af = (f"atrim=start={ini}:end={ini + dur:.6f},asetpts=N/SR/TB,volume={m['ganho_db']}dB,"
          f"afade=t=in:st=0:d={m['fade_in']},afade=t=out:st={dur - fo:.6f}:d={fo}")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-af", af, "-c:a", "pcm_s16le", str(destino)], check=True)
    wav.unlink()


def render(fmt):
    F = FORMATOS[fmt]
    W, H = F["W"], F["H"]
    cenas = montar_cenas()
    N = cenas[-1]["f1"]
    dur = N / FPS
    tmp = AQUI / ".tmp" / fmt
    lay = json.loads((tmp / "layout.json").read_text())
    cam = {k: Camada(tmp / f"{k}.png", v) for k, v in lay.items()}
    wav = AQUI / ".tmp" / "trecho.wav"
    audio(dur, wav)
    saida = V3 / F["saida"]
    ff = subprocess.Popen([
        "ffmpeg", "-v", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-i", str(wav), "-map", "0:v", "-map", "1:a",
        "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-profile:v", "high", "-level:v", "4.1", "-g", "60",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", str(saida)], stdin=subprocess.PIPE)

    fotos = {}

    def foto(c):
        if c["id"] not in fotos:
            fotos[c["id"]] = (Peca if c["tipo"] == "peca" else Detalhe)(c["foto"], F)
        return fotos[c["id"]]

    def cena_em(f):
        return next(c for c in cenas if c["f0"] <= f < c["f1"])

    def desenhar(c, f):
        if c["tipo"] == "abertura":
            fr = np.empty((H, W, 3), np.float32)
            fr[:] = CREME
            e = ease((f + 2) / 15)  # logo entra em ~0,43 s (já aparece no 1º quadro, que vira miniatura)
            cam["abertura"].compor(fr, op=e, dy=14 * (1 - e), esc=0.94 + 0.06 * e)
            return fr
        if c["tipo"] == "fecho":
            fr = np.empty((H, W, 3), np.float32)
            fr[:] = CREME
            r = f - c["f0"]
            e = ease((r + 2) / 10)
            cam["fecho-f-emblema"].compor(fr, op=e, dy=10 * (1 - e), esc=0.97 + 0.03 * e)
            for k, atraso in (("f-l1", 3), ("f-l2", 5), ("f-regua", 7), ("f-url", 8)):
                e = ease((r - atraso) / 10)
                cam[f"fecho-{k}"].compor(fr, op=e, dy=16 * (1 - e))
            return fr
        u = min(1.0, max(0.0, (f - c["z0"] + 0.5) / (c["z1"] - c["z0"])))
        img = foto(c).render(1 + ZOOM * u, F)
        fr = np.asarray(img).astype(np.float32) / 255
        if c["tipo"] == "peca":
            cam[f"legenda-{c['id']}"].compor(fr)
        return fr

    for f in range(N):
        c = cena_em(f)
        fr = desenhar(c, f)
        if XFADE[0] <= f < XFADE[1]:  # dissolve abertura -> 1ª peça
            a = (f - XFADE[0] + 1) / (XFADE[1] - XFADE[0] + 1)
            outra = cenas[1] if c["tipo"] == "abertura" else cenas[0]
            fr2 = desenhar(outra, f)
            fr = fr * (1 - a) + fr2 * a if c["tipo"] == "abertura" else fr2 * (1 - a) + fr * a
        ff.stdin.write((np.clip(fr, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
    ff.stdin.close()
    ff.wait()
    wav.unlink()
    print(f"{saida.relative_to(RAIZ)}: {N} quadros = {dur:.3f} s")
    for c in cenas:
        print(f"  {c['f0']:4d}-{c['f1']:4d}  {c['f0'] / FPS:6.3f}s  {c['id']}")


if __name__ == "__main__":
    for fmt in sys.argv[1:] or list(FORMATOS):
        render(fmt)
