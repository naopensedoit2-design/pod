#!/usr/bin/env python3
"""C15 · arquivos de impressão das artes 09, 04 e 11 do dono (15/12/2026), mesma estética, só correções obrigatórias.

Método da C13 (design/c13-deptos/vetorizar.py), com as correções feitas na máscara ampliada:
1. amplia a arte 4× e separa as tintas nas cores amostradas da própria arte (o creme do fundo vira transparente;
   na 11, que já vem sem fundo, o creme é tinta);
2. corrige (números das raias e "400M TRACK" na 09; frase de baixo e ponta solta da pista na 04; "®" na 11),
   recortando letras e números da própria arte;
3. contorna cada tinta com o potrace e grava um SVG em cores exatas (vetor/<nome>.svg).
Depois: node render.js (PNG 300 DPI em final/, cores exatas, alfa binário).

Uso: PYTHONPATH=../tools/.pylib python3 vetorizar.py [nome]
"""
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

AQUI = os.path.dirname(os.path.abspath(__file__))
F = 4
FREESANS_BOLD = "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf"

# cores amostradas no miolo das áreas chapadas de cada arte (mediana, longe das bordas)
ARTES = {
    "run-club-varsity": {
        "src": "originais/09-run-club-varsity.webp",
        "fundo": "#EBE8DC",
        "tintas": {"vermelho": "#C72533", "azul": "#264195"},
    },
    "run-club-pista-cafe": {
        "src": "originais/04-run-club-pista-cafe.jpg",
        "fundo": "#EEEAE1",
        "tintas": {"vermelho": "#B82434", "azul": "#0C3479"},
    },
    "life-happens-coffee": {
        "src": "originais/11-life-happens-coffee.webp",
        "fundo": None,
        "tintas": {"creme": "#F1E8D7", "vermelho": "#BF242E", "azul": "#1E3C98"},
    },
}


def rgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], np.float32)


def ampliar(im):
    return np.asarray(im.resize((im.width * F, im.height * F), Image.LANCZOS)).astype(np.float32)


# ---------------------------------------------------------------- separação das tintas (rótulo 0 = transparente)
def separar_09(cfg):
    up = ampliar(Image.open(os.path.join(AQUI, cfg["src"])).convert("RGB"))
    C = np.stack([rgb(cfg["fundo"])] + [rgb(c) for c in cfg["tintas"].values()])
    return (((up[:, :, None, :] - C[None, None]) ** 2).sum(-1)).argmin(-1).astype(np.uint8)


def separar_04(cfg):
    # JPEG: a cor vaza na borda do azul. A tinta é decidida pelo matiz suavizado; a cobertura, pela luminância.
    up = ampliar(Image.open(os.path.join(AQUI, cfg["src"])).convert("RGB"))
    lum = lambda c: 0.299 * c[..., 0] + 0.587 * c[..., 1] + 0.114 * c[..., 2]
    bg, red, blue = rgb(cfg["fundo"]), rgb(cfg["tintas"]["vermelho"]), rgb(cfg["tintas"]["azul"])
    ehred = nd.gaussian_filter(up[..., 0] - up[..., 2], 6) > (bg[0] - bg[2])
    inkL = np.where(ehred, lum(red), lum(blue))
    t = (lum(bg) - lum(up)) / (lum(bg) - inkL)
    lab = np.zeros(t.shape, np.uint8)
    lab[(t >= 0.5) & ehred] = 1
    lab[(t >= 0.5) & ~ehred] = 2
    return lab


def separar_11(cfg):
    a = np.asarray(Image.open(os.path.join(AQUI, cfg["src"])).convert("RGBA")).astype(np.float32)
    al = a[..., 3:4] / 255
    pm = np.concatenate([a[..., :3] * al, al * 255], -1)  # pré-multiplicado, para a borda não puxar cor do transparente
    H, W = a.shape[0] * F, a.shape[1] * F
    up = np.stack([np.asarray(Image.fromarray(pm[..., i]).resize((W, H), Image.BICUBIC)) for i in range(4)], -1)
    A = np.clip(up[..., 3], 0, 255)
    cor = up[..., :3] / np.maximum(A[..., None] / 255, 1e-3)
    C = np.stack([rgb(c) for c in cfg["tintas"].values()])
    lab = ((((cor[:, :, None, :] - C[None, None]) ** 2).sum(-1)).argmin(-1) + 1).astype(np.uint8)
    lab[A < 128] = 0
    return lab


# ---------------------------------------------------------------- utilidades de glifo
def componentes(mask):
    cc, n = nd.label(mask)
    return cc, nd.find_objects(cc)


def pegar(cc, objs, x0, x1, y0, y1):
    """máscara do componente cuja caixa (em px do original) é ~ a dada"""
    for i, sl in enumerate(objs):
        bx0, bx1, by0, by1 = sl[1].start / F, sl[1].stop / F, sl[0].start / F, sl[0].stop / F
        if abs(bx0 - x0) <= 2 and abs(bx1 - x1) <= 2 and abs(by0 - y0) <= 2 and abs(by1 - y1) <= 2:
            return cc == i + 1
    raise SystemExit(f"componente não achado em x {x0}-{x1}, y {y0}-{y1}")


def girar(mask, centro, graus=0.0, escala=1.0):
    """gira (anti-horário na tela) e escala a máscara em torno de centro (y, x)"""
    H, W = mask.shape
    ys, xs = np.where(mask)
    y0, x0 = ys.min(), xs.min()
    p = mask[y0 : ys.max() + 1, x0 : xs.max() + 1].astype(np.uint8) * 255
    pad = int(max(p.shape) * 1.5) + 4
    big = np.zeros((p.shape[0] + 2 * pad, p.shape[1] + 2 * pad), np.uint8)
    big[pad : pad + p.shape[0], pad : pad + p.shape[1]] = p
    cy, cx = centro[0] - y0 + pad, centro[1] - x0 + pad
    im = Image.fromarray(big)
    if escala != 1.0:
        im = im.resize((round(im.width * escala), round(im.height * escala)), Image.BICUBIC)
        cy, cx = cy * escala, cx * escala
    arr = np.asarray(im.rotate(graus, resample=Image.BICUBIC, center=(cx, cy))) > 127
    out = np.zeros((H, W), bool)
    oy, ox = int(round(centro[0] - cy)), int(round(centro[1] - cx))
    yy, xx = np.where(arr)
    yy, xx = yy + oy, xx + ox
    ok = (yy >= 0) & (yy < H) & (xx >= 0) & (xx < W)
    out[yy[ok], xx[ok]] = True
    return out


def mover(mask, de, para, graus=0.0, escala=1.0):
    m = girar(mask, de, graus, escala)
    return nd.shift(m.astype(np.uint8), (int(round(para[0] - de[0])), int(round(para[1] - de[1]))), order=0).astype(bool)


def centro(m):
    return np.array(nd.center_of_mass(m))


def letra_fonte(ch, fonte, cap, largura=1.0):
    big = ImageFont.truetype(fonte, 400)
    bb = big.getbbox("H")
    f = ImageFont.truetype(fonte, int(round(400 * cap / (bb[3] - bb[1]) * 4)))
    w, h = f.getbbox(ch)[2] + 40, f.getbbox(ch)[3] + 40
    im = Image.new("L", (w, h), 0)
    ImageDraw.Draw(im).text((20, 20), ch, font=f, fill=255)
    a = np.asarray(im)
    ys, xs = np.where(a > 0)
    a = a[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    return np.asarray(Image.fromarray(a).resize((round(a.shape[1] / 4 * largura), round(a.shape[0] / 4)), Image.LANCZOS)) > 127


def letras_da_linha(lab, tinta, y0, y1, texto):
    """recorta as letras de uma linha (rótulo `tinta`, faixa y0–y1 a 4×) na ordem de x -> [(letra, máscara, topo, x)]"""
    faixa = np.zeros(lab.shape, bool)
    faixa[y0:y1] = True
    cc, objs = componentes((lab == tinta) & faixa)
    ordem = sorted(range(len(objs)), key=lambda i: objs[i][1].start)
    chars = [c for c in texto if c != " "]
    assert len(ordem) == len(chars), (len(ordem), len(chars))
    return [(ch, cc[objs[i]] == i + 1, objs[i][0].start, objs[i][1].start) for ch, i in zip(chars, ordem)]


def colar(lab, m, y, x, tinta):
    s = lab[y : y + m.shape[0], x : x + m.shape[1]]
    s[m] = tinta


# ---------------------------------------------------------------- correções
def corrigir_09(lab):
    """Raias: 01 02 03 05 / 04 05 -> 01 02 03 04 / 05 06 (números recortados da arte). 400M METRIC -> 400M TRACK."""
    cc, objs = componentes(lab == 0)
    G = {
        "t5": pegar(cc, objs, 728, 759, 382, 416), "t0": pegar(cc, objs, 712, 741, 398, 430),
        "m4": pegar(cc, objs, 744, 771, 510, 541), "m0": pegar(cc, objs, 722, 752, 526, 558),
        "l5": pegar(cc, objs, 745, 778, 622, 656), "l0": pegar(cc, objs, 731, 762, 641, 672),
        "e6": pegar(cc, objs, 167, 190, 327, 370),  # o 6 de "EST. 2026", mesmo desenho condensado dos números
    }

    def angulo(a, b):
        d = centro(G[b]) - centro(G[a])
        return np.degrees(np.arctan2(d[0], d[1]))

    ang = {"t": angulo("t0", "t5"), "m": angulo("m0", "m4"), "l": angulo("l0", "l5")}
    out = lab.copy()
    apagar = lambda m: out.__setitem__(nd.binary_dilation(m, iterations=3) & (lab != 2), 1)
    topo, meio = G["t0"] | G["t5"], G["m0"] | G["m4"]
    ct, cm_ = centro(topo), centro(meio)
    novo_topo = mover(meio, cm_, ct, -(ang["t"] - ang["m"]))  # "04" sobe para a 4ª raia
    novo_meio = mover(topo, ct, cm_, -(ang["m"] - ang["t"]))  # "05" desce
    # "06": o 6 de 2026 na altura do 5 que sai, girado no ângulo da raia, alinhado pela caixa
    c5 = centro(G["l5"])
    u5 = np.where(girar(G["l5"], c5, ang["l"]))
    ys6, xs6 = np.where(G["e6"])
    esc = (u5[0].max() - u5[0].min()) / (ys6.max() - ys6.min())
    c6 = ((ys6.min() + ys6.max()) / 2, (xs6.min() + xs6.max()) / 2)
    seis = mover(G["e6"], c6, c5, -ang["l"], esc)
    for m in (topo, meio, G["l5"]):
        apagar(m)
    for m in (novo_topo, novo_meio, seis):
        out[m] = 0

    # 2ª linha do rodapé
    texto = "400M METRIC ▪ HIGH-END ATHLETIC SOCIETY".replace("▪", "•")
    L = letras_da_linha(out, 2, 4140, 4228, texto)
    lx = {}
    for ch, m, y, x in L:
        lx.setdefault(ch, []).append((m, y, x))
    esq, metric, dir_ = L[:4], L[4:10], L[10:]
    larg_metric = metric[-1][3] + metric[-1][1].shape[1] - metric[0][3]
    faixa = out[4140:4228]
    faixa[faixa == 2] = 0
    pega = {c: (m, y) for c, m, y, x in metric}
    pega["A"] = next((m, y) for c, m, y, x in dir_ if c == "A")
    K = letra_fonte("K", FREESANS_BOLD, pega["T"][0].shape[0], 0.97)  # a arte não tem K: FreeSans Bold, mesma altura e haste
    pega["K"] = (K, pega["T"][1])
    vaos = {"TR": 10, "RA": 5, "AC": 8, "CK": 11}  # T-R igual ao METRIC; os outros pelo desenho das letras
    track, x = [], 0
    for i, c in enumerate("TRACK"):
        if i:
            x += vaos["TRACK"[i - 1] + c]
        track.append((pega[c][0], pega[c][1], x))
        x += pega[c][0].shape[1]
    d = larg_metric - x  # TRACK é mais curto: a linha inteira volta ao centro
    sh_esq, sh_dir = d // 2, -(d - d // 2)
    for c, m, y, x0 in esq:
        colar(out, m, y, x0 + sh_esq, 2)
    for c, m, y, x0 in dir_:
        colar(out, m, y, x0 + sh_dir, 2)
    for m, y, x0 in track:
        colar(out, m, y, metric[0][3] + sh_esq + x0, 2)
    return out


def corrigir_04(lab):
    """Tira a ponta solta da raia que sai da caixa 1|2 e morre no ar; frase de baixo nova com as letras da própria arte."""
    out = lab.copy()
    pts = np.array([(2290, 828), (2300, 834.5), (2320, 837.5), (2340, 840.5), (2360, 844.5), (2380, 849), (2400, 854),
                    (2420, 860), (2440, 865), (2460, 871), (2480, 877), (2500, 883.5), (2514, 888)], float)
    Y, X = np.mgrid[2260:2540, 790:920]
    m = np.zeros(Y.shape, bool)
    for (y0, x0), (y1, x1) in zip(pts[:-1], pts[1:]):
        for t in np.linspace(0, 1, 30):
            m |= (Y - (y0 + (y1 - y0) * t)) ** 2 + (X - (x0 + (x1 - x0) * t)) ** 2 <= 8.5**2
    m &= ~((X <= 829) & (Y < 2420))  # linha reta da raia 2
    sp = np.array([(2380, 931.5), (2400, 899), (2440, 837), (2460, 813)])  # linha de largada escalonada
    k, c = np.polyfit(sp[:, 0], sp[:, 1], 1)
    dist = (X - (k * Y + c)) / np.sqrt(1 + k * k)
    m &= ~(np.abs(dist) <= 7)
    lc = np.array([(2420, 831), (2460, 837), (2480, 840.5), (2500, 844.5), (2520, 848.5), (2540, 853.5)])  # raia que segue
    k2, c2 = np.polyfit(lc[:, 0], lc[:, 1], 1)
    m &= ~(np.abs(X - (k2 * Y + c2)) <= 6.5)
    s = out[2260:2540, 790:920]
    s[m & (s == 1)] = 0
    s = out[2262:2300, 830:845]
    s[s == 1] = 0
    w = out[2405:2445, 845:880]
    w[(w == 1) & (np.abs(dist[145:185, 55:90]) > 5.0)] = 0

    # frase: FOR RUNNERS WHO PREFER TALKING TO TIMING -> FOR RUNNERS WHO'D RATHER TALK THAN TIME
    velho = "FOR RUNNERS WHO PREFER TALKING TO TIMING"
    L = letras_da_linha(out, 2, 3955, 4055, velho)
    gl = {}
    for ch, mm, y, x in L:
        gl.setdefault(ch, (mm, y))
    vaos, i = {}, 0
    for pal in velho.split():
        for t in range(len(pal) - 1):
            a, b = L[i + t], L[i + t + 1]
            vaos.setdefault(pal[t] + pal[t + 1], []).append(b[3] - (a[3] + a[1].shape[1]))
        i += len(pal)
    vaos = {k: int(np.median(v)) for k, v in vaos.items()}
    # D (a linha não tem): haste do I + metade direita do O, com as barras do próprio O
    O, Oy = gl["O"]
    I, Iy = gl["I"]
    h, cO, Wd = O.shape[0], O.shape[1] // 2, 57
    D = np.zeros((h, Wd), bool)
    D[Iy - Oy : Iy - Oy + I.shape[0], : I.shape[1]] |= I[: h - (Iy - Oy)]
    meia = O[:, cO:]
    D[:, Wd - meia.shape[1] :] |= meia
    xb = Wd - meia.shape[1]
    lin = np.where(O[:, cO])[0]
    for r in (lin[lin < h / 2], lin[lin > h / 2]):
        D[r.min() : r.max() + 1, I.shape[1] // 2 : xb + 1] = True
    gl["D"] = (D, Oy)
    ap = np.zeros((22, 13), bool)  # apóstrofo reto e afunilado, da espessura da haste
    for r in range(22):
        w_ = 13 - 4 * r / 21
        ap[r, int(round((13 - w_) / 2)) : int(round((13 + w_) / 2))] = True
    gl["'"] = (ap, min(v[1] for v in gl.values()))
    extra = {"O'": 12, "'D": 12, "RA": 12, "AT": 3, "TH": 12, "HE": 19, "HA": 13, "AN": 15, "ME": 20}
    novo = "FOR RUNNERS WHO'D RATHER TALK THAN TIME"
    pos, x, ant = [], 0, None
    for ch in novo:
        if ch == " ":
            x += 47
            ant = None
            continue
        mm, y = gl[ch]
        if ant:
            x += vaos.get(ant + ch, extra.get(ant + ch, 18)) + 1  # +1: a frase nova tem uma letra a menos
        pos.append((mm, y, x))
        x += mm.shape[1]
        ant = ch
    x0, x1 = L[0][3], L[-1][3] + L[-1][1].shape[1]
    off = int(round((x0 + x1) / 2 - x / 2))
    faixa = out[3955:4055]
    faixa[faixa == 2] = 0
    for mm, y, xx in pos:
        colar(out, mm, y, off + xx, 2)
    return out


def corrigir_11(lab):
    """Tira o ® ao lado de "Lento" e fecha o furinho transparente na junção das xícaras."""
    out = lab.copy()
    cc, objs = componentes(lab > 0)
    for i, sl in enumerate(objs):
        x0, x1, y0, y1 = sl[1].start / F, sl[1].stop / F, sl[0].start / F, sl[0].stop / F
        if x0 >= 410 and x1 <= 442 and y0 >= 118 and y1 <= 150:
            out[cc == i + 1] = 0
            print("  ® removido:", (round(x0), round(y0), round(x1), round(y1)))
    cc, objs = componentes(out == 0)
    for i, sl in enumerate(objs):
        x0, x1, y0, y1 = sl[1].start / F, sl[1].stop / F, sl[0].start / F, sl[0].stop / F
        if 468 <= x0 and x1 <= 482 and 603 <= y0 and y1 <= 619:
            buraco = cc == i + 1
            viz = out[nd.binary_dilation(buraco, iterations=2) & ~buraco]
            out[buraco] = np.bincount(viz[viz > 0]).argmax()
            print("  furo fechado:", (round(x0), round(y0), round(x1), round(y1)))
    return out


# ---------------------------------------------------------------- vetor
def pingos(lab):
    """Pingos de i e j e pontinhos (15–80 px a 4×) crescem 1 px para não sumir no potrace nem na prensa; sujeira < 15 px sai."""
    out = lab.copy()
    for t in range(1, lab.max() + 1):
        cc, n = nd.label(lab == t)
        sz = np.bincount(cc.ravel())
        sz[0] = 0
        out[(lab == t) & (sz[cc] < 15)] = 0
        peq = (sz[cc] >= 15) & (sz[cc] < 80) & (lab == t)
        out[nd.binary_dilation(peq) & (out == 0)] = t
    return out


def potrace(binaria):
    with tempfile.TemporaryDirectory() as tmp:
        pbm, svg = os.path.join(tmp, "c.pbm"), os.path.join(tmp, "c.svg")
        Image.fromarray(np.where(binaria, 0, 255).astype(np.uint8)).convert("1").save(pbm)
        subprocess.run(["potrace", pbm, "-s", "-o", svg, "-t", "12", "-a", "1.0", "-O", "0.3", "--flat"], check=True)
        s = open(svg).read()
    return s[s.index("<g ") : s.index("</g>") + 4]


def vetorizar(nome, lab, tintas):
    cores = list(tintas.values())
    bins = [lab == i + 1 for i in range(len(cores))]
    # camadas de baixo crescem 1 px (a 4×) só por baixo das de cima: sem fresta entre cores vizinhas
    for k in range(len(bins) - 1):
        bins[k] = bins[k] | (nd.binary_dilation(bins[k]) & np.logical_or.reduce(bins[k + 1 :]))
    uniao = np.logical_or.reduce(bins)
    ys, xs = np.where(uniao)
    x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
    grupos = [potrace(b).replace('fill="#000000"', f'fill="{c}"') for c, b in zip(cores, bins)]
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {x1 - x0} {y1 - y0}" '
           f'width="{x1 - x0}" height="{y1 - y0}">' + "".join(grupos) + "</svg>")
    os.makedirs(os.path.join(AQUI, "vetor"), exist_ok=True)
    open(os.path.join(AQUI, "vetor", f"{nome}.svg"), "w").write(svg)
    return {"svg": f"vetor/{nome}.svg", "proporcao": round((x1 - x0) / (y1 - y0), 4), "cores": tintas}


ETAPAS = {
    "run-club-varsity": (separar_09, corrigir_09),
    "run-club-pista-cafe": (separar_04, corrigir_04),
    "life-happens-coffee": (separar_11, corrigir_11),
}

if __name__ == "__main__":
    so = sys.argv[1:] or list(ARTES)
    p = os.path.join(AQUI, "vetor", "info.json")
    info = json.load(open(p)) if os.path.exists(p) else {}
    for nome in so:
        print(nome)
        sep, cor = ETAPAS[nome]
        lab = pingos(cor(sep(ARTES[nome])))
        if os.environ.get("C15_DEBUG"):
            np.save(os.path.join(os.environ["C15_DEBUG"], f"{nome}.npy"), lab)
        info[nome] = vetorizar(nome, lab, ARTES[nome]["tintas"])
        print(" ", json.dumps(info[nome], ensure_ascii=False))
    json.dump(info, open(p, "w"), indent=1, ensure_ascii=False)
