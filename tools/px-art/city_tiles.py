# Городские тайлы в общем стиле: асфальт, тротуарная плитка, зебра, лужа, брусчатка Нижнего города.
# Запуск из корня: python3 tools/px-art/city_tiles.py
import random, sys
from PIL import Image
sys.path.insert(0, 'tools/px-art')
from village_tiles import Tile, hx, put, SHEET, PATH   # общая палитра и запись в stub_16.png

A = dict(base=hx('#2e2e38'), dark=hx('#26262e'), lite=hx('#383844'), hi=hx('#4a4a58'), crack=hx('#1c1c24'))
P = dict(base=hx('#5a5866'), dark=hx('#4a4856'), lite=hx('#6a6878'), hi=hx('#7e7c8c'), gap=hx('#34323e'))

def asphalt(seed):
    r = random.Random(seed); t = Tile(A['base'])
    for _ in range(70): t.p(r.randrange(32), r.randrange(32), r.choice((A['dark'], A['lite'])))
    for _ in range(10): t.p(r.randrange(32), r.randrange(32), A['hi'])
    if r.random() < 0.6:                       # трещина
        x, y = r.randrange(4, 28), r.randrange(4, 28)
        for _ in range(r.randint(5, 10)):
            t.p(x, y, A['crack']); x += r.choice((-1, 0, 1)); y += r.choice((0, 1))
    return t

def sidewalk(seed):
    r = random.Random(seed); t = Tile(P['gap'])
    for by in (0, 16):
        for bx in (0, 16):
            v = r.random(); c = P['base'] if v < 0.6 else P['dark'] if v < 0.85 else P['lite']
            t.r(bx + 1, by + 1, 14, 14, c); t.r(bx + 1, by + 1, 14, 1, P['hi']); t.r(bx + 1, by + 1, 1, 14, P['lite'])
            t.r(bx + 1, by + 14, 14, 1, P['dark'])
            for _ in range(4): t.p(bx + r.randrange(2, 14), by + r.randrange(2, 14), P['dark'])
    return t

def zebra():
    t = asphalt(3)
    for y in range(2, 32, 8):
        t.r(0, y, 32, 4, hx('#c8c4b8')); t.r(0, y, 32, 1, hx('#e0dcd0'))
        for x in range(0, 32, 5): t.p(x, y + 2, hx('#a8a498'))
    return t

def puddle():
    t = asphalt(4)
    for y in range(8, 26):
        for x in range(4, 29):
            if ((x - 16) / 12) ** 2 + ((y - 17) / 8) ** 2 <= 1:
                t.p(x, y, hx('#2a3a52') if y < 15 else hx('#22304a'))
    t.r(9, 12, 6, 1, hx('#6a8ab0')); t.r(18, 18, 4, 1, hx('#5a7aa0')); t.r(10, 11, 2, 1, hx('#a8c8e8'))
    return t

def cobble(seed):
    r = random.Random(seed); t = Tile(hx('#24222c'))
    for row in range(4):
        off = 4 if row % 2 else 0
        for col in range(-1, 4):
            x, y = col * 9 + off + 1, row * 8 + 1
            v = r.random(); c = hx('#4a4654') if v < 0.5 else hx('#3e3a48') if v < 0.85 else hx('#56525e')
            t.r(x, y, 7, 6, c); t.r(x + 1, y, 5, 1, hx('#66626e')); t.r(x, y + 5, 7, 1, hx('#2e2a36'))
            if r.random() < 0.15: t.p(x + 2, y + 2, hx('#3e5a3a'))   # мох в стыках
    return t

def bank(side):
    """Каменный край набережной над водой: n — камень сверху и т. д."""
    t = Tile(); r = random.Random(ord(side))
    for i in range(32):
        for k in range(5):
            if side == 'n': x, y = i, k
            elif side == 's': x, y = i, 31 - k
            elif side == 'w': x, y = k, i
            else: x, y = 31 - k, i
            c = hx('#6a6676') if k == 0 else hx('#56525e') if k < 3 else hx('#3a3644') if k == 3 else hx('#1a2a3a')
            if k < 3 and (i + (k * 3)) % 8 == 0: c = hx('#2e2a36')
            t.p(x, y, c)
    return t

for i, side in enumerate('nswe'): put(170 + i, bank(side))
put(40, asphalt(1)); put(41, sidewalk(2)); put(42, zebra()); put(43, puddle()); put(74, cobble(5))
SHEET.save(PATH)
print('ok')
