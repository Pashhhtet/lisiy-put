# Ходьба Алёны по физике шага: когда нога встаёт на землю, колени сгибаются и ВЕСЬ верх
# (голова, волосы, корпус, хвост) опускается одним твёрдым куском. Ничего не растягивается:
# ниже колена ноги остаются на земле как были, выше — всё сдвинуто целиком.
import sys, numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
DIP = int(sys.argv[3]) if len(sys.argv) > 3 else 2   # на сколько px листа опускается тело в шаге
im = np.array(Image.open(src).convert('RGBA'))
FW, FH = 48, 64
KNEE = 52   # строка колена: ниже — голени и туфли, они стоят на земле
def fr(c, r): return im[r*FH:(r+1)*FH, c*FW:(c+1)*FW].copy()
def is_tail(f):
    r, g, b = f[..., 0].astype(int), f[..., 1].astype(int), f[..., 2].astype(int)
    orange = (r > g + 40) & (r > 110)
    cream = (r > 230) & (g > 215) & (b > 190)
    return (orange | cream) & (f[..., 3] > 0)
def top(f): return np.nonzero(f[..., 3])[0].min()
def bend(f, d):
    if d == 0: return f.copy()
    sh = np.zeros_like(f); sh[d:] = f[:-d]                  # всё тело целиком ниже на d
    out = sh.copy()
    legs_orig = (f[..., 3] > 0) & ~is_tail(f)
    for y in range(KNEE + d, FH):
        # ниже колена: голени и туфли из исходного кадра (на земле), хвост — сдвинутый вместе с телом
        row = np.zeros_like(f[y])
        keep = is_tail(sh[y:y+1])[0]
        row[keep] = sh[y][keep]
        lo = legs_orig[y]
        row[lo] = f[y][lo]
        out[y] = row
    return out
plan = {
    0: [(2, 1), (3, 0), (4, 1), (5, 0)],   # вниз: шаг, проход, шаг, проход
    1: [(2, 1), (3, 0), (4, 1), (5, 0)],   # вверх
    2: [(2, 1), (4, 0), (2, 1), (3, 0)],   # вправо
    3: [(2, 1), (4, 0), (2, 1), (3, 0)],   # влево
}
out = np.zeros((im.shape[0], FW*10, 4), np.uint8)
out[:, :min(im.shape[1], FW*6)] = im[:, :FW*6]
for r, steps in plan.items():
    base = top(fr(0, r))
    for i, (c, down) in enumerate(steps):
        f = fr(c, r)
        # в исходных кадрах корпус местами уже опущен на 1 px — сначала выравниваем к стойке
        pre = top(f) - base
        if pre > 0:
            g = np.zeros_like(f); g[:-pre] = f[pre:]
            # вернуть ноги ниже колена на место
            lo = (f[..., 3] > 0) & ~is_tail(f)
            for y in range(KNEE, FH): g[y][lo[y]] = f[y][lo[y]]
            f = g
        out[r*FH:(r+1)*FH, (6+i)*FW:(7+i)*FW] = bend(f, DIP if down else 0)
Image.fromarray(out).save(dst)
