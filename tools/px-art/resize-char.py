# Уменьшает персонажа (например, ребёнка) внутри его листа 48×64: каждый кадр
# сжимается, цвета возвращаются к исходной палитре, контур рисуется заново, ступни на той же строке.
# Запуск: python3 tools/px-art/resize-char.py kid 0.76  (или отдельно ширина и высота: kid 0.85 1)
import sys
import numpy as np
from PIL import Image

FW, FH = 48, 64
cid, k = sys.argv[1], float(sys.argv[2])
ky = float(sys.argv[3]) if len(sys.argv) > 3 else k
path = f'assets/px/chars/{cid}.png'
src = np.array(Image.open(path).convert('RGBA'))
out = np.zeros_like(src)
OUTL = np.array([22, 16, 28, 255], np.uint8)

for r in range(src.shape[0] // FH):
    for c in range(src.shape[1] // FW):
        f = src[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW]
        a = f[..., 3] > 0
        if not a.any(): continue
        ys, xs = np.nonzero(a)
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        crop = f[y0:y1 + 1, x0:x1 + 1].copy()
        # снять старый контур (тёмные пиксели на краю силуэта), иначе после сжатия он удвоится
        ca = crop[..., 3] > 0
        pe = np.pad(ca, 1)
        edge = ca & ~(pe[:-2, 1:-1] & pe[2:, 1:-1] & pe[1:-1, :-2] & pe[1:-1, 2:])
        dark = crop[..., :3].astype(int).sum(-1) < 140
        crop[edge & dark] = 0
        pal = np.unique(crop[crop[..., 3] > 0][:, :3], axis=0).astype(int)
        nw, nh = max(1, round(crop.shape[1] * k)), max(1, round(crop.shape[0] * ky))
        # премультиплицированное уменьшение без «ореолов» по краям
        pm = crop.astype(float); pm[..., :3] *= pm[..., 3:] / 255
        im = Image.fromarray(np.clip(pm, 0, 255).astype(np.uint8), 'RGBA').resize((nw, nh), Image.BOX)
        s = np.array(im).astype(float)
        al = s[..., 3] > 100
        rgb = np.where(s[..., 3:] > 0, s[..., :3] * 255 / np.maximum(s[..., 3:], 1), 0)
        # к ближайшему цвету исходной палитры
        d = ((rgb[:, :, None, :] - pal[None, None, :, :]) ** 2).sum(-1)
        q = pal[d.argmin(-1)].astype(np.uint8)
        small = np.zeros((nh, nw, 4), np.uint8); small[..., :3] = q; small[..., 3] = np.where(al, 255, 0)
        # контур
        m = small[..., 3] > 0
        p = np.pad(m, 1); nb = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
        big = np.zeros((nh + 2, nw + 2, 4), np.uint8); big[1:-1, 1:-1] = small
        mp = np.pad(m, 1); pp = np.pad(mp, 1)
        nb2 = pp[:-2, 1:-1] | pp[2:, 1:-1] | pp[1:-1, :-2] | pp[1:-1, 2:]
        big[nb2 & ~mp] = OUTL                      # ровно один пиксель контура
        # ставим: ступни на прежнюю строку, по центру прежней фигуры
        cx = (x0 + x1) / 2
        ty = y1 + 1 - big.shape[0] + 1
        tx = int(round(cx - big.shape[1] / 2))
        dst = out[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW]
        for yy in range(big.shape[0]):
            for xx in range(big.shape[1]):
                if big[yy, xx, 3] and 0 <= ty + yy < FH and 0 <= tx + xx < FW: dst[ty + yy, tx + xx] = big[yy, xx]
Image.fromarray(out, 'RGBA').save(path)
print('ok', cid, k, ky)
