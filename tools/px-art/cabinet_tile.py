# Тайл 152 (boxes_files): вместо стопки серых кубиков — металлический картотечный шкаф с папками сверху.
# Запуск из корня проекта: python3 tools/px-art/cabinet_tile.py
import sys
from PIL import Image
PATH = sys.argv[1] if len(sys.argv) > 1 else 'assets/px/tiles/stub_16.png'
SH = Image.open(PATH).convert('RGBA')
def hx(s): s = s.lstrip('#'); return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), 255)
t = Image.new('RGBA', (32, 32), (0, 0, 0, 0)); P = t.load()
def r(x, y, w, h, c):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            if 0 <= xx < 32 and 0 <= yy < 32: P[xx, yy] = c
M = [hx('#3e4250'), hx('#5c6272'), hx('#7a8092'), hx('#9aa0b0'), hx('#c0c4d0')]
r(4, 7, 24, 24, M[1]); r(4, 7, 24, 2, M[3]); r(25, 9, 3, 22, M[0]); r(4, 9, 2, 22, M[2])      # корпус
for y in (10, 17, 24):                                                                        # три ящика
    r(7, y, 17, 6, M[2]); r(7, y, 17, 1, M[3]); r(7, y + 5, 17, 1, M[0])
    r(13, y + 2, 5, 2, M[0]); r(14, y + 2, 3, 1, M[4])                                        # ручка
    r(9, y + 1, 3, 2, hx('#e8e0c8'))                                                          # ярлычок
r(4, 30, 24, 1, M[0])
# стопка папок сверху
for k, (c1, c2) in enumerate(((hx('#c8a050'), hx('#e4c070')), (hx('#5a7aa8'), hx('#7a9ac8')), (hx('#a84a3a'), hx('#c86a5a')))):
    r(7 + k, 4 - k, 16, 3, c1); r(7 + k, 4 - k, 16, 1, c2)
r(9, 5, 14, 1, hx('#f2ece0'))                                                                 # торчащий лист
# контур
A = [[P[x, y][3] > 0 for x in range(32)] for y in range(32)]
for y in range(32):
    for x in range(32):
        if not A[y][x] and any(0 <= x + dx < 32 and 0 <= y + dy < 32 and A[y + dy][x + dx] for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))):
            P[x, y] = hx('#16121c')
SH.paste(Image.new('RGBA', (32, 32), (0, 0, 0, 0)), ((152 % 16) * 32, (152 // 16) * 32))
SH.paste(t, ((152 % 16) * 32, (152 // 16) * 32))
SH.save(PATH); print('ok')
