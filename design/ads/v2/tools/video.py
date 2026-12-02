"""Monta o vídeo "Brasil devagar": fundo desfocado e escuro com zoom lento, camiseta recortada no centro, textos.

Uso: python3 design/ads/v2/tools/video.py <story|feed|pin> <oferta|marca>
Saída: design/ads/v2/video/brasil-devagar-<formato>-<versao>.mp4 (30 fps, H.264, áudio mudo para a Meta pôr a música)
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance

BASE = Path(__file__).resolve().parent.parent
FPS = 30
FORMATOS = {  # largura da camiseta (fração de W) e centro vertical (fração de H)
    "story": dict(W=1080, H=1920, shirt=0.80, cy=0.47),
    "feed": dict(W=1080, H=1350, shirt=0.56, cy=0.50),
    "pin": dict(W=1000, H=1500, shirt=0.66, cy=0.49),
}


def cover(im, W, H):
    s = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    l, t = (im.width - W) // 2, (im.height - H) // 2
    return im.crop((l, t, l + W, t + H))


def fundo(path, W, H, escuro=0.6, blur=11):
    im = Image.open(path).convert("RGB")
    big = cover(im, int(W * 1.14), int(H * 1.14))
    big = big.filter(ImageFilter.GaussianBlur(blur * W / 1080))
    big = ImageEnhance.Brightness(big).enhance(escuro)
    big = ImageEnhance.Color(big).enhance(0.85)
    return big


def scrim(W, H):
    """Escurece topo e base (leitura do texto) + vinheta leve."""
    y = np.linspace(0, 1, H)[:, None]
    x = np.linspace(-1, 1, W)[None, :]
    top = np.clip(1 - y / 0.22, 0, 1) ** 1.6 * 0.55
    bot = np.clip((y - 0.70) / 0.30, 0, 1) ** 1.4 * 0.65
    vig = np.clip((x ** 2) * 0.25, 0, 1)
    a = np.clip(top + bot + vig, 0, 0.8)
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def sombra(shirt):
    a = shirt.getchannel("A").filter(ImageFilter.GaussianBlur(shirt.width * 0.03))
    sh = Image.new("RGBA", shirt.size, (0, 0, 0, 0))
    sh.putalpha(a.point(lambda v: int(v * 0.55)))
    return sh


def ease_out(t):
    return 1 - (1 - t) ** 3


def main(fmt, versao):
    F = FORMATOS[fmt]
    W, H = F["W"], F["H"]
    rot = json.loads((BASE / "tools/roteiro.json").read_text())
    beat = 60 / rot["bpm"]
    dur_cena = rot["batidas_por_cena"] * beat
    dur_final = rot["batidas_final"] * beat
    ov_dir = BASE / "overlays" / fmt / versao
    sc = scrim(W, H)
    out = BASE / "video" / f"brasil-devagar-{fmt}-{versao}.mp4"
    out.parent.mkdir(exist_ok=True)
    total = len(rot["cenas"]) * dur_cena + dur_final
    ff = subprocess.Popen([
        "ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-f", "lavfi", "-t", f"{total:.3f}", "-i", "anullsrc=r=44100:cl=stereo",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", "-movflags", "+faststart",
        "-c:a", "aac", "-b:a", "128k", "-shortest", str(out)], stdin=subprocess.PIPE)

    cache = {}
    def frame_fundo(nome, t, dur, drift):
        if nome not in cache:
            cache[nome] = fundo(BASE / "fundos" / nome, W, H)
        big = cache[nome]
        z = 1.0 + 0.07 * (t / dur)            # zoom lento
        cw, ch = big.width / (1.0 + 0.07) / z * 1.0, big.height / (1.0 + 0.07) / z
        cx = big.width / 2 + drift * W * 0.02 * (t / dur)
        cy = big.height / 2
        box = (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)
        return big.resize((W, H), Image.BILINEAR, box=box)

    for i, c in enumerate(rot["cenas"]):
        shirt = Image.open(BASE / "cut" / c["camiseta"]).convert("RGBA")
        sw = int(W * F["shirt"])
        shirt = shirt.resize((sw, round(shirt.height * sw / shirt.width)), Image.LANCZOS)
        sh = sombra(shirt)
        ov = Image.open(ov_dir / f"{c['id']}.png").convert("RGBA")
        n = round(dur_cena * FPS)
        drift = 1 if i % 2 else -1
        for k in range(n):
            t = k / FPS
            fr = frame_fundo(c["fundo"], t, dur_cena, drift).convert("RGBA")
            fr.alpha_composite(sc)
            e = ease_out(min(1, k / 7))       # entrada em 7 quadros
            s = (0.9 + 0.1 * e) * (1 + 0.025 * t / dur_cena)
            w2, h2 = round(shirt.width * s), round(shirt.height * s)
            sj = shirt.resize((w2, h2), Image.BILINEAR)
            shj = sh.resize((w2, h2), Image.BILINEAR)
            if e < 1:
                fade = lambda im: im.putalpha(im.getchannel("A").point(lambda v: int(v * e))) or im
                sj, shj = fade(sj), fade(shj)
            x = (W - w2) // 2
            y = int(H * F["cy"] - h2 / 2)
            fr.alpha_composite(shj, (x, y + int(h2 * 0.025)))
            fr.alpha_composite(sj, (x, y))
            fr.alpha_composite(ov)
            ff.stdin.write(fr.convert("RGB").tobytes())

    # cartão final: boteco bem escuro + logo e oferta
    ov = Image.open(ov_dir / "final.png").convert("RGBA")
    big = fundo(BASE / "fundos" / "7-boteco.png", W, H, escuro=0.3, blur=28)
    cache["final"] = big
    n = round(dur_final * FPS)
    for k in range(n):
        t = k / FPS
        fr = frame_fundo("final", t, dur_final, 0).convert("RGBA")
        o = ov.copy()
        e = ease_out(min(1, k / 9))
        o.putalpha(o.getchannel("A").point(lambda v: int(v * e)))
        fr.alpha_composite(o)
        ff.stdin.write(fr.convert("RGB").tobytes())
    ff.stdin.close()
    ff.wait()
    print(out, f"{total:.1f}s")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
