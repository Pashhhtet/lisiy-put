# Карта бара «В тумане» (data/maps/bar.tmj). Запуск из корня: python3 tools/build-bar.py
import json
W, H = 14, 10
g = lambda i: i + 1 if i >= 0 else 0
def grid(v=0): return [[v] * W for _ in range(H)]
ground = grid(g(0)); walls = grid(0); decor = grid(0); col = grid(0)
for x in range(W): walls[0][x] = g(97); walls[1][x] = g(98); col[0][x] = col[1][x] = 1
walls[0][0] = walls[0][W - 1] = walls[1][0] = walls[1][W - 1] = g(111)
for y in range(2, H - 1): walls[y][0] = g(113); walls[y][W - 1] = g(119); col[y][0] = col[y][W - 1] = 1
for x in range(W): walls[H - 1][x] = g(112); col[H - 1][x] = 1
walls[H - 1][0] = walls[H - 1][W - 1] = g(111); walls[H - 1][6] = g(114); walls[H - 1][7] = 0; walls[H - 1][8] = g(120)
col[H - 1][7] = 0; ground[H - 1][7] = g(4)
for x in range(2, 6): walls[1][x] = g(177)                     # полки с бутылками за стойкой
decor[1][9] = g(180)                                             # меню на стене
for x in range(1, 7): decor[3][x] = g(176); col[3][x] = 1; col[2][x] = 1   # стойка, за ней бармен
decor[2][12] = g(178); decor[3][12] = g(179); col[2][12] = col[3][12] = 1   # автомат
for (x, y) in ((8, 5), (11, 6)):                                 # столики со стульями
    decor[y][x] = g(13); col[y][x] = 1; decor[y][x - 1] = g(14); col[y][x - 1] = 1
decor[7][1] = g(58); decor[8][1] = g(58); col[7][1] = col[8][1] = 1          # диванчик
for (x, y) in ((1, 5), (12, 8), (8, 2)): decor[y][x] = g(139); col[y][x] = 1  # растения
decor[0][3] = g(140); decor[0][10] = g(140)
flat = lambda a: [v for row in a for v in row]
def obj(i, typ, name, x, y, w=16, h=16, **p):
    o = {"id": i, "name": name, "type": typ, "visible": True, "x": x * 16, "y": y * 16, "width": w, "height": h, "rotation": 0}
    if p: o["properties"] = [{"name": k, "type": "int" if isinstance(v, int) and not isinstance(v, bool) else "bool" if isinstance(v, bool) else "float" if isinstance(v, float) else "string", "value": v} for k, v in p.items()]
    return o
ents = [
    obj(1, "light", "lamp1", 3, 2, r=70, color="#ffb070", a=0.55, flick=False),
    obj(2, "light", "lamp2", 10, 6, r=60, color="#ffc890", a=0.5, flick=False),
    obj(3, "light", "arcade_glow", 12, 3, r=46, color="#ff4fa8", a=0.45, flick=True),
    obj(4, "npc", "tuman", 3, 2, char="bartender", dir="down", talk='[{"run":"bar_tender"}]', reach=40),
    obj(5, "act", "menu", 9, 1, run="bar_menu"),
    obj(6, "act", "arcade", 12, 2, h=32, run="bar_arcade"),
    obj(7, "act", "shelf", 2, 1, w=64, run="bar_shelf"),
    obj(8, "act", "sofa", 1, 7, h=32, run="bar_sofa"),
    obj(9, "act", "table", 8, 5, run="bar_table"),
    obj(10, "act", "radio", 11, 6, run="bar_radio"),
    obj(11, "door", "bar_exit", 7, 9, run="bar_exit"),
]
m = {"compressionlevel": -1, "height": H, "width": W, "infinite": False, "orientation": "orthogonal", "renderorder": "right-down",
     "tiledversion": "1.10.2", "tileheight": 16, "tilewidth": 16, "type": "map", "version": "1.10",
     "properties": [{"name": "id", "type": "string", "value": "bar"}, {"name": "music", "type": "string", "value": "home"},
                    {"name": "amb", "type": "string", "value": "home"}, {"name": "light", "type": "string", "value": "interior"},
                    {"name": "dark", "type": "color", "value": "#2a1a22"}, {"name": "bg", "type": "color", "value": "#090710"},
                    {"name": "fx", "type": "string", "value": "haze"}, {"name": "enter", "type": "string", "value": "bar_enter"}],
     "tilesets": [{"firstgid": 1, "source": "../../assets/px/tiles/stub_16.tsj"}],
     "layers": [{"id": k + 1, "name": n, "type": "tilelayer", "visible": n != "collisions", "opacity": 1, "width": W, "height": H, "x": 0, "y": 0, "data": flat(a)}
                for k, (n, a) in enumerate((("ground", ground), ("walls", walls), ("decor", decor), ("above", grid(0)), ("collisions", col)))]
     + [{"id": 6, "name": "entities", "type": "objectgroup", "visible": True, "opacity": 1, "objects": ents}],
     "nextobjectid": 12}
json.dump(m, open("data/maps/bar.tmj", "w"), ensure_ascii=False)
print("ok")
