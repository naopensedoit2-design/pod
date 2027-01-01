"""Camiseta-picolé: a foto real da peça no palito, com a barra derretendo na cor do tecido. Devolve RGBA (numpy, 0 a 1).
Uso: python3 design/campanhas/pressa/picole.py <recorte.png> <saida.png> [quanto 0-1] [largura]"""
import os, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
sys.path.insert(0, os.path.join(R, "design/tools/.pylib"))
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def junta(a, b, k):  # união macia: é o que faz a gota "nascer" do tecido
    h = np.clip(k - np.abs(a - b), 0, None) / k
    return np.minimum(a, b) - h * h * k / 4


def capsula(X, Y, x, y0, y1, r, torto=0.0):
    cx = x + torto * np.sin((Y - y0) / 47.0)
    yy = np.clip(Y, y0, max(y0, y1))
    return np.hypot(X - cx, Y - yy) - r


def relevo(d, raio):
    p = np.clip(-d, 0, raio) / raio
    return raio * np.sqrt(np.clip(1 - (1 - p) ** 2, 0, 1))


LUZ = np.array([-0.46, -0.62, 0.64]); LUZ = LUZ / np.linalg.norm(LUZ)
MEIO = LUZ + np.array([0, 0, 1.0]); MEIO = MEIO / np.linalg.norm(MEIO)


def banha(base, d, raio, sombra, brilho=0.9, forca=0.62):
    """Liquido lustroso: sombra morna na cor da peça e um brilho de luz em cima."""
    h = ndi.gaussian_filter(relevo(d, raio), 1.6)
    gy, gx = np.gradient(h)
    n = np.sqrt(gx * gx + gy * gy + 1)
    dif = (-gx * LUZ[0] - gy * LUZ[1] + LUZ[2]) / n / LUZ[2]
    s = np.clip(1 + forca * (dif - 1), 0.30, 1.16)[..., None]
    cor = np.where(s < 1, base * (sombra + (1 - sombra) * np.clip(s, 0, 1)), base + (1 - base) * (s - 1) * 1.4)
    esp = np.clip((-gx * MEIO[0] - gy * MEIO[1] + MEIO[2]) / n, 0, 1) ** 70
    return np.clip(cor + brilho * (esp * (n > 1.04))[..., None], 0, 1)


class Picole:
    def __init__(self, arq, larg=1000, margem=90, topo=30, abaixo=470, semente=7, gotas=11, palito=True):
        im = Image.open(arq).convert("RGBA")
        im = im.resize((larg, round(im.height * larg / im.width)), Image.LANCZOS)
        self.S, self.k = larg, larg / 1000
        k = self.k
        self.W, self.H = larg + 2 * round(margem * k), im.height + round((topo + abaixo) * k)
        cheio = Image.new("RGBA", (self.W, self.H)); cheio.paste(im, (round(margem * k), round(topo * k)))
        a = np.asarray(cheio).astype(np.float32) / 255
        self.a = a[..., 3]
        m = self.a > 0.5
        _, (iy, ix) = ndi.distance_transform_edt(~ndi.binary_erosion(m, iterations=max(2, round(3 * k))), return_indices=True)
        self.rgb = a[iy, ix, :3]  # cor de dentro estendida para fora: sem halo
        self.sd = ndi.distance_transform_edt(~m) - ndi.distance_transform_edt(m)
        col = m.any(0)
        self.yb = np.where(col, self.H - 1 - np.argmax(m[::-1], axis=0), 0).astype(np.float32)
        corpo = self.yb > self.yb.max() - 0.055 * im.height
        xs = np.where(corpo)[0]
        self.x0, self.x1 = xs.min(), xs.max()
        self.barra = float(np.median(self.yb[xs]))
        self.xc = (self.x0 + self.x1) / 2
        self.Y, self.X = np.mgrid[0:self.H, 0:self.W].astype(np.float32)
        self.rng = np.random.default_rng(semente)
        r = self.rng
        # gotas da barra: desenho feito à mão (posição, comprimento, grossura), com a maior por cima do palito; `semente` espelha e varia
        mapa = [(.050, .58, 17), (.150, .17, 13), (.235, .84, 20), (.335, .10, 12), (.415, .40, 16), (.535, 1.0, 22), (.640, .22, 13), (.715, .66, 18), (.805, .09, 12), (.880, .36, 15), (.958, .74, 17)]
        if semente % 2 == 0: mapa = [(1 - u, c, g) for u, c, g in mapa]
        larg_b = self.x1 - self.x0
        self.gotas = [dict(x=float(self.x0 + (u + r.uniform(-.008, .008)) * larg_b), c=float(np.clip(c * r.uniform(.86, 1.10), .06, 1.05)), r=float(g * r.uniform(.94, 1.06) * k), f=float(r.uniform(0, 1)), t=float(r.uniform(-1, 1) * 3 * k)) for u, c, g in mapa]
        for g in self.gotas: g["y"] = float(self.yb[int(g["x"])])
        # duas em cada manga, separadas: uma curta e uma longa (três coladas pareciam dedos)
        for a0, a1 in ((np.where(col)[0].min() + 46 * k, self.x0 - 26 * k), (self.x1 + 26 * k, np.where(col)[0].max() - 46 * k)):
            for iu, u in enumerate((0.30, 0.74) if a1 - a0 > 120 * k else (0.5,)):
                x = a0 + (a1 - a0) * (u if a0 < self.xc else 1 - u) + r.uniform(-8, 8) * k
                self.gotas.append(dict(x=float(x), y=float(self.yb[int(x)]), c=float((0.34, 0.95)[iu] * r.uniform(.9, 1.1)), r=float((12, 15)[iu] * k), f=float(r.uniform(0, 1)), t=0.0, manga=True))
        faixa = self.rgb[int(self.barra - 90 * k):int(self.barra - 40 * k), int(self.x0 + 40 * k):int(self.x1 - 40 * k)]
        self.cor = np.median(faixa.reshape(-1, 3), 0)
        claro = self.cor.mean() > 0.55
        self.sombra = np.clip(self.cor ** 1.0 * (np.array([0.62, 0.52, 0.36]) if claro else np.array([0.42, 0.40, 0.46])) / max(self.cor.max(), 0.2), 0, 1) if claro else np.array([0.30, 0.30, 0.34])
        self.brilho = 0.75 if claro else 0.62
        self.tem_palito = palito
        self.chao = self.barra + 372 * k
        self.madeira = self._palito()
        ru = ndi.gaussian_filter1d(r.normal(size=self.W), 34 * k); self.ondula = ru / max(1e-6, np.abs(ru).max())

    def _palito(self):
        k = self.k; w = 74 * k; y0, y1 = self.barra - 150 * k, self.chao + 4 * k
        X, Y = self.X, self.Y
        d = np.hypot(np.abs(X - self.xc), np.clip(Y - (y1 + 60 * k), 0, None)) - w
        ponta = np.hypot(np.abs(X - self.xc), np.clip(Y - (self.chao - w), 0, None)) - w  # sem poça, a ponta é redonda
        self.ponta = np.clip(0.5 - np.maximum(ponta, y0 - Y) / 1.3, 0, 1)
        d = np.maximum(d, Y - (self.chao + 20 * k))  # o pé acaba dentro da poça
        d = np.maximum(d, y0 - Y)
        veio = ndi.gaussian_filter(self.rng.normal(size=(self.H, self.W)), (90 * k, 1.5 * k)); veio /= np.abs(veio).max()
        veio2 = ndi.gaussian_filter(self.rng.normal(size=(self.H, self.W)), (150 * k, 5 * k)); veio2 /= np.abs(veio2).max()
        u = (X - self.xc) / w
        base = np.array([0.935, 0.800, 0.625]) * (1 + 0.11 * veio + 0.08 * veio2)[..., None]
        som = 1 - 0.42 * np.clip(np.abs(u), 0, 1) ** 7 - 0.12 * np.clip(u, 0, 1)
        luz = 0.10 * np.exp(-((u + 0.62) / 0.10) ** 2)
        sob = 1 - 0.50 * np.exp(-np.clip(Y - self.barra, 0, None) / (46 * k))  # sombra da camiseta no palito
        cor = np.clip(base * (som * sob)[..., None] + luz[..., None], 0, 1)
        return cor, np.clip(0.5 - d / 1.3, 0, 1)

    def quadro(self, quanto=1.0, tempo=0.0, poca=True, caindo=True):
        """`quanto`: derretimento de 0 a 1. `tempo`: segundos, para as gotas se mexerem."""
        k, X, Y = self.k, self.X, self.Y
        topo = int(self.a.shape[0] * 0.28)
        s = np.s_[topo:, :]
        Xs, Ys = X[s], Y[s]
        yb = self.yb[None, :]
        corpo = ((Xs > self.x0 - 4 * k) & (Xs < self.x1 + 4 * k))
        pend = 7 * k * np.clip(quanto * 1.6, 0, 1)  # o líquido passa um pouco da barra e cobre a costura
        dentro = np.clip(np.minimum(Xs - self.x0, self.x1 - Xs), 0, None)
        d = self.sd[s] - pend * suave(yb - 46 * k, yb - 6 * k, Ys) * suave(2 * k, 40 * k, dentro)
        flui = np.zeros_like(d); molha = np.zeros_like(d)
        alvo = (26 + 232 * 1.0) * k
        soltas = []
        for g in self.gotas:
            vida = np.clip(quanto * 1.55 - 0.55 * g["f"], 0, 1)
            if vida <= 0: continue
            osc = 0.5 - 0.5 * np.cos(2 * np.pi * (tempo * 0.23 + g["f"]))
            L = (14 * k + alvo * g["c"] * (0.42 if g.get("manga") else 1)) * vida * (0.86 + 0.14 * osc)
            r = g["r"] * (0.55 + 0.45 * vida)
            g1 = capsula(Xs, Ys, g["x"], g["y"] - 26 * k, g["y"] + L, r * 0.72, g["t"])
            ponta = np.hypot(Xs - g["x"] - g["t"] * np.sin((L + 26 * k) / 47.0), (Ys - (g["y"] + L)) * 0.86) - r * 1.06
            d = junta(d, junta(g1, ponta, 22 * k), (15 if g.get("manga") else 44) * k)
            pert = np.exp(-((Xs - g["x"]) / (r * 2.1)) ** 2)
            flui += min(L * 0.50, 84 * k) * pert * suave(g["y"] - 190 * k, g["y"] + 6 * k, Ys)
            molha = np.maximum(molha, pert * suave(g["y"] - (70 + 70 * g["c"]) * k, g["y"] - 10 * k, Ys) * vida)
            if caindo and not g.get("manga") and g["c"] > 0.45:
                f = (tempo * 0.23 + g["f"]) % 1
                if f > 0.52:
                    q = (f - 0.52) / 0.48; pt = g["y"] + L; y = pt + (self.chao - pt) * q * q * 1.15
                    xg = g["x"] + g["t"] * np.sin((L + 26 * k) / 47.0)
                    if y < pt + 3.0 * r: d = junta(d, np.hypot(Xs - xg, Ys - y) - r * 0.80, 20 * k * (1 - (y - pt) / (3.0 * r)) + 1)
                    elif y < self.chao - 6 * k: soltas.append((xg, y, r * 0.80, q))
        # barra inteira amolece um pouco
        mol = np.clip(quanto * 1.4, 0, 1)
        perto = suave(yb - (40 + 18 * self.ondula[None, :]) * k, yb - 6 * k, Ys) * (Ys < yb + 400 * k) * mol
        molha = np.clip(np.maximum(molha, perto * suave(-2 * k, 14 * k, dentro) * corpo), 0, 1)
        molha = np.maximum(molha, suave(-1.0, 1.5, self.sd[s]) * (Ys > yb - 3 * k))
        # tecido escorre junto com a gota: a costura da barra desce com ela
        iy = np.clip(Ys - flui, topo * 0 + 0, self.H - 1)
        limite = np.broadcast_to(yb - 3 * k, iy.shape)
        iy = np.minimum(iy, np.where(yb > 0, limite, iy))
        tec = np.stack([ndi.map_coordinates(self.rgb[..., c], [iy, Xs], order=1, mode="nearest") for c in range(3)], -1)
        liso = np.stack([ndi.gaussian_filter(tec[..., c], 9 * k) for c in range(3)], -1)
        base = tec * (1 - molha[..., None] * 0.88) + liso * molha[..., None] * 0.88
        liq = banha(base, d, 27 * k, self.sombra, self.brilho)
        cor = tec * (1 - molha[..., None]) + liq * molha[..., None]
        cobre = np.clip(0.5 - d / 1.4, 0, 1)
        alfa_s = np.maximum(self.a[s], cobre * (Ys > yb - 10 * k) * (yb > 0))
        saida = np.zeros((self.H, self.W, 4), np.float32)
        # chão: poça
        if poca:
            pc, pa = self._poca(quanto, tempo)
            saida[..., :3], saida[..., 3] = pc, pa
        if self.tem_palito:
            c, a = self.madeira; self._sobre(saida, np.s_[:, :], c, a if poca else self.ponta)
            if poca: self._pe(saida, quanto)
        cam = np.concatenate([self.rgb[:topo], cor]); al = np.concatenate([self.a[:topo], alfa_s])
        # sombra de contato da camiseta sobre o palito já está na madeira
        self._sobre(saida, np.s_[:, :], cam, al)
        for x, y, r, q in soltas:
            j = np.s_[max(0, int(y - 4 * r)):int(y + 3 * r), max(0, int(x - 3 * r)):int(x + 3 * r)]
            if y + 3 * r >= self.H: continue
            e = 1 + 0.35 * q
            cauda = np.clip((y - Y[j]) / (r * 2.4), 0, 1)
            dd = np.hypot((X[j] - x) / (1 - 0.55 * cauda), (Y[j] - y) / e) - r
            b = np.broadcast_to(self.cor, dd.shape + (3,))
            self._sobre(saida, j, banha(b, dd, r * 0.95, self.sombra, self.brilho), np.clip(0.5 - dd / 1.4, 0, 1))
        return np.clip(saida, 0, 1)

    @staticmethod
    def _sobre(fundo, j, cor, a):
        f = fundo[j]; ab = f[..., 3]; ao = a + ab * (1 - a)
        f[..., :3] = np.where(ao[..., None] > 1e-5, (cor * a[..., None] + f[..., :3] * (ab * (1 - a))[..., None]) / np.maximum(ao, 1e-5)[..., None], f[..., :3])
        f[..., 3] = ao

    def _poca(self, quanto, tempo):
        k = self.k; t = np.clip(quanto, 0, 1); X, Y = self.X, self.Y
        px, py = (X - self.xc) / k, (Y - self.chao) / k * 3.3
        tam = 0.25 + 0.75 * t
        bolas = [(-20, 0, 150), (118, 10, 112), (-172, -8, 92), (225, -4, 62), (-262, 14, 52), (60, 44, 100), (-96, 46, 92), (300, 20, 26), (168, 60, 52)]
        d = np.full(X.shape, 1e4, np.float32)
        for x, y, r in bolas:
            d = junta(d, np.hypot(px - x * tam, py - y * tam) - r * tam, 60 * tam)
        for x, y, r in ((-352, 30, 15), (372, -18, 12), (348, 46, 8)):
            if t > 0.7: d = np.minimum(d, np.hypot(px - x, py - y) - r * suave(0.7, 1.0, t))
        d = d * k * 0.42
        b = np.broadcast_to(self.cor * 0.985, X.shape + (3,))
        c = banha(b, d, 17 * k, self.sombra, self.brilho, 0.55)
        som = np.exp(-(np.abs(X - self.xc) / (92 * k)) ** 2 - ((Y - self.chao + 4 * k) / (20 * k)) ** 2) * 0.34
        c = c * (1 - som[..., None] * (1 - self.sombra))
        return c, np.clip(0.5 - d / 1.4, 0, 1) * (t > 0.02)

    def _pe(self, saida, quanto):
        """A frente da poça passa por cima do pé do palito, com a linha de contato arredondada e um fio de luz."""
        k = self.k; w = 74 * k; X, Y = self.X, self.Y
        u = np.clip((X - self.xc) / w, -1.25, 1.25)
        linha = self.chao + 6 * k + 9 * k * np.sqrt(np.clip(1 - np.clip(u, -1, 1) ** 2, 0, 1)) - 5 * k * np.exp(-((np.abs(u) - 1.02) / 0.10) ** 2)
        c, a = self._poca(quanto, 0)
        frente = np.clip((Y - linha) / (1.6 * k), 0, 1) * (np.abs(u) < 1.2)
        fio = np.exp(-((Y - linha - 3.5 * k) / (2.4 * k)) ** 2) * (np.abs(u) < 1.0)
        c = np.clip(c + (1 - c) * (0.55 * fio)[..., None], 0, 1)
        escuro = np.exp(-np.clip(linha - Y, 0, None) / (10 * k)) * (Y <= linha) * (np.abs(u) < 1)
        saida[..., :3] *= 1 - 0.30 * escuro[..., None]
        self._sobre(saida, np.s_[:, :], c, a * frente * (quanto > 0.02))


def gelo(p, quadro, forca=1.0, semente=3, baixo=232):
    """Bloco de gelo em volta da camiseta (o palito fica para fora). `p`: o Picole; `quadro`: RGBA dele; `forca`: 0 a 1, para a animação."""
    k, X, Y = p.k, p.X, p.Y
    r = np.random.default_rng(semente)
    ruido = lambda s: (lambda v: v / np.abs(v).max())(ndi.gaussian_filter(r.normal(size=X.shape), s * k))
    col = np.where((p.a > .5).any(0))[0]; lin = np.where((p.a > .5).any(1))[0]
    x0, x1, y0, y1 = col.min() - 46 * k, col.max() + 46 * k, max(6 * k, lin.min() - 62 * k), p.barra + baixo * k
    cx, cy, hx, hy, rr = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 74 * k
    ond = ruido(70)
    qx, qy = np.abs(X - cx) - hx + rr, np.abs(Y - cy) - hy + rr
    d = np.hypot(np.clip(qx, 0, None), np.clip(qy, 0, None)) + np.minimum(np.maximum(qx, qy), 0) - rr + 7 * k * ond
    h = ndi.gaussian_filter(relevo(d, 62 * k), 3 * k) + 9 * k * ruido(46) + 2.2 * k * ruido(13)
    gy, gx = np.gradient(h); n = np.sqrt(gx * gx + gy * gy + 1)
    # refração: o que está dentro entorta nas bordas
    f = forca; iy, ix = np.clip(Y + gy / n * 30 * k * f, 0, p.H - 1), np.clip(X + gx / n * 30 * k * f, 0, p.W - 1)
    pre = np.dstack([quadro[..., :3] * quadro[..., 3:], quadro[..., 3]])
    den = np.stack([ndi.map_coordinates(pre[..., c], [iy, ix], order=1, mode="nearest") for c in range(4)], -1)
    nevoa = np.clip(0.06 + 0.08 * ruido(60) + 0.22 * np.exp(-np.clip(-d, 0, None) / (34 * k)) + 0.10 * suave(y0 + hy, y1, Y), 0, 0.62)
    # rachaduras e bolhas de ar
    ri = Image.new("L", (p.W, p.H)); dr = __import__("PIL.ImageDraw", fromlist=["x"]).Draw(ri)
    for (ax, ay, ang, n_) in ((.06, .70, -38, 7), (.95, .22, 148, 6), (.90, .88, 205, 6), (.12, .10, 40, 4)):
        x, y = x0 + ax * (x1 - x0), y0 + ay * (y1 - y0)
        for _ in range(n_):
            a = np.radians(ang + r.uniform(-34, 34)); l = r.uniform(26, 62) * k; nx, ny = x + np.cos(a) * l, y + np.sin(a) * l
            dr.line((x, y, nx, ny), fill=int(r.uniform(140, 235)), width=max(1, round(r.uniform(5, 9) * k)))
            if r.uniform() > .55: dr.line((nx, ny, nx + np.cos(a + 1) * l * .6, ny + np.sin(a + 1) * l * .6), fill=130, width=max(1, round(4 * k)))
            x, y = nx, ny
    racha = ndi.gaussian_filter(np.asarray(ri).astype(np.float32) / 255, 0.9 * k)
    bol = np.zeros(X.shape, np.float32)
    for _ in range(34):
        bx, by, br = r.uniform(x0 + 30 * k, x1 - 30 * k), r.uniform(y0 + 40 * k, y1 - 20 * k), r.uniform(3, 9) * k
        if p.a[int(np.clip(by, 0, p.H - 1)), int(bx)] > .5 and r.uniform() < .8: continue
        j = np.s_[int(max(0, by - 14 * k)):int(by + 14 * k), int(max(0, bx - 14 * k)):int(bx + 14 * k)]
        dd = np.hypot(X[j] - bx, Y[j] - by); bol[j] = np.maximum(bol[j], np.exp(-((dd - br) / (1.5 * k)) ** 2) * .55 + (np.hypot(X[j] - bx + br * .35, Y[j] - by + br * .4) < br * .28) * .9)
    agua = np.array([0.80, 0.93, 0.99]); fundo = np.array([0.42, 0.69, 0.88])
    a_in = den[..., 3:]
    dif = (-gx * LUZ[0] - gy * LUZ[1] + LUZ[2]) / n / LUZ[2]
    cor_gelo = np.clip(agua * (0.74 + 0.26 * np.clip(dif, 0, 1.3))[..., None], 0, 1) * (1 - 0.35 * np.exp(-np.clip(-d, 0, None) / (11 * k)))[..., None] + fundo * (0.35 * np.exp(-np.clip(-d, 0, None) / (11 * k)))[..., None]
    alfa_gelo = np.clip(0.80 + 0.18 * np.exp(-np.clip(-d, 0, None) / (30 * k)), 0, 0.98)
    rgb = den[..., :3] * np.array([0.90, 0.965, 1.0]) + cor_gelo * (1 - a_in) * alfa_gelo[..., None]
    al = den[..., 3] + (1 - den[..., 3]) * alfa_gelo
    cor = rgb / np.maximum(al, 1e-4)[..., None]
    branco = np.clip(nevoa + racha * .85 + bol * .7, 0, 1)
    esp = np.clip((-gx * MEIO[0] - gy * MEIO[1] + MEIO[2]) / n, 0, 1) ** 46 * (n > 1.10)
    fio = np.exp(-((d + 9 * k) / (3.2 * k)) ** 2) * np.clip(0.25 + 0.75 * (dif - .6), 0, 1)
    branco = np.clip(branco + esp * 0.95 + fio * .8, 0, 1)[..., None]
    cor = cor * (1 - branco) + branco; al = np.maximum(al, branco[..., 0] * .9)
    dentro = np.clip(0.5 - d / 1.5, 0, 1) * f
    bl = np.dstack([cor, np.ones_like(al)]); sa = quadro.copy()
    a = al * dentro + quadro[..., 3] * (1 - dentro)
    sa[..., :3] = np.where(a[..., None] > 1e-4, (bl[..., :3] * (al * dentro)[..., None] + quadro[..., :3] * (quadro[..., 3] * (1 - dentro))[..., None]) / np.maximum(a, 1e-4)[..., None], 0)
    sa[..., 3] = a
    return np.clip(sa, 0, 1)


def sobrou(p, altura=760):
    """Último dia: só o palito de pé na poça, com um fio de líquido ainda escorrendo."""
    k, X, Y = p.k, p.X, p.Y; w = 74 * k; y0 = p.chao - altura * k
    sai = np.zeros((p.H, p.W, 4), np.float32); c, a = p._poca(1.0, 0); sai[..., :3], sai[..., 3] = c, a
    d = np.hypot(np.abs(X - p.xc), np.clip(y0 + w - Y, 0, None)) - w; d = np.maximum(d, Y - (p.chao + 20 * k))
    veio = ndi.gaussian_filter(p.rng.normal(size=X.shape), (90 * k, 1.5 * k)); veio /= np.abs(veio).max()
    v2 = ndi.gaussian_filter(p.rng.normal(size=X.shape), (150 * k, 5 * k)); v2 /= np.abs(v2).max(); u = (X - p.xc) / w
    borda = np.exp(-np.clip(-d, 0, None) / (9 * k))
    cor = np.clip(np.array([0.935, 0.800, 0.625]) * (1 + 0.11 * veio + 0.08 * v2)[..., None] * (1 - 0.36 * borda - 0.10 * np.clip(u, 0, 1))[..., None] + 0.10 * np.exp(-((u + 0.62) / 0.10) ** 2)[..., None], 0, 1)
    p._sobre(sai, np.s_[:, :], cor, np.clip(0.5 - d / 1.3, 0, 1)); p._pe(sai, 1.0)
    for x, yy, l, r in ((-50, 300, 92, 13), (44, 470, 60, 11), (-34, 560, 40, 9)):
        g = junta(capsula(X, Y, p.xc + x * k, y0 + yy * k, y0 + (yy + l) * k, r * .62 * k), np.hypot(X - p.xc - x * k, Y - y0 - (yy + l) * k) - r * k, 14 * k)
        p._sobre(sai, np.s_[:, :], banha(np.broadcast_to(p.cor, X.shape + (3,)), g, r * k, p.sombra, p.brilho), np.clip(0.5 - g / 1.4, 0, 1))
    return np.clip(sai, 0, 1)


def gota_solta(larg=520):
    """Gota grande e lisa, com lugar para escrever "−R$ 1"."""
    alt = round(larg * 720 / 520); s = larg / 520; Y, X = np.mgrid[0:alt, 0:larg].astype(np.float32)
    r1, r2, yb, yt = 222 * s, 10 * s, alt - 238 * s, 34 * s; h = yb - yt; px, py = np.abs(X - larg / 2), yb - Y
    b = (r1 - r2) / h; a = np.sqrt(1 - b * b); q = py * a - px * b
    d = np.where(q < 0, np.hypot(px, py) - r1, np.where(q > a * h, np.hypot(px, py - h) - r2, px * a + py * b - r1))
    m = np.clip(.5 - d / 1.4, 0, 1); dentro = ndi.gaussian_filter(-ndi.distance_transform_edt(m > .5), 10 * s)
    cor = np.array([0.925, 0.908, 0.862]); c = banha(np.broadcast_to(cor, d.shape + (3,)), dentro, 150 * s, np.clip(cor * np.array([.62, .52, .36]) / cor.max(), 0, 1), 0.75)
    return np.dstack([c, m])


def salva(a, arq):
    Image.fromarray((a * 255 + 0.5).astype(np.uint8), "RGBA").save(arq)


if __name__ == "__main__":
    q = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
    salva(Picole(sys.argv[1], int(sys.argv[4]) if len(sys.argv) > 4 else 1000).quadro(q, 1.3), sys.argv[2])
