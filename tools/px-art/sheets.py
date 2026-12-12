# Листы 24×32: строки down/up/right/left/позы, 6 кадров. Из кукол (full_*.png) и старых спрайтов 64×80.
import json, os
import numpy as np
from PIL import Image, ImageOps
from pix import chibi, crop_alpha
SC = 2
FW, FH, FOOT = 24 * SC, 32 * SC, 30 * SC + 1
OUT = 'out/assets/px/chars'; os.makedirs(OUT, exist_ok=True)

def place(fig, dy=0, dx=0):
    c = Image.new('RGBA', (FW, FH))
    c.alpha_composite(fig, ((FW - fig.width) // 2 + dx, FOOT + 1 - fig.height + dy))
    return c

def split(fig, legs=7 * SC):
    h = fig.height; return fig.crop((0, 0, fig.width, h - legs)), fig.crop((0, h - legs, fig.width, h))

def frames_for(fig, view):
    """0,1 — idle; 2..5 — шаг."""
    up, lg = split(fig)
    W, H = fig.width, fig.height
    def comp(up_dy=0, legs_img=None):
        c = Image.new('RGBA', (W, H + SC))
        c.alpha_composite(legs_img or lg, (0, H - lg.height + SC))
        c.alpha_composite(up, (0, SC + up_dy))
        return c
    idle0 = comp(0); idle1 = comp(SC // 2 or 1)                   # вдох: верх на 1 px ниже
    if view == 'side':
        sc = Image.new('RGBA', lg.size)
        a = np.array(lg); b = np.zeros_like(a)
        top = 2 * SC
        b[:top] = a[:top]
        for dx in (-SC, SC):
            s = np.roll(a[top:], dx, axis=1); m = s[..., 3] > 0
            b[top:][m] = s[m]
        sc = Image.fromarray(b)
        walk = [comp(0, sc), comp(-SC), comp(0, sc), comp(-SC)]
    else:
        a = np.array(lg); mid = a.shape[1] // 2
        def lift(side):
            b = a.copy()
            cols = slice(0, mid) if side == 0 else slice(mid, None)
            part = a[:, cols].copy(); b[:, cols] = 0
            b[:-SC, cols] = part[SC:]              # нога короче — шаг
            return Image.fromarray(b)
        walk = [comp(0, lift(0)), comp(-SC), comp(0, lift(1)), comp(-SC)]
    return [idle0, idle1] + walk

def sheet(views, out_id):
    """views: {'front','back','side'} → PIL (фигуры)."""
    S = Image.new('RGBA', (FW * 6, FH * 5))
    rows = {'front': 0, 'back': 1, 'side': 2}
    for v, r in rows.items():
        fig = views.get(v) or views['front']
        for i, f in enumerate(frames_for(fig, v)):
            S.alpha_composite(place(f, 1), (i * FW, r * FH))
            if v == 'side':
                S.alpha_composite(ImageOps.mirror(place(f, 1)), (i * FW, 3 * FH))
    # позы (строка 4): присед ×2, испуг ×2, чтение ×2 — из вида спереди
    f = views['front']; up, lg = split(f)
    crouch = Image.new('RGBA', (f.width, f.height)); crouch.alpha_composite(lg.crop((0, 2 * SC, lg.width, lg.height)), (0, f.height - lg.height + 2 * SC)); crouch.alpha_composite(up, (0, 3 * SC))
    poses = [f, crouch, f, f, f, f]
    for i, p in enumerate(poses):
        dx = (-SC if i == 2 else SC if i == 3 else 0)
        S.alpha_composite(place(p, 1, dx), (i * FW, 4 * FH))
    S.save(f'{OUT}/{out_id}.png')

META = lambda f: {"file": f, "fw": FW, "fh": FH, "anchorX": FW // 2, "footY": FOOT + SC, "scale": SC,
  "rows": {"down": 0, "up": 1, "right": 2, "left": 3},
  "anims": {"idle": {"frames": [0, 1], "fps": 2, "loop": True}, "walk": {"frames": [2, 3, 4, 5], "fps": 8, "loop": True},
            "run": {"frames": [2, 3, 4, 5], "fps": 12, "loop": True},
            "pick": {"row": 4, "frames": [0, 1, 1, 0], "fps": 5, "loop": False}, "scared": {"row": 4, "frames": [2, 3, 2, 3], "fps": 8, "loop": False},
            "read": {"row": 4, "frames": [4, 5], "fps": 2, "loop": True}, "sit": {"row": 4, "frames": [1], "fps": 1, "loop": True},
            "talk": {"frames": [0, 1], "fps": 4, "loop": True}}}

index = {}
DOLLS = [d for d in os.listdir('assets/_old/actors') if os.path.isdir(f'assets/_old/actors/{d}')]
for d in DOLLS:
    vs = {}
    for v in ('front', 'back', 'side'):
        p = f'assets/_old/actors/{d}/full_{v}.png'
        if os.path.exists(p): vs[v] = chibi(Image.open(p), view=v, head_h=25, body_h=36, colors=28, widen=1.22)
    if 'side' not in vs: vs['side'] = vs['front']
    sheet(vs, d); index[d] = META(f'{d}.png')

# старые спрайты 64×80: кадры вниз / шаг / бок / спина
old = json.load(open('assets/_old/sprites/index.json'))
for k, m in old.items():
    if k in index: continue
    im = Image.open(f'assets/_old/sprites/{m["file"]}').convert('RGBA')
    fr = [im.crop((i * m['fw'], 0, (i + 1) * m['fw'], m['fh'])) for i in range(m.get('frames', 4))]
    kw = dict(head_h=25, body_h=36, colors=28)
    vs = {'front': chibi(fr[0], view='front', **kw), 'side': chibi(fr[2], view='side', **kw), 'back': chibi(fr[3] if len(fr) > 3 else fr[0], view='back', **kw)}
    sheet(vs, k); index[k] = META(f'{k}.png')

# Мурка: чёрная кошка, рисуем вручную
def cat(view):
    c = Image.new('RGBA', (16, 12)); px = c.load()
    K, D, E = (24, 20, 30, 255), (46, 40, 56, 255), (200, 220, 90, 255)
    body = ["....KK....K.....", "...KDDK..KK.....", "...KDDDKKDK.....", "...KDEDDEDK.....", "...KDDDDDDK.....",
            "....KDDDDK......", "...KDDDDDDKKK...", "..KDDDDDDDDDDK..", "..KDDDDDDDDDDK..", "..KDDKDDDKDDK...",
            "..KDK.KDK.KDK...", "...K...K...K...."]
    for y, row in enumerate(body):
        for x, ch in enumerate(row):
            if ch in 'KDE': px[x, y] = {'K': K, 'D': D, 'E': E}[ch]
    return c
cs = Image.new('RGBA', (FW * 6, FH * 5))
for r in range(4):
    for i in range(6):
        im = cat('x').resize((32, 24), Image.NEAREST)
        if r == 3: im = ImageOps.mirror(im)
        cs.alpha_composite(im, (i * FW + 8, r * FH + FOOT + 1 - 24 + (SC if i % 2 else 0) * (i >= 2)))
cs.save(f'{OUT}/murka.png'); index['murka'] = META('murka.png')
# культист «А» в карте — кукла cultist_a уже есть; «шёпот» — без спрайта
json.dump(index, open(f'{OUT}/index.json', 'w'), ensure_ascii=False, indent=1)
print(sorted(index))
