"""Som do vídeo. Sem trilha: relógio, gotas, baque e gelo, feitos do zero. Com trilha: a música entra cortada no compasso (calma
no gancho, virada no "R$ 20 OFF", calma de novo no gelo, virada no fim) e os efeitos caem nas batidas.
Uso: python3 video_som.py <saida.wav> [i-like-it|clean-exit <trilha.wav, 48 kHz, estéreo, 16 bits>]
Os tempos estão em tempos.json, o mesmo arquivo do video.js. As trilhas têm licença da Magnific: nunca entram no git."""
import json, os, re, subprocess, sys, wave
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../tools/.pylib"))
import numpy as np
NOME, TRILHA = (sys.argv[2:4] + [None, None])[:2]; R = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tempos.json")))[NOME or "sem-musica"]
B = 60 / R["bpm"]; T2, OFERTA, GOTAS, PASSO, GELO, FIM, DUR = (R[k] * B for k in ("t2", "oferta", "gotas", "passo", "congela", "fim", "dur"))
SR = 48000; x = np.zeros((int(SR * DUR) + SR, 2)); r = np.random.default_rng(5)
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
def grava(y, saida):
    with wave.open(saida, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
def sem_trilha():
    global x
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
    x = np.tanh(x[:int(SR * DUR)] * 1.15); x *= .84 / np.abs(x).max(); x[-int(SR * .25):] *= np.linspace(1, 0, int(SR * .25))[:, None]; grava(x, sys.argv[1])
def com_trilha():
    global x
    with wave.open(TRILHA) as w: assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (SR, 2, 2); m = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, 2) / 32768
    n = int(SR * DUR); mus = np.zeros((n, 2)); V, VOLTA, s = R["virada"], R["volta"], lambda v: int(round(v * SR)); tt = np.arange(n) / SR
    def trecho(de, para, dura):  # cola um pedaço da música, com 6 ms de entrada e saída para não estalar
        p = m[s(de):s(de) + s(dura)].copy(); e = int(.006 * SR); p[:e] *= np.linspace(0, 1, e)[:, None]; p[-e:] *= np.linspace(1, 0, e)[:, None]; i = s(para); q = min(len(p), n - i); mus[i:i + q] += p[:q]
    trecho(V - OFERTA, 0, GELO); trecho(VOLTA - (FIM - GELO), GELO, DUR - GELO)
    calma = ((tt < OFERTA - .004) | ((tt >= GELO) & (tt < FIM - .004))); mus *= np.where(calma, R["calma"], 1.0)[:, None]
    for i in range(5): d = tt - (GOTAS + i * PASSO); mus *= (1 - .34 * np.where((d >= 0) & (d < .16), 1 - d / .16, 0))[:, None]  # a música abre espaço para cada gota
    # congelou: o último tempo da música fica ecoando
    c = m[s(V - OFERTA + GELO - B):s(V - OFERTA + GELO)]; ec = T(1.5); N = len(c) + len(ec); rabo = np.stack([np.fft.irfft(np.fft.rfft(c[:, k], N) * np.fft.rfft(r.normal(size=ec.size) * np.exp(-ec * 3.6), N), N) for k in (0, 1)], 1)[:len(ec)]; rabo *= .30 / np.abs(rabo).max(); i = s(GELO); q = min(len(rabo), n - i); mus[i:i + q] += rabo[:q]
    t = 0.0; k = 0
    while t < OFERTA - .05: poe(t, tique(k % 2 == 0), .34 if t >= T2 - .01 else .22, -.25 if k % 2 else .25); k += 1; t += B if t < T2 - .01 else B / 2
    for g, f, p in ((.35, 430, -.5), (1.05, 560, .4), (1.75, 480, -.2)): poe(g * (OFERTA - .1) / 2.6, gota(f), .22, p)
    poe(T2, baque(), .55); poe(OFERTA - .30, varre(.30, True), .5); poe(OFERTA, baque(), .45)
    for i in range(5): poe(GOTAS + i * PASSO, gota(660 - i * 40), .62, (-1) ** (i + 1) * .3)
    poe(GELO - .12, varre(.24, True), .6); poe(GELO, baque(), .8); e = T(.30); poe(GELO, r.normal(size=e.size) * np.exp(-e * 26) * np.where(r.uniform(size=e.size) > .93, 1.0, .18), .32)
    for i, f in enumerate(R["tom"]): poe(GELO + .05 + i * .07, sininho(f), .13, (-1) ** i * .5)
    poe(FIM - .36, varre(.36, True), .45); poe(FIM, baque(), .45)
    y = mus + x[:n]; y[-int(SR * .35):] *= np.linspace(1, 0, int(SR * .35))[:, None] ** 1.5; y *= .5; cru = sys.argv[1] + ".cru.wav"; grava(y, cru); db = 0.0
    for _ in range(4):  # volume do Instagram: -14 LUFS, com pico abaixo de -1 dB
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", cru, "-af", f"volume={db:.2f}dB,alimiter=limit=0.84:attack=3:release=70:level=disabled", "-ar", str(SR), sys.argv[1]], check=True)
        med = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", sys.argv[1], "-af", "ebur128=framelog=quiet:peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr; lufs = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", med)[-1]); db += -14 - lufs
    os.remove(cru); print(NOME, "%.1f LUFS" % lufs, "| pico", re.findall(r"Peak:\s+(-?[\d.]+) dBFS", med)[-1], "dB | %.2f s" % DUR)
(com_trilha if TRILHA else sem_trilha)(); print("som pronto")
