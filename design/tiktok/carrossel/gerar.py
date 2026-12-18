"""Carrossel TikTok (modo foto) da LENTO: 8 imagens 1080x1920 com fotos de produto que já estão na loja.

Rodar da raiz do repositório:  python3 design/tiktok/carrossel/gerar.py
Saída: design/tiktok/carrossel/tt-carrossel-0N-*.jpg  (+ _folha.jpg para conferir)
e a foto de perfil design/tiktok/perfil/lento-perfil-tiktok.png.

Área segura do TikTok: textos importantes entre y=180 e y=1480 e longe da borda direita (botões).
Sem preço na arte (preço muda e fica na loja). Promoção só com a regra de src/lib/promo.ts (até 31/12/2026).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
FONTS = ROOT / "design/tools/node_modules/@fontsource"
PROD = ROOT / "public/products"

W, H = 1080, 1920
CREME = (241, 233, 216)
VERMELHO = (196, 37, 47)
AZUL = (31, 61, 156)
TINTA = (20, 18, 16)


def font(name, size):
    files = {
        "titulo": "playfair-display/files/playfair-display-latin-900-normal.woff2",
        "italico": "playfair-display/files/playfair-display-latin-400-italic.woff2",
        "label": "archivo/files/archivo-latin-800-normal.woff2",
        "texto": "archivo/files/archivo-latin-600-normal.woff2",
    }
    return ImageFont.truetype(str(FONTS / files[name]), size)


LOGO = Image.open(OUT / "logo-lento.png").convert("RGBA")


def logo(width):
    h = round(LOGO.height * width / LOGO.width)
    return LOGO.resize((width, h), Image.LANCZOS)


def spaced(draw, xy, text, f, fill, tracking=6, anchor="l"):
    """Texto em caixa-alta com espaçamento entre letras. anchor l|m (esquerda ou centro)."""
    x, y = xy
    widths = [draw.textlength(c, font=f) for c in text]
    total = sum(widths) + tracking * (len(text) - 1)
    if anchor == "m":
        x -= total / 2
    for c, w in zip(text, widths):
        draw.text((x, y), c, font=f, fill=fill)
        x += w + tracking
    return total


def wrap(draw, text, f, maxw):
    lines, cur = [], ""
    for word in text.split():
        t = (cur + " " + word).strip()
        if draw.textlength(t, font=f) <= maxw:
            cur = t
        else:
            lines.append(cur)
            cur = word
    lines.append(cur)
    return lines


def cover_crop(img, w, h, top_bias=0.35):
    img = img.convert("RGB")
    s = max(w / img.width, h / img.height)
    r = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    x = (r.width - w) // 2
    y = round((r.height - h) * top_bias)
    return r.crop((x, y, x + w, y + h))


def base(n, total=8):
    im = Image.new("RGB", (W, H), CREME)
    d = ImageDraw.Draw(im)
    # moldura fina
    d.rectangle((36, 36, W - 37, H - 37), outline=TINTA, width=2)
    lg = logo(190)
    im.paste(lg, (80, 190), lg)
    spaced(d, (W - 330, 222), f"{n:02d} / {total:02d}", font("label", 26), TINTA, 5)
    return im, d


def produto(n, foto, kicker, nome, frase, rodape, top_bias=0.30, fundo=(255, 255, 255)):
    im, d = base(n)
    spaced(d, (80, 380), kicker, font("label", 28), VERMELHO, 6)
    y = 425
    for line in wrap(d, nome, font("titulo", 78), 900):
        d.text((78, y), line, font=font("titulo", 78), fill=TINTA)
        y += 88
    pw, ph = 920, 1480 - (y + 30)
    card = Image.new("RGB", (pw, ph), fundo)
    card.paste(cover_crop(Image.open(PROD / foto), pw, ph, top_bias), (0, 0))
    im.paste(card, (80, y + 30))
    yb = y + 30 + ph + 34
    d.text((80, yb), frase, font=font("italico", 44), fill=AZUL)
    spaced(d, (80, yb + 78), rodape, font("label", 24), TINTA, 5)
    return im


def capa():
    im = Image.new("RGB", (W, H), CREME)
    foto = cover_crop(Image.open(PROD / "modelos/texture/editorial-bege-vinho.webp"), W, H - 700, 0.0)
    im.paste(foto, (0, 700))
    # faixa de papel em cima, com o título
    d = ImageDraw.Draw(im)
    d.line((0, 699, W, 699), fill=TINTA, width=2)
    lg = logo(230)
    im.paste(lg, (80, 200), lg)
    spaced(d, (80, 345), "DEZEMBRO  ·  NOVIDADES", font("label", 28), VERMELHO, 6)
    d.text((76, 395), "Chegou coisa", font=font("titulo", 104), fill=TINTA)
    d.text((76, 512), "nova na mesa.", font=font("titulo", 104), fill=TINTA)
    spaced(d, (80, 640), "ARRASTA PRO LADO  »", font("label", 26), AZUL, 5)
    return im


def promo():
    im, d = base(7)
    spaced(d, (80, 380), "ATÉ 31/12  ·  NO CARRINHO", font("label", 28), VERMELHO, 6)
    d.text((78, 425), "Quanto mais", font=font("titulo", 96), fill=TINTA)
    d.text((78, 535), "peças, menos paga.", font=font("titulo", 96), fill=TINTA)
    linhas = [
        ("2 peças", "15% OFF"),
        ("3 peças", "20% OFF + ecobag"),
        ("4 ou mais", "25% OFF"),
        ("No Pix", "mais 10% OFF"),
    ]
    y = 720
    for k, (a, b) in enumerate(linhas):
        cor = AZUL if k == 3 else TINTA
        d.line((80, y, W - 80, y), fill=TINTA, width=2)
        d.text((80, y + 40), a, font=font("italico", 64), fill=cor)
        bw = d.textlength(b, font=font("titulo", 64))
        d.text((W - 80 - bw, y + 34), b, font=font("titulo", 64), fill=VERMELHO if k < 3 else AZUL)
        y += 150
    d.line((80, y, W - 80, y), fill=TINTA, width=2)
    eco = cover_crop(Image.open(PROD / "eco/ecobag-sabadin-1.webp"), 260, 300, 0.4)
    im.paste(eco, (80, y + 50))
    ft = font("texto", 30)
    tx = [
        "Com 3 peças, a Ecobag Sabadin",
        "vai de brinde.",
        "Vale para camisetas, moletons",
        "e baby look. A ecobag não conta.",
        "O desconto aparece sozinho.",
    ]
    for i, t in enumerate(tx):
        d.text((380, y + 60 + i * 46), t, font=ft, fill=TINTA)
    return im


def final():
    im = Image.new("RGB", (W, H), VERMELHO)
    d = ImageDraw.Draw(im)
    d.rectangle((36, 36, W - 37, H - 37), outline=CREME, width=2)
    cream_logo = Image.new("RGBA", LOGO.size, CREME + (0,))
    a = LOGO.split()[3]
    cream_logo.putalpha(a)
    solid = Image.new("RGBA", LOGO.size, CREME + (255,))
    solid.putalpha(a)
    lg = solid.resize((640, round(LOGO.height * 640 / LOGO.width)), Image.LANCZOS)
    im.paste(lg, ((W - 640) // 2, 470), lg)
    d.text((W / 2, 900), "Sem pressa.", font=font("italico", 84), fill=CREME, anchor="mm")
    d.text((W / 2, 1000), "Com estampa nas costas.", font=font("italico", 60), fill=CREME, anchor="mm")
    spaced(d, (W / 2, 1150), "LINK NA BIO", font("label", 40), CREME, 8, anchor="m")
    spaced(d, (W / 2, 1220), "LENTOCLUB.COM.BR", font("label", 30), CREME, 6, anchor="m")
    return im


def perfil():
    im = Image.new("RGB", (1080, 1080), (255, 255, 255))
    lg = logo(760)
    im.paste(lg, ((1080 - lg.width) // 2, (1080 - lg.height) // 2 - 10), lg)
    return im


SLIDES = [
    ("01-capa", capa),
    ("02-moletom-e02-capuz", lambda: produto(
        2, "c16/e02-moletom-capuz-preto-1-costas.webp", "NOVO  ·  MOLETOM",
        "E02 Run Club, Capuz Boxy", "Estampa nas costas, logo no peito.", "OFF-WHITE E PRETO", 0.18)),
    ("03-moletom-e07-careca", lambda: produto(
        3, "c16/e07-moletom-careca-off-white-1-costas.webp", "NOVO  ·  MOLETOM",
        "E07 Chess Dept., Careca", "White to move. No rush.", "OFF-WHITE E PRETO", 0.18)),
    ("04-e03-texture", lambda: produto(
        4, "c16/e03-texture-bege-costeiro-1-costas.webp", "NOVO  ·  OVERSIZED TEXTURE",
        "E03 Nothing to Prove", "Malha com textura, caimento largo.", "BEGE COSTEIRO E PRETO", 0.22)),
    ("05-baby-look-manga-rosa", lambda: produto(
        5, "c16/manga-rosa-botanica-baby-look-off-white-1-costas.webp", "NOVO  ·  BABY LOOK",
        "Manga Rosa Botânica", "A manga da feira, agora em baby look.", "OFF-WHITE E BRANCA", 0.22)),
    ("06-manga-longa-pista", lambda: produto(
        6, "c16/pista-manga-longa-off-white-1-costas.webp", "NOVO  ·  MANGA LONGA",
        "Lento Run Club Pista", "Para a corrida das 7h, sem cronômetro.", "OFF-WHITE", 0.22)),
    ("07-promocao", promo),
    ("08-link-na-bio", final),
]

if __name__ == "__main__":
    thumbs = []
    for name, fn in SLIDES:
        im = fn()
        assert im.size == (W, H)
        p = OUT / f"tt-carrossel-{name}.jpg"
        im.save(p, quality=92, optimize=True)
        thumbs.append(im.resize((270, 480)))
        print("ok", p.relative_to(ROOT))
    folha = Image.new("RGB", (270 * len(thumbs), 480), "white")
    for i, t in enumerate(thumbs):
        folha.paste(t, (270 * i, 0))
    folha.save(OUT / "_folha.jpg", quality=85)
    pf = ROOT / "design/tiktok/perfil/lento-perfil-tiktok.png"
    perfil().save(pf)
    print("ok", pf.relative_to(ROOT))
