# Дополнительные тайлы 32×32 (рисуются сразу в полной плотности): объёмные стены по материалам,
# кромки стен (16 масок), предметы декора на прозрачном фоне, ковёр 3×3.
# Пишет новые тайлы в stub_16.png начиная с id 92 и tools/px-art/tilenames.json (id → имя).
import json, math, random
from PIL import Image
import tiles as B
from tiles import Tile, hx, sh, mix

T = 32
B.T = 32; B.S = 2

def tile(seed):
    t = Tile(seed); return t

# ---------- лицевые стороны стен ----------
MAT = {
    'wood':     dict(base='#6a4a36', low='#4e3426', rail='#8a6446', kind='planks'),
    'paper':    dict(base='#4a3e5e', low='#3a2e3a', rail='#7a6a8a', kind='damask'),
    'darkroom': dict(base='#4a1e26', low='#2e1218', rail='#6a2a34', kind='plaster'),
    'brick':    dict(base='#6a3a32', low='#4a2620', rail='#7a4a3a', kind='brick'),
    'police':   dict(base='#b8ae94', low='#4e6a5a', rail='#2e3e36', kind='twotone'),
    'plaster':  dict(base='#6e6460', low='#4e4644', rail='#8a8078', kind='plaster'),
    'metro':    dict(base='#3a5a62', low='#2a3e46', rail='#c8a838', kind='metro'),
    'stone':    dict(base='#2e2638', low='#1e1828', rail='#5a2a3a', kind='stone'),
    'club':     dict(base='#2a1e40', low='#1a1228', rail='#ff4fa8', kind='club'),
}

def face(mat, part):
    """part: 'up' — верхняя половина стены (карниз), 'low' — нижняя (панель, плинтус)."""
    M = MAT[mat]; t = tile(hash((mat, part)) & 0xffff)
    base, low, rail = hx(M['base']), hx(M['low']), hx(M['rail'])
    k = M['kind']
    t.fill(base)
    if k == 'planks':
        for x in range(0, T, 8): t.vline(x, sh(base, -0.3)); t.vline(x + 1, sh(base, 0.1))
        t.noise(base, 60, 0.07)
    elif k == 'damask':
        for y in range(4, T, 10):
            for x in range((y // 10 % 2) * 5 + 2, T, 10):
                for dx, dy in ((0, -2), (-1, -1), (1, -1), (-2, 0), (2, 0), (-1, 1), (1, 1), (0, 2), (0, 0)): t.px(x + dx, y + dy, sh(base, 0.16))
        t.noise(base, 30, 0.05)
    elif k == 'plaster':
        t.noise(base, 200, 0.07)
        r = t.r
        for _ in range(2):
            x, y = r.randrange(T - 10), r.randrange(4, T - 8); t.rect(x, y, 7, 4, sh(base, -0.14)); t.hline(y, sh(base, -0.28), x, x + 7)
        if r.random() < 0.6:  # трещина
            x, y = r.randrange(4, T - 4), r.randrange(2, 12)
            for i in range(10): t.px(x + (i % 3) - 1, y + i, sh(base, -0.4))
    elif k == 'brick':
        B.bricks(t, base, sh(base, -0.45))
    elif k == 'twotone':
        t.noise(base, 60, 0.05)
    elif k == 'metro':
        for y in range(T):
            for x in range(T):
                c = base if (x // 8 + y // 4) % 2 else sh(base, 0.06)
                if x % 8 == 0 or y % 4 == 0: c = sh(base, -0.3)
                if x % 8 == 1 and y % 4 == 1: c = sh(base, 0.35)
                t.px(x, y, c)
    elif k == 'stone':
        for y in range(0, T, 8):
            off = (y // 8 % 2) * 6
            for x in range(-off, T, 12):
                t.rect(x + 1, y + 1, 10, 6, sh(base, t.r.choice([0.04, -0.04, 0.1])))
                t.hline(y + 1, sh(base, 0.18), x + 1, x + 11)
        t.noise(base, 40, 0.06)
    elif k == 'club':
        for x in range(0, T, 4): t.vline(x, sh(base, -0.15))
        t.noise(base, 30, 0.08)
    if part == 'up':
        t.rect(0, 0, T, 3, sh(rail if k != 'club' else base, 0.15)); t.hline(3, sh(base, -0.45)); t.hline(0, sh(base, 0.35))
        if k == 'club': t.hline(5, rail); t.hline(6, sh(rail, -0.4))
    else:
        if k in ('planks', 'damask', 'twotone'):
            t.rect(0, 12, T, T - 12, low); t.hline(11, rail); t.hline(12, sh(rail, -0.3))
            if k != 'twotone':
                for x in range(4, T, 16): t.rect(x, 16, 9, 9, sh(low, 0.08)); t.hline(16, sh(low, 0.2), x, x + 9); t.vline(x, sh(low, 0.15), 16, 25)
            else:
                t.noise(low, 50, 0.06)
        elif k == 'metro':
            t.rect(0, 10, T, 3, rail); t.hline(10, sh(rail, 0.3))
        t.rect(0, T - 4, T, 3, sh(low, -0.35)); t.hline(T - 4, sh(low, 0.15)); t.hline(T - 1, hx('#0c0a12'))
    return t.im

# ---------- кромки стен сверху (маска открытых сторон: N1 E2 S4 W8) ----------
def top(mask):
    t = tile(1000 + mask); base = hx('#1e1828'); t.fill(base)
    for y in range(T):
        for x in range(T):
            if (x + y * 2) % 9 == 0: t.px(x, y, sh(base, 0.05))
    rim, ol = hx('#55486a'), hx('#0a0810')
    if mask & 1: t.rect(0, 0, T, 2, rim); t.hline(0, ol)
    if mask & 4: t.rect(0, T - 3, T, 2, rim); t.hline(T - 1, ol)
    if mask & 8: t.rect(0, 0, 2, T, rim); t.vline(0, ol)
    if mask & 2: t.rect(T - 3, 0, 2, T, rim); t.vline(T - 1, ol)
    return t.im

# ---------- предметы (прозрачный фон, 32×32) ----------
O = hx('#16101c')
def outline(im):
    import numpy as np
    a = np.array(im); m = a[..., 3] > 0
    p = np.pad(m, 1); nb = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    a[nb & ~m] = (22, 16, 28, 255)
    return Image.fromarray(a)

def ell(t, cx, cy, rx, ry, c):
    for y in range(int(cy - ry), int(cy + ry) + 1):
        for x in range(int(cx - rx), int(cx + rx) + 1):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1: t.px(x, y, c)

def shadow(t, cx, cy, rx):
    for y in range(cy - 2, cy + 2):
        for x in range(cx - rx, cx + rx):
            if ((x - cx) / rx) ** 2 + ((y - cy) / 2.2) ** 2 <= 1 and not t.p[x, y][3]: t.px(x, y, (10, 6, 16, 110))

def eustoma_bunch(t, cx, top_y, n=5):
    cols = [('#7a4aa8', '#b088d8'), ('#ece6f4', '#ffffff'), ('#d06a9a', '#f4a8cc')]
    r = random.Random(cx * 7 + top_y)
    for i in range(n):
        x = cx - 6 + i * 3 + r.randrange(-1, 2); y = top_y + r.randrange(0, 5)
        for yy in range(y + 3, top_y + 11): t.px(x + 1, yy, hx('#3e6a3a'))
        c, hi = cols[r.randrange(3)]
        t.rect(x, y, 3, 3, hx(c)); t.px(x + 1, y, hx(hi)); t.px(x, y + 1, hx(hi))
    t.px(cx - 4, top_y + 8, hx('#5a8a4a')); t.px(cx + 4, top_y + 7, hx('#5a8a4a'))

def item(name):
    t = tile(hash(name) & 0xffff); t.im = Image.new('RGBA', (T, T)); t.p = t.im.load(); R = t.rect; P = t.px
    if name == 'vase_eustoma':
        eustoma_bunch(t, 16, 4)
        ell(t, 16, 22, 6, 7, hx('#4a7aa8')); R(13, 14, 7, 3, hx('#4a7aa8')); ell(t, 14, 20, 2, 3, hx('#7aa8d0')); t.hline(26, hx('#2e4e78'), 12, 21)
        shadow(t, 16, 29, 7)
    elif name == 'vase_tall':
        for y in range(6, 28):
            w = int(4 + 3 * math.sin((y - 6) / 22 * math.pi))
            t.hline(y, hx('#c87a4a'), 16 - w, 16 + w); P(16 - w + 1, y, hx('#e8a070'))
        t.hline(14, hx('#6a3a28'), 10, 22); t.hline(15, hx('#e8d0a0'), 10, 22); R(13, 4, 6, 2, hx('#a85a34'))
        shadow(t, 16, 29, 7)
    elif name == 'plant_big':
        R(11, 22, 10, 7, hx('#8a5034')); t.hline(22, hx('#a86848'), 11, 21)
        for a, l in [(-2.4, 11), (-1.9, 12), (-1.3, 13), (-0.8, 12), (-0.3, 11), (-2.9, 9), (-0.05, 9)]:
            for i in range(l):
                x = round(16 + math.cos(a) * i * 1.2); y = round(22 + math.sin(a) * i * 1.3)
                for dx in (-1, 0, 1): P(x + dx, y, hx('#3e7a46') if i % 3 else hx('#5aa060'))
            P(x, y, hx('#7ac078'))
        shadow(t, 16, 29, 7)
    elif name == 'floor_lamp':
        t.vline(16, hx('#3a3442'), 10, 28); t.vline(17, hx('#5a5462'), 10, 28); R(12, 27, 10, 2, hx('#3a3442'))
        for y in range(2, 11): t.hline(y, hx('#e8c070'), 16 - (y // 2) - 2, 18 + (y // 2) + 1)
        t.hline(10, hx('#c89a50'), 10, 25); R(14, 9, 5, 2, hx('#fff0b0'))
        shadow(t, 17, 29, 6)
    elif name == 'books_stack':
        cols = ['#a04040', '#406a9a', '#d8b060', '#4a8a5a', '#8a5aa0']
        y = 26
        for i, c in enumerate(cols):
            w = 16 - i % 3 * 2; x = 8 + (i * 3) % 5; R(x, y - 3, w, 3, hx(c)); t.hline(y - 3, sh(hx(c), 0.3), x, x + w); t.vline(x + w - 2, hx('#e8e0d0'), y - 3, y); y -= 3
        shadow(t, 16, 28, 9)
    elif name == 'crate':
        R(5, 10, 22, 18, hx('#8a6440')); R(5, 10, 22, 3, hx('#a87c50'))
        for y in (16, 22): t.hline(y, hx('#5e4228'), 5, 27)
        for i in range(18): P(6 + i, 11 + i * 17 // 18, hx('#5e4228'))
        shadow(t, 16, 29, 11)
    elif name == 'boxes':
        R(3, 14, 16, 14, hx('#b08a5a')); t.hline(14, hx('#c8a070'), 3, 19); t.vline(11, hx('#8a6a40'), 14, 28); R(9, 19, 5, 3, hx('#e8e0d0'))
        R(15, 6, 13, 11, hx('#a07a4a')); t.hline(6, hx('#c09060'), 15, 28); t.vline(21, hx('#7a5a34'), 6, 17)
        shadow(t, 15, 29, 12)
    elif name == 'armchair':
        R(4, 8, 24, 10, hx('#7a3a44')); t.hline(8, hx('#9a4a56'), 4, 28)
        R(4, 16, 24, 9, hx('#8a4450')); R(2, 12, 5, 14, hx('#6a3038')); R(25, 12, 5, 14, hx('#6a3038'))
        t.hline(12, hx('#8a4450'), 2, 7); t.hline(12, hx('#8a4450'), 25, 30); R(10, 17, 12, 2, hx('#a05866'))
        R(5, 25, 2, 3, hx('#3a2418')); R(25, 25, 2, 3, hx('#3a2418')); shadow(t, 16, 29, 13)
    elif name == 'coat_rack':
        t.vline(16, hx('#5a3e2a'), 4, 28); t.vline(15, hx('#7a5a3e'), 4, 28); R(11, 27, 10, 2, hx('#4a3222'))
        R(9, 6, 8, 12, hx('#4a5a7a')); t.hline(6, hx('#6a7a9a'), 9, 17); R(17, 5, 6, 9, hx('#8a3a3a')); P(13, 4, hx('#c8a050'))
        shadow(t, 16, 29, 6)
    elif name == 'tv_old':
        R(4, 10, 24, 17, hx('#5a4a3e')); R(7, 13, 15, 11, hx('#1a2a3a')); R(8, 14, 5, 3, hx('#4a6a8a'))
        R(23, 14, 3, 3, hx('#c8a050')); R(23, 19, 3, 3, hx('#8a8a8a')); t.hline(10, hx('#7a6a5a'), 4, 28)
        t.vline(12, hx('#2a2a2a'), 4, 10); t.vline(20, hx('#2a2a2a'), 5, 10); shadow(t, 16, 29, 12)
    elif name == 'radiator':
        R(3, 14, 26, 13, hx('#c8c4c0'))
        for x in range(5, 28, 4): t.vline(x, hx('#8a8680'), 15, 26); t.vline(x + 1, hx('#e8e4e0'), 15, 26)
        t.hline(14, hx('#e8e4e0'), 3, 29); shadow(t, 16, 29, 12)
    elif name == 'fridge':
        R(6, 1, 20, 28, hx('#d8d4cc')); t.vline(6, hx('#f0ece4'), 1, 29); t.hline(11, hx('#8a8680'), 6, 26)
        R(22, 4, 2, 5, hx('#8a8680')); R(22, 14, 2, 7, hx('#8a8680'))
        for x, y, c in [(10, 15, '#d04040'), (14, 18, '#40a060'), (11, 4, '#e8c040'), (16, 6, '#4070c0')]: R(x, y, 3, 3, hx(c))
        R(9, 20, 7, 6, hx('#f8f4ea')); shadow(t, 16, 30, 11)
    elif name == 'umbrella':
        R(10, 14, 12, 14, hx('#3a4a5a')); t.hline(14, hx('#5a6a7a'), 10, 22)
        t.vline(13, hx('#a83a3a'), 4, 14); t.vline(18, hx('#2a2a2a'), 6, 14); ell(t, 13, 4, 2, 2, hx('#a83a3a'))
        shadow(t, 16, 29, 7)
    elif name == 'candle_stand':
        t.vline(16, hx('#c8a050'), 10, 28); R(11, 27, 11, 2, hx('#a88040')); t.hline(12, hx('#c8a050'), 9, 24)
        for x in (9, 16, 23):
            R(x - 1, 6, 3, 6, hx('#f0e8d0')); P(x, 4, hx('#ffd060')); P(x, 3, hx('#fff0a0'))
        shadow(t, 16, 29, 6)
    elif name == 'sink_k':
        R(2, 10, 28, 18, hx('#7a5a40')); R(2, 8, 28, 5, hx('#a8b0b8')); R(8, 9, 14, 3, hx('#5a6470'))
        t.vline(14, hx('#c8ccd0'), 3, 9); t.hline(3, hx('#c8ccd0'), 14, 19)
        for i, c in enumerate(['#e8e0d0', '#c8d8e8', '#e8e0d0']): R(20 + i * 2, 4 - i, 4, 5, hx(c))
        t.vline(16, hx('#5a4030'), 14, 28); shadow(t, 16, 29, 14)
    elif name == 'boxes_files':
        for i, (x, y) in enumerate([(4, 16), (16, 16), (10, 6)]):
            R(x, y, 12, 11, hx('#c8b48c')); t.hline(y, hx('#e0d0a8'), x, x + 12); R(x + 3, y + 4, 6, 3, hx('#f8f4ea'))
        shadow(t, 16, 29, 12)
    # --- на стену (без тени) ---
    elif name == 'painting_land':
        R(3, 6, 26, 18, hx('#9a7a3c')); R(5, 8, 22, 14, hx('#6a9ac8')); R(5, 16, 22, 6, hx('#4a7a46'))
        ell(t, 22, 11, 2, 2, hx('#f8e8a0')); R(9, 13, 6, 3, hx('#3a5a36')); t.hline(6, hx('#c8a050'), 3, 29)
    elif name == 'painting_portrait':
        R(8, 3, 16, 22, hx('#5a3a2a')); R(10, 5, 12, 18, hx('#2a2a38')); ell(t, 16, 12, 3, 4, hx('#e0c0a0'))
        R(12, 17, 8, 6, hx('#6a2a34')); R(13, 7, 6, 3, hx('#4a2a1a')); t.hline(3, hx('#8a6040'), 8, 24)
    elif name == 'poster_neon':
        R(6, 4, 20, 24, hx('#1a1028')); R(8, 6, 16, 6, hx('#ff4fa8')); R(9, 7, 14, 4, hx('#ff8ac8'))
        for x in range(9, 23, 3): R(x, 15, 2, 8, hx('#4fd8ff'))
        P(6, 4, hx('#c8c8d0')); P(25, 4, hx('#c8c8d0'))
    elif name == 'poster_missing':
        R(7, 3, 18, 25, hx('#ece6d6')); R(9, 5, 14, 3, hx('#202020')); R(11, 10, 10, 9, hx('#8a8a8a')); ell(t, 16, 13, 3, 3, hx('#c8c0b8'))
        for y in (21, 23, 25): t.hline(y, hx('#6a6a6a'), 9, 23)
        P(16, 3, hx('#c03030'))
    elif name == 'wall_shelf':
        R(2, 18, 28, 3, hx('#7a5438')); t.hline(18, hx('#9a7450'), 2, 30); P(5, 21, hx('#4a3222')); P(26, 21, hx('#4a3222'))
        for x, w, h, c in [(4, 4, 7, '#c86a3a'), (9, 5, 9, '#6aa0c8'), (15, 4, 6, '#e8d070'), (20, 6, 8, '#8ac080'), (27, 2, 5, '#c8c8d0')]:
            R(x, 18 - h, w, h, hx(c)); t.hline(18 - h, sh(hx(c), 0.3), x, x + w)
    elif name == 'clock_round':
        ell(t, 16, 14, 9, 9, hx('#6a4a30')); ell(t, 16, 14, 7, 7, hx('#f0e8d8'))
        t.vline(16, hx('#1a1a1a'), 9, 14); t.hline(14, hx('#1a1a1a'), 16, 20)
        for a in range(12): P(round(16 + math.cos(a * 0.524) * 6), round(14 + math.sin(a * 0.524) * 6), hx('#6a5a4a'))
    elif name == 'notice_board':
        R(3, 5, 26, 20, hx('#5a4a3a')); R(5, 7, 22, 16, hx('#3a6a4a'))
        for x, y, c in [(7, 9, '#f0ead8'), (15, 8, '#f0e080'), (8, 16, '#f0ead8'), (18, 15, '#e8c8d8')]: R(x, y, 6, 6, hx(c)); P(x + 2, y, hx('#c03030'))
    elif name == 'mirror_round':
        ell(t, 16, 14, 8, 10, hx('#c8a050')); ell(t, 16, 14, 6, 8, hx('#8ab0c8')); P(13, 9, hx('#e8f4ff')); P(14, 10, hx('#e8f4ff'))
    elif name == 'icon_small':
        R(10, 6, 12, 15, hx('#c8a050')); R(12, 8, 8, 11, hx('#5a3a2a')); ell(t, 16, 12, 2, 2, hx('#e8c8a0')); P(16, 4, hx('#ffd060'))
    elif name == 'garland':
        for x in range(0, 32):
            y = 6 + round(3 * math.sin(x / 32 * math.pi)); P(x, y, hx('#3a3a3a'))
            if x % 5 == 2: R(x - 1, y + 1, 3, 3, hx(['#ff4fa8', '#4fd8ff', '#ffd84f'][x // 5 % 3]))
    elif name == 'pipes':
        for y, c in ((6, '#6a7078'), (12, '#5a6068')):
            R(0, y, 32, 4, hx(c)); t.hline(y, sh(hx(c), 0.3)); R(10, y - 1, 3, 6, hx('#4a5058'))
    t.im = outline(t.im) if name not in ('garland', 'pipes') else t.im
    return t.im

WALL_ITEMS = ['painting_land', 'painting_portrait', 'poster_neon', 'poster_missing', 'wall_shelf', 'clock_round', 'notice_board', 'mirror_round', 'icon_small', 'garland', 'pipes']
FLOOR_ITEMS = ['vase_eustoma', 'vase_tall', 'plant_big', 'floor_lamp', 'books_stack', 'crate', 'boxes', 'armchair', 'coat_rack', 'tv_old', 'radiator', 'fridge', 'umbrella', 'candle_stand', 'sink_k', 'boxes_files']

# ---------- ковёр 3×3 ----------
def rug(part):
    t = tile(77 + hash(part) % 100); base = hx('#7a2e3a'); t.fill(base)
    for y in range(T):
        for x in range(T):
            if (x + y) % 8 == 0 or (x - y) % 8 == 0: t.px(x, y, hx('#94404c'))
            if x % 16 == 8 and y % 16 == 8:
                for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): t.px(x + dx, y + dy, hx('#d8a850'))
    b1, b2 = hx('#d8a850'), hx('#4a1a24')
    def edge(side):
        if side == 'n': t.rect(0, 0, T, 5, b2); t.hline(2, b1)
        if side == 's': t.rect(0, T - 5, T, 5, b2); t.hline(T - 3, b1)
        if side == 'w': t.rect(0, 0, 5, T, b2); t.vline(2, b1)
        if side == 'e': t.rect(T - 5, 0, 5, T, b2); t.vline(T - 3, b1)
    for s in part: edge(s)
    t.im = t.im.copy(); p = t.im.load()
    for s in part:  # бахрома
        if s in 'ns':
            y = 0 if s == 'n' else T - 1
            for x in range(0, T, 2): p[x, y] = (232, 210, 160, 255)
    return t.im
RUG = {'rug_nw': 'nw', 'rug_n': 'n', 'rug_ne': 'ne', 'rug_w': 'w', 'rug_c': '', 'rug_e': 'e', 'rug_sw': 'sw', 'rug_s': 's', 'rug_se': 'se'}

if __name__ == '__main__':
    import re, sys, numpy as np
    src = open(sys.argv[1]).read()
    base_names = {int(i): n for i, n in re.findall(r'/\*\s*(\d+) \(GID\s*\d+\)\s*(\w+)\s*\*/', src)}
    sheet = Image.open('out/assets/px/tiles/stub_16.png').convert('RGBA')
    # старые предметы декора — на прозрачный фон (перерисовываем только слой предмета)
    KEEP_BG = {'window_day', 'window_night', 'corkboard', 'cork_torn', 'mirror_fog', 'fox_mosaic', 'staff_door', 'house_door', 'trapdoor', 'ritual_spiral', 'puddle_asph', 'garden_soil', 'tree_canopy', 'mirror_wall', 'picture_wall', 'clock_wall'}
    for i, n in base_names.items():
        if n in B.UNDER and n not in KEEP_BG:
            im = B.item_layer(n, i)
            if n in ('bed_top', 'bed_bot', 'table_wood', 'kitchen_table'):  # мебель во всю клетку — оставляем как есть
                pass
            sheet.paste(Image.new('RGBA', (T, T)), ((i % 16) * T, (i // 16) * T))
            sheet.alpha_composite(outline(im), ((i % 16) * T, (i // 16) * T))
    names = dict(base_names)
    nid = max(base_names) + 1
    def put(n, im):
        global nid
        names[nid] = n; sheet.paste(Image.new('RGBA', (T, T)), ((nid % 16) * T, (nid // 16) * T)); sheet.alpha_composite(im, ((nid % 16) * T, (nid // 16) * T)); nid += 1
    for m in MAT:
        put(f'face_{m}_up', face(m, 'up')); put(f'face_{m}_low', face(m, 'low'))
    for mask in range(16): put(f'wtop_{mask}', top(mask))
    for n in WALL_ITEMS + FLOOR_ITEMS: put(n, item(n))
    for n, p in RUG.items(): put(n, rug(p))
    sheet.save('out/assets/px/tiles/stub_16.png')
    json.dump({str(k): v for k, v in names.items()}, open('out/tilenames.json', 'w'), ensure_ascii=False, indent=0)
    print('тайлов:', len(names), 'последний id', nid - 1)
    prev = Image.new('RGBA', (16 * T, 4 * T), (40, 44, 40, 255))
    prev.alpha_composite(sheet.crop((0, 5 * T, 16 * T, 9 * T)))
    prev.resize((prev.width * 2, prev.height * 2), Image.NEAREST).save('/home/claude/shots/tiles_new.png')
