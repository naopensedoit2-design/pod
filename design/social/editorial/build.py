#!/usr/bin/env python3
"""Gera os HTMLs dos cartões editoriais da LENTO (1080x1350) e a grade de prévia."""
import os, html

D = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(D + '/../../..')
NM = D + '/node_modules'
FONTS = f"""
@font-face{{font-family:'Playfair';src:url('file://{NM}/@fontsource/playfair-display/files/playfair-display-latin-900-normal.woff2');font-weight:900;font-style:normal}}
@font-face{{font-family:'Playfair';src:url('file://{NM}/@fontsource/playfair-display/files/playfair-display-latin-900-italic.woff2');font-weight:900;font-style:italic}}
@font-face{{font-family:'Playfair';src:url('file://{NM}/@fontsource/playfair-display/files/playfair-display-latin-700-italic.woff2');font-weight:700;font-style:italic}}
@font-face{{font-family:'Playfair';src:url('file://{NM}/@fontsource/playfair-display/files/playfair-display-latin-700-normal.woff2');font-weight:700;font-style:normal}}
@font-face{{font-family:'InstrumentSerif';src:url('file://{NM}/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2');font-style:italic}}
@font-face{{font-family:'InstrumentSerif';src:url('file://{NM}/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2');font-style:normal}}
@font-face{{font-family:'Archivo';src:url('file://{REPO}/node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2');font-weight:100 900;font-stretch:62% 125%}}
"""

PAPER, WARM, RED, BLUE, INK = '#F1E9D8', '#F7F3EA', '#C4252F', '#1F3D9C', '#141210'
GRAIN = ("url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'>"
         "<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/>"
         "<feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter>"
         "<rect width='100%' height='100%' filter='url(%23n)'/></svg>\")")

BASE = f"""
{FONTS}
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{width:1080px;height:1350px;overflow:hidden}}
body{{position:relative;font-family:'Archivo',sans-serif;color:var(--fg);background:var(--bg)}}
body::after{{content:'';position:absolute;inset:0;background-image:{GRAIN};opacity:.16;mix-blend-mode:multiply;pointer-events:none}}
.frame{{position:absolute;inset:46px;border:1.5px solid var(--line)}}
.top,.bot{{position:absolute;left:70px;right:70px;display:flex;justify-content:space-between;align-items:center;
  font-weight:700;font-stretch:118%;letter-spacing:.2em;font-size:25px;text-transform:uppercase}}
.top{{top:68px}} .bot{{bottom:64px}}
.star{{display:inline-block;transform:translateY(-1px)}}
.serif{{font-family:'Playfair',serif}}
.script{{font-family:'InstrumentSerif',serif;font-style:italic}}
"""

def page(name, bg, fg, line, body, css=''):
    h = f"""<!doctype html><html><head><meta charset=utf-8><style>
:root{{--bg:{bg};--fg:{fg};--line:{line}}}
{BASE}{css}</style></head><body>
<div class=frame></div>
{body}
</body></html>"""
    open(f'{D}/html/{name}.html', 'w', encoding='utf-8').write(h)


def chrome(left='Domingo 15h', right='', bottom_l='', bottom_r='Lento Social Club ✦ Est. 2026 ✦ Brasil'):
    return (f"<div class=top><span>{left}</span><span>{right}</span></div>"
            f"<div class=bot><span>{bottom_l}</span><span>{bottom_r}</span></div>")

# ---------------------------------------------------------------- placas (arte plana sobre papel)
def plate(name, art, code, title, sub, bg=PAPER, fg=INK, line='rgba(20,18,16,.28)', accent=RED, art_box=(880, 780), art_css=''):
    css = f"""
.art{{position:absolute;left:100px;top:150px;width:880px;height:{art_box[1]}px;display:flex;align-items:center;justify-content:center}}
.art img{{max-width:{art_box[0]}px;max-height:{art_box[1]}px;object-fit:contain;{art_css}}}
.cap{{position:absolute;left:70px;right:70px;top:{150+art_box[1]+40}px}}
.cap .m{{font-weight:800;font-stretch:118%;letter-spacing:.2em;font-size:26px;text-transform:uppercase;color:{accent}}}
.cap p{{font-family:'Playfair',serif;font-weight:700;font-style:italic;font-size:54px;line-height:1.1;margin-top:16px;letter-spacing:-.005em;text-wrap:balance}}
"""
    body = chrome(right=code, bottom_l='') + f"<div class=art><img src='../assets/{art}.png'></div>" \
           f"<div class=cap><div class=m>{title}</div><p>{sub}</p></div>"
    page(name, bg, fg, line, body, css)

# ---------------------------------------------------------------- cartão tipográfico
def typecard(name, big, small, bg, fg, line, accent, size=250, right='', big_css=''):
    css = f"""
.t{{position:absolute;left:70px;right:70px;top:230px}}
.t h1{{font-family:'Playfair',serif;font-weight:900;font-size:{size}px;line-height:.9;letter-spacing:-.025em;color:{accent};{big_css}}}
.t p{{font-family:'InstrumentSerif',serif;font-style:italic;font-size:62px;line-height:1.08;margin-top:60px;max-width:820px;text-wrap:balance}}
"""
    body = chrome(right=right) + f"<div class=t><h1>{big}</h1><p>{small}</p></div>"
    page(name, bg, fg, line, body, css)

# ---------------------------------------------------------------- regras do clube
def rules(name):
    css = f"""
.r{{position:absolute;left:70px;right:70px;top:190px}}
.r .k{{font-weight:700;font-stretch:118%;letter-spacing:.22em;font-size:27px;color:{PAPER};opacity:.9}}
.r h1{{font-family:'Playfair',serif;font-weight:900;font-size:118px;line-height:.94;color:{PAPER};margin-top:22px;letter-spacing:-.02em}}
.r ol{{list-style:none;margin-top:56px}}
.r li{{display:grid;grid-template-columns:130px 1fr;align-items:baseline;border-top:1.5px solid rgba(241,233,216,.4);padding:24px 0 26px}}
.r li:last-child{{border-bottom:1.5px solid rgba(241,233,216,.4)}}
.r .n{{font-family:'Playfair',serif;font-weight:900;font-style:italic;font-size:66px;color:#fff}}
.r .en{{font-weight:800;font-stretch:112%;font-size:44px;letter-spacing:.04em;color:{PAPER};text-transform:uppercase}}
.r .pt{{font-family:'InstrumentSerif',serif;font-style:italic;font-size:44px;color:{PAPER};opacity:.82;margin-top:8px}}
"""
    items = [('01', 'Dress code: none.', 'Sem dress code.'),
             ('02', 'Membership: for life.', 'Sócio pra sempre.'),
             ('03', 'Arrive late, leave later.', 'Chega tarde, sai mais tarde.')]
    lis = ''.join(f"<li><span class=n>{n}</span><div><div class=en>{en}</div><div class=pt>{pt}</div></div></li>" for n, en, pt in items)
    body = chrome(right='E01', bottom_l='') + f"<div class=r><div class=k>Club rules ✦ Regras do clube</div><h1>Três regras.<br>Nenhuma pressa.</h1><ol>{lis}</ol></div>"
    page(name, BLUE, PAPER, 'rgba(241,233,216,.45)', body, css)

# ---------------------------------------------------------------- foto/detalhe com legenda de revista
def photo(name, img, code, title, sub, dark=True):
    css = f"""
.ph{{position:absolute;left:0;right:0;top:0;height:1040px;background:url('../assets/{img}') center/cover}}
.ph::after{{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.36) 0%,rgba(0,0,0,0) 16%)}}
.top{{color:#fff;z-index:2}}
.frame{{z-index:3;border-color:rgba(255,255,255,.5)}}
.band{{position:absolute;left:0;right:0;top:1040px;bottom:0;background:{PAPER}}}
.cap{{position:absolute;left:70px;right:70px;top:1076px;color:{INK}}}
.cap .m{{font-weight:800;font-stretch:118%;letter-spacing:.2em;font-size:26px;text-transform:uppercase;color:{RED}}}
.cap p{{font-family:'Playfair',serif;font-weight:700;font-style:italic;font-size:54px;line-height:1.1;margin-top:14px;text-wrap:balance}}
.bot{{color:{INK}}}
"""
    body = "<div class=ph></div><div class=band></div>" + chrome(right=code) + f"<div class=cap><div class=m>{title}</div><p>{sub}</p></div>"
    page(name, PAPER, INK, 'rgba(20,18,16,.28)', body, css)


# ---------------------------------------------------------------- foto de ambiente em tela cheia
def photo_full(name, img, meta, line, code=''):
    css = f"""
.ph{{position:absolute;inset:0;background:url('../assets/{img}') center/cover}}
.ph::after{{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.34) 0%,rgba(0,0,0,0) 15%,rgba(0,0,0,0) 52%,rgba(10,6,2,.72) 100%)}}
body::after{{opacity:.10}}
.frame{{z-index:3;border-color:rgba(255,255,255,.5)}}
.top,.bot{{color:#fff;z-index:4}}
.cap{{position:absolute;left:70px;right:70px;bottom:132px;z-index:4;color:#fff}}
.cap .m{{font-weight:800;font-stretch:118%;letter-spacing:.2em;font-size:26px;text-transform:uppercase;color:#F1E9D8}}
.cap p{{font-family:'Playfair',serif;font-weight:700;font-style:italic;font-size:66px;line-height:1.08;margin-top:16px;text-wrap:balance}}
"""
    body = "<div class=ph></div>" + chrome(right=code) + f"<div class=cap><div class=m>{meta}</div><p>{line}</p></div>"
    page(name, '#000', '#fff', 'rgba(255,255,255,.5)', body, css)

# ---------------------------------------------------------------- enquete em carrossel
def poll_cover(name):
    css = f"""
.h{{position:absolute;left:70px;right:70px;top:170px}}
.h h1{{font-family:'Playfair',serif;font-weight:900;font-size:158px;line-height:.92;letter-spacing:-.025em;color:{RED}}}
.h p{{font-family:'InstrumentSerif',serif;font-style:italic;font-size:54px;margin-top:26px}}
.g{{position:absolute;left:70px;right:70px;top:640px;display:grid;grid-template-columns:1fr 1fr;gap:26px}}
.c{{position:relative;height:290px;background:{WARM};border:1.5px solid rgba(20,18,16,.25);display:flex;align-items:center;justify-content:center;overflow:hidden}}
.c img{{max-height:226px;max-width:380px;object-fit:contain}}
.c b{{position:absolute;left:18px;top:8px;font-family:'Playfair',serif;font-weight:900;font-size:62px;color:{INK}}}
"""
    cells = ''.join(f"<div class=c><b>{l}</b><img src='../assets/{a}.png'></div>" for l, a in [('A', 'e02'), ('B', 'e07'), ('C', 'car'), ('D', 'tl')])
    # Torra Lenta é arte clara para peça escura: fundo escuro na célula D
    cells = cells.replace("<div class=c><b>D</b>", f"<div class=c style='background:{INK}'><b style='color:{PAPER}'>D</b>", 1).replace(f"<div class=c style='background:{INK}'><b style='color:{PAPER}'>D</b></b>", '')
    body = chrome(right='Enquete', bottom_r='Arrasta ➜') + f"<div class=h><h1>Qual é o seu domingo?</h1><p>Quatro estampas, quatro jeitos de não ter pressa.</p></div><div class=g>{cells}</div>"
    page(name, PAPER, INK, 'rgba(20,18,16,.28)', body, css)

def poll_answers(name):
    css = f"""
.l{{position:absolute;left:70px;right:70px;top:170px}}
.l .k{{font-weight:700;font-stretch:118%;letter-spacing:.22em;font-size:27px;color:{RED}}}
.l ul{{list-style:none;margin-top:30px}}
.l li{{display:grid;grid-template-columns:120px 1fr;align-items:center;padding:36px 0;border-top:1.5px solid rgba(20,18,16,.28)}}
.l li:last-child{{border-bottom:1.5px solid rgba(20,18,16,.28)}}
.l .a{{font-family:'Playfair',serif;font-weight:900;font-size:130px;line-height:1;color:{RED}}}
.l .n{{font-weight:800;font-stretch:112%;font-size:38px;letter-spacing:.08em;text-transform:uppercase}}
.l .d{{font-family:'InstrumentSerif',serif;font-style:italic;font-size:58px;line-height:1.05;margin-top:8px}}
"""
    rows = [('A', 'Run Club', 'Sete da manhã. Pão de queijo depois.'),
            ('B', 'Chess Dept.', 'Uma partida. Sem relógio.'),
            ('C', 'Caramelo', 'Deitado. Com convicção.'),
            ('D', 'Torra Lenta', 'A segunda xícara.')]
    lis = ''.join(f"<li><span class=a>{a}</span><div><div class=n>{n}</div><div class=d>{d}</div></div></li>" for a, n, d in rows)
    body = chrome(right='Enquete', bottom_r='2/3') + f"<div class=l><div class=k>Cada um com o seu</div><ul>{lis}</ul></div>"
    page(name, PAPER, INK, 'rgba(20,18,16,.28)', body, css)

def poll_cta(name):
    css = f"""
.t{{position:absolute;left:70px;right:70px;top:300px}}
.t h1{{font-family:'Playfair',serif;font-weight:900;font-size:210px;line-height:.9;letter-spacing:-.03em;color:{PAPER}}}
.t p{{font-family:'InstrumentSerif',serif;font-style:italic;font-size:70px;line-height:1.1;margin-top:70px;color:{PAPER}}}
"""
    body = chrome(right='Enquete', bottom_r='3/3') + "<div class=t><h1>Comenta a letra.</h1><p>E marca quem é a C.</p></div>"
    page(name, RED, PAPER, 'rgba(241,233,216,.5)', body, css)


if __name__ == '__main__':
    os.makedirs(D + '/html', exist_ok=True); os.makedirs(D + '/out', exist_ok=True)
    plate('p01-e03', 'e03', 'E03', 'Estampa E03 · Costas', 'Nada a provar. Lugar nenhum pra estar.')
    typecard('p02-domingo', 'Domingo,<br>15h.', 'Ninguém vai a lugar nenhum.', RED, PAPER, 'rgba(241,233,216,.5)', PAPER, size=206)
    photo('p03-macro-e02', 'macro-e02.jpg', 'E02 Run Club', 'Detalhe · Costas', 'Domingão, 7h. Pão de queijo depois.')
    plate('p04-caramelo', 'car', 'Caramelo', 'Patrimônio nacional', 'Brasileiro, em repouso. Como deve ser.', bg=WARM)
    poll_cover('p05-enquete-1'); poll_answers('p05-enquete-2'); poll_cta('p05-enquete-3')
    rules('p06-regras')
    plate('p07-chess', 'e07', 'E07 Chess Dept.', 'Estampa E07 · Costas', 'As brancas começam. Sem relógio, sem pressa.', accent=BLUE, art_box=(760, 780))
    plate('p08-torra', 'tl', 'Torra Lenta', 'Café do clube · Costas', 'Notas de chocolate. Tempo pra segunda xícara.', bg=INK, fg=PAPER, line='rgba(241,233,216,.35)', accent='#E8C9A0')
    typecard('p09-metodo', 'Sem pressa<br>não é<br>preguiça.', 'É método.', PAPER, INK, 'rgba(20,18,16,.28)', RED, size=210)
    photo('p10-macro-e01', 'macro-e01.jpg', 'E01', 'Detalhe · Costas', 'Sem dress code. Sócio pra sempre.')
    plate('p11-manga', 'mrb', 'Manga Rosa', 'Coleção Brasiliano', 'Doce, e sem pressa de acabar.', bg=WARM, accent=BLUE, art_box=(860, 760))
    # --- fotos de ambiente (série Domingo, 15h)
    photo_full('f1-mesa', 'foto-1.jpg', '15h02 · A mesa', 'Ninguém levantou ainda.')
    photo_full('f2-pao', 'foto-2.jpg', '15h10 · Sobremesa', 'Sobrou um. Ninguém vai assumir.')
    photo_full('f3-caramelo', 'foto-3.jpg', '15h25 · O dono da casa', 'Já decidiu o resto da tarde.')
    photo_full('f4-cafe', 'foto-4.jpg', '15h40 · Café', 'Coado devagar, que é o único jeito.')
    photo_full('f5-xadrez', 'foto-5.jpg', '16h05 · Partida', 'As brancas começam. Ninguém olha o relógio.')
    photo_full('f6-cadeira', 'foto-6.jpg', '16h30 · A cadeira', 'A cadeira vazia também faz parte do clube.')
    photo_full('f7-manga', 'foto-7.jpg', '17h00 · Fruta', 'Madura no tempo dela.')
    photo_full('f8-corrida', 'foto-8.jpg', '7h00 · Domingão', 'Corre quem quer. O pão de queijo espera.')
    typecard('p12-sabado', 'Falta<br>pouco pro<br>domingo.', 'Sábado. O clube abre amanhã, às 15h.', PAPER, INK, 'rgba(20,18,16,.28)', BLUE, size=205, right='Sábado')
    print('ok')
