# Тайлы деревни в едином пиксельном стиле (кадр 32×32 = 16×16 мира).
# Перезаписывает id в assets/px/tiles/stub_16.png и добавляет края (id 162–169).
# Запуск из корня: python3 tools/px-art/village_tiles.py
import random, sys
from PIL import Image

PATH = sys.argv[1] if len(sys.argv) > 1 else 'assets/px/tiles/stub_16.png'
SHEET = Image.open(PATH).convert('RGBA')

def hx(s, a=255): s = s.lstrip('#'); return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)

# Общая палитра (совпадает с деревьями flora.py)
G = dict(base=hx('#4d7d3f'), dark=hx('#3b6534'), deep=hx('#2c4e2c'), lite=hx('#659a4e'), hi=hx('#86b862'))
DIRT = dict(base=hx('#a9835a'), dark=hx('#8c6a47'), deep=hx('#6e5238'), lite=hx('#c09a6c'), hi=hx('#d6b688'))
WAT = dict(base=hx('#3f7593'), dark=hx('#305f7c'), deep=hx('#264d68'), lite=hx('#5d93ad'), hi=hx('#b9e0ec'))
WOOD = dict(out=hx('#2a1a14'), dark=hx('#5a3a26'), base=hx('#7a5234'), lite=hx('#9a6c44'), hi=hx('#b9875a'))
STONE = dict(out=hx('#1e1c24'), dark=hx('#4c4a56'), base=hx('#6c6a76'), lite=hx('#8e8c96'), hi=hx('#b2b0b8'))
OUT = hx('#1a1612')

class Tile:
    def __init__(s, bg=None): s.im = Image.new('RGBA', (32, 32), bg or (0, 0, 0, 0)); s.px = s.im.load()
    def p(s, x, y, c):
        if 0 <= x < 32 and 0 <= y < 32: s.px[x, y] = c
    def r(s, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w): s.p(xx, yy, c)
    def get(s, x, y): return s.px[x % 32, y % 32]
    def outline(s, c=OUT):
        a = [[s.px[x, y][3] > 0 for x in range(32)] for y in range(32)]
        for y in range(32):
            for x in range(32):
                if a[y][x]: continue
                if any(0 <= x + dx < 32 and 0 <= y + dy < 32 and a[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    s.px[x, y] = c

def put(id_, t):
    SHEET.paste(t.im, ((id_ % 16) * 32, (id_ // 16) * 32))

def blade(t, x, y, c1, c2, h=3):
    """Пучок травы «ʌ» по низу точки (x, y)."""
    for i in range(h): t.p(x, y - i, c1 if i < h - 1 else c2)
    t.p(x - 1, y, c1); t.p(x + 1, y - 1, c1); t.p(x + 1, y, c1)

def grass(seed, flowers=0, tall=False):
    r = random.Random(seed); t = Tile(G['base'])
    # крупные мягкие пятна тона (без шума)
    mid_d, mid_l = hx('#48763c'), hx('#558646')
    for _ in range(26):          # мелкие неровные пятна близкого тона — без «горошка»
        cx, cy = r.randrange(32), r.randrange(32); c = mid_d if r.random() < 0.6 else mid_l
        for k in range(r.randint(3, 7)):
            t.p((cx + k) % 32, cy, c)
            if r.random() < 0.5: t.p((cx + k) % 32, (cy + 1) % 32, c)
    for _ in range(9 if tall else 5):
        x, y = r.randrange(2, 30), r.randrange(4, 31)
        under = t.get(x, y)
        blade(t, x, y, G['deep'] if under == G['dark'] else G['dark'], G['hi'] if r.random() < 0.5 else G['lite'], 4 if tall else 3)
    for _ in range(4):
        x, y = r.randrange(32), r.randrange(32); t.p(x, y, G['hi'])
    for _ in range(flowers):
        x, y = r.randrange(3, 29), r.randrange(3, 29)
        col = r.choice([hx('#fff4e0'), hx('#ffd86b'), hx('#f2a6c0')])
        t.p(x, y - 1, col); t.p(x - 1, y, col); t.p(x + 1, y, col); t.p(x, y + 1, col); t.p(x, y, hx('#f0b040'))
    return t

def dirt(seed):
    r = random.Random(seed); t = Tile(DIRT['base'])
    for _ in range(4):
        cx, cy, rr = r.randrange(32), r.randrange(32), r.randint(3, 6)
        for y in range(-rr, rr + 1):
            for x in range(-rr, rr + 1):
                if x * x + y * y * 2 <= rr * rr: t.p((cx + x) % 32, (cy + y) % 32, DIRT['dark'] if _ % 2 else DIRT['lite'])
    for _ in range(6):   # камешки
        x, y = r.randrange(1, 31), r.randrange(1, 31)
        t.p(x, y, DIRT['hi']); t.p(x + 1, y, DIRT['lite']); t.p(x, y + 1, DIRT['deep']); t.p(x + 1, y + 1, DIRT['dark'])
    for _ in range(8): t.p(r.randrange(32), r.randrange(32), DIRT['deep'])
    return t

def water(frame):
    t = Tile(WAT['base'])
    r = random.Random(7)
    for y in range(32):
        for x in range(32):
            if (y // 8) % 2 == 1 and ((x + y * 3) % 16) < 2: t.p(x, y, WAT['dark'])
    for i in range(5):
        x = (r.randrange(32) + frame * 3) % 32; y = r.randrange(2, 30)
        w = r.randint(4, 7)
        for k in range(w): t.p((x + k) % 32, y, WAT['lite'])
        t.p((x + 1) % 32, y - 1, WAT['hi'] if (i + frame) % 2 == 0 else WAT['lite'])
    for i in range(3):
        x = (r.randrange(32) - frame * 2) % 32; y = r.randrange(32)
        for k in range(5): t.p((x + k) % 32, y, WAT['dark'])
    return t

def bridge():
    t = Tile(WOOD['base'])
    for x in range(32):
        pl = x // 6
        c = [WOOD['base'], WOOD['lite'], WOOD['base'], WOOD['dark'], WOOD['lite'], WOOD['base']][pl % 6]
        for y in range(32): t.p(x, y, c)
        if x % 6 == 5:
            for y in range(32): t.p(x, y, hx('#4a2e1e'))
        if x % 6 == 0:
            for y in range(32): t.p(x, y, WOOD['hi'] if y % 9 else WOOD['lite'])
    r = random.Random(3)
    for _ in range(10):   # волокна
        x, y = r.randrange(32), r.randrange(32)
        if t.get(x, y) != WOOD['out']: t.r(x, y, 1, 3, WOOD['dark'])
    for x in range(2, 32, 6):   # гвозди
        t.p(x, 3, STONE['hi']); t.p(x + 1, 3, STONE['dark']); t.p(x, 28, STONE['hi']); t.p(x + 1, 28, STONE['dark'])
    return t

def fence():
    t = Tile()
    for x0 in (4, 24):
        t.r(x0, 6, 5, 23, WOOD['base']); t.r(x0, 6, 1, 23, WOOD['hi']); t.r(x0 + 4, 6, 1, 23, WOOD['dark'])
        t.r(x0, 4, 5, 2, WOOD['lite']); t.p(x0 + 2, 3, WOOD['lite'])
    for y0 in (10, 20):
        t.r(0, y0, 32, 4, WOOD['base']); t.r(0, y0, 32, 1, WOOD['hi']); t.r(0, y0 + 3, 32, 1, WOOD['dark'])
    for x0 in (4, 24): t.r(x0, 10, 5, 4, WOOD['lite']); t.r(x0, 20, 5, 4, WOOD['lite'])
    t.outline()
    t.r(3, 29, 7, 2, (20, 30, 20, 90)); t.r(23, 29, 7, 2, (20, 30, 20, 90))
    return t

def soil(seed):
    r = random.Random(seed); t = Tile(hx('#6a4c34'))
    for y in range(32):
        k = y % 8
        c = hx('#7f5c3e') if k in (1, 2) else hx('#8f6a48') if k == 1 else hx('#4e3626') if k in (6, 7) else hx('#6a4c34')
        for x in range(32): t.p(x, y, c)
    for _ in range(10): t.p(r.randrange(32), r.randrange(32), hx('#a07a54'))
    for x in range(3, 32, 8):   # всходы
        for y in (3, 11, 19, 27):
            if r.random() < 0.8: t.p(x, y - 1, G['lite']); t.p(x - 1, y, G['base']); t.p(x + 1, y, G['hi'])
    return t

def wheat(seed):
    r = random.Random(seed); t = Tile(hx('#8a6a2c'))
    GO = [hx('#6e5022'), hx('#b48a3a'), hx('#d4aa4e'), hx('#ecd07a'), hx('#fff0b0')]
    for y in range(32):
        for x in range(32): t.p(x, y, GO[0] if y % 8 > 5 else hx('#9a7630'))
    for row in range(4):
        for i in range(7):
            x = i * 5 + r.randint(0, 2); yb = row * 8 + 7; h = r.randint(5, 8)
            for k in range(h): t.p(x, yb - k, GO[1] if k < h - 3 else GO[2])
            t.p(x + 1, yb - h + 1, GO[3]); t.p(x - 1, yb - h + 2, GO[2]); t.p(x, yb - h, GO[4] if r.random() < 0.4 else GO[3])
    return t

def flowers_bed(seed):
    """Грядка эустом: зелень + сиреневые/белые/розовые цветы."""
    r = random.Random(seed); t = Tile(hx('#5a4030'))
    for y in range(32):
        if y % 8 > 5:
            for x in range(32): t.p(x, y, hx('#4a3426'))
    for row in range(4):
        for i in range(4):
            x = i * 8 + 3 + r.randint(0, 2); yb = row * 8 + 6
            t.r(x - 1, yb - 3, 3, 3, G['dark']); t.p(x, yb - 4, G['lite']); t.p(x - 2, yb - 1, G['base']); t.p(x + 2, yb - 2, G['base'])
            c = r.choice([hx('#b69ae8'), hx('#f4f0ff'), hx('#ee9cc0'), hx('#9a78d8')])
            t.r(x - 1, yb - 6, 3, 2, c); t.p(x, yb - 7, c); t.p(x, yb - 6, hx('#fff6d8'))
    return t

def well():
    t = Tile()
    t.r(4, 14, 24, 14, STONE['base'])
    for y in range(14, 28, 4):
        for x in range(4 + (y // 4 % 2) * 3, 28, 6): t.r(x, y, 5, 3, STONE['lite']); t.p(x, y, STONE['hi'])
    t.r(4, 26, 24, 2, STONE['dark'])
    t.r(6, 12, 20, 4, hx('#141a22')); t.r(8, 13, 16, 2, hx('#2a4a5e'))
    t.r(4, 11, 24, 2, STONE['hi'])
    t.r(5, 2, 2, 12, WOOD['base']); t.r(25, 2, 2, 12, WOOD['base']); t.r(3, 1, 26, 3, WOOD['dark']); t.r(3, 1, 26, 1, WOOD['lite'])
    t.r(15, 4, 1, 8, hx('#3a3a40')); t.r(13, 9, 5, 4, WOOD['lite'])
    t.outline()
    return t

def sign():
    t = Tile()
    t.r(14, 12, 4, 18, WOOD['base']); t.r(14, 12, 1, 18, WOOD['hi'])
    t.r(3, 4, 26, 10, WOOD['lite']); t.r(3, 4, 26, 1, WOOD['hi']); t.r(3, 13, 26, 1, WOOD['dark'])
    t.r(7, 7, 12, 1, WOOD['out']); t.r(7, 10, 8, 1, WOOD['out']); t.r(22, 7, 3, 4, WOOD['out'])
    t.outline(); t.r(12, 29, 8, 2, (20, 30, 20, 90))
    return t

def rock():
    t = Tile()
    pts = [(x, y) for y in range(12, 30) for x in range(5, 28) if ((x - 16) / 11) ** 2 + ((y - 22) / 8) ** 2 <= 1]
    for x, y in pts:
        sh = (x - 16) * 0.5 + (y - 22) * 0.9
        t.p(x, y, STONE['hi'] if sh < -5 else STONE['lite'] if sh < -1 else STONE['base'] if sh < 4 else STONE['dark'])
    for x, y in pts:
        if y < 19 and (x * 7 + y * 3) % 5 < 3: t.p(x, y, G['lite'] if (x + y) % 3 else G['base'])
    t.outline(); return t

def bench():
    t = Tile()
    t.r(2, 10, 28, 4, WOOD['lite']); t.r(2, 10, 28, 1, WOOD['hi'])
    t.r(2, 15, 28, 4, WOOD['base']); t.r(2, 18, 28, 1, WOOD['dark'])
    for x in (4, 25): t.r(x, 19, 3, 9, WOOD['dark']); t.r(x, 6, 3, 5, WOOD['dark'])
    t.r(2, 5, 28, 3, WOOD['base']); t.r(2, 5, 28, 1, WOOD['hi'])
    t.outline(); t.r(3, 28, 26, 2, (20, 30, 20, 90)); return t

def fringe(side, kind):
    """Край травы над дорогой/водой: kind 'dirt' — травинки, 'water' — берег."""
    t = Tile(); r = random.Random(hash((side, kind)) & 0xffff)
    for i in range(32):
        d = r.randint(1, 3) if kind == 'dirt' else r.randint(2, 4)
        for k in range(d):
            if side == 'n': x, y = i, k
            elif side == 's': x, y = i, 31 - k
            elif side == 'w': x, y = k, i
            else: x, y = 31 - k, i
            t.p(x, y, G['base'] if k < d - 1 else G['dark'])
        if kind == 'water':
            if side == 'n': t.p(i, d, hx('#5a4630')); t.p(i, d + 1, WAT['deep'])
            elif side == 's': t.p(i, 31 - d, hx('#3a2e22'))
            elif side == 'w': t.p(d, i, hx('#4a3a28')); t.p(d + 1, i, WAT['deep'])
            else: t.p(31 - d, i, hx('#4a3a28')); t.p(30 - d, i, WAT['deep'])
        elif r.random() < 0.3:
            if side == 'n': t.p(i, d, G['dark']); t.p(i, d + 1, DIRT['deep'])
            if side == 's': t.p(i, 31 - d, DIRT['lite'])
    return t

put(20, grass(1)); put(21, grass(2, flowers=3)); put(22, grass(3, tall=True))
put(23, dirt(4)); put(24, water(0)); put(25, water(1)); put(26, bridge()); put(27, fence())
put(29, soil(5)); put(30, flowers_bed(6)); put(31, wheat(7)); put(36, well())
put(89, sign()); put(90, rock()); put(91, bench())
for i, (side) in enumerate('nswe'):
    put(162 + i, fringe(side, 'dirt')); put(166 + i, fringe(side, 'water'))
SHEET.save(PATH)
print('ok')
