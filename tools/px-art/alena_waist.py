# Алёна: талия на пиксель уже с каждой стороны (спереди/сзади), сбоку — только живот. Грудь не трогается.
# Запуск из корня: python3 tools/px-art/alena_waist.py
import numpy as np
from PIL import Image
FW, FH = 48, 64
P = 'assets/px/chars/alena.png'
OUT = (22, 16, 28)
im = np.array(Image.open(P).convert('RGBA'))

def is_out(px): return px[3] > 0 and tuple(px[:3]) == OUT

def run(f, y, x):
    """Отрезок корпуса в строке y вокруг x: от внутреннего контура до внутреннего контура."""
    if f[y, x, 3] == 0 or is_out(f[y, x]): return None
    a = x
    while a - 1 >= 0 and f[y, a - 1, 3] and not is_out(f[y, a - 1]): a -= 1
    b = x
    while b + 1 < FW and f[y, b + 1, 3] and not is_out(f[y, b + 1]): b += 1
    return a, b

def narrow(f, y, x, left, right):
    r = run(f, y, x)
    if not r: return
    a, b = r
    seg = f[y, a:b + 1].copy()
    if right and len(seg) > 6:
        seg = np.concatenate([seg[:-2], seg[-1:]])          # убрать предпоследний столбец — край остаётся
        f[y, a:a + len(seg)] = seg; f[y, a + len(seg)] = OUT + (255,); f[y, a + len(seg) + 1] = 0
        b -= 1
    if left and len(seg) > 6:
        seg = f[y, a:b + 1].copy()
        seg = np.concatenate([seg[:1], seg[2:]])
        f[y, a + 1:a + 1 + len(seg)] = seg; f[y, a] = OUT + (255,); f[y, a - 1] = 0

def vest(f, y, x0, x1):
    """Спереди/сзади: самый длинный тёмный отрезок жилета в строке; крайние столбцы отдаём соседям (рукав/фон)."""
    row = f[y]
    dark = [(row[x, 3] > 0 and not is_out(row[x]) and int(row[x, :3].astype(int).sum()) < 210) for x in range(FW)]
    best, cur = None, None
    for x in range(x0, x1):
        if dark[x]:
            cur = (cur[0], x) if cur else (x, x)
            if not best or cur[1] - cur[0] > best[1] - best[0]: best = cur
        else: cur = None
    if not best or best[1] - best[0] < 8: return
    a, b = best
    f[y, a] = f[y, a - 1] if a > 0 else 0
    f[y, b] = f[y, b + 1] if b + 1 < FW else 0

def top(f):
    ys = np.nonzero(f[..., 3].any(1))[0]
    return ys.min() if len(ys) else 0

for r in range(5):
    base_top = top(im[r * FH:(r + 1) * FH, 0:FW])
    for c in range(6):
        f = im[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW]
        d = top(f) - base_top
        if r in (0, 1, 4):
            for y in range(34, 42): vest(f, y + d, 12, 36)
        elif r == 2:
            for y in range(36, 42): narrow(f, y + d, 27, False, True)
for c in range(6):
    im[3 * FH:4 * FH, c * FW:(c + 1) * FW] = im[2 * FH:3 * FH, c * FW:(c + 1) * FW][:, ::-1]
Image.fromarray(im, 'RGBA').save(P)
print('ok')
