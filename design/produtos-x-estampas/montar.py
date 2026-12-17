#!/usr/bin/env python3
"""Mockups da apresentação "produtos × estampas" (sem custo, nada criado na YouDraw).

Põe a arte final (PNG transparente) sobre o mockup liso da YouDraw salvo em design/mockups-youdraw,
na escala real: cm_por_px vem do info.json de cada base e a altura (seam) de design/tools/mockups.json.
Uso: python3 design/produtos-x-estampas/montar.py   (gera mockups/*.jpg e dados-mockups.json)
"""
import glob, json, os, re, unicodedata
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(ROOT, "..", ".."))
OUT = os.path.join(ROOT, "mockups")
M = json.load(open(os.path.join(REPO, "design/tools/mockups.json")))
INFO = {}
for f in glob.glob(os.path.join(REPO, "design/mockups-youdraw/*/*/info.json")):
    d = json.load(open(f)); d["_dir"] = os.path.dirname(f); INFO[str(d["id"])] = d

def slug(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def art_px_per_cm(img):
    dpi = img.info.get("dpi", (300, 300))[0] or 300
    return dpi / 2.54

def mockup(base, color, side):
    d = INFO[base]
    ext = "png" if base == "28" else "jpg"
    p = os.path.join(d["_dir"], f"{slug(color)}-{'frente' if side == 'front' else 'costas'}.{ext}")
    im = Image.open(p).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im)
    return bg

def place(canvas, art_path, cm_per_px, cx, top_px, width_cm, max_h_cm=None):
    art = Image.open(art_path).convert("RGBA")
    ppcm = art_px_per_cm(Image.open(art_path))
    w_cm, h_cm = art.width / ppcm, art.height / ppcm
    s = width_cm / w_cm
    if max_h_cm and h_cm * s > max_h_cm:
        s = max_h_cm / h_cm
    W = round(w_cm * s / cm_per_px); H = round(h_cm * s / cm_per_px)
    a = art.resize((W, H), Image.LANCZOS)
    canvas.alpha_composite(a, (round(cx - W / 2), round(top_px)))
    return round(w_cm * s, 1), round(h_cm * s, 1)

def garment(base, color, side, art, width_cm, top_cm=8.0, offset_cm=0.0, max_h_cm=None):
    b = M[base]; g = b["colors"].get(color, next(iter(b["colors"].values())))[side]; s = b["cm_per_px"]  # cor sem medição usa a geometria da irmã
    im = mockup(base, color, side)
    size = place(im, art, s, g["cx"] + offset_cm / s, g["seam"] + top_cm / s, width_cm, max_h_cm)
    return im, size

def white_box(im, thr=242):
    """Maior retângulo quase branco no meio do mockup (papel do pôster ou do quadro)."""
    g = im.convert("L"); W, H = g.size; px = g.load()
    cy, cx = H // 2, W // 2
    l = cx
    while l > 0 and px[l - 1, cy] > thr: l -= 1
    r = cx
    while r < W - 1 and px[r + 1, cy] > thr: r += 1
    t = cy
    while t > 0 and px[cx, t - 1] > thr: t -= 1
    btm = cy
    while btm < H - 1 and px[cx, btm + 1] > thr: btm += 1
    return l, t, r, btm

def wall(base, color, art, paper="#F3EEE3", margin=0.08):
    im = mockup(base, color, "front")
    l, t, r, b = white_box(im)
    from PIL import ImageDraw
    ImageDraw.Draw(im).rectangle([l, t, r, b], fill=paper)
    a = Image.open(art).convert("RGBA")
    bw, bh = (r - l) * (1 - 2 * margin), (b - t) * (1 - 2 * margin)
    s = min(bw / a.width, bh / a.height)
    a = a.resize((round(a.width * s), round(a.height * s)), Image.LANCZOS)
    im.alpha_composite(a, (round((l + r - a.width) / 2), round((t + b - a.height) / 2)))
    return im

def save(im, name, crop=None, maxw=1100):
    if crop: im = im.crop(crop)
    im = im.convert("RGB"); im.thumbnail((maxw, maxw))
    p = os.path.join(OUT, name + ".jpg"); im.save(p, quality=86, optimize=True); return os.path.relpath(p, ROOT)

def pair(*ims, gap=24, bg=(255, 255, 255)):
    ims = [i.convert("RGB") for i in ims]
    H = max(i.height for i in ims); W = sum(i.width for i in ims) + gap * (len(ims) - 1)
    c = Image.new("RGB", (W, H), bg); x = 0
    for i in ims: c.paste(i, (x, (H - i.height) // 2)); x += i.width + gap
    return c

A = lambda p: os.path.join(REPO, p)
C01 = "design/c01-lancamento/max/"
C15 = "design/c15-artes-do-dono/final/"
JOBS = {}
def job(name, fn):
    try:
        JOBS[name] = fn()
        print("ok", name, JOBS[name])
    except Exception as e:
        print("ERRO", name, e)

def texture():
    a, s1 = garment("81", "Bege Costeiro", "back", A(C01 + "E03-costas-off.png"), 34)
    b, s2 = garment("81", "Preto", "back", A(C01 + "E03-costas-preta.png"), 34)
    return {"img": save(pair(a, b), "texture-e03"), "cm": s1}
job("texture", texture)

def soft():
    a, s = garment("78", "Off White", "back", A("design/c12-clubs2/artes/long-coffee-zero-hurry.png"), 30)
    return {"img": save(a, "soft-double-long-coffee"), "cm": s}
job("soft", soft)

def heavy():
    a, s = garment("43", "Off-White", "back", A(C15 + "enduro-125.png"), 28, max_h_cm=39.5)
    b, _ = garment("43", "Branco", "back", A(C15 + "moto-lt350.png"), 28, max_h_cm=39.5)
    return {"img": save(pair(a, b), "heavy-boxy-motor"), "cm": s}
job("heavy", heavy)

def premium():
    a, s = garment("72", "Bege Costeiro", "back", A(C15 + "run-club-varsity.png"), 28.6)
    b, _ = garment("72", "Off White", "back", A(C15 + "run-club-varsity.png"), 28.6)
    return {"img": save(pair(a, b), "premium-301-varsity"), "cm": s}
job("premium", premium)

def manga():
    a, s = garment("70", "Off White", "back", A(C15 + "run-club-pista-cafe.png"), 23.5)
    return {"img": save(a, "manga-longa-pista"), "cm": s}
job("manga", manga)

def careca():
    a, s = garment("79", "Off White", "back", A(C01 + "E07-costas-off.png"), 30)
    b, _ = garment("79", "Preto", "back", A(C01 + "E07-costas-preta.png"), 30)
    return {"img": save(pair(a, b), "careca-e07"), "cm": s}
job("careca", careca)

def capuz():
    a, s = garment("46", "Off White", "back", A(C01 + "E02-costas-off.png"), 28, top_cm=4)
    b, _ = garment("46", "Preto", "back", A(C01 + "E02-costas-preta.png"), 28, top_cm=4)
    return {"img": save(pair(a, b), "capuz-boxy-e02"), "cm": s}
job("capuz", capuz)

def canguru():
    a, s = garment("50", "Off White", "back", A(C15 + "enduro-125.png"), 28, top_cm=4)
    return {"img": save(a, "canguru-enduro"), "cm": s}
job("canguru", canguru)

def cropped():
    a, s = garment("66", "Off White", "back", A("design/c09-clubs/artes-finais/low-cortisol-costas.png"), 24, top_cm=6)
    return {"img": save(a, "cropped-low-cortisol"), "cm": s}
job("cropped", cropped)

def babylook():
    a, s = garment("61", "Off White", "back", A("design/c02-brasiliano/MRV-costas.png"), 24, top_cm=7)
    return {"img": save(a, "babylook-manga-rosa"), "cm": s}
job("babylook", babylook)

def ecobag():
    d = INFO["28"]; s = d["mockup_scale_cm_per_px"] * 500 / 1024
    im = mockup("28", "Bege", "front")
    size = place(im, A("design/c12-clubs2/artes/espresso-yourself.png"), s, 492, 400, 21, max_h_cm=25)
    return {"img": save(im, "ecobag-espresso"), "cm": size}
job("ecobag", ecobag)

def poster():
    return {"img": save(wall("22", "Padrão", A(C01 + "E07-costas-off.png")), "poster-e07")}
job("poster", poster)

def quadro():
    ims = [wall("23", "Natural", A(C15 + f)) for f in ("enduro-125.png", "moto-125.png", "moto-lt350.png")]
    ims = [i.crop((150, 0, 850, 1000)) for i in ims]
    return {"img": save(pair(*ims, gap=40), "quadro-trio-motor", maxw=1500)}
job("quadro", quadro)

json.dump(JOBS, open(os.path.join(ROOT, "dados-mockups.json"), "w"), ensure_ascii=False, indent=1)
