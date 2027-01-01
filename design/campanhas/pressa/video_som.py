"""Som do vídeo, feito do zero (sem música de terceiros): relógio, gotas, baque e gelo. Uso: python3 video_som.py <saida.wav>"""
import os, sys, wave
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../tools/.pylib"))
import numpy as np
SR = 48000; DUR = 10.4; x = np.zeros((int(SR * DUR) + SR, 2)); r = np.random.default_rng(5)
def poe(t, s, g=1.0, pan=0.0):
    i = int(t * SR); x[i:i + len(s), 0] += s * g * np.cos((pan + 1) * np.pi / 4) * 1.41; x[i:i + len(s), 1] += s * g * np.sin((pan + 1) * np.pi / 4) * 1.41
T = lambda d: np.arange(int(SR * d)) / SR
def gota(f=520):  # a frequência sobe rápido: é o "ploc"
    t = T(.16); fq = f * (1 + 1.5 * (1 - np.exp(-t * 46))); return np.sin(2 * np.pi * np.cumsum(fq) / SR) * np.exp(-t * 30) * np.minimum(1, t * 900)
def tique(alto):
    t = T(.05); n = r.normal(size=t.size); return (np.sin(2 * np.pi * (2300 if alto else 1750) * t) * .6 + n * .25) * np.exp(-t * 150)
def baque():
    t = T(.5); return np.sin(2 * np.pi * (46 * t + 60 * (1 - np.exp(-t * 26)) / 26 * 1.6)) * np.exp(-t * 8) * np.minimum(1, t * 500)
def sininho(f, d=1.6):
    t = T(d); return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k) for m, a, k in ((1, 1, 3.4), (2.76, .42, 5.5), (5.4, .2, 9))) * np.minimum(1, t * 700)
def varre(d, sobe):
    t = T(d); n = r.normal(size=t.size); y = np.zeros_like(n); a = np.interp(t, [0, d], [.02, .38] if sobe else [.38, .02]); s = 0.0
    for i in range(n.size): s += a[i] * (n[i] - s); y[i] = s
    return y * np.sin(np.pi * t / d) ** 1.5
t = 0.0; k = 0
while t < 6.15: poe(t, tique(k % 2 == 0), .20 if t > 2.6 else .13, -.25 if k % 2 else .25); k += 1; t += .50 if t < 2.6 else .275
poe(1.0, baque(), .85)
for g, f, p in ((.35, 430, -.5), (1.75, 560, .4), (2.3, 480, -.2)): poe(g, gota(f), .28, p)
poe(2.62, varre(.28, True), .5)
for i in range(1, 6): poe(2.6 + .45 + i * .55, gota(640 - i * 46), .62, (-1) ** i * .3); poe(2.6 + .45 + i * .55, baque()[:int(SR * .2)] * np.linspace(1, 0, int(SR * .2)), .30)
poe(6.10, varre(.24, True), .7); poe(6.2, baque(), 1.0)
e = T(.30); poe(6.2, r.normal(size=e.size) * np.exp(-e * 26) * np.where(r.uniform(size=e.size) > .93, 1.0, .18), .34)
for i, f in enumerate((1568, 2093, 2637, 3136)): poe(6.24 + i * .07, sininho(f), .15, (-1) ** i * .5)
poe(8.36, varre(.26, False), .55); poe(8.45, baque(), .75); poe(8.5, gota(430), .5); poe(8.72, gota(620), .42, .3)
for i, f in enumerate((523, 659, 784)): poe(8.95 + i * .11, sininho(f, 1.3), .16, (i - 1) * .4)
x = np.tanh(x[:int(SR * DUR)] * 1.15); x *= .84 / np.abs(x).max(); x[-int(SR * .25):] *= np.linspace(1, 0, int(SR * .25))[:, None]
with wave.open(sys.argv[1], "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
print("som pronto")
