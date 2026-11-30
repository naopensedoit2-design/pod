#!/usr/bin/env python3
"""Monta jobs.json: cada produto/cor com a foto de modelo escolhida (espelhada ou não). Rode: python3 montar_jobs.py && python3 compor.py jobs.json"""
import json, os
H = os.path.dirname(os.path.abspath(__file__))
R1 = json.load(open(H + '/../c01-lancamento/max/yd_results.json'))
R2 = json.load(open(H + '/../c02-brasiliano/yd_results.json'))
def pl(R, i, base): return R[i]['bases'][base]['placements']['back']
FOTOS = {  # foto: (gola [cx, y_costura], barra_y, extras)
 'm1': ('origem/m1-homem-offwhite.png', [775, 524], 1760, {}),
 'm2': ('origem/m2-homem-branca.png', [775, 490], 1728, {}),
 'm3': ('origem/m3-mulher-offwhite.png', [780, 254], 1666, {}),
 'm4': ('origem/m4-homem-preta.png', [755, 476], 1810, {}),
 'm5': ('origem/m5-mulher-branca.png', [780, 556], 1786, {'oclusao_escura': 120}),
 'm6': ('origem/m6-mulher-preta.png', [790, 590], 1810, {'limpar': [[640, 850, 800, 940]]}),
 'm7': ('origem/m7-mulher-branca-coque.png', [760, 436], 1810, {'sx': 0.92}),
}
E01 = {'40': {'x': 0.3371, 'y': 0.1659, 'width': 0.3345, 'height': 0.2423}, '34': {'x': 0.3287, 'y': 0.1814, 'width': 0.3519, 'height': 0.2549}}
# (id, foto, flip, arte, base, cor, placement)
M = '../c01-lancamento/max/'; C2 = '../c02-brasiliano/'
ITENS = [
 ('e02-off', 'm1', 0, M + 'E02-costas-off.png', '40', 'Off-White', pl(R1, 'E02A', '40')),
 ('e02-preta', 'm4', 0, M + 'E02-costas-preta.png', '40', 'Preta', pl(R1, 'E02B', '40')),
 ('e03-off', 'm3', 0, M + 'E03-costas-off.png', '40', 'Off-White', pl(R1, 'E03A', '40')),
 ('e03-preta', 'm6', 0, M + 'E03-costas-preta.png', '40', 'Preta', pl(R1, 'E03B', '40')),
 ('e07-off', 'm2', 0, M + 'E07-costas-off.png', '40', 'Off-White', pl(R1, 'E07A', '40')),
 ('e07-preta', 'm4', 1, M + 'E07-costas-preta.png', '40', 'Preta', pl(R1, 'E07B', '40')),
 ('e01-classic-off', 'm1', 1, '../e01-social-club/E01-costas-600dpi.png', '40', 'Off-White', E01['40']),
 ('e01-suedine-off', 'm7', 1, '../e01-social-club/E01-costas-600dpi.png', '34', 'Off-White', E01['34']),
 ('e01-suedine-preto', 'm6', 1, '../e01-social-club/E01-creme-costas-600dpi.png', '34', 'Preto', E01['34']),
 ('tl-branca', 'm7', 0, M + 'TL-costas.png', '17', 'Branca', pl(R1, 'TL2', '17')),
 ('tl-preta', 'm6', 1, M + 'TL-costas.png', '17', 'Preta', pl(R1, 'TL2', '17')),
 ('mrb-branca', 'm5', 1, C2 + 'MRB-costas.png', '40', 'Branca', pl(R2, 'MRB', '40')),
 ('mrb-off', 'm2', 1, C2 + 'MRB-costas.png', '40', 'Off-White', pl(R2, 'MRB', '40')),
 ('car-off', 'm1', 1, C2 + 'CAR-costas.png', '40', 'Off-White', pl(R2, 'CAR', '40')),
 ('car-branca', 'm5', 0, C2 + 'CAR-costas.png', '40', 'Branca', pl(R2, 'CAR', '40')),
 ('mrv-off', 'm3', 1, C2 + 'MRV-costas.png', '40', 'Off-White', pl(R2, 'MRV', '40')),
 ('mrv-branca', 'm7', 0, C2 + 'MRV-costas.png', '40', 'Branca', pl(R2, 'MRV', '40')),
]
jobs = []
for (id_, f, flip, arte, base, cor, p) in ITENS:
    foto, gola, barra, ex = FOTOS[f]
    j = {'id': id_, 'foto': foto, 'arte': arte, 'base': base, 'cor': cor, 'placement': p, 'gola': gola, 'barra_y': barra, 'flip': bool(flip)}
    j.update(ex)
    jobs.append(j)
json.dump(jobs, open(H + '/jobs.json', 'w'), indent=1)
print(len(jobs), 'jobs')
