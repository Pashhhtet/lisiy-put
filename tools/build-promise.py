# Тайная комната «Обещание» за полкой бара «В тумане» (data/maps/sec_promise.tmj). Запуск из корня: python3 tools/build-promise.py
import json
W, H = 11, 8
g = lambda i: i + 1 if i >= 0 else 0
def grid(v=0): return [[v] * W for _ in range(H)]
ground = grid(g(0)); walls = grid(0); decor = grid(0); col = grid(0)
for x in range(W): walls[0][x] = g(97); walls[1][x] = g(98); col[0][x] = col[1][x] = 1
walls[1][3] = g(6); walls[1][7] = g(6)                       # окна с ночным городом
for y in range(H): walls[y][0] = walls[y][W - 1] = g(111) if y < 2 or y == H - 1 else 0
for y in range(2, H - 1): walls[y][0] = g(113); walls[y][W - 1] = g(119); col[y][0] = col[y][W - 1] = 1
for x in range(W): walls[H - 1][x] = g(112); col[H - 1][x] = 1
walls[H - 1][0] = walls[H - 1][W - 1] = g(111); walls[H - 1][4] = g(114); walls[H - 1][5] = 0; walls[H - 1][6] = g(120)
col[H - 1][5] = 0; ground[H - 1][5] = g(4)
for x in (4, 5): decor[2][x] = g(181); decor[3][x] = g(182); col[2][x] = col[3][x] = 1      # кровать в лепестках
decor[2][8] = g(183); col[2][8] = 1                                                          # столик с букетом
decor[2][2] = g(137); col[2][2] = 1                                                          # эустомы в вазе
decor[2][1] = g(140); col[2][1] = 1; decor[2][9] = g(140); col[2][9] = 1                     # торшеры
for (x, y) in ((3, 4), (6, 4), (4, 5), (7, 5), (5, 6), (2, 5), (8, 4), (3, 6)): decor[y][x] = g(184)   # лепестки дорожкой
flat = lambda a: [v for row in a for v in row]
def obj(i, typ, name, x, y, w=16, h=16, **p):
    o = {"id": i, "name": name, "type": typ, "visible": True, "x": x * 16, "y": y * 16, "width": w, "height": h, "rotation": 0}
    if p: o["properties"] = [{"name": k, "type": "int" if isinstance(v, int) and not isinstance(v, bool) else "bool" if isinstance(v, bool) else "float" if isinstance(v, float) else "string", "value": v} for k, v in p.items()]
    return o
ents = [
    obj(1, "light", "lamp_l", 1, 2, r=64, color="#ffc890", a=0.6, flick=False),
    obj(2, "light", "lamp_r", 9, 2, r=64, color="#ffc890", a=0.6, flick=False),
    obj(3, "light", "bed_glow", 5, 3, r=58, color="#ff9aa8", a=0.35, flick=False),
    obj(4, "act", "note", 4, 2, w=32, h=32, run="sec_promise_note"),
    obj(5, "act", "bouquet", 8, 2, run="sec_promise_bouquet"),
    obj(6, "act", "eustoma", 2, 2, run="sec_promise_eustoma"),
    obj(7, "act", "window", 7, 1, run="sec_promise_window"),
    obj(8, "door", "exit", 5, 7, run="sec_promise_exit"),
]
props = [("id", "string", "sec_promise"), ("music", "string", "memory"), ("amb", "string", "home"), ("light", "string", "interior"),
         ("dark", "color", "#2a1620"), ("bg", "color", "#090710"), ("fx", "string", "balloons,dust"), ("enter", "string", "sec_promise_enter")]
m = {"compressionlevel": -1, "height": H, "width": W, "infinite": False, "orientation": "orthogonal", "renderorder": "right-down",
     "tiledversion": "1.10.2", "tileheight": 16, "tilewidth": 16, "type": "map", "version": "1.10",
     "properties": [{"name": n, "type": t, "value": v} for n, t, v in props],
     "tilesets": [{"firstgid": 1, "source": "../../assets/px/tiles/stub_16.tsj"}],
     "layers": [{"id": k + 1, "name": n, "type": "tilelayer", "visible": n != "collisions", "opacity": 1, "width": W, "height": H, "x": 0, "y": 0, "data": flat(a)}
                for k, (n, a) in enumerate((("ground", ground), ("walls", walls), ("decor", decor), ("above", grid(0)), ("collisions", col)))]
     + [{"id": 6, "name": "entities", "type": "objectgroup", "visible": True, "opacity": 1, "objects": ents}],
     "nextobjectid": 9}
json.dump(m, open("data/maps/sec_promise.tmj", "w"), ensure_ascii=False)
print("ok")
