#!/usr/bin/env python3
"""
Lê o guia de medidas de uma modelagem da YouDraw na Loppi (loppi.com.br), a vitrine oficial deles. A API comercial não manda as
medidas e o painel pede login, mas a página de cada produto da Loppi traz a tabela da modelagem.

    python3 design/tools/medidas.py "Camiseta Oversized Classic" "Moletom Careca 2 Cabos"

Confere duas peças da mesma modelagem e imprime a linha pronta para src/data/medidas-youdraw.json: tamanho: [largura, comprimento] em cm.
"""
import json
import re
import subprocess
import sys
import time
import unicodedata

ORDEM = ["PP", "P", "M", "G", "GG", "XG", "G1", "G2", "G3", "G4", "G5", "G6", "G7"]


def baixa(url):
    return subprocess.run(["curl", "-sSfL", "-m", "30", url], capture_output=True, text=True, check=True).stdout


def slug(nome):
    s = unicodedata.normalize("NFD", nome).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def tabelas(html):
    t = html.replace('\\"', '"')
    return [json.loads(m) for m in re.findall(r'\{"modelo":"[^"]*","colunas":\[[^\]]*\],"linhas":\[(?:\{[^{}]*\},?)*\]\}', t)]


def guia(nome, produtos):
    achados = []
    for p in [p for p in produtos if re.search(rf"(^|-){re.escape(slug(nome))}(-\d+)?$", p)][:6]:
        time.sleep(0.6)
        for j in tabelas(baixa(f"https://loppi.com.br/products/{p}")):
            if j["modelo"] == nome and j["colunas"] == ["Altura", "Largura"]:
                achados.append({x["tamanho"]: [x["valores"][1], x["valores"][0]] for x in j["linhas"]})
                break
        if len(achados) == 2:
            break
    if not achados:
        return None, "não achei essa modelagem na Loppi"
    if any(a != achados[0] for a in achados):
        return None, "duas peças com medidas diferentes: conferir à mão"
    a = achados[0]
    return {t: a[t] for t in sorted(a, key=lambda t: ORDEM.index(t) if t in ORDEM else 99)}, f"{len(achados)} peça(s) iguais"


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    lista = re.findall(r"<loc>https://loppi\.com\.br/products/([^<]+)", baixa("https://loppi.com.br/sitemap.xml"))
    for nome in sys.argv[1:]:
        g, nota = guia(nome, lista)
        print(f"{json.dumps(nome, ensure_ascii=False)}: {json.dumps(g, ensure_ascii=False)}   # {nota}")
