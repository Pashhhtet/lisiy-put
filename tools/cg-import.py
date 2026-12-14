# Иллюстрации из папки NPC/ → assets/cg/<id>.png в стиле игры.
# Берёт NPC/cgNN_*.png|jpg|webp (вариант _a/_b: берётся первый по алфавиту, если не указан явно),
# обрезает по центру до 16:9, уменьшает до 320×180 (усреднением), сводит палитру до 48 цветов без дизеринга
# и увеличивает ×2 без сглаживания (640×360), как остальные ассеты.
# Запуск из корня: python3 tools/cg-import.py [имя_файла ...]
import sys, glob, os, re
from PIL import Image
SRC, DST = 'NPC', 'assets/cg'
os.makedirs(DST, exist_ok=True)
def convert(path):
    name = os.path.splitext(os.path.basename(path))[0]
    cid = re.sub(r'_[a-z]$', '', name)
    im = Image.open(path).convert('RGB')
    w, h = im.size; tw = min(w, h * 16 // 9); th = tw * 9 // 16
    im = im.crop(((w - tw) // 2, (h - th) // 2, (w - tw) // 2 + tw, (h - th) // 2 + th))
    im = im.resize((320, 180), Image.Resampling.BOX)
    im = im.quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    im = im.resize((640, 360), Image.Resampling.NEAREST)
    im.save(f'{DST}/{cid}.png')
    return cid
files = sys.argv[1:] or sorted(glob.glob(f'{SRC}/cg*.*'))
done = {}
for f in files:
    cid = re.sub(r'_[a-z]$', '', os.path.splitext(os.path.basename(f))[0])
    if cid in done and not sys.argv[1:]: continue
    done[convert(f)] = f
for k, v in done.items(): print(f'{v} → {DST}/{k}.png')
