#!/usr/bin/env python3
"""Ritmo da música do vídeo v3 (só numpy + ffmpeg).

  python3 design/ads/v3/video/ritmo.py                 # BPM, grade e padrão da bateria (de onde saem os 'de' do roteiro)
  python3 design/ads/v3/video/ritmo.py --conferir X.mp4 # cortes do vídeo x ataques do áudio do próprio MP4

Resultado com o trecho de 0:20: 160 BPM (groove de 80, compasso de 3 s); bateria entra em 0:24,00.
Por compasso: bumbo no 1, caixa no 2 (+0,746 s), bumbo sincopado (+1,33 s), caixa no 4 (+2,242 s); o 3º tempo é vazio.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
ROT = json.loads((AQUI / "roteiro.json").read_text())
SR = 22050


def decodificar(caminho, sr=SR):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(caminho), "-vn", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def banda(y, lo, hi, sr=SR):
    Y = np.fft.rfft(y)
    f = np.fft.rfftfreq(len(y), 1 / sr)
    Y[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(Y, n=len(y))


def envelope(yb, sr=SR, ms=3):
    k = max(1, int(sr * ms / 1000))
    return np.convolve(np.abs(yb), np.ones(k) / k, mode="same")


def ataques(yb, piso=0.45, intervalo=0.25, sr=SR):
    """Início de cada golpe forte: primeiro ponto antes do pico acima de 30% dele."""
    e = envelope(yb, sr)
    m, res, i, w = e.max(), [], 0, int(intervalo * sr)
    while i < len(e):
        if e[i] > piso * m:
            j = i + int(np.argmax(e[i:i + w]))
            k = j
            while k > 0 and e[k] > 0.3 * e[j]:
                k -= 1
            res.append(k / sr)
            i = j + w
        else:
            i += 32
    return np.array(res)


def bpm(y, sr=SR):
    n, hop = 2048, 512
    q = 1 + (len(y) - n) // hop
    fr = np.lib.stride_tricks.as_strided(y, (q, n), (y.strides[0] * hop, y.strides[0]))
    S = np.log1p(100 * np.abs(np.fft.rfft(fr * np.hanning(n), axis=1)))
    fluxo = np.maximum(0, np.diff(S, axis=0)).sum(1)
    fluxo -= np.convolve(fluxo, np.ones(21) / 21, mode="same")
    fluxo = np.maximum(0, fluxo)
    ac = np.correlate(fluxo, fluxo, "full")[len(fluxo) - 1:]
    fps = sr / hop
    cands = np.arange(60, 181, 0.5)
    v = np.interp(60 * fps / cands, np.arange(len(ac)), ac)
    ordem = cands[np.argsort(v)[::-1]]
    top = []
    for b in ordem:
        if all(abs(b - t) > 4 for t in top):
            top.append(float(b))
        if len(top) == 3:
            break
    return top


def analisar():
    m = ROT["musica"]
    y = decodificar((AQUI / m["arquivo"]).resolve())
    print("BPM (autocorrelação, 3 melhores):", bpm(y[int(15 * SR):int(60 * SR)]))
    ini = m["inicio"]
    seg = y[int(ini * SR):int((ini + 16) * SR)]
    bumbo = ataques(banda(seg, 35, 140))
    caixa = ataques(banda(seg, 1500, 5000))
    print("bumbo (s do vídeo):", " ".join(f"{t:.3f}" for t in bumbo))
    print("caixa/chimbal (s do vídeo):", " ".join(f"{t:.3f}" for t in caixa))
    # padrão por semicolcheia do compasso de 3 s, média dos compassos a partir da entrada da bateria
    c0 = caixa[0]
    E = {n: envelope(banda(seg, lo, hi)) for n, (lo, hi) in {"bumbo": (35, 140), "caixa": (150, 1200), "chimbal": (6000, 11000)}.items()}
    print(f"\nbateria entra em {c0:.3f} s; padrão (energia relativa por 16 avos do compasso de 3 s):")
    for p in range(16):
        linha = []
        for n, e in E.items():
            v = [e[int((c0 + 3 * b + p * 0.1875 - 0.03) * SR):int((c0 + 3 * b + p * 0.1875 + 0.06) * SR)].max() for b in range(3)]
            linha.append(f"{n} {np.mean(v) / e.max():.2f}")
        print(f"  +{p * 0.1875:5.3f} s  " + "  ".join(linha) + ("   <- tempo " + str(p // 4 + 1) if p % 4 == 0 else ""))


def conferir(mp4):
    W, H = 216, 384
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(mp4), "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         capture_output=True, check=True).stdout
    fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).astype(np.float32)
    d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2, 3))
    cortes = [i + 1 for i in range(len(d)) if d[i] > 6 and d[i] > 3 * np.median(d[max(0, i - 5):i + 6])]
    y = decodificar(mp4)
    at = np.sort(np.concatenate([ataques(banda(y, 1500, 5000)), ataques(banda(y, 35, 140))]))
    fps = ROT["fps"]
    print(f"{len(fr)} quadros; 1º golpe de bateria em {at[0]:.3f} s")
    for c in cortes:
        t = c / fps
        j = int(np.argmin(np.abs(at - t)))
        print(f"  corte no quadro {c:3d} ({t:6.3f} s)  golpe mais próximo {at[j]:6.3f} s  diferença {1000 * (t - at[j]):+5.0f} ms")


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--conferir":
        conferir(sys.argv[2])
    else:
        analisar()
