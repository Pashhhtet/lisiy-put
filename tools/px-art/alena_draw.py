# Алёна, нарисованная заново ниже шеи: узкие плечи и талия, рубашка с галстуком, жилет,
# плиссированная юбка-колокольчик, тонкие ноги, туфли, пушистый хвост. Голова и волосы — из текущего листа.
# Лист 48×64 × (6 кадров × 5 рядов): вниз, вверх, вправо, влево, позы. Шаг: 4 кадра с покачиванием.
# Запуск из корня: python3 tools/px-art/alena_draw.py [исходный лист с головой]
import sys
import numpy as np
from PIL import Image

FW, FH = 48, 64
SRC = sys.argv[1] if len(sys.argv) > 1 else 'assets/px/chars/alena.png'
src = np.array(Image.open(SRC).convert('RGBA'))
C = lambda *v: np.array(v + (255,) * (len(v) == 3), np.uint8)
OUT = C(22, 16, 28)
SK = [C(254, 219, 182), C(249, 185, 146), C(227, 153, 117), C(193, 115, 82)]          # кожа: свет → тень
SH = [C(253, 254, 254), C(242, 244, 243), C(214, 210, 200), C(176, 168, 150)]           # рубашка
VE = [C(70, 68, 80), C(52, 50, 60), C(39, 38, 46), C(27, 26, 34)]                       # жилет / юбка
TIE = [C(150, 186, 118), C(110, 146, 88)]
HAIR = [C(235, 149, 94), C(215, 126, 77), C(187, 95, 64), C(160, 78, 54)]               # хвост тех же тонов
CREAM = [C(255, 246, 222), C(240, 214, 176)]
SHOE = [C(110, 85, 82), C(56, 53, 57), C(39, 38, 46)]
HAIRSET = {(215, 126, 77), (187, 95, 64), (167, 81, 57), (147, 77, 55), (126, 66, 54), (235, 149, 94), (225, 134, 82),
           (218, 132, 78), (210, 120, 71), (214, 125, 73), (204, 113, 71), (211, 124, 75), (218, 127, 74), (165, 80, 54),
           (189, 98, 59), (175, 97, 67), (146, 63, 46), (194, 109, 72), (126, 60, 48), (110, 48, 41), (90, 56, 47), (95, 25, 23)}

class F:
    def __init__(s): s.a = np.zeros((FH, FW, 4), np.uint8)
    def p(s, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < FW and 0 <= y < FH: s.a[y, x] = c
    def r(s, x, y, w, h, c):
        for yy in range(int(y), int(y + h)):
            for xx in range(int(x), int(x + w)): s.p(xx, yy, c)
    def disc(s, cx, cy, rad, c):
        for yy in range(int(cy - rad - 1), int(cy + rad + 2)):
            for xx in range(int(cx - rad - 1), int(cx + rad + 2)):
                if (xx - cx) ** 2 + (yy - cy) ** 2 <= rad * rad + 0.3: s.p(xx, yy, c)
    def over(s, layer):
        m = layer[..., 3] > 0; s.a[m] = layer[m]
    def outline(s):
        m = s.a[..., 3] > 0
        p = np.pad(m, 1); nb = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        s.a[nb & ~m] = OUT

def head_layer(view):
    """Голова (ряды 0..25) и пряди волос ниже — из текущего кадра покоя."""
    row = {'front': 0, 'back': 1, 'side': 2}[view]
    f = src[row * FH:(row + 1) * FH, 0:FW].copy()
    Y, X = np.mgrid[0:FH, 0:FW]
    keep = Y <= 25
    rr, gg, bb = f[..., 0].astype(int), f[..., 1].astype(int), f[..., 2].astype(int)
    hair = (f[..., 3] > 0) & (rr > gg + 28) & (rr > 95) & ~((rr > 240) & (gg > 200))   # рыжие тона, не кожа
    if view == 'front': keep |= hair & (Y <= 35) & (((X <= 16) & (X >= 11)) | ((X >= 31) & (X <= 36)))
    elif view == 'back': keep |= hair & (Y <= 39) & (Y >= 26) & (X >= 14) & (X <= 33)
    else: keep |= hair & (Y <= 34) & (X <= 21)
    out = np.zeros_like(f); out[keep] = f[keep]
    # снять контур головы снизу — новый контур нарисуется общим проходом
    dark = (out[..., :3].astype(int).sum(-1) < 90) & (out[..., 3] > 0) & (Y >= 24)
    out[dark] = 0
    return out

HEAD = {v: head_layer(v) for v in ('front', 'back', 'side')}

def tail_front(f, dx):
    for i, (x, y, rr) in enumerate([(29, 44, 2.2), (31, 46, 2.6), (33, 47, 2.8), (35, 46, 2.6), (36, 44, 2.2)]):
        f.disc(x + dx, y, rr, HAIR[1] if i < 3 else HAIR[0])
    f.disc(30 + dx, 45, 1.2, HAIR[2])
    f.disc(36.5 + dx, 42.5, 1.8, CREAM[0]); f.p(37 + dx, 43, CREAM[1])

def tail_back(f, dx):
    pts = [(24, 42, 2.8), (23, 45, 3.4), (21, 48, 3.8), (18.5, 50, 3.6), (16, 50.5, 3.0)]
    for i, (x, y, rr) in enumerate(pts): f.disc(x + dx, y, rr, HAIR[1])
    for (x, y) in [(23, 44), (21, 47), (19, 49)]: f.disc(x + dx - 0.5, y - 1, 1.3, HAIR[0])
    for (x, y) in [(25, 46), (22, 51)]: f.p(x + dx, y, HAIR[2]); f.p(x + dx + 1, y, HAIR[3])
    f.disc(13.5 + dx, 50, 2.4, CREAM[0]); f.disc(14 + dx, 51, 1.2, CREAM[1])

def tail_side(f, dy):
    pts = [(20, 45, 2.4), (17.5, 46, 3.0), (15, 45, 3.4), (12.5, 43 + dy, 3.4), (10.5, 40.5 + dy, 3.0)]
    for (x, y, rr) in pts: f.disc(x, y, rr, HAIR[1])
    for (x, y) in [(16, 44), (13, 42 + dy)]: f.disc(x, y - 0.5, 1.4, HAIR[0])
    f.p(17, 48, HAIR[2]); f.p(14, 47 + dy, HAIR[3])
    f.disc(9, 38 + dy, 2.2, CREAM[0]); f.p(10, 39 + dy, CREAM[1])

def skirt(f, cx, top, sway=0):
    for i, y in enumerate(range(top, top + 9)):
        hw = 4.5 + i * 0.45
        x0, x1 = int(round(cx - hw + sway * i / 8)), int(round(cx + hw + sway * i / 8))
        for x in range(x0, x1 + 1):
            k = (x - x0) % 3
            c = VE[2] if k else VE[3]
            if x <= x0 + 1: c = VE[1]
            if x >= x1 - 1: c = VE[3]
            f.p(x, y, c)
        if i == 0: f.r(x0, y, x1 - x0 + 1, 1, VE[3])
        if i == 8:
            for x in range(x0, x1 + 1): f.p(x, y, VE[0] if (x - x0) % 3 else VE[1])

def front_body(f, view, lift=(0, 0), bob=0, hands=(0, 0), sway=0):
    cx = 23.5; b = bob
    # ноги (сначала — под юбкой)
    for side, x0 in ((0, 20), (1, 25)):
        ly = lift[side]
        for y in range(49 + b, 58 - ly):
            f.p(x0, y, SK[1] if view == 'front' else SK[2]); f.p(x0 + 1, y, SK[0] if view == 'front' else SK[1]); f.p(x0 + 2, y, SK[2] if view == 'front' else SK[3])
        if view == 'front': f.p(x0 + 1, 53 + b - ly // 2, SK[1])                 # колено
        sy = 58 - ly
        f.r(x0 - 1 + side, sy, 4, 3, SHOE[2]); f.r(x0 - 1 + side, sy, 4, 1, SHOE[1])
        if view == 'front': f.p(x0 + side, sy + 1, SHOE[0])
    # руки
    for side, x0 in ((0, 15), (1, 30)):
        hy = hands[side]
        f.r(x0 + (1 if side == 0 else 0), 28 + b, 2, 3, SH[1])
        f.r(x0, 31 + b, 3, 6, SH[1] if side == 0 else SH[2]); f.r(x0 + (2 if side == 0 else 0), 31 + b, 1, 6, SH[2] if side == 0 else SH[3])
        f.r(x0, 37 + b - hy, 3, 1, SH[3])
        f.r(x0, 38 + b - hy, 3, 2, SK[1]); f.p(x0 + 1, 40 + b - hy, SK[2])
    # корпус
    f.r(22, 25 + b, 4, 2, SK[2])                                                  # шея
    f.r(18, 27 + b, 12, 2, SH[0]); f.r(18, 27 + b, 1, 2, SH[2]); f.r(29, 27 + b, 1, 2, SH[2])
    for i, y in enumerate(range(29 + b, 40 + b)):
        x0, x1 = (18, 29) if i < 2 else (19, 28) if i < 4 else (20, 27) if i < 8 else (19, 28)   # талия
        f.r(x0, y, x1 - x0 + 1, 1, VE[2]); f.p(x0, y, VE[1]); f.p(x1, y, VE[3])
    if view == 'front':
        for i, (a, bb) in enumerate([(21, 26), (22, 25), (22, 25), (23, 24)]):
            f.r(a, 28 + b + i, bb - a + 1, 1, SH[0])
        f.r(23, 27 + b, 2, 1, TIE[1]); f.r(23, 28 + b, 2, 4, TIE[0]); f.p(23, 31 + b, TIE[1])
        f.p(23, 34 + b, VE[0]); f.p(23, 37 + b, VE[0])
    else:
        f.r(23, 29 + b, 1, 11, VE[3])                                             # шов на спине
        f.r(18, 27 + b, 12, 1, SH[1])
    skirt(f, cx, 40 + b, sway)

def side_body(f, near=0, far=0, nlift=0, flift=0, bob=0, arm=0, sway=0):
    b = bob
    def leg(hip_x, dx, lift, cols):
        for y in range(49 + b, 58 - lift):
            t = (y - 49 - b) / max(1, 8 - lift - b)
            x = int(round(hip_x + dx * t))
            f.p(x, y, cols[0]); f.p(x + 1, y, cols[1]); f.p(x + 2, y, cols[2])
        fx = int(round(hip_x + dx))
        f.r(fx - 1, 58 - lift, 6, 3, SHOE[2]); f.r(fx - 1, 58 - lift, 6, 1, SHOE[1]); f.p(fx + 3, 59 - lift, SHOE[0])
    leg(23, far, flift, (SK[2], SK[2], SK[3]))
    leg(24, near, nlift, (SK[1], SK[0], SK[2]))
    f.r(24, 25 + b, 3, 2, SK[2])                                                  # шея
    for i, y in enumerate(range(27 + b, 40 + b)):
        x0, x1 = (21, 28) if i < 4 else (22, 27)
        if 4 <= i <= 6: x1 += 1                                                   # грудь
        f.r(x0, y, x1 - x0 + 1, 1, VE[2]); f.p(x0, y, VE[3]); f.p(x1, y, VE[1])
    f.r(26, 27 + b, 3, 2, SH[0]); f.p(28, 29 + b, SH[1]); f.r(28, 28 + b, 1, 3, TIE[0])  # воротник и галстук
    # рука: плечо → кисть, качается
    for i, y in enumerate(range(28 + b, 38 + b)):
        x = 23 + int(round(arm * i / 9))
        f.r(x, y, 3, 1, SH[1]); f.p(x + 2, y, SH[2])
    f.r(23 + arm, 37 + b, 3, 1, SH[3]); f.r(23 + arm, 38 + b, 3, 2, SK[1]); f.p(24 + arm, 40 + b, SK[2])
    # юбка в профиль: сзади пышнее
    for i, y in enumerate(range(40 + b, 49 + b)):
        x0 = int(round(21 - i * 0.55 + sway * i / 8)); x1 = int(round(28 + i * 0.4 + sway * i / 8))
        for x in range(x0, x1 + 1):
            k = (x - x0) % 3; c = VE[2] if k else VE[3]
            if x >= x1 - 1: c = VE[1]
            if x <= x0: c = VE[3]
            f.p(x, y, c)
        if i == 8:
            for x in range(x0, x1 + 1): f.p(x, y, VE[0] if (x - x0) % 3 else VE[1])
    f.r(21, 40 + b, 8, 1, VE[3])

def compose(view, **kw):
    f = F()
    bob = kw.get('bob', 0)
    if view == 'front':
        tail_front(f, kw.pop('tail', 0)); front_body(f, 'front', **kw)
        f.over(np.roll(HEAD['front'], bob, 0))
    elif view == 'back':
        t = kw.pop('tail', 0); front_body(f, 'back', **kw)
        f.over(np.roll(HEAD['back'], bob, 0)); tail_back(f, t)
    else:
        tail_side(f, kw.pop('tail', 0)); side_body(f, **kw)
        f.over(np.roll(HEAD['side'], bob, 0))
    f.outline()
    return f.a

def row_front(view):
    return [compose(view), compose(view, bob=1),
            compose(view, lift=(3, 0), bob=1, hands=(0, 1), sway=-1, tail=1),
            compose(view, tail=0),
            compose(view, lift=(0, 3), bob=1, hands=(1, 0), sway=1, tail=-1),
            compose(view, tail=0)]

def row_side():
    return [compose('side'), compose('side', bob=1),
            compose('side', near=4, far=-4, bob=1, arm=-2, sway=-1, tail=1),
            compose('side', near=1, far=0, nlift=2, arm=0, tail=0),
            compose('side', near=-4, far=4, bob=1, arm=2, sway=1, tail=-1),
            compose('side', near=0, far=1, flift=2, arm=0, tail=0)]

sheet = np.zeros((FH * 5, FW * 6, 4), np.uint8)
rows = [row_front('front'), row_front('back'), row_side()]
rows.append([np.ascontiguousarray(f[:, ::-1]) for f in rows[2]])
fr = rows[0]
rows.append([fr[0], compose('front', bob=3), fr[0], fr[0], fr[0], fr[1]])
for r, frames in enumerate(rows):
    for c, f in enumerate(frames):
        sheet[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW] = f
out = sys.argv[2] if len(sys.argv) > 2 else 'assets/px/chars/alena.png'
Image.fromarray(sheet, 'RGBA').save(out)
print('ok', out)
