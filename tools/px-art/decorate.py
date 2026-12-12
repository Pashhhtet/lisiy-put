# Объёмные стены и детали на картах: стены → карниз/панель/кромка по материалу, ковры → 3×3 с каймой,
# картины/постеры на стены, вазы/растения/ящики у стен (с проверкой проходимости), свойства тайлов в .tsj.
# Запуск из корня проекта: python3 decorate.py <tilenames.json>
import json, random, sys
from collections import deque

NAMES = {int(k): v for k, v in json.load(open(sys.argv[1])).items()}
GID = {v: k + 1 for k, v in NAMES.items()}
name_of = lambda g: NAMES.get((g & 0x1fffffff) - 1, '')

WALLS = {'wall_wood_top', 'wall_wood_fr', 'wall_mia', 'club_wall_top', 'club_wall_fr', 'chapel_wall', 'metro_wall', 'solid_black', 'bldg_dark', 'bldg_brick'}
SPECIAL = {'window_day', 'window_night', 'corkboard', 'cork_torn', 'mirror_fog', 'fox_mosaic', 'staff_door', 'picture_wall', 'clock_wall'}
MATERIAL = {'home': 'wood', 'archive': 'wood', 'showroom': 'wood', 'dollroom': 'wood', 'mia_apt': 'paper', 'darkroom': 'darkroom',
            'pawnshop': 'brick', 'police': 'police', 'chapel': 'plaster', 'station': 'metro', 'sanctum': 'stone', 'party': 'club', 'editorial': 'paper', 'hospital': 'police'}
THEME = {
 'home':     (['painting_land', 'clock_round', 'wall_shelf', 'icon_small', 'mirror_round'], ['vase_eustoma', 'plant_big', 'books_stack', 'coat_rack', 'armchair', 'floor_lamp', 'vase_eustoma']),
 'mia_apt':  (['painting_portrait', 'poster_neon', 'wall_shelf', 'mirror_round', 'painting_land'], ['vase_eustoma', 'plant_big', 'floor_lamp', 'books_stack', 'boxes', 'armchair', 'tv_old', 'radiator', 'coat_rack']),
 'darkroom': (['pipes', 'notice_board', 'poster_missing', 'wall_shelf'], ['boxes', 'crate', 'boxes_files']),
 'archive':  (['clock_round', 'notice_board', 'painting_portrait'], ['boxes_files', 'books_stack', 'plant_big', 'floor_lamp', 'boxes_files']),
 'pawnshop': (['pipes', 'wall_shelf', 'painting_land', 'clock_round', 'poster_neon'], ['crate', 'boxes', 'tv_old', 'umbrella', 'vase_tall', 'armchair']),
 'police':   (['notice_board', 'poster_missing', 'clock_round', 'painting_portrait'], ['boxes_files', 'plant_big', 'radiator', 'coat_rack', 'umbrella']),
 'chapel':   (['icon_small', 'icon_small', 'painting_portrait'], ['candle_stand', 'vase_tall', 'candle_stand']),
 'station':  (['poster_missing', 'pipes', 'clock_round', 'notice_board'], ['crate', 'boxes', 'umbrella']),
 'sanctum':  (['mirror_round'], ['candle_stand', 'vase_tall', 'crate', 'candle_stand']),
 'party':    (['poster_neon', 'garland', 'mirror_round', 'poster_neon'], ['plant_big', 'armchair', 'floor_lamp']),
 'editorial': (['notice_board', 'clock_round', 'painting_land', 'poster_missing', 'wall_shelf'], ['books_stack', 'boxes_files', 'plant_big', 'floor_lamp', 'vase_eustoma']),
 'hospital':  (['clock_round', 'notice_board', 'painting_land'], ['plant_big', 'umbrella', 'boxes', 'radiator']),
 'city':     (['poster_missing', 'poster_neon', 'notice_board'], ['crate', 'boxes', 'plant_big']),
 'mia_yard': (['poster_missing', 'notice_board'], ['crate', 'boxes', 'plant_big', 'umbrella']),
 'lowtown':  (['poster_missing'], ['crate', 'boxes']),
}
SOLID_FLOOR = {'vase_eustoma', 'vase_tall', 'plant_big', 'floor_lamp', 'books_stack', 'crate', 'boxes', 'armchair', 'coat_rack', 'tv_old', 'radiator', 'fridge', 'umbrella', 'candle_stand', 'sink_k', 'boxes_files'}

def tsj_props(tsj):
    t = json.load(open(tsj)); have = {e['id']: e for e in t.get('tiles', [])}
    for i, n in NAMES.items():
        if i < 92: continue
        solid = n.startswith(('face_', 'wtop_')) or n in SOLID_FLOOR
        surf = 'wood' if n.startswith('rug') else 'stone'
        have[i] = {'id': i, 'properties': [{'name': 'solid', 'type': 'bool', 'value': solid}, {'name': 'surf', 'type': 'string', 'value': surf}]}
    t['tiles'] = [have[k] for k in sorted(have)]
    t.update(tilewidth=32, tileheight=32, imagewidth=512, imageheight=512, tilecount=256, columns=16)
    json.dump(t, open(tsj, 'w'), ensure_ascii=False, indent=1)
    return {e['id']: any(p['name'] == 'solid' and p['value'] for p in e.get('properties', [])) for e in t['tiles']}

def process(mid, solid_of):
    p = f'data/maps/{mid}.tmj'; m = json.load(open(p)); W, H = m['width'], m['height']
    L = {l['name']: l for l in m['layers'] if l['type'] == 'tilelayer'}
    walls, ground, decor = L['walls']['data'], L['ground']['data'], L['decor']['data']
    col = L.get('collisions', {'data': [0] * (W * H)})['data']
    ents = [o for l in m['layers'] if l['type'] == 'objectgroup' for o in l['objects']]
    rnd = random.Random(mid)
    at = lambda x, y: y * W + x
    inb = lambda x, y: 0 <= x < W and 0 <= y < H
    def is_wall(x, y):
        if not inb(x, y): return True
        n = name_of(walls[at(x, y)]); return n in WALLS or n in SPECIAL or n.startswith(('face_', 'wtop_'))
    mat = MATERIAL.get(mid)
    faces_low, faces_up = set(), set()
    if mat:
        for y in range(H):
            for x in range(W):
                if not is_wall(x, y): continue
                if not is_wall(x, y + 1):
                    faces_low.add((x, y))
                    if is_wall(x, y - 1) and inb(x, y - 1): faces_up.add((x, y - 1))
        faces_up -= faces_low
        new = list(walls)
        for y in range(H):
            for x in range(W):
                i = at(x, y); n = name_of(walls[i])
                if not is_wall(x, y) or n in SPECIAL: continue
                if (x, y) in faces_low: new[i] = GID[f'face_{mat}_low']
                elif (x, y) in faces_up: new[i] = GID[f'face_{mat}_up']
                else:
                    mask = 0
                    for bit, (dx, dy) in ((1, (0, -1)), (2, (1, 0)), (4, (0, 1)), (8, (-1, 0))):
                        nx, ny = x + dx, y + dy
                        if inb(nx, ny) and (not is_wall(nx, ny) or ((nx, ny) in faces_up and bit == 4)): mask |= bit
                    new[i] = GID[f'wtop_{mask}']
        L['walls']['data'] = walls = new
    # ковры: прямоугольники rug_red → 3×3 с каймой
    rug = GID.get('rug_red') and GID['rug_red']
    for y in range(H):
        for x in range(W):
            if (ground[at(x, y)] & 0x1fffffff) != rug: continue
            r = lambda dx, dy: inb(x + dx, y + dy) and (ground[at(x + dx, y + dy)] & 0x1fffffff) in (rug,) or (inb(x + dx, y + dy) and name_of(ground[at(x + dx, y + dy)]).startswith('rug_'))
            v = ('n' if not r(0, -1) else '') + ('s' if not r(0, 1) else '')
            h = ('w' if not r(-1, 0) else '') + ('e' if not r(1, 0) else '')
            key = {'': 'rug_c', 'n': 'rug_n', 's': 'rug_s', 'w': 'rug_w', 'e': 'rug_e', 'nw': 'rug_nw', 'ne': 'rug_ne', 'sw': 'rug_sw', 'se': 'rug_se'}.get(v + h)
            if key: ground[at(x, y)] = GID[key]
    if mid not in THEME: json.dump(m, open(p, 'w'), ensure_ascii=False); return 0, 0
    wall_items, floor_items = THEME[mid]
    occupied = {(int(o['x'] // 16), int(o['y'] // 16)) for o in ents}
    doors = [(int(o['x'] // 16), int(o['y'] // 16)) for o in ents if o.get('type') == 'door']
    near_door = lambda x, y: any(abs(x - dx) <= 1 and abs(y - dy) <= 2 for dx, dy in doors)
    # картины — на верхнюю половину стены (или на панель, если стена в один ряд)
    nw = 0
    spots = sorted(faces_low) if mat else [(x, y) for y in range(H) for x in range(W) if is_wall(x, y) and inb(x, y + 1) and not is_wall(x, y + 1)]
    last = -9
    for (x, y) in spots:
        tx, ty = (x, y - 1) if (x, y - 1) in faces_up else (x, y)
        if name_of(walls[at(x, y)]) in SPECIAL or decor[at(tx, ty)] or (tx, ty) in occupied or near_door(x, y + 1): continue
        if abs(x - last) < 3 and rnd.random() < 0.85: continue
        if rnd.random() < (0.55 if mat else 0.2):
            decor[at(tx, ty)] = GID[rnd.choice(wall_items)]; last = x; nw += 1
    # вещи на пол у стен с проверкой проходимости
    def solid(x, y):
        if not inb(x, y): return True
        if col[at(x, y)]: return True
        for d in (ground, walls, decor):
            g = d[at(x, y)] & 0x1fffffff
            if g and solid_of.get(g - 1): return True
        return False
    def reachable(block):
        start = next(((x, y) for (x, y) in doors if not solid(x, y)), None)
        if start is None:
            start = next(((x, y) for y in range(H) for x in range(W) if not solid(x, y) and (x, y) not in block), None)
        seen = {start}; q = deque([start])
        while q:
            x, y = q.popleft()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (x + dx, y + dy)
                if n not in seen and inb(*n) and not solid(*n) and n not in block: seen.add(n); q.append(n)
        return seen
    base = reachable(set())
    targets = [(int(o['x'] // 16), int(o['y'] // 16)) for o in ents if o.get('type') in ('act', 'npc', 'door', 'trace')]
    def ok(seen):
        for (x, y) in targets:
            if (x, y) in base and (x, y) not in seen: return False
            if not any((x + dx, y + dy) in seen for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))) and \
               any((x + dx, y + dy) in base for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))): return False
        return len(seen) >= len(base) - len(placed) - 1
    cand = [(x, y) for (x, y) in base if (is_wall(x, y - 1) or is_wall(x - 1, y) or is_wall(x + 1, y))
            and not decor[at(x, y)] and (x, y) not in occupied and not near_door(x, y)
            and not any((x, y) == (tx, ty) for tx, ty in targets)]
    rnd.shuffle(cand)
    target_n = max(3, len(base) // (9 if mat else 30))
    placed = set()
    for (x, y) in cand:
        if len(placed) >= target_n: break
        if any(abs(x - px) + abs(y - py) <= 1 for px, py in placed): continue
        trial = placed | {(x, y)}
        if ok(reachable(trial)):
            placed = trial; decor[at(x, y)] = GID[rnd.choice(floor_items)]
    json.dump(m, open(p, 'w'), ensure_ascii=False)
    return nw, len(placed)

if __name__ == '__main__':
    solid_of = tsj_props('assets/px/tiles/stub_16.tsj')
    import glob
    only = sys.argv[2:]  # можно указать карты: decorate.py tilenames.json editorial hospital
    for p in sorted(glob.glob('data/maps/*.tmj')):
        mid = p.split('/')[-1][:-4]
        if only and mid not in only: continue
        if mid in ('village',):
            process(mid, solid_of); continue
        print(mid, 'картин/вещей:', process(mid, solid_of))
