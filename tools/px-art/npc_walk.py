# Живой шаг для всех NPC: нога поднимается выше и чуть внутрь, корпус оседает на пиксель,
# руки качаются в противофазе. Кадры 2–5 пересобираются из кадра покоя каждого направления.
# Запуск из корня: python3 tools/px-art/npc_walk.py [id ...]   (Алёну и кошку не трогает)
import glob, os, sys
import numpy as np
from PIL import Image

FW, FH = 48, 64

def over(dst, src):
    m = src[..., 3] > 0; dst[m] = src[m]; return dst

def shift(img, mask, dx, dy):
    layer = np.zeros_like(img); layer[mask] = img[mask]
    rest = img.copy(); rest[mask] = 0
    return rest, np.roll(np.roll(layer, dy, 0), dx, 1)

def walk(base, side=False):
    Y, X = np.mgrid[0:FH, 0:FW]
    a = base[..., 3] > 0
    rows = np.nonzero(a.any(1))[0]
    if not len(rows): return [base] * 4
    yb = rows.max(); leg_top = yb - 11
    cols = np.nonzero(a[leg_top:yb + 1].any(0))[0]
    mid = (cols.min() + cols.max() + 1) // 2
    tc = np.nonzero(a[yb - 30:yb - 16].any(0))[0]               # ширина корпуса на уровне рук
    cx = (tc.min() + tc.max()) / 2 if len(tc) else FW / 2
    hand_rows = (Y >= yb - 26) & (Y <= yb - 19)
    handL = hand_rows & (X < cx - 7) & a
    handR = hand_rows & (X > cx + 7) & a
    legL = (Y >= leg_top) & (X < mid) & a
    legR = (Y >= leg_top) & (X >= mid) & a
    lift = 2 if side else 4
    def frame(lr, rr, bob, hl, hr):
        rest = base.copy(); layers = []
        for m, dx, dy in ((legL, (1 if lr else 0) * (0 if side else 1), -lr), (legR, -(1 if rr else 0) * (0 if side else 1), -rr)):
            rest, l = shift(rest, m, dx, dy); layers.append(l)
        rest, h1 = shift(rest, handL & ~legL & ~legR, 0, -hl)
        rest, h2 = shift(rest, handR & ~legL & ~legR, 0, -hr)
        up = Y < leg_top
        body = np.zeros_like(base); body[up] = rest[up]
        lower = rest.copy(); lower[up] = 0
        f = np.zeros_like(base)
        over(f, lower); [over(f, l) for l in layers]
        over(f, np.roll(body, bob, 0)); over(f, np.roll(h1, bob, 0)); over(f, np.roll(h2, bob, 0))
        return f
    return [frame(lift, 0, 1, 0, 1), frame(0, 0, 0, 0, 0), frame(0, lift, 1, 1, 0), frame(0, 0, 0, 0, 0)]

def side_walk(base):
    """Профиль: ноги расходятся вперёд-назад «ножницами» из своих же пикселей (сдвиг по строкам)."""
    Y, X = np.mgrid[0:FH, 0:FW]
    a = base[..., 3] > 0
    rows = np.nonzero(a.any(1))[0]; yb = rows.max(); top = yb - 11
    cols = np.nonzero(a[top:yb + 1].any(0))[0]
    if not len(cols): return [base] * 4
    # ноги — самый нижний узкий кусок: столбцы, где есть пиксели в строке ступней ± хвост отсекаем по ширине
    foot = np.nonzero(a[yb - 3].astype(bool))[0]
    fx0, fx1 = foot.min() - 2, foot.max() + 2
    legs = (Y >= top) & (X >= fx0) & (X <= fx1) & a
    mid = (fx0 + fx1) // 2
    back = legs & (X < mid); front = legs & (X >= mid)
    def shear(mask, amount, lift=0):
        out = np.zeros_like(base)
        for y in range(top, yb + 1):
            t = (y - top) / max(1, yb - top)
            dx = int(round(amount * t))
            row = np.where(mask[y][:, None], base[y], 0)
            row = np.roll(row, dx, 0)
            yy = y - lift
            m = row[:, 3] > 0
            out[yy][m] = row[m]
        return out
    body = base.copy(); body[legs] = 0
    up = Y < top
    def frame(fa, ba, fl=0, bl=0, bob=0):
        f = np.zeros_like(base)
        lower = body.copy(); lower[up] = 0
        over(f, lower)
        over(f, shear(back, ba, bl)); over(f, shear(front, fa, fl))
        b = np.zeros_like(base); b[up] = body[up]
        over(f, np.roll(b, bob, 0))
        return f
    return [frame(4, -4, bob=1), frame(1, 0, fl=2), frame(-4, 4, bob=1), frame(0, 1, bl=2)]

def process(path):
    im = np.array(Image.open(path).convert('RGBA'))
    if im.shape != (FH * 5, FW * 6, 4): return False
    for r in range(4):
        base = im[r * FH:(r + 1) * FH, 0:FW].copy()
        for i, f in enumerate(side_walk(base) if r >= 2 else walk(base)):
            im[r * FH:(r + 1) * FH, (2 + i) * FW:(3 + i) * FW] = f
    Image.fromarray(im, 'RGBA').save(path)
    return True

if __name__ == '__main__':
    only = sys.argv[1:]
    for p in sorted(glob.glob('assets/px/chars/*.png')):
        n = os.path.basename(p)[:-4]
        if n in ('alena', 'murka') or (only and n not in only): continue
        print(n, process(p))
