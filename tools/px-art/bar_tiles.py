# Бар «В тумане»: стойка, полка с бутылками, игровой автомат (верх/низ), меловое меню.
# Запуск из корня: python3 tools/px-art/bar_tiles.py   (пишет id 176–180 в assets/px/tiles/stub_16.png)
import sys
sys.path.insert(0, 'tools/px-art')
from village_tiles import Tile, hx, put, SHEET, PATH, WOOD
OUT = hx('#16121c')

def counter():
    t = Tile()
    t.r(0, 4, 32, 8, WOOD['lite']); t.r(0, 4, 32, 2, WOOD['hi']); t.r(0, 11, 32, 1, WOOD['out'])    # столешница
    t.r(0, 12, 32, 18, WOOD['dark'])
    for x in range(1, 32, 8): t.r(x, 12, 1, 18, WOOD['out']); t.r(x + 1, 12, 1, 18, WOOD['base'])    # доски
    t.r(0, 24, 32, 2, hx('#c8a050')); t.r(0, 24, 32, 1, hx('#f0d080'))                               # латунная планка
    t.r(0, 30, 32, 2, OUT)
    return t

def shelf():
    t = Tile(hx('#2a1c22'))
    for y in (13, 27): t.r(0, y, 32, 3, WOOD['base']); t.r(0, y, 32, 1, WOOD['hi'])
    cols = ['#4fa860', '#c8503a', '#e8b040', '#6a7ad0', '#c870c0', '#e8e0d0']
    for row, base in ((0, 13), (1, 27)):
        x = 2 + row * 2
        for k in range(5):
            c = hx(cols[(k + row * 2) % len(cols)]); h = 8 + (k * 3 + row) % 4
            t.r(x, base - h, 4, h, c); t.r(x + 1, base - h - 3, 2, 3, c); t.r(x, base - h + 2, 1, h - 3, hx('#ffffff', 120))
            x += 6
    return t

def arcade_top():
    t = Tile()
    t.r(3, 0, 26, 32, hx('#2a1840')); t.r(3, 0, 2, 32, hx('#4a2c70')); t.r(27, 0, 2, 32, hx('#1a1028'))
    t.r(5, 1, 22, 6, hx('#ff4fa8')); t.r(5, 1, 22, 1, hx('#ffb0d8'))                                  # подсвеченная вывеска
    for x in (8, 12, 16, 20): t.r(x, 3, 2, 2, hx('#fff0f8'))
    t.r(6, 10, 20, 18, hx('#0e1a14'))                                                                  # экран
    t.r(7, 11, 18, 16, hx('#1e3a2a'))
    for (x, y, w, h) in ((8, 13, 6, 2), (16, 12, 2, 7), (9, 20, 9, 2), (20, 21, 3, 4)): t.r(x, y, w, h, hx('#3a6a4a'))   # стены карты
    t.r(12, 16, 2, 2, hx('#ff5050')); t.r(21, 14, 2, 2, hx('#ff5050')); t.r(15, 23, 2, 2, hx('#ffd84f'))  # мишени и бомба
    t.r(18, 18, 3, 1, hx('#e8f0e8')); t.r(19, 17, 1, 3, hx('#e8f0e8'))                                  # прицел
    t.r(7, 11, 18, 1, hx('#5a9a7a'))
    t.outline(OUT); return t

def arcade_bottom():
    t = Tile()
    t.r(3, 0, 26, 30, hx('#2a1840')); t.r(3, 0, 2, 30, hx('#4a2c70')); t.r(27, 0, 2, 30, hx('#1a1028'))
    t.r(2, 2, 28, 8, hx('#3a2458')); t.r(2, 2, 28, 1, hx('#6a4a90'))                                  # пульт
    t.r(7, 3, 2, 4, hx('#c8c8d0')); t.r(6, 2, 4, 2, hx('#e83a3a'))                                     # джойстик
    for x, c in ((15, '#e83a3a'), (19, '#4fd8ff'), (23, '#ffd84f')): t.r(x, 5, 3, 3, hx(c)); t.r(x, 5, 3, 1, hx('#ffffff', 150))
    t.r(13, 15, 6, 7, hx('#1a1028')); t.r(15, 16, 2, 4, hx('#ffd84f'))                                 # монетоприёмник
    for y in (12, 24): t.r(5, y, 22, 1, hx('#ff4fa8', 160))
    t.r(3, 30, 26, 2, OUT)
    t.outline(OUT); return t

def menu():
    t = Tile()
    t.r(3, 3, 26, 24, WOOD['dark']); t.r(5, 5, 22, 20, hx('#1e2a24'))
    for y, w in ((8, 14), (12, 18), (15, 12), (19, 16), (22, 10)): t.r(7, y, w, 1, hx('#e8e4d8', 200))
    t.r(22, 8, 3, 3, hx('#ff8a3d')); t.r(23, 7, 1, 1, hx('#ffd0a0'))                                  # рыжий хвостик на доске
    t.outline(OUT); return t

put(176, counter()); put(177, shelf()); put(178, arcade_top()); put(179, arcade_bottom()); put(180, menu())
SHEET.save(PATH)
print('ok')
