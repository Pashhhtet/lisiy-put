# Убирает белую/голубоватую «бахрому» по краю портретов (остатки фона после вырезания).
# Бахрома = небольшие связные кусочки светлых пикселей, касающиеся прозрачности. Крупные светлые области
# (белая рубашка, светлые волосы) не трогаются. Запуск из корня: python3 tools/px-art/defringe-portraits.py
import glob, colorsys
from PIL import Image
def light(c):
    h, l, s = colorsys.rgb_to_hls(*(v / 255 for v in c[:3]))
    return l > 0.6 and (s < 0.5 or l > 0.9)
N8 = [(dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
total = 0
for f in sorted(glob.glob('assets/px/portraits/*/*.png')):
    im = Image.open(f).convert('RGBA'); px = im.load(); W, H = im.size
    ok = lambda x, y: 0 <= x < W and 0 <= y < H
    mask = {(x, y) for y in range(H) for x in range(W) if px[x, y][3] > 40 and light(px[x, y])}
    seen, kill = set(), []
    for p in mask:
        if p in seen: continue
        comp, st, touch = [p], [p], False
        seen.add(p)
        while st:
            x, y = st.pop()
            for dx, dy in N8:
                q = (x + dx, y + dy)
                if ok(*q) and px[q][3] < 40 and abs(dx) + abs(dy) == 1: touch = True
                if q in mask and q not in seen: seen.add(q); st.append(q); comp.append(q)
        if touch and len(comp) <= 30: kill += comp
    for p in kill: px[p] = (0, 0, 0, 0)
    for y in range(H):
        for x in range(W):
            c = px[x, y]
            if 0 < c[3] < 255: px[x, y] = c[:3] + ((255,) if c[3] >= 140 else (0,))
    im.save(f); total += len(kill)
print('убрано пикселей бахромы:', total)
