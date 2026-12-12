# Растительность для деревни: большие деревья, кусты, травяные кустики (пиксель-арт ×2).
# Запуск: python3 tools/px-art/flora.py <папка вывода>  → flora.png + flora.json
import json, math, os, random, sys
import numpy as np
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/px/props'
os.makedirs(OUT, exist_ok=True)

def hexc(s): s = s.lstrip('#'); return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)

def noise2(w, h, seed, scale):
    """Гладкий шум: случайная сетка + билинейная интерполяция."""
    r = np.random.RandomState(seed)
    gw, gh = w // scale + 2, h // scale + 2
    g = r.rand(gh, gw)
    ys, xs = np.mgrid[0:h, 0:w] / scale
    x0, y0 = xs.astype(int), ys.astype(int)
    fx, fy = xs - x0, ys - y0
    a = g[y0, x0] * (1 - fx) + g[y0, x0 + 1] * fx
    b = g[y0 + 1, x0] * (1 - fx) + g[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy

def outline(a, col):
    m = a[..., 3] > 0
    p = np.pad(m, 1)
    nb = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    a[nb & ~m] = col

def foliage(a, lobes, pal, seed, light=(-0.55, -0.83), speck=None):
    """lobes: (cx, cy, r) в порядке сзади→вперёд. pal: от тёмного к светлому (5 цветов)."""
    H, W = a.shape[:2]
    rnd = random.Random(seed)
    n1 = noise2(W, H, seed, 3); n2 = noise2(W, H, seed + 7, 6)
    ys, xs = np.mgrid[0:H, 0:W]
    owner = np.full((H, W), -1)
    for i, (cx, cy, r) in enumerate(lobes):
        # неровный край: радиус чуть «дышит» от шума
        d = np.hypot(xs - cx, (ys - cy) * 1.08)
        rr = r * (0.9 + 0.22 * n2)
        owner[d <= rr] = i
    out = a.copy()
    for i, (cx, cy, r) in enumerate(lobes):
        m = owner == i
        if not m.any(): continue
        dx, dy = (xs - cx) / r, (ys - cy) / r
        v = -(dx * light[0] + dy * light[1])          # к свету → больше
        v = v * 0.55 + 0.6 - np.hypot(dx, dy) * 0.18 + (n1 - 0.5) * 0.55
        # тень снизу от лепестков, перекрывающих этот (лежащих впереди)
        lvl = np.clip(np.floor(v * 4.2), 0, 4).astype(int)
        # край лепестка, граничащий с другим лепестком сзади — тёмная кромка
        p = np.pad(owner, 1, constant_values=-1)
        edge = m & ((p[2:, 1:-1] != i) & (p[2:, 1:-1] != -1) | (p[1:-1, 2:] != i) & (p[1:-1, 2:] != -1))
        lvl = np.where(edge & (lvl > 0), np.minimum(lvl, 1), lvl)
        for k in range(5):
            out[m & (lvl == k)] = pal[k]
    # блики-листочки и тёмные дырочки
    fm = owner >= 0
    for _ in range(int(fm.sum() * 0.05)):
        y, x = rnd.randrange(H), rnd.randrange(W)
        if not fm[y, x]: continue
        c = tuple(out[y, x])
        k = next((j for j, p in enumerate(pal) if tuple(p) == c), None)
        if k is None: continue
        if k >= 2 and rnd.random() < 0.65:
            out[y, x] = pal[min(4, k + 1)]
            if x + 1 < W and fm[y, x + 1]: out[y, x + 1] = pal[min(4, k + 1)]
        elif k <= 2:
            out[y, x] = pal[max(0, k - 1)]
    if speck:
        for _ in range(int(fm.sum() * 0.012)):
            y, x = rnd.randrange(H), rnd.randrange(W)
            if fm[y, x] and tuple(out[y, x]) in (tuple(pal[3]), tuple(pal[4]), tuple(pal[2])):
                out[y, x] = rnd.choice(speck)
    a[:] = out
    return fm

def trunk(a, cx, base, top, w0, w1, pal, seed, birch=False):
    """Ствол с корнями: pal = (outline, тень, база, свет[, пятна])."""
    rnd = random.Random(seed)
    H, W = a.shape[:2]
    for y in range(top, base + 1):
        t = (y - top) / max(1, base - top)
        w = w1 + (w0 - w1) * t ** 2.2
        if y > base - 4: w += (y - (base - 4)) * 1.6          # корни расходятся
        x0, x1 = int(round(cx - w / 2)), int(round(cx + w / 2))
        for x in range(x0, x1):
            u = (x - x0) / max(1, x1 - x0)
            c = pal[3] if u < 0.28 else pal[2] if u < 0.72 else pal[1]
            a[y, x] = c
    # кора / пятна берёзы
    for _ in range((base - top) * (2 if birch else 1)):
        y = rnd.randrange(top, base - 1); x = int(cx + rnd.uniform(-w0 / 2 + 1, w0 / 2 - 1))
        if a[y, x, 3]:
            if birch: a[y, x:x + rnd.choice((2, 3))] = pal[4] if a[y, x:x + 3, 3].all() else a[y, x]
            else: a[y:y + 2, x] = pal[1] if rnd.random() < 0.7 else pal[3]

def trunk_shade(a, cx, base):
    """Тень от кроны на верхушке ствола: 5 строк под листвой темнее."""
    H, W = a.shape[:2]
    col = a[:, cx]
    # нижняя строка листвы над стволом: первая сверху строка, где цвет — кора
    for y in range(base, 0, -1):
        if a[y, cx, 3] == 0 or not (a[y, cx, 0] > a[y, cx, 1]): break
    top = y + 1
    for yy in range(top, min(base, top + 5)):
        for x in range(W):
            if a[yy, x, 3] and a[yy, x, 0] >= a[yy, x, 1]:
                a[yy, x, :3] = (a[yy, x, :3] * (0.55 + 0.08 * (yy - top))).astype(np.uint8)

def place_ok(a):
    a[a[..., 3] == 0] = 0
    return a

# ---------- палитры ----------
OAK = [hexc(c) for c in ('#1d3322', '#2a4a2c', '#3a6336', '#527d42', '#74a055')]
OAK2 = [hexc(c) for c in ('#1b2e25', '#264535', '#335e40', '#4a7a4c', '#6b9a5a')]
BIRCH = [hexc(c) for c in ('#2a4026', '#3d5c2c', '#56793a', '#76984a', '#a2bd66')]
BARK = [hexc(c) for c in ('#1c120f', '#3b2820', '#58402c', '#7a5b3c')]
BIRCHB = [hexc(c) for c in ('#1c1a1f', '#8a8a86', '#c9c6bb', '#eeeae0', '#2a2526')]
LINE = hexc('#111a14')
FLOWERS = [hexc('#f2d9e6'), hexc('#ffe9a8'), hexc('#ffffff')]

TW, TH = 96, 144          # кадр дерева ×2 (мир 48×72), основание ствола в (48, 140)

def tree_oak(seed, pal):
    a = np.zeros((TH, TW, 4), np.uint8)
    trunk(a, 48, 140, 84, 16, 10, BARK, seed)
    # ветки в крону
    r = random.Random(seed)
    lobes = []
    # задний ряд → передний; купол
    for (cx, cy, rr) in [(48, 30, 26), (26, 46, 18), (70, 46, 18), (36, 26, 16), (62, 24, 16),
                         (20, 66, 15), (76, 66, 15), (48, 52, 22), (32, 72, 16), (64, 72, 16), (48, 80, 15)]:
        lobes.append((cx + r.randint(-2, 2), cy + 14 + r.randint(-2, 2), rr + r.randint(-1, 1)))
    foliage(a, lobes, pal, seed)
    trunk_shade(a, 48, 140)
    outline(a, LINE)
    return a

def tree_tall(seed):
    a = np.zeros((TH, TW, 4), np.uint8)
    r = random.Random(seed)
    lobes = []
    for (cx, cy, rr) in [(48, 18, 15), (38, 30, 16), (58, 30, 16), (48, 40, 19), (30, 50, 15), (66, 50, 15),
                         (48, 60, 19), (34, 72, 15), (62, 72, 15), (48, 84, 15)]:
        lobes.append((cx + r.randint(-2, 2), cy + 12 + r.randint(-1, 1), rr))
    trunk(a, 48, 140, 84, 14, 9, BARK, seed)
    foliage(a, lobes, OAK2, seed)
    trunk_shade(a, 48, 140)
    outline(a, LINE)
    return a

def tree_birch(seed):
    a = np.zeros((TH, TW, 4), np.uint8)
    r = random.Random(seed)
    lobes = []
    for (cx, cy, rr) in [(46, 22, 16), (32, 36, 14), (62, 34, 15), (44, 44, 18), (26, 56, 12), (68, 54, 13),
                         (40, 66, 15), (58, 68, 14), (48, 80, 12)]:
        lobes.append((cx + r.randint(-2, 2), cy + 10 + r.randint(-1, 1), rr))
    trunk(a, 47, 140, 70, 11, 7, BIRCHB, seed, birch=True)
    foliage(a, lobes, BIRCH, seed, speck=None)
    trunk_shade(a, 47, 140)
    # мелкие веточки
    for (x, y, dx) in [(44, 102, -1), (50, 98, 1)]:
        for i in range(6): a[y - i, x + dx * i] = BIRCHB[0]
    outline(a, LINE)
    return a

def bush(seed, flowers=False):
    a = np.zeros((40, 52, 4), np.uint8)
    r = random.Random(seed)
    lobes = [(26, 16, 12), (14, 22, 10), (38, 22, 10), (20, 26, 10), (33, 27, 10), (26, 29, 9)]
    lobes = [(x + r.randint(-1, 1), y + r.randint(-1, 1), rr) for x, y, rr in lobes]
    foliage(a, lobes, OAK, seed, speck=FLOWERS[:2] if flowers else None)
    outline(a, LINE)
    return a

def tuft(kind, seed):
    """Кустики травы и цветы на траве: кадр 32×32 (мир 16×16), по низу."""
    a = np.zeros((32, 32, 4), np.uint8)
    r = random.Random(seed)
    G = [hexc(c) for c in ('#1e3624', '#2f5232', '#477340', '#6a9a52')]
    if kind in ('grass', 'flowers'):
        for _ in range(9):
            x = r.randint(9, 22); h = r.randint(6, 13); lean = r.choice((-1, 0, 0, 1))
            for i in range(h):
                xx = x + int(lean * i / 4); yy = 27 - i
                a[yy, xx] = G[3] if i > h - 3 else G[2] if i > h // 2 else G[1]
        if kind == 'flowers':
            col = r.choice([hexc('#f0e6ff'), hexc('#ffd86b'), hexc('#e88aa8'), hexc('#9db8ff')])
            for _ in range(3):
                x, y = r.randint(9, 22), r.randint(14, 20)
                a[y, x] = col; a[y - 1, x] = col; a[y, x + 1] = col; a[y + 1, x] = col; a[y, x - 1] = col
                a[y, x] = hexc('#f6c84c')
    elif kind == 'clover':
        for _ in range(5):
            cx, cy = r.randint(10, 21), r.randint(18, 25)
            for dx, dy in ((0, -1), (-1, 0), (1, 0), (0, 0)):
                a[cy + dy, cx + dx] = G[2]
            a[cy - 1, cx] = G[3]
    elif kind == 'fern':
        for s in (-1, 1):
            for i in range(10):
                x = 16 + s * (i // 2 + i // 4); y = 27 - i
                a[y, x] = G[2 if i < 6 else 3]
                if i % 2 == 0 and i > 1: a[y, x + s] = G[1]
    m = a[..., 3] > 0
    if m.any():
        p = np.pad(m, 1); nb = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        a[nb & ~m] = (*hexc('#14241a')[:3], 200)
    return a


# ---------- статуя лисицы-хранительницы ----------
ST = [hexc(c) for c in ('#2a2832', '#4a4856', '#6a6876', '#8e8c98', '#b6b4bc', '#d6d4da')]
MOSS = [hexc('#3e6234'), hexc('#5a8444')]

def statue():
    W_, H_ = 48, 80
    a = np.zeros((H_, W_, 4), np.uint8)
    def R(x, y, w, h, c): a[max(0, y):y + h, max(0, x):x + w] = c
    # постамент: два уступа
    R(6, 62, 36, 14, ST[2]); R(6, 62, 36, 2, ST[4]); R(6, 74, 36, 2, ST[1]); R(36, 64, 6, 10, ST[1])
    for x in range(8, 40, 9): R(x, 66, 1, 8, ST[1])
    R(10, 54, 28, 9, ST[3]); R(10, 54, 28, 2, ST[5]); R(32, 56, 6, 7, ST[2])
    # хвост, обвивающий лапы
    for i in range(16):
        t = i / 15; x = int(34 - 22 * t); y = int(52 - 4 * math.sin(t * 3.1)); r = 4 - int(2 * t)
        for yy in range(-r, r + 1):
            for xx in range(-r, r + 1):
                if xx * xx + yy * yy <= r * r: a[y + yy, x + xx] = ST[3] if yy < 0 else ST[2]
    a[47:50, 10:14] = ST[5]
    # тело: сидящая лиса (капля), свет слева
    ys, xs = np.mgrid[0:H_, 0:W_]
    body = ((xs - 24) / 10.5) ** 2 + ((ys - 42) / 12.5) ** 2 <= 1
    sh = (xs - 24) * 0.9 + (ys - 42) * 0.4
    a[body & (sh < -5)] = ST[4]; a[body & (sh >= -5) & (sh < 3)] = ST[3]; a[body & (sh >= 3)] = ST[2]
    chest = ((xs - 21) / 5) ** 2 + ((ys - 38) / 7) ** 2 <= 1
    a[chest] = ST[5]; a[chest & (xs > 22)] = ST[4]
    R(17, 49, 4, 5, ST[4]); R(27, 49, 4, 5, ST[3]); R(17, 53, 4, 1, ST[1]); R(27, 53, 4, 1, ST[1])  # лапы
    # голова и уши
    head = ((xs - 24) / 8) ** 2 + ((ys - 22) / 7) ** 2 <= 1
    hs = (xs - 24) + (ys - 22) * 0.5
    a[head & (hs < -3)] = ST[5]; a[head & (hs >= -3) & (hs < 3)] = ST[4]; a[head & (hs >= 3)] = ST[3]
    for ex in (18, 30):
        for k in range(10):
            y = 17 - k; w = max(0, 4 - k // 2)
            a[y, ex - w:ex + w + 1] = ST[4] if ex < 24 else ST[3]
            if 2 <= k <= 6: a[y, ex] = ST[1]
    snout = ((xs - 24) / 4) ** 2 + ((ys - 27) / 3) ** 2 <= 1
    a[snout] = ST[5]; a[26, 23:26] = ST[0]
    a[22, 20:22] = ST[0]; a[22, 27:29] = ST[0]                  # закрытые глаза-штрихи
    # мох и трещинки
    rnd = random.Random(4)
    for _ in range(60):
        x, y = rnd.randrange(6, 42), rnd.randrange(44, 64)
        if a[y, x, 3] and (y > 54 or rnd.random() < 0.35) and a[y - 1, x, 3] == 0 or (a[y, x, 3] and rnd.random() < 0.08):
            a[y, x] = MOSS[rnd.random() < 0.5]
    for x, y in ((30, 44), (31, 45), (31, 46), (14, 68), (15, 69)): a[y, x] = ST[1]
    # подношения: свеча и эустомы у постамента
    R(38, 72, 3, 6, hexc('#efe4cc')); a[70:72, 39] = hexc('#ffd27a'); a[69, 39] = hexc('#fff4c0')
    for k, c in enumerate((hexc('#b69ae8'), hexc('#f4f0ff'), hexc('#ee9cc0'))):
        a[74:78, 5 + k * 2] = hexc('#4d7d3f'); a[72:74, 4 + k * 2:6 + k * 2] = c
    outline(a, hexc('#16141c'))
    return a

# ---------- живое поле: колосья и эустомы ----------
WH = [hexc(c) for c in ('#6e5022', '#9a7630', '#c49a44', '#e2c063', '#f6e09a')]
def wheat_clump(seed):
    a = np.zeros((40, 24, 4), np.uint8); r = random.Random(seed)
    for i in range(r.randint(4, 6)):
        x = r.randint(4, 19); h = r.randint(20, 32); lean = r.choice((-1, 0, 1))
        for k in range(h):
            xx = x + int(lean * k / 10); yy = 38 - k
            a[yy, xx] = WH[1] if k < h * 0.4 else WH[2]
        # колос: зёрна ёлочкой
        top = 38 - h; xx = x + int(lean * h / 10)
        for k in range(8):
            y = top + k
            a[y, xx] = WH[3] if k % 2 else WH[2]
            if k % 2 == 0: a[y, xx - 1] = WH[3]; a[y, xx + 1] = WH[4] if k < 4 else WH[3]
        a[top - 2:top, xx] = WH[4]
        if r.random() < 0.6: a[30 + r.randint(0, 6), xx + r.choice((-1, 1))] = hexc('#7a8a3a')
    outline(a, hexc('#3e2c12'))
    return a

def eustoma_clump(seed):
    a = np.zeros((32, 24, 4), np.uint8); r = random.Random(seed)
    LF = [hexc('#2f5232'), hexc('#477340'), hexc('#6a9a52')]
    for i in range(5):                       # листья
        x = r.randint(6, 17); y = r.randint(20, 27)
        a[y:y + 3, x:x + 3] = LF[1]; a[y, x + 1] = LF[2]; a[y + 2, x + 2] = LF[0]
    cols = [(hexc('#7a58c0'), hexc('#a888e8'), hexc('#d6c4ff')), (hexc('#c6c2d8'), hexc('#f0eef8'), hexc('#ffffff')),
            (hexc('#c4608a'), hexc('#ee9cc0'), hexc('#ffd0e4'))]
    for i in range(r.randint(2, 3)):
        x = r.randint(6, 16); h = r.randint(10, 17); c = r.choice(cols)
        for k in range(h): a[30 - k, x] = LF[0] if k < h // 2 else LF[1]
        y = 30 - h
        # бутон-колокольчик
        a[y - 4:y, x - 2:x + 3] = c[1]; a[y - 5, x - 1:x + 2] = c[1]; a[y - 4, x - 1:x + 1] = c[2]
        a[y - 1, x - 2:x + 3] = c[0]; a[y - 3, x] = c[2]; a[y - 6, x] = c[0]
    outline(a, hexc('#1b2a1c'))
    return a

# ---------- сборка листа ----------
items = {}
row1 = [('tree_oak', tree_oak(11, OAK)), ('tree_oak2', tree_oak(23, OAK2)), ('tree_tall', tree_tall(5)), ('tree_birch', tree_birch(9))]
row2 = [('bush', bush(3)), ('bush_flower', bush(8, True))]
row3 = [(f'tuft_{k}{i}', tuft(k, 100 + i * 7 + j)) for j, k in enumerate(('grass', 'flowers', 'clover', 'fern')) for i in range(2)]
row4 = [('statue', statue())] + [(f'wheat{i}', wheat_clump(50 + i)) for i in range(4)] + [(f'eustoma{i}', eustoma_clump(70 + i)) for i in range(4)]
SW = max(TW * len(row1), 52 * len(row2), 32 * len(row3), 48 + 24 * 8)
S = np.zeros((TH + 40 + 32 + 80, SW, 4), np.uint8)
x = 0
for n, im in row1:
    S[0:TH, x:x + TW] = im; items[n] = {'x': x, 'y': 0, 'w': TW, 'h': TH, 'ax': 48, 'ay': 140}; x += TW
x = 0
for n, im in row2:
    S[TH:TH + 40, x:x + 52] = im; items[n] = {'x': x, 'y': TH, 'w': 52, 'h': 40, 'ax': 26, 'ay': 37}; x += 52
x = 0
for n, im in row3:
    S[TH + 40:TH + 72, x:x + 32] = im; items[n] = {'x': x, 'y': TH + 40, 'w': 32, 'h': 32, 'ax': 16, 'ay': 28}; x += 32
y4, x = TH + 72, 0
for n, im in row4:
    h, w = im.shape[:2]
    S[y4:y4 + h, x:x + w] = im
    items[n] = {'x': x, 'y': y4, 'w': w, 'h': h, 'ax': w // 2, 'ay': h - 3 if n == 'statue' else h - 2}; x += w
Image.fromarray(S, 'RGBA').save(f'{OUT}/flora.png')
json.dump({'scale': 2, 'items': items}, open(f'{OUT}/flora.json', 'w'), indent=1)
print('ok', S.shape)
