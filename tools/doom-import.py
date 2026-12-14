# Спрайты 3D-уровня из NPC/ → assets/doom/<имя>.png: вырезает зелёный (#00FF00) или пурпурный фон,
# обрезает по содержимому, уменьшает (культист до высоты 48, рука до ширины 96), сводит палитру, обновляет manifest.json.
# Запуск из корня: python3 tools/doom-import.py
import glob, os, json
from PIL import Image
SRC, DST = 'NPC', 'assets/doom'
os.makedirs(DST, exist_ok=True)
done = []
for f in sorted(glob.glob(f'{SRC}/kultist_*.*') + glob.glob(f'{SRC}/doom_ruka_*.*')):
    name = os.path.splitext(os.path.basename(f))[0]
    im = Image.open(f).convert('RGBA'); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if (g > 180 and r < 120 and b < 120) or (r > 200 and b > 200 and g < 90): px[x, y] = (0, 0, 0, 0)
    bb = im.getbbox()
    if bb: im = im.crop(bb)
    if name.startswith('kultist'): h = 48; w = max(1, round(im.width * h / im.height))
    else: w = 96; h = max(1, round(im.height * w / im.width))
    small = im.resize((w, h), Image.Resampling.BOX)
    alpha = small.getchannel('A').point(lambda v: 255 if v > 110 else 0)
    rgb = small.convert('RGB').quantize(colors=24, dither=Image.Dither.NONE).convert('RGB')
    out = rgb.convert('RGBA'); out.putalpha(alpha)
    out.save(f'{DST}/{name}.png'); done.append(name); print(f'{f} → {DST}/{name}.png {out.size}')
json.dump(sorted(set(done)), open(f'{DST}/manifest.json', 'w'))
