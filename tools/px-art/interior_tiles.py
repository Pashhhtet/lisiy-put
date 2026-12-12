# Мебель и детали интерьеров в общем стиле: кровать, танцпол, вагон метро, ящики, коробки, диван.
# Запуск из корня: python3 tools/px-art/interior_tiles.py
import random, sys
sys.path.insert(0, 'tools/px-art')
from village_tiles import Tile, hx, put, SHEET, PATH, WOOD

OUT = hx('#16121c')

def bed_top():
    t = Tile()
    t.r(1, 0, 30, 9, WOOD['dark']); t.r(1, 0, 30, 2, WOOD['lite']); t.r(3, 3, 26, 4, WOOD['base'])   # изголовье
    t.r(2, 9, 28, 23, hx('#e8e0d0'))                                                                    # простыня
    t.r(5, 11, 22, 10, hx('#f6f2ea')); t.r(5, 11, 22, 2, hx('#ffffff')); t.r(5, 19, 22, 2, hx('#d2c8b8'))  # подушка
    t.r(15, 12, 2, 7, hx('#e2dacc'))
    t.r(2, 26, 28, 6, hx('#b04048')); t.r(2, 26, 28, 1, hx('#d06068'))                                 # край одеяла
    t.r(1, 9, 1, 23, OUT); t.r(30, 9, 1, 23, OUT)
    t.outline(); return t

def bed_bot():
    t = Tile()
    t.r(2, 0, 28, 26, hx('#b04048'))
    for y in (6, 14): t.r(3, y, 26, 1, hx('#8a2e36')); t.r(3, y + 1, 26, 1, hx('#d06068'))           # складки
    t.r(2, 0, 3, 26, hx('#c85860')); t.r(27, 0, 3, 26, hx('#8a2e36'))
    t.r(1, 24, 30, 7, WOOD['dark']); t.r(1, 24, 30, 1, WOOD['lite'])                                   # изножье
    for x in (2, 27): t.r(x, 30, 3, 2, WOOD['out'])
    t.r(1, 0, 1, 24, OUT); t.r(30, 0, 1, 24, OUT)
    t.outline(); return t

def dance(on):
    base = (hx('#6a2a7a'), hx('#a648c0'), hx('#e48af0')) if on else (hx('#1e3a7a'), hx('#2e62c0'), hx('#7ab4ff'))
    t = Tile(hx('#0e0a18'))
    t.r(1, 1, 30, 30, base[0]); t.r(3, 3, 26, 26, base[1])
    for k in range(10): t.r(3 + k, 3 + k, 26 - 2 * k, 26 - 2 * k, base[1] if k < 6 else base[2] if k < 9 else hx('#ffffff'))
    t.r(3, 3, 26, 1, base[2]); t.r(3, 3, 1, 26, base[2])
    t.r(5, 5, 6, 1, hx('#ffffff'))                                                                      # блик стекла
    return t

def metro_car():
    t = Tile()
    t.r(0, 2, 32, 28, hx('#7a8494')); t.r(0, 2, 32, 2, hx('#a8b0be')); t.r(0, 26, 32, 4, hx('#4a5262'))
    t.r(3, 7, 11, 9, hx('#1a2230')); t.r(18, 7, 11, 9, hx('#1a2230'))                                  # окна
    t.r(4, 8, 9, 7, hx('#e8d49a')); t.r(19, 8, 9, 7, hx('#e8d49a'))
    t.r(4, 8, 9, 2, hx('#fff0c0')); t.r(19, 8, 9, 2, hx('#fff0c0'))
    t.r(8, 10, 2, 5, hx('#4a4038')); t.r(23, 11, 3, 4, hx('#4a4038'))                                 # силуэты пассажиров
    t.r(0, 19, 32, 3, hx('#c83a3a')); t.r(0, 19, 32, 1, hx('#e86060'))                                 # полоса
    t.r(15, 4, 2, 22, hx('#3a4252'))                                                                    # стык вагонов
    t.r(0, 30, 32, 2, OUT)
    return t

def crate():
    t = Tile()
    t.r(3, 6, 26, 24, WOOD['base']); t.r(3, 6, 26, 2, WOOD['hi']); t.r(3, 28, 26, 2, WOOD['dark'])
    for y in (12, 19): t.r(3, y, 26, 1, WOOD['dark'])
    t.r(3, 6, 3, 24, WOOD['lite']); t.r(26, 6, 3, 24, WOOD['dark'])
    for k in range(20): t.r(6 + k, 8 + k, 2, 1, WOOD['dark'])                                         # диагональ
    t.outline(); return t

CARD = [hx('#7a5a3a'), hx('#a07a50'), hx('#c49a68'), hx('#dcb888')]
def box(t, x, y, w, h):
    t.r(x, y, w, h, CARD[1]); t.r(x, y, w, 3, CARD[3]); t.r(x, y + 3, w, 1, CARD[0])
    t.r(x + w - 3, y + 3, 3, h - 3, CARD[0]); t.r(x + w // 2 - 1, y, 2, 3, CARD[2])
    t.r(x + 3, y + 7, w // 3, 2, hx('#e8e0d0'))                                                        # наклейка
    t.r(x + 2, y + h - 4, w - 5, 1, hx('#b48c5a'))

def boxes():
    t = Tile(); box(t, 2, 14, 18, 16); box(t, 15, 18, 15, 12); box(t, 6, 3, 14, 12); t.outline(); return t

def files():
    t = Tile()
    for i, (x, y) in enumerate(((2, 16), (16, 16), (9, 4))):
        t.r(x, y, 14, 13, hx('#dcd4c0')); t.r(x, y, 14, 2, hx('#f2ece0')); t.r(x + 11, y + 2, 3, 11, hx('#b8ae98'))
        t.r(x + 3, y + 5, 7, 3, hx('#4a4a5a')); t.r(x + 5, y + 10, 3, 2, hx('#2a2a34'))
    t.outline(); return t

def sofa():
    t = Tile()
    t.r(1, 4, 30, 12, hx('#5a1e3a')); t.r(1, 4, 30, 2, hx('#8a3a5a'))                                  # спинка
    t.r(1, 15, 30, 13, hx('#7a2a4a')); t.r(3, 16, 12, 9, hx('#8e3456')); t.r(17, 16, 12, 9, hx('#8e3456'))
    t.r(3, 16, 12, 1, hx('#b05a7a')); t.r(17, 16, 12, 1, hx('#b05a7a'))
    t.r(1, 10, 3, 18, hx('#4a1630')); t.r(28, 10, 3, 18, hx('#4a1630'))
    t.r(3, 28, 2, 3, OUT); t.r(27, 28, 2, 3, OUT)
    t.outline(); return t

put(7, bed_top()); put(8, bed_bot()); put(52, dance(False)); put(53, dance(True)); put(83, metro_car())
put(142, crate()); put(143, boxes()); put(152, files()); put(58, sofa())
SHEET.save(PATH)
print('ok')
