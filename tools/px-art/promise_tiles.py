# Комната «Обещание»: кровать в лепестках роз (верх/низ), столик с большим букетом, лепестки на полу.
# Запуск из корня: python3 tools/px-art/promise_tiles.py   (id 181–184 в assets/px/tiles/stub_16.png)
import random, sys
sys.path.insert(0, 'tools/px-art')
from village_tiles import Tile, hx, put, SHEET, PATH, WOOD
OUT = hx('#16121c')
ROSE = [hx('#c8203a'), hx('#e83a52'), hx('#ff7088'), hx('#a01830')]

def petals(t, n, seed, area=(2, 2, 28, 28)):
    r = random.Random(seed); x0, y0, w, h = area
    for _ in range(n):
        x, y = x0 + r.randrange(w), y0 + r.randrange(h); c = ROSE[r.randrange(4)]
        t.r(x, y, 2, 1, c); t.p(x + (1 if r.random() < 0.5 else 0), y + 1, c)

def bed_top():
    t = Tile()
    t.r(1, 0, 30, 9, WOOD['dark']); t.r(1, 0, 30, 2, WOOD['lite']); t.r(3, 3, 26, 4, WOOD['base'])
    t.r(2, 9, 28, 23, hx('#f4ece0'))
    t.r(4, 11, 11, 9, hx('#fffaf2')); t.r(17, 11, 11, 9, hx('#fffaf2')); t.r(4, 18, 11, 2, hx('#e2d8c8')); t.r(17, 18, 11, 2, hx('#e2d8c8'))
    petals(t, 16, 3, (3, 10, 26, 21))
    t.r(1, 9, 1, 23, OUT); t.r(30, 9, 1, 23, OUT)
    t.outline(OUT); return t

def bed_bot():
    t = Tile()
    t.r(2, 0, 28, 26, hx('#f0e2d4'))
    for y in (8, 16): t.r(3, y, 26, 1, hx('#e2d0c0'))
    petals(t, 30, 7, (3, 0, 26, 24))
    t.r(13, 9, 3, 3, ROSE[0]); t.r(14, 8, 3, 3, ROSE[1]); t.r(15, 10, 2, 2, ROSE[3])            # целая роза посередине
    t.r(1, 24, 30, 7, WOOD['dark']); t.r(1, 24, 30, 1, WOOD['lite'])
    for x in (2, 27): t.r(x, 30, 3, 2, WOOD['out'])
    t.r(1, 0, 1, 24, OUT); t.r(30, 0, 1, 24, OUT)
    t.outline(OUT); return t

def bouquet_table():
    t = Tile()
    t.r(2, 20, 28, 6, WOOD['lite']); t.r(2, 20, 28, 1, WOOD['hi']); t.r(4, 26, 3, 6, WOOD['dark']); t.r(25, 26, 3, 6, WOOD['dark'])
    t.r(12, 12, 8, 9, hx('#a8c8e0')); t.r(12, 12, 2, 9, hx('#e0f0ff')); t.r(12, 20, 8, 1, hx('#6a8aa8'))   # стеклянная ваза
    r = random.Random(11)
    for (x, y) in ((6, 8), (10, 11), (22, 11), (26, 8)): t.r(x, y, 4, 2, hx('#4d7d3f')); t.r(x + 1, y, 2, 1, hx('#659a4e'))   # листья
    pts = []
    while len(pts) < 26:                                                                                 # пышный круглый букет: розы и эустомы
        x, y = 4 + r.randrange(24), 0 + r.randrange(13)
        if ((x - 16) / 12) ** 2 + ((y - 6.5) / 6.5) ** 2 <= 1: pts.append((x, y))
    for i, (x, y) in enumerate(sorted(pts, key=lambda p: p[1])):
        c = [ROSE[0], ROSE[1], ROSE[3], hx('#f4f0ff'), hx('#b69ae8'), ROSE[2]][i % 6]
        t.r(x - 1, y - 1, 4, 4, c); t.r(x, y, 2, 2, [hx('#ff8aa0'), hx('#ff5a72'), hx('#d8304a'), hx('#ffffff'), hx('#d8c0ff'), hx('#ffb0c0')][i % 6]); t.p(x, y - 1, hx('#ffffff', 140))
    t.outline(OUT); return t

def floor_petals():
    t = Tile()
    petals(t, 7, 21); return t

put(181, bed_top()); put(182, bed_bot()); put(183, bouquet_table()); put(184, floor_petals())
SHEET.save(PATH)
print('ok')
