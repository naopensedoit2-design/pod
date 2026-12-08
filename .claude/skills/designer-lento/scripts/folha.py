#!/usr/bin/env python3
"""Folha de estampas: as artes planas, cada uma sobre a cor da sua malha (não é mockup), com nome e medidas.
É o que o dono olha para escolher quais estampas seguem para vitrine e produto.

Uso:
  python3 folha.py --out folha.jpg [--titulo "C07 Padaria · rodada 1"] [--cols 4] [--altura 520] [--base 40] \\
      arte/PD01-costas-off.png:Off-White arte/PD01-costas-preta.png:Preta "arte/PD02-costas.png:#5c4033:Suedine Marrom"

Cada item: caminho[:malha[:legenda]].
- malha: nome de cor da YouDraw (o tom vem da foto do mockup liso da base --base, ou do catálogo) ou #hex.
  Sem malha, a arte vai sobre cinza-claro.
- legenda: texto livre na segunda linha (ex.: "DTG · Heavy 240").
Embaixo de cada arte: nome do arquivo, tamanho de impressão em cm (pelo DPI gravado no PNG) e a malha.
"""
import os
import sys
import json
import argparse
import unicodedata


def _add_pylib():
    for start in (os.getcwd(), os.path.dirname(os.path.abspath(__file__))):
        d = start
        for _ in range(8):
            lib = os.path.join(d, 'design', 'tools', '.pylib')
            if os.path.isdir(lib):
                sys.path.insert(0, lib)
                return
            d = os.path.dirname(d)


_add_pylib()
import numpy as np  # noqa: E402
from PIL import Image, ImageDraw, ImageFont  # noqa: E402

Image.MAX_IMAGE_PIXELS = None

# tons de reserva, caso não haja catálogo nem mockup (aproximados das malhas reais)
RESERVA = {
    'offwhite': '#efebe1', 'branca': '#f7f7f5', 'branco': '#f7f7f5', 'preta': '#1b1b1b', 'preto': '#1b1b1b',
    'chocolate': '#4a3424', 'marrom': '#5c4033', 'azulmarinho': '#1b2a4a', 'bege': '#d9c6af',
    'verdemilitar': '#3d4a3b', 'chumbo': '#4a4a4a', 'areia': '#d9c9a3', 'caramelo': '#c99363',
}


def norm(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return ''.join(ch for ch in s if ch.isalnum())


def achar_catalogo():
    for start in (os.getcwd(), os.path.dirname(os.path.abspath(__file__))):
        d = start
        for _ in range(8):
            c = os.path.join(d, 'design', 'mockups-youdraw', 'catalogo.json')
            if os.path.isfile(c):
                return c
            d = os.path.dirname(d)
    return None


def tom_da_malha(nome, base, catalogo):
    """Cor da malha: foto do mockup liso (centro das costas) > hex do catálogo > reserva."""
    if nome.startswith('#'):
        return nome
    alvo = norm(nome)
    if catalogo:
        pasta = os.path.dirname(catalogo)
        dados = json.load(open(catalogo, encoding='utf-8'))
        produtos = sorted(dados.get('produtos', []), key=lambda p: str(p.get('id')) != str(base))
        for p in produtos:
            for cor in p.get('cores', []):
                if norm(cor.get('nome', '')) != alvo:
                    continue
                foto = os.path.join(pasta, p.get('pasta', ''), cor.get('costas') or '')
                if str(p.get('id')) == str(base) and os.path.isfile(foto):
                    im = np.asarray(Image.open(foto).convert('RGB')).astype(np.float32)
                    h, w, _ = im.shape
                    miolo = im[int(h * .40):int(h * .55), int(w * .42):int(w * .58)].reshape(-1, 3)
                    r, g, b = np.median(miolo, axis=0)
                    return '#%02x%02x%02x' % (int(r), int(g), int(b))
                if cor.get('hex'):
                    return cor['hex']
    return RESERVA.get(alvo, '#d9d9d9')


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def fonte(tam):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/System/Library/Fonts/Helvetica.ttc',
              'C:/Windows/Fonts/arial.ttf'):
        if os.path.isfile(f):
            return ImageFont.truetype(f, tam)
    return ImageFont.load_default()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('itens', nargs='+')
    ap.add_argument('--out', required=True)
    ap.add_argument('--titulo', default='')
    ap.add_argument('--cols', type=int, default=4)
    ap.add_argument('--altura', type=int, default=520, help='altura de cada quadro, em px')
    ap.add_argument('--base', default='40', help='ID da base da YouDraw para o tom da malha (padrão: 40, Classic)')
    a = ap.parse_args()

    catalogo = achar_catalogo()
    H = a.altura
    W = round(H * 0.8)
    rodape = 54
    f1, f2, ft = fonte(15), fonte(13), fonte(22)
    quadros = []
    for item in a.itens:
        partes = item.split(':', 2)
        caminho = partes[0]
        malha = partes[1] if len(partes) > 1 and partes[1] else ''
        legenda = partes[2] if len(partes) > 2 else ''
        art = Image.open(caminho)
        dpi = (art.info.get('dpi') or (300, 300))[0] or 300
        cm = (art.width / dpi * 2.54, art.height / dpi * 2.54)
        art = art.convert('RGBA')
        fundo = hex_rgb(tom_da_malha(malha, a.base, catalogo)) if malha else (225, 225, 225)
        q = Image.new('RGB', (W, H + rodape), (255, 255, 255))
        ImageDraw.Draw(q).rectangle([0, 0, W, H], fill=fundo)
        m = 0.09
        esc = min(W * (1 - 2 * m) / art.width, H * (1 - 2 * m) / art.height)
        mini = art.resize((max(1, round(art.width * esc)), max(1, round(art.height * esc))), Image.LANCZOS)
        camada = Image.new('RGBA', (W, H), fundo + (255,))
        camada.alpha_composite(mini, ((W - mini.width) // 2, (H - mini.height) // 2))
        q.paste(camada.convert('RGB'), (0, 0))
        d = ImageDraw.Draw(q)
        nome = os.path.splitext(os.path.basename(caminho))[0]
        d.text((8, H + 7), nome[:38], fill=(25, 25, 25), font=f1)
        linha2 = f'{cm[0]:.1f} × {cm[1]:.1f} cm' + (f' · {malha}' if malha else '') + (f' · {legenda}' if legenda else '')
        d.text((8, H + 29), linha2[:60], fill=(90, 90, 90), font=f2)
        quadros.append(q)

    cols = max(1, min(a.cols, len(quadros)))
    linhas = (len(quadros) + cols - 1) // cols
    gap, topo = 14, (46 if a.titulo else 0)
    folha = Image.new('RGB', (cols * W + (cols + 1) * gap, topo + linhas * (H + rodape) + (linhas + 1) * gap),
                      (240, 240, 238))
    if a.titulo:
        ImageDraw.Draw(folha).text((gap, 12), a.titulo, fill=(20, 20, 20), font=ft)
    for i, q in enumerate(quadros):
        r, c = divmod(i, cols)
        folha.paste(q, (gap + c * (W + gap), topo + gap + r * (H + rodape + gap)))
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    folha.save(a.out, quality=88)
    print(f'{a.out}: {len(quadros)} artes, {folha.width} × {folha.height} px')


if __name__ == '__main__':
    main()
