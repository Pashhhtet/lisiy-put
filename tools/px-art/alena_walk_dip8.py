# Присед в кадрах шага (кадры 0 и 2 в рядах 5–12): весь верх — голова, шея, корпус, волосы, хвост —
# опускается одним жёстким куском на DIP px листа; ниже колена голени и туфли остаются на земле.
# Ничего не растягивается: верх только сдвигается, у ног просто скрывается DIP строк под юбкой.
import sys, numpy as np
from PIL import Image
from scipy import ndimage
src, dst = sys.argv[1], sys.argv[2]
DIP = int(sys.argv[3]) if len(sys.argv) > 3 else 2
im = np.array(Image.open(src).convert('RGBA'))
FW, FH, KNEE = 48, 64, 51
def is_tail(f):
    r, g, b = f[..., 0].astype(int), f[..., 1].astype(int), f[..., 2].astype(int)
    orange = (r > g + 45) & (r > 120) & (g < 170)
    return orange & (f[..., 3] > 0)
def holes(f):
    t = f[..., 3] == 0
    lab, n = ndimage.label(t)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    return t & ~np.isin(lab, list(border))
def bend(f, d):
    sh = np.zeros_like(f); sh[d:] = f[:-d]
    out = sh.copy()
    legs = (f[..., 3] > 0) & ~is_tail(f)
    for y in range(KNEE + d, FH):
        row = np.zeros_like(f[y])
        t = is_tail(sh[y:y+1])[0]; row[t] = sh[y][t]
        row[legs[y]] = f[y][legs[y]]
        out[y] = row
    # переход у колена: где у сдвинутого верха пусто, а в исходнике нога — оставить ногу
    for y in range(KNEE, KNEE + d):
        m = (out[y, :, 3] == 0) & legs[y]
        out[y][m] = f[y][m]
    h = holes(out) & ~holes(f)
    out[h] = (26, 18, 30, 255)
    return out
for r in range(5, 13):
    for c in (0, 2):
        sl = (slice(r*FH, (r+1)*FH), slice(c*FW, (c+1)*FW))
        im[sl] = bend(im[sl].copy(), DIP)
Image.fromarray(im).save(dst)
