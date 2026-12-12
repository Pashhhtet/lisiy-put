# Алёна: чистка следов старых глаз, голова над телом в профиль, полноценный шаг
# (ноги переставляются, корпус покачивается, руки и хвост двигаются).
# Запуск из корня: python3 tools/px-art/alena_rig.py  (правит assets/px/chars/alena.png)
# Также убирает маленькие «глазки» 1×2 цвета (54,34,38) у всех персонажей: python3 tools/px-art/alena_rig.py --all-faces
import glob, sys
import numpy as np
from PIL import Image

FW, FH = 48, 64
SMALL = (54, 34, 38)
OUT = np.array([22, 16, 28, 255], np.uint8)

def clean_small_eyes(f):
    H, W = f.shape[:2]
    m = (f[..., 0] == SMALL[0]) & (f[..., 1] == SMALL[1]) & (f[..., 2] == SMALL[2]) & (f[..., 3] > 0)
    m[34:] = False
    for y, x in zip(*np.nonzero(m)):
        for dx in (-1, 1, -2, 2):
            c = f[y, x + dx] if 0 <= x + dx < W else None
            if c is not None and c[3] and not (tuple(c[:3]) == SMALL) and int(c[:3].astype(int).sum()) > 300:
                f[y, x] = c; break

def shift(f, mask, dx, dy):
    """Сдвигает пиксели под маской, возвращает (кадр без них, слой со сдвинутыми)."""
    layer = np.zeros_like(f); layer[mask] = f[mask]
    rest = f.copy(); rest[mask] = 0
    layer = np.roll(np.roll(layer, dy, 0), dx, 1)
    return rest, layer

def over(dst, src):
    m = src[..., 3] > 0; dst[m] = src[m]; return dst

def grid():
    return np.mgrid[0:FH, 0:FW]

# ---------- профиль (смотрит вправо) ----------
def side_head_fix(f):
    Y, X = grid()
    m = ((Y <= 25) | ((Y <= 31) & (X < 23))) & (f[..., 3] > 0)
    rest, layer = shift(f, m, 2, 0)
    return over(rest, layer)

def side_walk(base):
    Y, X = grid()
    HIP = 47
    tail = (X < 23) & (Y >= 33) & (base[..., 3] > 0)
    legs = (Y >= HIP) & (X >= 23) & (base[..., 3] > 0)
    shoe = (Y >= 56) & (X >= 23) & (base[..., 3] > 0) & (base[..., :3].astype(int).sum(-1) < 260)
    body = base.copy(); body[tail | legs] = 0
    tail_l = np.zeros_like(base); tail_l[tail] = base[tail]
    shoe_l = np.zeros_like(base); shoe_l[shoe] = base[shoe]
    sy, sx = np.nonzero(shoe_l[..., 3])
    shoe_crop = shoe_l[sy.min():sy.max() + 1, sx.min():sx.max() + 1]
    shoe_x0 = sx.min()
    L = [np.array(c + (255,), np.uint8) for c in ((254, 219, 182), (227, 153, 117), (193, 115, 82), (168, 94, 71))]
    def leg(img, hip_x, dx, lift, far, bob):
        top, ank = HIP + bob, 56 - lift
        cols = (L[1], L[2], L[3]) if far else (L[0], L[1], L[2])
        for y in range(top, ank + 1):
            t = (y - top) / max(1, ank - top)
            x = int(round(hip_x + dx * t))
            for ox_ in (x - 1, x + 5):
                if not img[y, ox_, 3] or far: img[y, ox_] = OUT
            # нога шириной 5 px, как в кадре покоя: блик, свет, свет, полутень, тень
            img[y, x] = cols[1]; img[y, x + 1] = cols[0]; img[y, x + 2] = cols[0]; img[y, x + 3] = cols[1]; img[y, x + 4] = cols[2]
        # ботинок
        sc = shoe_crop.copy()
        if far: sc[..., :3] = (sc[..., :3] * 0.7).astype(np.uint8)
        fx = int(round(hip_x + dx)) - 1 + (shoe_x0 - 25)
        fy = ank
        h, w = sc.shape[:2]
        for yy in range(h):
            for xx in range(w):
                if sc[yy, xx, 3] and 0 <= fy + yy < FH and 0 <= fx + xx < FW: img[fy + yy, fx + xx] = sc[yy, xx]
    # (дальняя нога, ближняя нога, подъём, качание корпуса, хвост)
    poses = [(-4, 4, 0, 1, 1), (0, 1, 2, 0, 0), (4, -4, 0, 1, -1), (1, 0, 0, 0, 0)]
    lift_far = [0, 0, 0, 2]
    frames = []
    for i, (dfar, dnear, ln, bob, tdy) in enumerate(poses):
        f = np.zeros_like(base)
        tl = np.roll(tail_l, bob + tdy, 0)
        over(f, tl)
        leg(f, 24, dfar, lift_far[i], True, bob)
        leg(f, 27, dnear, ln, False, bob)
        over(f, np.roll(body, bob, 0))
        frames.append(f)
    return frames

# ---------- спереди / сзади ----------
def front_walk(base, back=False):
    Y, X = grid()
    a = base[..., 3] > 0
    leg_top = 53 if back else 49
    legL = (Y >= leg_top) & (X < 24) & a
    legR = (Y >= leg_top) & (X >= 24) & a
    if back:
        tail = (Y >= 43) & (Y < leg_top) & (X < 24) & a & ~((X > 15) & (Y < 46))
        handL = (Y >= 37) & (Y <= 41) & (X < 14) & a; handR = (Y >= 37) & (Y <= 41) & (X >= 34) & a
    else:
        tail = (Y >= 43) & (Y <= 51) & (X >= 33) & a
        handL = (Y >= 37) & (Y <= 41) & (X < 12) & a; handR = (Y >= 37) & (Y <= 41) & (X >= 36) & a
    legL &= ~tail; legR &= ~tail
    def frame(lift_l, lift_r, bob, hl, hr, tdx):
        rest = base.copy()
        layers = []
        for m, dx, dy in ((legL, 1 if lift_l else 0, -lift_l), (legR, -1 if lift_r else 0, -lift_r)):
            rest, l = shift(rest, m, dx, dy); layers.append(l)
        rest, tl = shift(rest, tail, tdx, bob)
        rest, h1 = shift(rest, handL, 0, bob - hl)
        rest, h2 = shift(rest, handR, 0, bob - hr)
        up = (Y < leg_top)
        body = np.zeros_like(base); body[up] = rest[up]
        lower = rest.copy(); lower[up] = 0
        body = np.roll(body, bob, 0)
        f = np.zeros_like(base)
        if back: over(f, lower); [over(f, l) for l in layers]; over(f, body); over(f, h1); over(f, h2); over(f, tl)
        else: over(f, tl); over(f, lower); [over(f, l) for l in layers]; over(f, body); over(f, h1); over(f, h2)
        # зазор между корпусом и ногами при наклоне вниз не возникает (bob ≥ 0)
        return f
    return [frame(3, 0, 1, 0, 1, 1), frame(0, 0, 0, 0, 0, 0), frame(0, 3, 1, 1, 0, -1), frame(0, 0, 0, 0, 0, 0)]

def process_alena(path):
    im = np.array(Image.open(path).convert('RGBA'))
    for r in range(5):
        for c in range(6):
            clean_small_eyes(im[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW])
    fr = lambda r, c: im[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW]
    # профиль: исправить голову в кадрах покоя и пересобрать шаг
    right0 = side_head_fix(fr(2, 0).copy()); right1 = side_head_fix(fr(2, 1).copy())
    rows = {
        0: [fr(0, 0).copy(), fr(0, 1).copy()] + front_walk(fr(0, 0).copy()),
        1: [fr(1, 0).copy(), fr(1, 1).copy()] + front_walk(fr(1, 0).copy(), back=True),
        2: [right0, right1] + side_walk(right0),
    }
    rows[3] = [np.ascontiguousarray(f[:, ::-1]) for f in rows[2]]
    for r, frames in rows.items():
        for c, f in enumerate(frames):
            im[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW] = f
    Image.fromarray(im, 'RGBA').save(path)

if __name__ == '__main__':
    if '--all-faces' in sys.argv:
        for p in sorted(glob.glob('assets/px/chars/*.png')):
            if p.endswith('murka.png'): continue
            im = np.array(Image.open(p).convert('RGBA'))
            if im.shape != (FH * 5, FW * 6, 4): continue
            for r in range(5):
                for c in range(6):
                    clean_small_eyes(im[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW])
            Image.fromarray(im, 'RGBA').save(p)
    process_alena('assets/px/chars/alena.png')
    print('ok')
