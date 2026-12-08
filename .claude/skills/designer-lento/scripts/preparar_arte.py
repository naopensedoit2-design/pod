#!/usr/bin/env python3
"""Imagem da IA (ou qualquer arte em pixels) -> arquivo de impressão da LENTO: PNG transparente, 300 DPI, alfa binário.

O que faz, nesta ordem:
1. Fundo: usa a transparência que a imagem já tiver. Se não tiver, tira o fundo liso a partir das bordas
   (a cor da borda, por inundação: o branco de dentro da figura fica). Com --furos, tira também as áreas
   fechadas da cor do fundo, como o miolo das letras; use em tipografia e grafismo, não em ilustração.
2. Alfa binário, porque o DTF não imprime semitransparência. A borda é limpa sem deixar halo da cor do fundo.
3. Recorte pelo conteúdo.
4. Tamanho real: --largura-cm e/ou --altura-cm (com os dois, a arte cabe dentro do retângulo), a 300 DPI,
   com o DPI gravado no PNG.
5. --vetor: converte para SVG (vtracer) e renderiza o PNG a partir do SVG, então a borda fica nítida em
   qualquer tamanho. O SVG sai ao lado do PNG, com o tamanho real em cm. Bom para arte chapada (poucas cores);
   em pintura e foto perde detalhe, então não use.

Avisa quando a resolução de origem fica abaixo de 150 DPI no tamanho pedido (o mínimo da YouDraw).

Uso:
  python3 preparar_arte.py entrada.png saida.png --largura-cm 34
  python3 preparar_arte.py entrada.webp saida.png --altura-cm 45 --vetor --cores 6
Opções: --tolerancia 24 (distância de cor até o fundo, de 0 a 255) · --furos · --manter-fundo · --dpi 300
Depende de numpy, scipy e pillow; --vetor usa também vtracer (pip install vtracer) e rsvg-convert ou o sharp
de design/tools (bash design/tools/setup.sh).
"""
import os
import re
import sys
import shutil
import argparse
import subprocess
import tempfile


def _add_pylib():
    """Usa as bibliotecas de design/tools/.pylib, se o setup do repositório as instalou lá."""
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
from PIL import Image  # noqa: E402
from scipy import ndimage as ndi  # noqa: E402

Image.MAX_IMAGE_PIXELS = None
MIN_DPI = 150


def tirar_fundo(rgb, tol, furos=False):
    """Fundo liso ligado às bordas -> transparente (com furos=True, também as áreas fechadas da mesma cor,
    como o miolo do "O"). Devolve cor sem halo e alfa (0..1)."""
    rgbf = rgb.astype(np.float32)
    borda = np.concatenate([rgbf[0], rgbf[-1], rgbf[:, 0], rgbf[:, -1]])
    fundo = np.median(borda, axis=0)
    dist = np.abs(rgbf - fundo).max(axis=2)
    perto = dist <= tol
    lab, _ = ndi.label(perto)
    rotulos_borda = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    rotulos_borda = rotulos_borda[rotulos_borda > 0]
    eh_fundo = perto if furos else np.isin(lab, rotulos_borda)
    # faixa de 2 px em volta do fundo: pixels misturados com o fundo pela suavização da borda
    faixa = ndi.binary_dilation(eh_fundo, iterations=2) & ~eh_fundo
    alfa = np.where(eh_fundo, 0.0, 1.0)
    suave = np.clip(dist / (tol * 3.0), 0.0, 1.0)
    alfa = np.where(faixa, suave, alfa)
    a3 = np.maximum(alfa[..., None], 1e-3)
    limpa = np.clip((rgbf - (1.0 - alfa[..., None]) * fundo) / a3, 0, 255)
    cor = np.where(faixa[..., None], limpa, rgbf)
    return cor.astype(np.uint8), alfa, fundo


def espalhar_cor(rgb, opaco):
    """Pinta os pixels transparentes com a cor do pixel opaco mais próximo (evita halo ao redimensionar)."""
    if opaco.all() or not opaco.any():
        return rgb
    _, idx = ndi.distance_transform_edt(~opaco, return_indices=True)
    return rgb[idx[0], idx[1]]


def reduzir_cores(rgba, n):
    """Leva os pixels opacos às n cores principais (k-means só nos opacos: o fundo não entra na conta)."""
    from scipy.cluster.vq import kmeans2
    out = rgba.copy()
    opaco = out[..., 3] > 0
    cores = out[opaco][:, :3].astype(np.float32)
    rng = np.random.default_rng(7)
    amostra = cores[rng.choice(len(cores), size=min(len(cores), 200_000), replace=False)]
    centros, _ = kmeans2(amostra, n, minit='++', seed=7)
    # cada pixel opaco vai para o centro mais próximo (em blocos, para não estourar a memória)
    rotulos = np.empty(len(cores), dtype=np.int32)
    for i in range(0, len(cores), 500_000):
        bloco = cores[i:i + 500_000]
        rotulos[i:i + 500_000] = ((bloco[:, None, :] - centros[None, :, :]) ** 2).sum(axis=2).argmin(axis=1)
    out[opaco, :3] = np.clip(centros[rotulos], 0, 255).astype(np.uint8)
    return out


def achar_sharp():
    for start in (os.getcwd(), os.path.dirname(os.path.abspath(__file__))):
        d = start
        for _ in range(8):
            for cand in (os.path.join(d, 'design', 'tools', 'node_modules', 'sharp'),
                         os.path.join(d, 'node_modules', 'sharp')):
                if os.path.isfile(os.path.join(cand, 'package.json')):
                    return cand
            d = os.path.dirname(d)
    return None


def svg_para_png(svg, png, w, h):
    if shutil.which('rsvg-convert'):
        subprocess.run(['rsvg-convert', '-w', str(w), '-h', str(h), '-o', png, svg], check=True)
        return
    sharp = achar_sharp()
    if not sharp or not shutil.which('node'):
        sys.exit('Para --vetor é preciso rsvg-convert ou o sharp de design/tools (rode bash design/tools/setup.sh).')
    js = ("const s=require(process.argv[1]);"
          "s(process.argv[2],{density:+process.argv[5],limitInputPixels:false})"
          ".resize(+process.argv[3],+process.argv[4],{fit:'fill'}).png().toFile(process.argv[6])"
          ".catch(e=>{console.error(e);process.exit(1)})")
    m = re.search(r'viewBox="[\d.]+ [\d.]+ ([\d.]+)', open(svg, encoding='utf-8').read())
    base_w = float(m.group(1)) if m else w
    density = max(72.0, 72.0 * w / base_w)
    subprocess.run(['node', '-e', js, sharp, svg, str(w), str(h), str(density), png], check=True)


def vetorizar(rgba, cores, svg_saida, w_cm, h_cm):
    try:
        import vtracer
    except ImportError:
        sys.exit('--vetor precisa do vtracer: pip install vtracer (ou --break-system-packages no Linux do Claude).')
    im = Image.fromarray(rgba, 'RGBA')
    # rastreia em pelo menos ~2000 px no lado maior: curvas mais lisas em origens pequenas
    fator = max(1.0, 2000.0 / max(im.size))
    if fator > 1:
        im = im.resize((round(im.width * fator), round(im.height * fator)), Image.LANCZOS)
        arr = np.asarray(im).copy()
        arr[..., 3] = np.where(arr[..., 3] >= 128, 255, 0)
        im = Image.fromarray(arr, 'RGBA')
    if cores:
        im = Image.fromarray(reduzir_cores(np.asarray(im), cores), 'RGBA')
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, 'src.png')
        im.save(src)
        ajustes = dict(hierarchical='stacked', mode='spline', filter_speckle=8, color_precision=6,
                       layer_difference=24, corner_threshold=60, length_threshold=4.0, max_iterations=10,
                       splice_threshold=45, path_precision=2)
        if hasattr(vtracer, 'convert_file'):  # vtracer 1.x
            vtracer.convert_file(src, svg_saida, vtracer.Config(clustering='color-cluster', **ajustes))
        else:  # vtracer 0.6
            vtracer.convert_image_to_svg_py(src, svg_saida, colormode='color', **ajustes)
    texto = open(svg_saida, encoding='utf-8').read()
    texto = re.sub(r'<svg([^>]*?)width="[\d.]+"\s+height="[\d.]+"',
                   lambda m: f'<svg{m.group(1)}width="{w_cm:.2f}cm" height="{h_cm:.2f}cm" '
                             f'viewBox="0 0 {im.width} {im.height}"', texto, count=1)
    open(svg_saida, 'w', encoding='utf-8').write(texto)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('entrada')
    ap.add_argument('saida')
    ap.add_argument('--largura-cm', type=float)
    ap.add_argument('--altura-cm', type=float)
    ap.add_argument('--dpi', type=int, default=300)
    ap.add_argument('--tolerancia', type=float, default=24)
    ap.add_argument('--manter-fundo', action='store_true', help='não tira o fundo (a imagem já vem recortada)')
    ap.add_argument('--furos', action='store_true',
                    help='tira também as áreas fechadas com a cor do fundo (miolo de letras, vazados). '
                         'Não use em ilustração com branco de verdade (olho, reflexo, roupa branca)')
    ap.add_argument('--vetor', action='store_true', help='converte para SVG e renderiza a partir dele')
    ap.add_argument('--cores', type=int, default=0, help='com --vetor: reduz a N cores antes de vetorizar')
    a = ap.parse_args()

    im = Image.open(a.entrada)
    im.load()
    arr = np.asarray(im.convert('RGBA'))
    rgb, alfa = arr[..., :3], arr[..., 3] / 255.0
    tinha_alfa = (alfa < 0.98).mean() > 0.01
    if not tinha_alfa and not a.manter_fundo:
        rgb, alfa, fundo = tirar_fundo(rgb, a.tolerancia, a.furos)
        print(f'fundo removido (cor da borda: #{int(fundo[0]):02x}{int(fundo[1]):02x}{int(fundo[2]):02x})')
    opaco = alfa >= 0.5
    if not opaco.any():
        sys.exit('nada sobrou depois de tirar o fundo: diminua --tolerancia ou use --manter-fundo')

    ys, xs = np.nonzero(opaco)
    y1, y2, x1, x2 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgb, opaco = rgb[y1:y2, x1:x2], opaco[y1:y2, x1:x2]
    h0, w0 = opaco.shape

    px_cm = a.dpi / 2.54
    if a.largura_cm and a.altura_cm:
        escala = min(a.largura_cm * px_cm / w0, a.altura_cm * px_cm / h0)
    elif a.largura_cm:
        escala = a.largura_cm * px_cm / w0
    elif a.altura_cm:
        escala = a.altura_cm * px_cm / h0
    else:
        escala = 1.0
    w, h = max(1, round(w0 * escala)), max(1, round(h0 * escala))
    w_cm, h_cm = w / px_cm, h / px_cm
    dpi_origem = a.dpi / escala

    rgba = np.dstack([espalhar_cor(rgb, opaco), np.where(opaco, 255, 0).astype(np.uint8)])
    os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True)
    if a.vetor:
        svg = os.path.splitext(a.saida)[0] + '.svg'
        vetorizar(rgba, a.cores, svg, w_cm, h_cm)
        with tempfile.TemporaryDirectory() as tmp:
            png = os.path.join(tmp, 'r.png')
            svg_para_png(svg, png, w, h)
            out = np.asarray(Image.open(png).convert('RGBA')).copy()
        print(f'vetor: {svg}')
    else:
        big = Image.fromarray(rgba, 'RGBA').resize((w, h), Image.LANCZOS)
        out = np.asarray(big).copy()
    out[..., 3] = np.where(out[..., 3] >= 128, 255, 0)
    Image.fromarray(out, 'RGBA').save(a.saida, dpi=(a.dpi, a.dpi), optimize=True)

    print(f'{a.saida}: {w_cm:.1f} × {h_cm:.1f} cm · {w} × {h} px a {a.dpi} DPI')
    if not a.vetor:
        aviso = '  ← abaixo do mínimo da YouDraw: gere maior, amplie, diminua a estampa ou use --vetor' \
            if dpi_origem < MIN_DPI else ''
        print(f'resolução real da origem: {dpi_origem:.0f} DPI ({w0} × {h0} px recortados){aviso}')


if __name__ == '__main__':
    main()
