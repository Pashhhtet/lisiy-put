# Убирает ступеньку на волосах за спиной в профиль: левый край волос (со стороны спины) сглаживается в ровный клин.
import sys, numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
im = np.array(Image.open(src).convert('RGBA'))
FW, FH = 48, 64
OUT = None
def is_out(p): return p[3] > 0 and int(p[0]) + int(p[1]) + int(p[2]) < 120
def is_hair(p): return p[3] > 0 and int(p[0]) > int(p[1]) + 40 and int(p[0]) > 110
def fix(f, Y0=22, Y1=34):
    global OUT
    f = f.copy()
    left = []
    for y in range(Y0, Y1 + 1):
        xs = np.nonzero(f[y, :, 3])[0]
        left.append(xs.min() if len(xs) else 99)
    e = []; m = -1
    for v in left: m = max(m, v); e.append(m)
    outc = None
    for i, y in enumerate(range(Y0, Y1 + 1)):
        x0 = e[i]
        if outc is None and is_out(f[y, left[i]]): outc = f[y, left[i]].copy()
        f[y, :x0] = 0
        if outc is not None: f[y, x0] = outc
        # внутренние куски контура сразу за краем, под которыми должны идти волосы — закрашиваем волосами сверху
        for x in range(x0 + 1, x0 + 4):
            if is_out(f[y, x]) and is_hair(f[y - 1, x]):
                f[y, x] = f[y - 1, x]
            # пустота между краем и волосами
            if f[y, x, 3] == 0 and is_hair(f[y - 1, x]):
                f[y, x] = f[y - 1, x]
    return f
def flipfix(f):
    return fix(f[:, ::-1])[:, ::-1]
H, Wd = im.shape[:2]
for c in range(6):
    sl = (slice(2*FH, 3*FH), slice(c*FW, (c+1)*FW))
    im[sl] = fix(im[sl])
    sl = (slice(3*FH, 4*FH), slice(c*FW, (c+1)*FW))
    im[sl] = flipfix(im[sl])
Image.fromarray(im).save(dst)
