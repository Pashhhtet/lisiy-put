# Правка листов персонажей 48×64 (6×5 кадров):
#  1) убирает нарисованные поверх лица тёмные блоки-глаза 2×3 (цвет 30,20,34), закрашивая кожей,
#     и ставит маленький глаз 1×2, как на исходной модели;
#  2) пересобирает шаг (кадры 2–5) из кадра покоя: ноги поочерёдно приподнимаются, тело не уезжает.
# Запуск из корня: python3 tools/px-art/fix-chars.py [id ...]
import glob, os, sys
import numpy as np
from PIL import Image

FW, FH = 48, 64
EYE = (30, 20, 34)
SMALL_EYE = (54, 34, 38, 255)
LEG_ROWS = 10          # высота зоны ног (px листа)
LIFT = 2               # насколько поднимается нога

def is_eye(p): return p[3] > 0 and tuple(p[:3]) == EYE

def clean_eyes(f):
    """f — кадр (H, W, 4), правится на месте. Возвращает число убранных блоков."""
    H, W = f.shape[:2]
    seen = np.zeros((H, W), bool); n = 0
    for y in range(min(H, 40)):
        for x in range(W):
            if seen[y, x] or not is_eye(f[y, x]): continue
            comp, st = [], [(y, x)]; seen[y, x] = True
            while st:
                cy, cx = st.pop(); comp.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < H and 0 <= nx < W and not seen[ny, nx] and is_eye(f[ny, nx]):
                        seen[ny, nx] = True; st.append((ny, nx))
            ys = [c[0] for c in comp]; xs = [c[1] for c in comp]
            y0, y1, x0, x1 = min(ys), max(ys), min(xs), max(xs)
            if len(comp) > 8 or x1 - x0 > 1 or y1 - y0 > 2: continue
            def skin(yy, xx):
                for cand in ((yy, xx), (y1 + 1, xx), (yy, x0 - 1 if xx == x0 else x1 + 1), (y0 - 1, xx)):
                    cy, cx = cand
                    if 0 <= cy < H and 0 <= cx < W and f[cy, cx, 3] and not is_eye(f[cy, cx]) and int(f[cy, cx, :3].astype(int).sum()) > 200:
                        return f[cy, cx].copy()
                return None
            for (cy, cx) in comp:
                side = (cy, x0 - 1) if cx == x0 else (cy, x1 + 1)
                c = skin(*side)
                if c is not None: f[cy, cx] = c
            # маленький глаз 1×2 в столбце ближе к центру лица
            ex = x0 if abs(x0 - W // 2) < abs(x1 - W // 2) else x1
            for yy in (y0 + 1, min(y1, y0 + 2)):
                f[yy, ex] = SMALL_EYE
            n += 1
    return n

def walk_frames(base):
    """Из кадра покоя: [шаг левой, покой, шаг правой, покой]."""
    a = base
    rows = np.nonzero(a[..., 3].any(axis=1))[0]
    if not len(rows): return [a] * 4
    yb = rows.max(); z0 = yb - LEG_ROWS + 1
    cols = np.nonzero(a[z0:yb + 1, :, 3].any(axis=0))[0]
    mid = (cols.min() + cols.max() + 1) // 2
    def lift(side):
        legs = np.zeros_like(a); legs[z0:] = a[z0:]
        cs = slice(0, mid) if side == 0 else slice(mid, None)
        part = legs[z0:yb + 1, cs].copy(); legs[z0:yb + 1, cs] = 0
        legs[z0 - LIFT:yb + 1 - LIFT, cs] = np.where(part[..., 3:] > 0, part, legs[z0 - LIFT:yb + 1 - LIFT, cs])
        out = legs.copy()
        up = np.zeros_like(a); up[:z0] = a[:z0]
        up = np.roll(up, 1, axis=0)                           # тело на 1 px ниже в шаге
        m = up[..., 3] > 0
        out[m] = up[m]
        return out
    return [lift(0), a.copy(), lift(1), a.copy()]

def fix(path):
    im = np.array(Image.open(path).convert('RGBA'))
    if im.shape[0] != FH * 5 or im.shape[1] != FW * 6: return None
    eyes = 0
    for r in range(5):
        for c in range(6):
            eyes += clean_eyes(im[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW])
    for r in range(4):
        base = im[r * FH:(r + 1) * FH, 0:FW].copy()
        for i, fr in enumerate(walk_frames(base)):
            im[r * FH:(r + 1) * FH, (2 + i) * FW:(3 + i) * FW] = fr
    Image.fromarray(im, 'RGBA').save(path)
    return eyes

if __name__ == '__main__':
    only = sys.argv[1:]
    for p in sorted(glob.glob('assets/px/chars/*.png')):
        cid = os.path.basename(p)[:-4]
        if cid == 'murka' or (only and cid not in only): continue
        print(cid, fix(p))
