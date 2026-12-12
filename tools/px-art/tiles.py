# Пиксельные тайлы 16×16 вместо заглушек: тот же порядок id, что в tools/make-px-stubs.mjs (stub_16).
import json, random
from PIL import Image

T = 32
S = T // 16
def hx(c, a=255):
    c = c.lstrip('#'); return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)
def mix(a, b, k):
    return tuple(round(a[i] * (1 - k) + b[i] * k) for i in range(3)) + (255,)
def sh(c, k):  # k>0 светлее, k<0 темнее
    return mix(c, (255, 240, 220) if k > 0 else (8, 6, 14), abs(k))

class Tile:
    def __init__(s, seed):
        s.im = Image.new('RGBA', (T, T)); s.p = s.im.load(); s.r = random.Random(seed)
    def px(s, x, y, c):
        if 0 <= x < T and 0 <= y < T: s.p[x, y] = c
    def rect(s, x, y, w, h, c):
        for j in range(y, y + h):
            for i in range(x, x + w): s.px(i, j, c)
    def fill(s, c): s.rect(0, 0, T, T, c)
    def noise(s, c, n, k=0.12):
        for _ in range(n):
            x, y = s.r.randrange(T), s.r.randrange(T)
            s.px(x, y, sh(c, k if s.r.random() < 0.5 else -k))
    def hline(s, y, c, x0=0, x1=T):
        for x in range(x0, x1): s.px(x, y, c)
    def vline(s, x, c, y0=0, y1=T):
        for y in range(y0, y1): s.px(x, y, c)

# ---------- семейства ----------
def planks(t, base, horiz=True):
    t.fill(base)
    ph = 4 * S
    for y in range(0, T, ph):
        t.hline(y + ph - 1, sh(base, -0.35)); t.hline(y, sh(base, 0.12))
        off = (y // ph * 13) % T
        t.vline(off, sh(base, -0.35), y, y + ph - 1)
        for x in range(T):  # волокна
            if t.r.random() < 0.22: t.px(x, y + 1 + t.r.randrange(ph - 2), sh(base, t.r.choice([0.08, -0.1])))
        if t.r.random() < 0.5: t.px((off + 5) % T, y + ph // 2, sh(base, -0.4))  # гвоздик
    t.noise(base, 12, 0.12)
def herringbone(t, base):
    t.fill(base)
    for y in range(T):
        for x in range(T):
            k = ((x + y) // (4 * S) + (x - y) // (4 * S)) % 2
            c = sh(base, 0.08) if k else sh(base, -0.08)
            if (x + y) % (4 * S) == 0 and k: c = sh(base, -0.32)
            if (x * 7 + y * 3) % 23 == 0: c = sh(c, -0.1)
            t.px(x, y, c)
def stone_tiles(t, base, size=8, grout=None):
    size *= S
    grout = grout or sh(base, -0.3)
    t.fill(base); t.noise(base, 40, 0.08)
    for i in range(0, T, size): t.hline(i, grout); t.vline(i, grout)
    for i in range(0, T, size): t.hline(i + 1, sh(base, 0.12)); t.vline(i + 1, sh(base, 0.06))
    for _ in range(2):  # сколы
        x, y = t.r.randrange(T), t.r.randrange(T); t.px(x, y, sh(base, -0.25))
def bricks(t, base, mortar):
    t.fill(base)
    bh = 4 * S
    for row in range(T // bh):
        y = row * bh; t.hline(y + bh - 1, mortar); t.hline(y, sh(base, 0.1))
        off = 0 if row % 2 == 0 else 4 * S
        for x in range(off, T, 8 * S): t.vline(x, mortar, y, y + bh - 1)
        for x in range(T):
            if t.r.random() < 0.25: t.px(x, y + 1 + t.r.randrange(bh - 2), sh(base, t.r.choice([0.1, -0.12])))
def grass(t, base, flowers=None, tall=False):
    t.fill(base); t.noise(base, 160, 0.09)
    for _ in range((7 if not tall else 14) * S * S):
        x, y = t.r.randrange(T), t.r.randrange(2, T)
        c = sh(base, 0.25); t.px(x, y, c); t.px(x, y - 1, sh(base, 0.15))
        if tall: t.px(x, y - 2, sh(base, 0.3)); t.px(x + 1, y - 1, sh(base, 0.12))
    if flowers:
        for _ in range(5):
            x, y = t.r.randrange(2, T - 2), t.r.randrange(2, T - 2)
            t.px(x, y, flowers); t.px(x + 1, y, flowers); t.px(x, y - 1, flowers); t.px(x - 1, y, flowers); t.px(x, y + 1, flowers)
            t.px(x, y, (250, 220, 120, 255)); t.px(x, y + 2, sh(base, -0.3))
def dirt(t, base):
    t.fill(base); t.noise(base, 200, 0.1)
    for _ in range(10):
        x, y = t.r.randrange(T), t.r.randrange(T); t.px(x, y, sh(base, 0.3)); t.px(x + 1, y, sh(base, -0.3))
def water(t, base, phase=0):
    t.fill(base)
    for y in range(T):
        for x in range(T):
            if (x + 2 * y + phase) % 17 == 0: t.px(x, y, sh(base, 0.18))
            elif (x - y + phase) % 23 == 0: t.px(x, y, sh(base, -0.12))
    for _ in range(5):
        x, y = t.r.randrange(T - 6), t.r.randrange(T)
        t.hline(y, sh(base, 0.4), x, x + 5); t.hline(y + 1, sh(base, 0.15), x + 1, x + 4)
def asphalt(t, base):
    t.fill(base); t.noise(base, 240, 0.07)
    for _ in range(4): t.px(t.r.randrange(T), t.r.randrange(T), sh(base, 0.3))
def wall_front(t, base, top=None, trim=None, kind='plain'):
    """Лицевая сторона стены: верхняя тёмная кромка, панель, плинтус."""
    t.fill(base)
    if kind == 'wallpaper':
        for x in range(2, T, 8):
            for y in range(4, T - 5, 8):
                for dx, dy in ((0, -1), (-1, 0), (1, 0), (0, 1), (0, 0)): t.px(x + dx, y + dy, sh(base, 0.12))
        for x in range(0, T, 8): t.vline(x + 6, sh(base, -0.06), 0, T - 4)
    elif kind == 'boards':
        for x in range(0, T, 4 * S): t.vline(x, sh(base, -0.25)); t.vline(x + 1, sh(base, 0.08))
        t.noise(base, 30, 0.08)
    elif kind == 'plaster':
        t.noise(base, 120, 0.08)
        for _ in range(3):
            x, y = t.r.randrange(T - 8), t.r.randrange(4, T - 8); t.rect(x, y, 5, 3, sh(base, -0.18)); t.hline(y, sh(base, -0.3), x, x + 5)
    elif kind == 'metro':
        stone_tiles(t, base, 4); t.rect(0, 9 * S, T, 2 * S, trim or sh(base, 0.3))
    t.hline(0, sh(base, 0.25)); t.rect(0, T - 4, T, 2, sh(base, -0.25)); t.rect(0, T - 2, T, 2, sh(base, -0.45))
def wall_top(t, base):
    t.fill(base)
    for y in range(T):
        for x in range(T):
            if (x * 3 + y * 5) % 13 == 0: t.px(x, y, sh(base, 0.06))
    t.hline(T - 1, sh(base, 0.2))

# ---------- предметы (на подложке пола) ----------
def floor_under(t, floor):
    if floor == 'wood': planks(t, hx('#3a2a22'))
    elif floor == 'mia': herringbone(t, hx('#4a382c'))
    elif floor == 'lino': stone_tiles(t, hx('#3a3e48'), 8)
    elif floor == 'grass': grass(t, hx('#2c4630'))
    elif floor == 'side': stone_tiles(t, hx('#3a3846'), 8)
    elif floor == 'club': stone_tiles(t, hx('#1e1830'), 8, hx('#2c2246'))
    elif floor == 'dark': asphalt(t, hx('#1a1624'))
    elif floor == 'metro': stone_tiles(t, hx('#2a3440'), 8)
    elif floor == 'wall': wall_front(t, hx('#4b362c'), kind='boards')
    elif floor == 'mwall': wall_front(t, hx('#3a2e46'), kind='wallpaper')
    elif floor == 'swall': wall_front(t, hx('#3a3e46'), kind='plaster')
    else: t.fill(hx('#1a1624'))

def shadow(t, x0, x1, y):
    for x in range(x0, x1): t.px(x, y, (8, 6, 14, 255))

def draw_item(t, name):
    O = hx('#16101c')
    P = t.px; R = t.rect
    if name in ('bed_top',):
        R(0, 0, 16, 3, hx('#5a3c2c')); t.hline(0, hx('#7a5440'))
        R(0, 3, 16, 7, hx('#d8cfc0')); R(2, 4, 12, 5, hx('#ece4d6')); t.hline(9, hx('#b8ae9e'))
        R(0, 10, 16, 6, hx('#8c3c44')); t.hline(10, hx('#b25560'))
    elif name == 'bed_bot':
        R(0, 0, 16, 13, hx('#8c3c44'))
        for y in range(0, 13):
            for x in range(16):
                if (x + y) % 6 == 0: P(x, y, hx('#a04852'))
        t.hline(12, hx('#6e2e36')); R(0, 13, 16, 2, hx('#5a3c2c')); shadow(t, 0, 16, 15)
    elif name == 'shelf_books':
        R(1, 0, 14, 15, hx('#4a3024')); cols = ['#a04040', '#406a9a', '#d8b060', '#4a8a5a', '#8a5aa0', '#c87a3a']
        for sy in (1, 6, 11):
            x = 2
            while x < 14:
                w = t.r.choice([1, 2]); h = t.r.choice([3, 4]); R(x, sy + 4 - h, w, h, hx(t.r.choice(cols))); x += w
            t.hline(sy + 4, hx('#2e1e16'), 1, 15)
        shadow(t, 1, 15, 15)
    elif name in ('chest_closed', 'chest_open'):
        R(2, 6, 12, 8, hx('#6e4a2c')); t.hline(6, hx('#8e6438'), 2, 14); t.hline(9, hx('#3e2a1a'), 2, 14)
        R(7, 8, 2, 3, hx('#e0b850'))
        if name == 'chest_open': R(2, 2, 12, 4, hx('#4e3420')); R(3, 6, 10, 2, hx('#20140c'))
        shadow(t, 2, 14, 14)
    elif name == 'stove_warm':
        R(2, 2, 12, 12, hx('#5e5a64')); R(4, 6, 8, 6, hx('#262028')); R(5, 8, 6, 3, hx('#e07a30')); R(6, 9, 4, 1, hx('#ffd060'))
        R(10, 0, 3, 3, hx('#46424c')); shadow(t, 2, 14, 14)
    elif name in ('table_wood', 'kitchen_table'):
        R(0, 3, 16, 8, hx('#6e4c34')); t.hline(3, hx('#8e6646')); t.hline(10, hx('#4e3424')); R(1, 11, 2, 3, hx('#4a3222')); R(13, 11, 2, 3, hx('#4a3222'))
        if t.r.random() < 0.6: R(6, 5, 3, 2, hx('#e8e0d0'))
        shadow(t, 0, 16, 14)
    elif name == 'chair_wood':
        R(5, 3, 6, 2, hx('#6a4630')); R(5, 7, 6, 3, hx('#7a5438')); R(5, 10, 1, 4, hx('#4a3222')); R(10, 10, 1, 4, hx('#4a3222'))
    elif name in ('mirror_wall', 'mirror_fog'):
        R(4, 1, 8, 11, hx('#5a4436')); R(5, 2, 6, 9, hx('#7ea0b8' if name == 'mirror_wall' else '#9ab0c0'))
        P(6, 3, hx('#d0e4f0')); P(7, 4, hx('#d0e4f0'))
        if name == 'mirror_fog':
            for x in range(6, 10): P(x, 6, hx('#c03848'))
    elif name == 'plant_pot':
        R(5, 9, 6, 5, hx('#8a5034')); t.hline(9, hx('#a86444'), 5, 11)
        for (x, y) in [(7, 2), (6, 4), (9, 3), (5, 6), (10, 6), (8, 5), (7, 7), (9, 7), (4, 5), (11, 4)]:
            R(x, y, 2, 2, hx('#3e7a46')); P(x, y, hx('#5aa060'))
        shadow(t, 5, 11, 14)
    elif name == 'basket':
        R(3, 7, 10, 6, hx('#8c6a44'))
        for x in range(3, 13, 2): t.vline(x, hx('#6e5032'), 7, 13)
        R(4, 5, 8, 2, hx('#d8a050')); shadow(t, 3, 13, 13)
    elif name == 'picture_wall':
        R(4, 4, 8, 7, hx('#9a7a4c')); R(5, 5, 6, 5, hx('#3e6a8a')); R(5, 8, 6, 2, hx('#4a7a46'))
    elif name == 'clock_wall':
        R(5, 3, 6, 6, hx('#c8bea8')); P(5, 3, (0, 0, 0, 0)); P(10, 3, (0, 0, 0, 0)); P(8, 4, O); P(8, 5, O); P(9, 6, O); R(7, 9, 2, 4, hx('#8a6a3a'))
    elif name == 'well_stone':
        R(2, 4, 12, 10, hx('#585a64')); R(4, 6, 8, 6, hx('#1a2c3c')); R(5, 7, 4, 1, hx('#3a6a8a'))
        for x in range(2, 14, 3): P(x, 4, hx('#6e7078'))
        shadow(t, 2, 14, 14)
    elif name == 'fox_shrine':
        R(4, 9, 8, 5, hx('#585c62')); R(5, 3, 6, 6, hx('#c88644')); P(5, 2, hx('#c88644')); P(10, 2, hx('#c88644'))
        P(6, 5, O); P(9, 5, O); R(7, 7, 2, 1, hx('#f0e0c8')); P(12, 8, hx('#ffd060')); shadow(t, 4, 12, 14)
    elif name == 'tree_trunk':
        R(6, 0, 4, 13, hx('#5a3e2a')); t.vline(7, hx('#6e4c34'), 0, 13); R(4, 12, 8, 2, hx('#4a3222')); shadow(t, 3, 13, 14)
    elif name == 'tree_canopy':
        for y in range(T):
            for x in range(T):
                d = ((x - 7.5) ** 2 + (y - 8) ** 2) ** 0.5
                if d < 8.2 + t.r.random() * 0.8:
                    c = hx('#2c5034') if (x + y) % 3 else hx('#36603e')
                    if x + y < 12 and t.r.random() < 0.4: c = hx('#4a7a4a')
                    if d > 7: c = hx('#1e3a26')
                    P(x, y, c)
    elif name == 'bush_dark':
        for y in range(3, 15):
            for x in range(1, 15):
                if ((x - 7.5) ** 2) / 49 + ((y - 9) ** 2) / 36 < 1:
                    P(x, y, hx('#2e4e34') if t.r.random() < 0.7 else hx('#3e6644'))
        shadow(t, 2, 14, 15)
    elif name == 'fence_wood':
        t.hline(5, hx('#7a5838')); t.hline(10, hx('#7a5838'))
        for x in (1, 7, 13): R(x, 2, 2, 12, hx('#8a6842')); P(x, 2, hx('#a8845a'))
    elif name == 'garden_soil':
        dirt(t, hx('#3e2e24'))
        for y in (3, 8, 13):
            for x in range(1, 15, 3): P(x, y, hx('#4c7a3c')); P(x, y - 1, hx('#62944c'))
    elif name == 'lavender_crop':
        # эустомы: кусты с бутонами-колокольчиками (фиолетовые, белые, розовые)
        cols = [('#7a4aa8', '#b088d8'), ('#e8e4f0', '#ffffff'), ('#d06a9a', '#f0a0c8')]
        for bx, by in [(1, 2), (8, 1), (4, 8), (11, 8), (1, 12), (9, 13)]:
            t.vline(bx + 2, hx('#3e6a3a'), by + 2, by + 6); P(bx + 1, by + 4, hx('#4e7a44')); P(bx + 3, by + 3, hx('#4e7a44'))
            c, hi = cols[t.r.randrange(3)]
            R(bx + 1, by, 3, 2, hx(c)); P(bx + 2, by, hx(hi)); P(bx + 2, by + 2, hx('#2a1a3a'))
    elif name == 'wheat_crop':
        for x in range(0, 16, 2):
            t.vline(x, hx('#a88c48'), 3, 16); P(x, 2, hx('#d8b860')); P(x, 3, hx('#c8a850'))
    elif name in ('house_wall', 'bldg_brick', 'bldg_dark'):
        pass
    elif name == 'house_door':
        R(3, 1, 10, 15, hx('#3a2418')); R(4, 2, 8, 14, hx('#5a3a26')); t.vline(8, hx('#3a2418'), 2, 16); P(10, 9, hx('#e0b850'))
    elif name in ('window_day', 'window_night', 'bldg_window'):
        glass = {'window_day': '#8ab4d8', 'window_night': '#2c4070', 'bldg_window': '#d8a050'}[name]
        R(3, 3, 10, 9, hx('#2a1e18')); R(4, 4, 8, 7, hx(glass)); t.vline(8, hx('#2a1e18'), 4, 11); t.hline(7, hx('#2a1e18'), 4, 12)
        P(5, 5, sh(hx(glass), 0.4)); t.hline(12, hx('#6a5040'), 2, 14)
        if name == 'window_day':  # эустомы в горшке на подоконнике
            R(6, 10, 4, 2, hx('#b8683c')); t.hline(10, hx('#d0844c'), 6, 10)
            t.vline(7, hx('#3e6a3a'), 7, 10); t.vline(9, hx('#3e6a3a'), 6, 10)
            R(6, 5, 2, 2, hx('#7a4aa8')); P(6, 5, hx('#b088d8')); R(9, 4, 2, 2, hx('#e8e4f0')); R(8, 7, 2, 1, hx('#d06a9a'))
    elif name == 'bldg_neon':
        R(1, 4, 14, 7, hx('#1a1028'))
        for x in range(2, 14): P(x, 5, hx('#ff4fa8')); P(x, 9, hx('#ff4fa8'))
        for x in range(3, 13, 3): R(x, 6, 2, 3, hx('#4fd8ff'))
    elif name == 'street_lamp':
        t.vline(7, hx('#2e2c38'), 3, 15); t.vline(8, hx('#46444e'), 3, 15); R(5, 1, 6, 3, hx('#46444e')); R(6, 3, 4, 2, hx('#ffe08a')); R(6, 14, 4, 2, hx('#2e2c38'))
    elif name in ('car_red', 'car_dark'):
        c = hx('#983846') if name == 'car_red' else hx('#3c4c68')
        R(1, 3, 14, 11, c); R(3, 5, 10, 3, hx('#2a3448')); R(3, 10, 10, 2, sh(c, -0.25)); t.hline(3, sh(c, 0.3), 2, 14)
        R(1, 13, 3, 2, hx('#141418')); R(12, 13, 3, 2, hx('#141418')); P(2, 4, hx('#ffe08a')); P(13, 4, hx('#ffe08a'))
    elif name == 'bar_counter':
        R(0, 3, 16, 11, hx('#4a2a40')); t.hline(3, hx('#8a5a7a')); t.hline(4, hx('#6a3c5a'))
        R(3, 0, 2, 3, hx('#4a9a6a')); R(9, 1, 1, 2, hx('#c8a050')); R(12, 0, 2, 3, hx('#9a3a3a')); shadow(t, 0, 16, 14)
    elif name == 'dj_booth':
        R(1, 4, 14, 10, hx('#261e3e')); R(2, 5, 5, 4, hx('#141020')); R(9, 5, 5, 4, hx('#141020')); P(4, 7, hx('#4ca6c8')); P(11, 7, hx('#4ca6c8'))
        for x in range(2, 14, 2): P(x, 11, hx('#ff4fa8') if x % 4 else hx('#4fd8ff'))
    elif name == 'club_sofa':
        R(1, 4, 14, 10, hx('#642c50')); R(1, 4, 14, 4, hx('#7a3a64')); R(1, 7, 2, 7, hx('#4a1e3a')); R(13, 7, 2, 7, hx('#4a1e3a')); shadow(t, 1, 15, 14)
    elif name == 'staff_door':
        R(3, 1, 10, 15, hx('#2a2438')); R(4, 2, 8, 14, hx('#3a3248')); R(5, 4, 6, 2, hx('#8a3848')); P(10, 9, hx('#c0c0c8'))
    elif name in ('corkboard', 'cork_torn'):
        R(1, 2, 14, 10, hx('#6a4a30')); R(2, 3, 12, 8, hx('#a87a4a'))
        pics = [(3, 4), (8, 4), (5, 7), (10, 7)] if name == 'corkboard' else [(3, 4), (10, 7)]
        for x, y in pics: R(x, y, 3, 3, hx('#e8e0d0')); P(x + 1, y + 1, hx('#606878'))
        if name == 'corkboard':
            for i in range(6): P(5 + i, 5 + i // 2, hx('#d03040'))
        else:
            for x, y in [(8, 4), (5, 7)]: P(x, y, hx('#c8c0b0')); P(x + 2, y, hx('#c03040'))
    elif name == 'cat_bowl':
        R(5, 9, 6, 3, hx('#b85c48')); t.hline(9, hx('#d07a64'), 5, 11); R(6, 9, 4, 1, hx('#3a2a20')); shadow(t, 5, 11, 12)
    elif name == 'trash_bin':
        R(4, 4, 8, 10, hx('#585c6a')); t.hline(4, hx('#7a7e8a'), 3, 13)
        for x in range(5, 12, 2): t.vline(x, hx('#464a56'), 5, 14)
        P(6, 3, hx('#e8e0d0')); P(9, 3, hx('#e8e0d0')); shadow(t, 4, 12, 14)
    elif name == 'photo_tray':
        R(1, 4, 14, 9, hx('#4a3a3e')); R(2, 5, 5, 6, hx('#1a0c10')); R(9, 5, 5, 6, hx('#1a0c10')); R(3, 6, 3, 3, hx('#d8d0c8')); shadow(t, 1, 15, 13)
    elif name == 'archive_file':
        R(1, 0, 14, 15, hx('#4a3c30'))
        for sy in (1, 6, 11):
            for x in range(2, 14, 2): R(x, sy, 2, 4, hx('#c8b48c') if x % 4 else hx('#a89470'))
            t.hline(sy + 4, hx('#2e241c'), 1, 15)
        shadow(t, 1, 15, 15)
    elif name in ('iron_bars', 'iron_cage'):
        for x in range(1, 16, 3): t.vline(x, hx('#6a6e80')); t.vline(x + 1, hx('#3a3c48'))
        t.hline(1, hx('#6a6e80')); t.hline(14, hx('#6a6e80'))
    elif name == 'trapdoor':
        R(2, 2, 12, 12, hx('#4a3424')); R(3, 3, 10, 10, hx('#5e4430'))
        for y in (5, 8, 11): t.hline(y, hx('#3a2818'), 3, 13)
        R(7, 7, 2, 2, hx('#8a8a92'))
    elif name == 'fox_mosaic':
        R(3, 2, 10, 10, hx('#c86834')); P(3, 1, hx('#c86834')); P(12, 1, hx('#c86834')); R(5, 8, 6, 3, hx('#f0e0c8')); P(6, 5, O); P(9, 5, O)
        for x in range(1, 15): P(x, 13, hx('#9e8234'))
    elif name == 'metro_car':
        R(0, 2, 16, 12, hx('#4c5c70')); t.hline(2, hx('#6a7a8e')); R(2, 4, 4, 4, hx('#1c2430')); R(9, 4, 4, 4, hx('#1c2430')); t.hline(10, hx('#8a3a3a')); shadow(t, 0, 16, 14)
    elif name == 'ritual_spiral':
        import math
        for i in range(80):
            a = i * 0.25; rr = i * 0.08; x = round(7.5 + math.cos(a) * rr); y = round(7.5 + math.sin(a) * rr); P(x, y, hx('#9a3448'))
    elif name == 'candle_lit':
        R(6, 7, 4, 7, hx('#e8e0c8')); t.vline(6, hx('#c8c0a8'), 7, 14); P(7, 5, hx('#ffd060')); P(8, 5, hx('#ffd060')); P(7, 4, hx('#fff0a0')); P(8, 6, hx('#e07a30'))
        R(5, 13, 6, 2, hx('#e8d8b8'))
    elif name == 'sign_post':
        R(7, 6, 2, 9, hx('#6a4a30')); R(2, 3, 12, 4, hx('#8a6842')); t.hline(3, hx('#a8845a'), 2, 14); P(4, 5, hx('#3a2818')); P(6, 5, hx('#3a2818')); P(9, 5, hx('#3a2818'))
    elif name == 'rock_moss':
        for y in range(5, 14):
            for x in range(2, 14):
                if ((x - 8) ** 2) / 36 + ((y - 10) ** 2) / 16 < 1: P(x, y, hx('#5e6268') if y > 8 else hx('#4a6a3a'))
        shadow(t, 3, 13, 14)
    elif name == 'bench_wood':
        R(1, 5, 14, 3, hx('#7a5438')); R(1, 9, 14, 2, hx('#6a4a30')); R(2, 11, 1, 4, hx('#2e2c38')); R(13, 11, 1, 4, hx('#2e2c38'))
    elif name == 'puddle_asph':
        for y in range(5, 12):
            for x in range(2, 14):
                if ((x - 8) ** 2) / 36 + ((y - 8) ** 2) / 9 < 1: P(x, y, hx('#2c3a5c'))
        P(6, 7, hx('#6a7aa8')); P(7, 7, hx('#6a7aa8'))

# ---------- сопоставление ----------
FLOORS = {
    'wood_floor': lambda t: planks(t, hx('#4a3528')),
    'rug_red': lambda t: (t.fill(hx('#6a2a34')), [t.px(x, y, hx('#8a3a44')) for y in range(16) for x in range(16) if (x + y) % 8 == 0 or (x - y) % 8 == 0], [t.px(x, y, hx('#c8a050')) for y in range(16) for x in range(16) if (x % 8 == 4 and y % 8 == 4)]),
    'door_mat': lambda t: (planks(t, hx('#4a3528')), t.rect(2, 3, 12, 10, hx('#7a5c44')), [t.hline(y, hx('#5a4030'), 3, 13) for y in range(4, 13, 2)]),
    'grass_dark': lambda t: grass(t, hx('#2c4630')),
    'grass_flower': lambda t: grass(t, hx('#2c4630'), hx('#d8b0e0')),
    'grass_tall': lambda t: grass(t, hx('#28402c'), tall=True),
    'dirt_path': lambda t: dirt(t, hx('#6a5640')),
    'water_1': lambda t: water(t, hx('#1e4058'), 0),
    'water_2': lambda t: water(t, hx('#1e4058'), 5),
    'wood_bridge': lambda t: (planks(t, hx('#5e4430')), t.hline(0, hx('#2e2018')), t.hline(15, hx('#2e2018'))),
    'asphalt': lambda t: asphalt(t, hx('#202028')),
    'sidewalk': lambda t: stone_tiles(t, hx('#3e3c4a'), 8),
    'zebra_h': lambda t: (asphalt(t, hx('#202028')), [t.rect(0, y, 16, 2, hx('#a8a6b0')) for y in (2, 7, 12)]),
    'club_floor': lambda t: stone_tiles(t, hx('#1e1830'), 8, hx('#2e2448')),
    'dance_1': lambda t: (t.fill(hx('#3a1c4e')), t.rect(1, 1, 14, 14, hx('#9e3878')), t.rect(3, 3, 10, 10, hx('#c04a90'))),
    'dance_2': lambda t: (t.fill(hx('#18263e')), t.rect(1, 1, 14, 14, hx('#387ea8')), t.rect(3, 3, 10, 10, hx('#4a9ac8'))),
    'parquet_mia': lambda t: herringbone(t, hx('#4a382c')),
    'linoleum': lambda t: (stone_tiles(t, hx('#3a3e48'), 8)),
    'tile_bath': lambda t: stone_tiles(t, hx('#3a4a56'), 4, hx('#2a343e')),
    'concrete_dark': lambda t: (asphalt(t, hx('#2a2a34')), t.hline(t.r.randrange(16), hx('#1e1e26'), 3, 9)),
    'darkroom_red': lambda t: stone_tiles(t, hx('#3a1a24'), 8, hx('#2a1018')),
    'cobble_low': lambda t: (t.fill(hx('#1e1e28')), [t.rect(x + (y // 4 % 2) * 2, y, 3, 3, hx('#34343e')) for y in range(0, 16, 4) for x in range(0, 16, 4)], t.noise(hx('#34343e'), 10, 0.1)),
    'chapel_floor': lambda t: planks(t, hx('#3a2c2a')),
    'metro_tile': lambda t: stone_tiles(t, hx('#2e3a46'), 8),
    'metro_edge': lambda t: (stone_tiles(t, hx('#2e3a46'), 8), t.rect(0, 11, 16, 3, hx('#c8a838')), [t.px(x, 12, hx('#1a1a1a')) for x in range(0, 16, 3)]),
    'metro_rails': lambda t: (t.fill(hx('#1a1c24')), t.noise(hx('#2a2c34'), 40, 0.2), [t.rect(0, y, 16, 2, hx('#4a3a2c')) for y in (1, 6, 11)], t.rect(3, 0, 2, 16, hx('#8a8e9c')), t.rect(11, 0, 2, 16, hx('#8a8e9c'))),
    'ritual_stone': lambda t: stone_tiles(t, hx('#241e30'), 8, hx('#16121e')),
    'solid_black': lambda t: t.fill(hx('#0a0810')),
}
WALLS_TOP = {'wall_wood_top': '#1e1724', 'club_wall_top': '#120e1e'}
WALLS_FR = {
    'wall_wood_fr': ('#5a4232', 'boards'), 'wall_mia': ('#3e3250', 'wallpaper'), 'club_wall_fr': ('#2a1e40', 'wallpaper'),
    'chapel_wall': ('#4a4248', 'plaster'), 'metro_wall': ('#2e3c48', 'metro'),
}
BRICKS = {'house_wall': ('#6a4a38', '#3e2a20'), 'bldg_brick': ('#5a3438', '#2e1a20'), 'bldg_dark': ('#2e2e3e', '#1a1a26')}
ROOFS = {'house_roof_r': '#7a3430', 'house_roof_b': '#34466a'}
UNDER = {  # подложка для предметов
    'bed_top': 'wood', 'bed_bot': 'wood', 'shelf_books': 'wall', 'chest_closed': 'wood', 'chest_open': 'wood', 'stove_warm': 'wood',
    'table_wood': 'wood', 'chair_wood': 'wood', 'mirror_wall': 'wall', 'plant_pot': 'wood', 'basket': 'wood', 'picture_wall': 'wall',
    'clock_wall': 'wall', 'window_day': 'wall', 'window_night': 'swall', 'well_stone': 'grass', 'fox_shrine': 'grass',
    'tree_trunk': 'grass', 'tree_canopy': None, 'fence_wood': 'grass', 'bush_dark': 'grass', 'garden_soil': None, 'lavender_crop': 'grass',
    'wheat_crop': 'grass', 'house_door': 'wall', 'bldg_window': 'swall', 'bldg_neon': 'dark', 'street_lamp': 'side', 'car_red': 'dark',
    'car_dark': 'dark', 'bar_counter': 'club', 'dj_booth': 'club', 'club_sofa': 'club', 'staff_door': 'swall', 'corkboard': 'mwall',
    'cork_torn': 'mwall', 'mirror_fog': 'swall', 'cat_bowl': 'lino', 'trash_bin': 'lino', 'photo_tray': 'dark', 'archive_file': 'swall',
    'iron_bars': 'dark', 'trapdoor': 'wood', 'fox_mosaic': 'metro', 'metro_car': 'metro', 'ritual_spiral': None, 'iron_cage': 'dark',
    'candle_lit': 'dark', 'sign_post': 'grass', 'rock_moss': 'grass', 'bench_wood': 'side', 'puddle_asph': None,
}

class Tile16(Tile):
    pass
def item_layer(name, idx):
    global T
    T0 = T; T = 16
    t = Tile(idx * 7919 + 13); t.im = Image.new('RGBA', (16, 16)); t.p = t.im.load()
    draw_item(t, name)
    T = T0
    im = t.im.resize((32, 32), Image.NEAREST)
    import numpy as np
    a = np.array(im); m = a[..., 3] > 0
    # блик сверху-слева на каждом цветном блоке: детали в удвоенной плотности
    hi = m & ~np.roll(m, 1, 0) | m & ~np.roll(m, 1, 1)
    a[hi, :3] = np.minimum(255, a[hi, :3].astype(int) + 22)
    lo = m & ~np.roll(m, -1, 0)
    a[lo, :3] = (a[lo, :3] * 0.7).astype('uint8')
    return Image.fromarray(a)
LO = {'door_mat', 'wood_bridge', 'zebra_h', 'dance_1', 'dance_2', 'cobble_low', 'metro_edge', 'metro_rails', 'concrete_dark'}
def lo_floor(name, idx):
    global T, S
    T0, S0 = T, S; T, S = 16, 1
    t = Tile(idx * 7919 + 13); t.im = Image.new('RGBA', (16, 16)); t.p = t.im.load()
    FLOORS[name](t)
    T, S = T0, S0
    im = t.im.resize((32, 32), Image.NEAREST); p = im.load(); r = random.Random(idx)
    for _ in range(140):  # мелкая фактура поверх увеличенного узора
        x, y = r.randrange(32), r.randrange(32); c = p[x, y]
        p[x, y] = sh(c, r.choice([0.07, -0.08]))
    return im
def make(name, idx):
    t = Tile(idx * 7919 + 13)
    if name in LO: return lo_floor(name, idx)
    if name in FLOORS: FLOORS[name](t)
    elif name in WALLS_TOP: wall_top(t, hx(WALLS_TOP[name]))
    elif name in WALLS_FR: c, k = WALLS_FR[name]; wall_front(t, hx(c), kind=k)
    elif name in BRICKS: bricks(t, hx(BRICKS[name][0]), hx(BRICKS[name][1])); t.hline(15, sh(hx(BRICKS[name][1]), -0.3))
    elif name in ROOFS:
        c = hx(ROOFS[name]); t.fill(c)
        for y in range(0, 16, 3):
            t.hline(y + 2, sh(c, -0.35))
            for x in range((y // 3 % 2) * 2, 16, 4): t.px(x, y, sh(c, 0.15)); t.px(x, y + 1, sh(c, -0.15))
    else:
        u = UNDER.get(name, 'dark')
        if name == 'ritual_spiral': FLOORS['ritual_stone'](t)
        elif name == 'garden_soil': dirt(t, hx('#3e2e24'))
        elif name == 'tree_canopy': pass
        elif name == 'puddle_asph': FLOORS['asphalt'](t)
        else: floor_under(t, u)
        t.im.alpha_composite(item_layer(name, idx))
    return t.im

if __name__ == '__main__':
    import re, sys
    src = open(sys.argv[1]).read()
    names = re.findall(r'/\*\s*(\d+) \(GID\s*\d+\)\s*(\w+)\s*\*/', src)
    sheet = Image.new('RGBA', (16 * T, 16 * T))
    for i, n in names:
        i = int(i); sheet.alpha_composite(make(n, i), ((i % 16) * T, (i // 16) * T))
    import os; os.makedirs('out/assets/px/tiles', exist_ok=True)
    sheet.save('out/assets/px/tiles/stub_16.png')
    sheet.crop((0, 0, 512, 192)).resize((1024, 384), Image.NEAREST).save('/home/claude/shots/tiles.png')
    print(len(names))
