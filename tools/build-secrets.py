#!/usr/bin/env python3
"""Пять тайников главы 1: карты (data/maps/sec_*.tmj), входы в старых картах, сценарии (data/ch1/secrets.json),
предметы, документы, подключение в data/game.json. Запуск из корня проекта: python3 tools/build-secrets.py
Скрипт можно запускать повторно: он заменяет только своё (объекты sec_* в картах, ключи sec_* в данных)."""
import json, os

ROOT = os.getcwd()
def P(*a): return os.path.join(ROOT, *a)
def rj(p): return json.load(open(P(p), encoding='utf-8'))
def wj(p, d, indent=2): json.dump(d, open(P(p), 'w', encoding='utf-8'), ensure_ascii=False, indent=indent)

NAMES = {v: int(k) for k, v in rj('tools/px-art/tilenames.json').items()}
def G(name): return NAMES[name] + 1  # gid в тайлсете stub_16 (firstgid 1)

FACES = {'stone': ('face_stone_up', 'face_stone_low'), 'plaster': ('face_plaster_up', 'face_plaster_low'),
         'club': ('face_club_up', 'face_club_low'), 'brick': ('face_brick_up', 'face_brick_low'),
         'wood': ('face_wood_up', 'face_wood_low'), 'metro': ('face_metro_up', 'face_metro_low')}

def build_map(mid, W, H, ground, face, rows, legend, ents, props):
    """rows — внутренность комнаты (W-2)×(H-3), начиная со строки 2; legend: символ → имя тайла декора."""
    N = W * H
    gnd = [G(ground)] * N
    walls = [0] * N; col = [0] * N; dec = [0] * N
    up, low = FACES[face]
    door_x = W // 2
    for x in range(W):
        walls[x] = G('wtop_0') if x in (0, W - 1) else G(up)
        walls[W + x] = G('wtop_0') if x in (0, W - 1) else G(low)
        col[x] = col[W + x] = 1
    for y in range(2, H - 1):
        walls[y * W] = G('wtop_2'); walls[y * W + W - 1] = G('wtop_8')
        col[y * W] = col[y * W + W - 1] = 1
    b = (H - 1) * W
    for x in range(W):
        if x == door_x: continue
        walls[b + x] = G('wtop_0') if x in (0, W - 1) else G('wtop_3') if x == door_x - 1 else G('wtop_9') if x == door_x + 1 else G('wtop_1')
        col[b + x] = 1
    gnd[b + door_x] = G('door_mat') if ground in ('wood_floor', 'club_floor') else gnd[b + door_x]
    for ry, line in enumerate(rows):
        for rx, ch in enumerate(line):
            if ch in legend:
                x, y = rx + 1, ry + 2
                t = legend[ch]
                if isinstance(t, tuple): t, layer = t
                else: layer = 'decor'
                if layer == 'ground': gnd[y * W + x] = G(t)
                elif layer == 'wall': dec[(1 if y < 2 else y) * W + x] = G(t)
                else: dec[y * W + x] = G(t)
    # настенные украшения — на нижнем ряду стены (строка 1)
    for x, t in props.get('wall', []):
        dec[W + x] = G(t)
    objs = []
    oid = 1
    def obj(name, typ, x, y, pr):
        nonlocal oid
        o = {'id': oid, 'name': name, 'type': typ, 'visible': True, 'x': x * 16, 'y': y * 16, 'width': 16, 'height': 16,
             'properties': [{'name': k, 'type': ('bool' if isinstance(v, bool) else 'int' if isinstance(v, int) else 'float' if isinstance(v, float) else 'string'), 'value': v} for k, v in pr.items()]}
        oid += 1; objs.append(o)
    for (x, y, r, c, a) in props.get('lights', []):
        obj('light', 'light', x, y, {'r': r, 'color': c, 'a': a, 'flick': True, 'beam': False})
    for e in ents:
        obj(e[0], e[1], e[2], e[3], e[4])
    back = props['back']
    obj('to_' + back[0], 'door', door_x, H - 1, {'to': back[0], 'tx': back[1], 'ty': back[2], 'dir': back[3]})
    mp = [{'name': 'id', 'type': 'string', 'value': mid}, {'name': 'music', 'type': 'string', 'value': props['music']},
          {'name': 'amb', 'type': 'string', 'value': props.get('amb', 'home')}, {'name': 'light', 'type': 'string', 'value': 'interior'},
          {'name': 'dark', 'type': 'color', 'value': props.get('dark', '#120e1c')}, {'name': 'bg', 'type': 'color', 'value': '#07050c'},
          {'name': 'fx', 'type': 'string', 'value': 'dust'}, {'name': 'enter', 'type': 'string', 'value': mid + '_enter'}]
    def tl(i, name, data, vis=True):
        return {'id': i, 'name': name, 'type': 'tilelayer', 'visible': vis, 'opacity': 1 if vis else 0.5, 'width': W, 'height': H, 'x': 0, 'y': 0, 'data': data}
    m = {'compressionlevel': -1, 'width': W, 'height': H, 'infinite': False, 'orientation': 'orthogonal', 'renderorder': 'right-down',
         'tiledversion': '1.10.2', 'tilewidth': 16, 'tileheight': 16, 'type': 'map', 'version': '1.10', 'properties': mp,
         'tilesets': [{'firstgid': 1, 'source': '../../assets/px/tiles/stub_16.tsj'}],
         'layers': [tl(1, 'ground', gnd), tl(2, 'walls', walls), tl(3, 'decor', dec), tl(4, 'above', [0] * N), tl(5, 'collisions', col, False),
                    {'id': 6, 'name': 'entities', 'type': 'objectgroup', 'visible': True, 'opacity': 1, 'objects': objs}],
         'nextobjectid': oid}
    json.dump(m, open(P('data/maps', mid + '.tmj'), 'w', encoding='utf-8'), ensure_ascii=False)
    return door_x, H - 2

# ---------------- карты ----------------
SPAWN = {}
# 1. Нора под старым дубом (деревня)
SPAWN['sec_den'] = build_map('sec_den', 12, 9, 'dirt_path', 'stone', [
    '..c.S.c...',
    '..........',
    '.B..rrr..K',
    '....rrr...',
    '....rrr..m',
    '..........'],
    {'S': 'fox_shrine', 'c': 'candle_lit', 'B': 'basket', 'K': 'chest_closed', 'm': 'rock_moss', 'r': ('rug_c', 'ground')},
    [('den_shrine', 'act', 5, 2, {'run': 'sec_den_shrine'}), ('den_chest', 'act', 10, 4, {'run': 'sec_den_chest'}),
     ('den_basket', 'act', 2, 4, {'run': 'sec_den_basket'}), ('den_marks', 'trace', 8, 6, {'trace': 'writing', 'omen': True, 'run': 'sec_den_marks'})],
    {'music': 'village', 'dark': '#1a1208', 'back': ('village', 17, 12, 'down'), 'wall': [(3, 'picture_wall'), (8, 'garland')],
     'lights': [(3, 2, 56, '#ffb86c', 0.6), (7, 2, 56, '#ffb86c', 0.6)]})
# 2. Будка киномеханика кинотеатра «Заря» (город)
SPAWN['sec_zarya'] = build_map('sec_zarya', 12, 9, 'concrete_dark', 'plaster', [
    'P....X..BB',
    '..........',
    '.c.....t..',
    '.c........',
    '.....F...b',
    '..........'],
    {'P': 'tv_old', 'X': 'boxes_files', 'B': 'boxes', 'c': 'chair_wood', 't': 'table_wood', 'F': 'floor_lamp', 'b': 'crate'},
    [('zarya_projector', 'act', 1, 2, {'run': 'sec_zarya_projector'}), ('zarya_table', 'act', 8, 4, {'run': 'sec_zarya_table'}),
     ('zarya_reels', 'act', 9, 2, {'run': 'sec_zarya_reels'}), ('zarya_poster', 'act', 4, 2, {'run': 'sec_zarya_poster'})],
    {'music': 'tension', 'dark': '#14101c', 'back': ('city', 34, 25, 'down'), 'wall': [(4, 'poster_missing'), (7, 'poster_neon')],
     'lights': [(2, 3, 60, '#d8e6ff', 0.5), (6, 6, 50, '#ffc47a', 0.5)]})
# 3. Старая гримёрка «Неона» (клуб)
SPAWN['sec_neon'] = build_map('sec_neon', 10, 8, 'club_floor', 'club', [
    'A..L..ss',
    '........',
    '.b....P.',
    '......B.',
    '........'],
    {'A': 'armchair', 'L': 'floor_lamp', 's': 'club_sofa', 'b': 'boxes', 'P': 'plant_pot', 'B': 'books_stack'},
    [('neon_mirror', 'act', 2, 2, {'run': 'sec_neon_mirror'}), ('neon_polaroids', 'act', 6, 2, {'run': 'sec_neon_polaroids'}),
     ('neon_box', 'act', 2, 4, {'run': 'sec_neon_box'}), ('neon_books', 'act', 7, 5, {'run': 'sec_neon_books'})],
    {'music': 'party', 'dark': '#1a0f24', 'back': ('party', 2, 4, 'right'), 'wall': [(2, 'mirror_round'), (6, 'picture_wall'), (4, 'garland')],
     'lights': [(4, 2, 50, '#ff7ad9', 0.55), (7, 3, 40, '#7ad0ff', 0.45)]})
# 4. Кошачий подвал (двор Даши)
SPAWN['sec_basement'] = build_map('sec_basement', 12, 9, 'concrete_dark', 'brick', [
    'R....xx..b',
    '..........',
    '.o.......X',
    '..........',
    'bb..k.....',
    '..........'],
    {'R': 'radiator', 'x': 'crate', 'b': 'boxes', 'o': 'cat_bowl', 'X': 'boxes_files', 'k': 'basket'},
    [('base_stash', 'act', 10, 4, {'run': 'sec_base_stash'}), ('base_cats', 'act', 5, 6, {'run': 'sec_base_cats'}),
     ('base_wall', 'act', 3, 2, {'run': 'sec_base_wall'}), ('base_bowl', 'act', 2, 4, {'run': 'sec_base_bowl'})],
    {'music': 'night2', 'dark': '#100c16', 'back': ('mia_yard', 11, 6, 'down'), 'wall': [(1, 'pipes'), (2, 'pipes'), (8, 'pipes')],
     'lights': [(5, 4, 48, '#ffd08a', 0.45)]})
# 5. Святилище тринадцати лисиц (Нижний город)
SPAWN['sec_shrine'] = build_map('sec_shrine', 14, 10, 'ritual_stone', 'stone', [
    'c.c.c.S.c.c.',
    '............',
    'c....sss...c',
    '.....sss....',
    'c....sss...c',
    '............',
    '.c.c....c.c.'],
    {'S': 'fox_shrine', 'c': 'candle_lit', 's': ('ritual_spiral', 'ground')},
    [('shrine_main', 'act', 7, 2, {'run': 'sec_shrine_main'}), ('shrine_mosaic', 'act', 4, 2, {'run': 'sec_shrine_mosaic'}),
     ('shrine_circle', 'act', 7, 5, {'run': 'sec_shrine_circle'}), ('shrine_niche', 'act', 11, 7, {'run': 'sec_shrine_niche'})],
    {'music': 'sanctum', 'dark': '#0c0a14', 'back': ('lowtown', 20, 4, 'down'), 'wall': [(3, 'fox_mosaic'), (10, 'fox_mosaic')],
     'lights': [(3, 3, 60, '#ffb86c', 0.55), (10, 3, 60, '#ffb86c', 0.55), (7, 6, 70, '#ff8a5c', 0.5)]})

# ---------------- входы в старых картах ----------------
ENTRIES = {
    # карта: [(id объекта, тип, x, y, свойства)]
    'village': [('sec_den_trace', 'trace', 17, 11, {'trace': 'prints', 'omen': True, 'run': 'sec_den_find'}),
                ('sec_den_hole', 'act', 17, 11, {'if': '["tr_sec_den_trace"]', 'run': 'sec_den_go'})],
    'city': [('sec_zarya_trace', 'trace', 34, 23, {'trace': 'scratch', 'omen': True, 'run': 'sec_zarya_find'}),
             ('sec_zarya_door', 'act', 34, 24, {'if': '["tr_sec_zarya_trace"]', 'run': 'sec_zarya_go'})],
    'party': [('sec_neon_trace', 'trace', 1, 4, {'trace': 'hand', 'omen': True, 'run': 'sec_neon_find'}),
              ('sec_neon_panel', 'act', 1, 4, {'if': '["tr_sec_neon_trace"]', 'run': 'sec_neon_go'})],
    'mia_yard': [('sec_base_trace', 'trace', 11, 5, {'trace': 'prints', 'omen': True, 'run': 'sec_base_find'}),
                 ('sec_base_window', 'act', 11, 5, {'if': '["tr_sec_base_trace"]', 'run': 'sec_base_go'})],
    'lowtown': [('sec_shrine_trace', 'trace', 20, 2, {'trace': 'glint', 'omen': True, 'run': 'sec_shrine_find'}),
                ('sec_shrine_grate', 'act', 20, 2, {'if': '["tr_sec_shrine_trace"]', 'run': 'sec_shrine_go'})],
}
for mid, ents in ENTRIES.items():
    p = P('data/maps', mid + '.tmj')
    m = json.load(open(p, encoding='utf-8'))
    grp = next(l for l in m['layers'] if l['type'] == 'objectgroup')
    grp['objects'] = [o for o in grp['objects'] if not str(o.get('name', '')).startswith('sec_')]
    nid = max([o['id'] for o in grp['objects']] + [m.get('nextobjectid', 1)]) + 1
    for (name, typ, x, y, pr) in ents:
        grp['objects'].append({'id': nid, 'name': name, 'type': typ, 'visible': True, 'x': x * 16, 'y': y * 16, 'width': 16, 'height': 16, 'rotation': 0,
                               'properties': [{'name': k, 'type': 'bool' if isinstance(v, bool) else 'string', 'value': v} for k, v in pr.items()]})
        nid += 1
    m['nextobjectid'] = nid
    json.dump(m, open(p, 'w', encoding='utf-8'), ensure_ascii=False)

# ---------------- сценарии ----------------
def say(who, e, t, th=False):
    d = {'say': who, 'e': e, 't': t}
    if th: d['th'] = True
    return d
def T(t): return {'t': t}
def go(mid, d='up'):
    x, y = SPAWN[mid]
    return [{'sfx': 'door'}, {'go': mid, 'x': x, 'y': y, 'dir': d}]
def first(mid):  # первый вход в тайник засчитывает его
    return [{'if': ['!' + mid + '_seen'], 'then': [{'set': mid + '_seen'}, {'var': 'secrets', 'add': 1}, {'run': 'secret_count'}]}]
def once(flag, then, again):
    return [{'if': ['!' + flag], 'then': [{'set': flag}] + then, 'else': again}]

S = {}
S['secret_count'] = [
    {'sfx': 'quest'},
    {'if': ['var:secrets==1'], 'then': [{'toast': 'Тайник найден: 1 из 5'}, say('alena', 'happy', 'Первый тайник! Где-то должны быть ещё. Лисье чутьё (V) видит то, что другим не видно.', True)]},
    {'if': ['var:secrets==2'], 'then': [{'toast': 'Тайник найден: 2 из 5'}]},
    {'if': ['var:secrets==3'], 'then': [{'toast': 'Тайник найден: 3 из 5'}, say('alena', 'think', 'Три тайника, и в каждом что-то для меня. Как будто кто-то знал, что я буду искать.', True)]},
    {'if': ['var:secrets==4'], 'then': [{'toast': 'Тайник найден: 4 из 5'}]},
    {'if': ['var:secrets>=5'], 'then': [{'toast': 'Все тайники главы найдены: 5 из 5!'}, {'set': 'all_secrets'},
                                       say('alena', 'happy', 'Пять из пяти. Лисий Лог, «Заря», «Неон», подвал и святилище. Я нашла всё.', True)]},
]

# 1. Нора под дубом
S['sec_den_find'] = [
    T('У корней старого дуба лисьи следы уходят прямо под землю. Между корнями — узкий лаз, закрытый сухими листьями.'),
    say('alena', 'shock', 'Нора! Та самая, про которую мама в детстве говорила «туда не лазь». Я так её и не нашла тогда…', True),
    {'run': 'sec_den_go'}]
S['sec_den_go'] = [{'choice': [{'t': 'Пролезть в нору', 'do': go('sec_den')}, {'t': 'Не сейчас', 'do': [say('alena', 'calm', 'Лаз никуда не денется.', True)]}]}]
S['sec_den_enter'] = first('sec_den') + once('sec_den_intro', [
    T('Под корнями — целая комната. Сухо, пахнет землёй и воском. На полке у стены стоит лисий камень, а перед ним огарки свечей.'),
    say('alena', 'shock', 'Свечи тёплые. Кто-то был здесь совсем недавно.', True)], [])
S['sec_den_shrine'] = once('sec_den_shrine_seen', [
    T('Каменная лиса, такая же, как на площади, только маленькая. У подножия выцарапано тринадцать черточек, двенадцать из них перечёркнуты.'),
    say('alena', 'think', 'Тринадцать чёрточек. Тринадцать лет? Тринадцать лисичек? Мама, что вы тут считали?', True)],
    [T('Двенадцать перечёркнутых чёрточек и одна целая.')])
S['sec_den_chest'] = once('sec_den_chest_open', [
    T('В сундучке, обёрнутом в мамину старую шаль, лежит фотография и сложенный вчетверо листок.'),
    {'give': 'sec_mom_photo'}, {'doc': 'doc_sec_mom_letter'},
    say('alena', 'sad', 'Маме тут семнадцать. Она в городе. На фоне вывески «Заря».', True),
    {'rel': 'mom', 'add': 1}],
    [T('Пустой сундучок. Пахнет маминой шалью.')])
S['sec_den_basket'] = once('sec_den_basket_seen', [
    T('Корзинка с детскими сокровищами: стеклянные шарики, перо сойки, засушенный колокольчик. И лисичка из жёлудя.'),
    say('alena', 'happy', 'Это же мои! Я их потеряла, когда мне было семь. Значит, мама нашла нору и всё сохранила.', True)],
    [T('Шарики, перо, колокольчик. Детство в корзинке.')])
S['sec_den_marks'] = [T('На стене углём, неровным детским почерком: «ЛЕНА + НИКА = НАВСЕГДА». Ниже, другой рукой, взрослой: «прости»'),
                      say('alena', 'fear', 'Лена — это мама. А кто такая Ника? Мама никогда про неё не рассказывала.', True)]

# 2. «Заря»
S['sec_zarya_find'] = [
    T('У ржавой служебной двери старого кинотеатра свежие царапины вокруг замка. Кто-то открывал её без ключа, и не раз.'),
    say('alena', 'think', 'Кинотеатр «Заря» закрыт уже лет десять. Что там внутри?', True),
    {'run': 'sec_zarya_go'}]
S['sec_zarya_go'] = [{'if': ['sec_zarya_unlocked'], 'then': go('sec_zarya'), 'else': [
    {'if': ['has:lockpick'], 'then': [
        T('Алёна вставляет самодельную отмычку. Крючок цепляет штифт… ещё один… щелчок.'),
        {'set': 'sec_zarya_unlocked'}, say('alena', 'smirk', 'Шпилька мамы и проволока от фонаря. Кто бы мог подумать.', True)] + go('sec_zarya'),
     'else': [T('Замок старый и простой. Ключа нет.'),
              say('alena', 'think', 'Шпилькой бы подцепить… Если загнуть её проволокой, получится отмычка. Надо соединить в сумке.', True)]}]}]
S['sec_zarya_enter'] = first('sec_zarya') + once('sec_zarya_intro', [
    T('Будка киномеханика. Пыль толщиной в палец, но на столе пыли нет. Рядом с проектором лежит свежая плёнка.'),
    say('alena', 'fear', 'Здесь кто-то работает по ночам.', True)], [])
S['sec_zarya_projector'] = once('sec_zarya_film', [
    T('Алёна щёлкает тумблером. Проектор оживает и бросает на стену дрожащий свет: старая хроника, «Неоград, тринадцать лет назад».'),
    T('Толпа у входа в метро «Лисья тропа». Люди в белых масках раздают листовки. Камера на секунду цепляет девушку с рыжими волосами.'),
    say('alena', 'shock', 'Мама?.. Нет. Слишком молодая. Но похожа, как сестра.', True),
    {'give': 'sec_newsreel'}],
    [T('Хроника крутится по кругу. Рыжая девушка у метро оборачивается снова и снова.')])
S['sec_zarya_table'] = once('sec_zarya_table_seen', [
    T('На столе — журнал выдачи плёнок. Последняя запись сделана знакомым почерком: «Д. Соколова. Взяла хронику 13-летней давности. Верну!»'),
    say('alena', 'happy', 'Даша была здесь! Она тоже нашла это место.', True), {'rel': 'mia', 'add': 1}],
    [T('«Верну!» — с тремя восклицательными знаками. Очень по-дашиному.')])
S['sec_zarya_reels'] = [T('Коробки с бобинами: «Весёлые ребята», «Девчата», «Хроника 13». Одна коробка подписана детской рукой: «НЕ ТРОГАТЬ — ВЕРА».')]
S['sec_zarya_poster'] = [T('Выцветшая афиша: «Ночной сеанс. Только для своих». Вместо названия фильма нарисована спираль.'),
                         say('alena', 'fear', 'Опять эта спираль.', True)]

# 3. Гримёрка «Неона»
S['sec_neon_find'] = [
    T('От зеркальной панели у стены тянет холодным сквозняком. На стекле отпечаток ладони: кто-то толкал панель изнутри.'),
    {'run': 'sec_neon_go'}]
S['sec_neon_go'] = [T('Алёна нажимает туда же, где отпечаток. Панель мягко уходит внутрь.')] + go('sec_neon')
S['sec_neon_enter'] = first('sec_neon') + once('sec_neon_intro', [
    T('Старая гримёрка. Музыка отсюда слышна как через подушку. На зеркале помадой написано: «Алёнка, если ты это читаешь — ты нашла мою любимую нору в городе. Д.»'),
    say('alena', 'happy', 'Даша! Она знала, что я полезу проверять каждую стенку.', True)], [])
S['sec_neon_mirror'] = [T('«Алёнка, если ты это читаешь — ты нашла мою любимую нору в городе. Я тут прячусь, когда всё бесит. Д.»'),
                        say('alena', 'sad', 'Мне так не хватает тебя, Даша. Я найду тебя.', True)]
S['sec_neon_polaroids'] = once('sec_neon_polaroid', [
    T('Стена полароидов: вечеринки, лица, смазанные огни. На одном — Даша и Кай чинят красную машину, оба в мазуте и хохочут.'),
    T('На обороте: «Кай, береги её. Это не только машина, это твоя мечта. — Д.»'),
    {'give': 'sec_polaroid'}, {'rel': 'kai', 'add': 1}],
    [T('Даша и Кай в мазуте. Счастливые.')])
S['sec_neon_box'] = once('sec_neon_box_seen', [
    T('В коробке с реквизитом — блёстки, парики и маленький неоновый значок в форме лисьей мордочки.'),
    {'give': 'sec_neon_pin'}, say('alena', 'happy', 'Беру на память. Пусть светится.', True)],
    [T('Блёстки, парики и чей-то забытый носок.')])
S['sec_neon_books'] = [T('Стопка журналов «Вестник Неограда». В одном обведена заметка Даши: «Куда исчезают люди из Нижнего города?» Поперёк написано красным: «СНЯТО».')]

# 4. Кошачий подвал
S['sec_base_find'] = [
    T('Маленькие кошачьи следы ведут к подвальному окошку. Решётка на нём отогнута ровно настолько, чтобы пролезла кошка. Или очень худая лиса.'),
    {'run': 'sec_base_go'}]
S['sec_base_go'] = [{'if': ['got_film_roll'], 'then': [
    T('Из-за угла выходит Мурка, трётся о ноги и ныряет в окошко. Изнутри доносится требовательное «мяу».'),
    say('alena', 'smirk', 'Ты меня зовёшь? Ну ладно, хвостатая. Показывай.', True)] + go('sec_basement'),
    'else': [T('Внутри темно. Окошко узкое, страшно лезть наугад.'),
             say('alena', 'think', 'Мурка бы знала дорогу. Сначала надо её покормить, тогда она будет ходить за мной.', True)]}]
S['sec_basement_enter'] = first('sec_basement') + once('sec_base_intro', [
    T('Тёплый подвал под домом Даши. Трубы гудят, на коробках спят кошки. Мурка ведёт прямо к ящику с документами в углу.')], [])
S['sec_base_stash'] = once('sec_base_stash_open', [
    T('В ящике, под старыми квитанциями, — пакет, замотанный скотчем. Внутри копии записей Даши и флешка.'),
    {'give': 'sec_dasha_backup'}, {'doc': 'doc_sec_backup'},
    say('alena', 'cold', 'Она спрятала копии на случай, если заберут оригиналы. Умница, Даша.', True), {'rel': 'mia', 'add': 1}],
    [T('Пустой ящик. Мурка сидит на нём с видом сторожа.')])
S['sec_base_cats'] = once('sec_base_kittens', [
    T('В корзине на старом свитере спят четыре котёнка: чёрные, как Мурка. Мурка ложится к ним и мурчит на весь подвал.'),
    say('alena', 'happy', 'Так вот куда ты всё время убегала! Ты мама! Даша, у тебя теперь пять котов.', True)],
    [T('Котята сопят. Один во сне ловит лапой что-то невидимое.')])
S['sec_base_wall'] = [T('На кирпиче мелом нарисованы классики и спираль. Под спиралью детская подпись: «Вера Р. была здесь».')]
S['sec_base_bowl'] = [T('Миска с водой и сухим кормом. Кто-то кормит здешних кошек.'),
                      say('alena', 'think', 'Даша. Конечно, это Даша.', True)]

# 5. Святилище тринадцати лисиц
S['sec_shrine_find'] = [
    T('За ливневой решёткой в стене мерцает тёплый свет. Решётка держится на одном ржавом болте.'),
    {'run': 'sec_shrine_go'}]
S['sec_shrine_go'] = [T('Болт поддаётся. За решёткой — ступени вниз, в сухую темноту, пахнущую воском.')] + go('sec_shrine')
S['sec_shrine_enter'] = first('sec_shrine') + once('sec_shrine_intro', [
    T('Подземный зал. Тринадцать ниш со свечами, в центре — каменная лиса. Здесь не страшно. Здесь тихо, как в Лисьем Логе.'),
    say('alena', 'calm', 'Это не их место, не «Тихой Тропы». Это наше. Лисье.', True)], [])
S['sec_shrine_main'] = [{'if': ['fox_blessing'], 'then': [T('Каменная лиса будто улыбается. Оберег на шее тёплый.')], 'else': [
    {'if': ['has:amulet'], 'then': [
        T('Алёна снимает оберег на ленте и кладёт к лапам каменной лисы. Свечи разом вспыхивают ярче.'),
        T('Камешек нагревается, спираль на нём светится рыжим. Алёна надевает его обратно, и тепло расходится по всему телу.'),
        {'set': 'fox_blessing'}, {'flash': 0.5},
        say('alena', 'shock', 'Бабушка не врала. Оберег правда хранит тех, кто ушёл из Лога.', True),
        {'toast': 'Получено: Лисье благословение'}],
     'else': [T('У лап каменной лисы — углубление размером с маленький камешек.'),
              {'if': ['has:charm'], 'then': [say('alena', 'think', 'Мой лисий оберег подошёл бы сюда. Только его носить не на чем: шнурок перетёрся. Нужна лента.', True)],
               'else': [say('alena', 'think', 'Сюда что-то кладут. Что-то с лисьей спиралью.', True)]}]}]}]
S['sec_shrine_mosaic'] = [T('Мозаика: тринадцать лис идут цепочкой под землю. Двенадцать выложены рыжим, тринадцатая — белая, с человеческим лицом.'),
                          say('alena', 'fear', 'Белая лиса с лицом. Как их маски.', True)]
S['sec_shrine_circle'] = [T('Спираль на полу выложена из камешков. Точно таких, как мой оберег. Сотни камешков.'),
                          say('alena', 'think', 'Каждый, кто уходил из Лога, оставлял здесь камень? Или каждый, кто не вернулся?', True)]
S['sec_shrine_niche'] = [{'if': ['var:charms>=13'], 'then': [
    T('Алёна расставляет тринадцать лисичек по нишам. Последняя свеча вспыхивает сама.'),
    say('alena', 'shock', 'Мама говорила: соберёшь тринадцать — лиса придёт на помощь. Я, кажется, только что её позвала.', True),
    {'set': 'shrine_charms'}], 'else': [
    T('Тринадцать ниш. В каждой место для маленькой фигурки.'),
    say('alena', 'think', 'Лисички! Если собрать все тринадцать безделушек, их можно поставить сюда.', True)]}]

for mid in ('sec_den', 'sec_zarya', 'sec_neon', 'sec_basement', 'sec_shrine'):
    if mid + '_enter' not in S: raise SystemExit('нет входа ' + mid)
wj('data/ch1/secrets.json', S)

# ---------------- предметы и документы ----------------
items = rj('data/items.json')
items.update({
    'sec_mom_photo': {'type': 'item', 'name': 'Фото мамы в 17 лет', 'icon': 'photo', 'desc': 'Из сундучка в норе под дубом. Мама, совсем девчонка, у кинотеатра «Заря» в Неограде. Рядом стоит девочка с косичками, лица не видно.', 'note': 'Тайник Лисьего Лога.'},
    'sec_newsreel': {'type': 'clue', 'name': 'Кадр хроники «13 лет назад»', 'icon': 'film', 'desc': 'Хроника из будки «Зари»: люди в белых масках у метро «Лисья тропа» и рыжая девушка в толпе.', 'note': 'Тайник «Зари».'},
    'sec_polaroid': {'type': 'item', 'name': 'Полароид Даши и Кая', 'icon': 'photo', 'desc': 'Оба в мазуте, чинят красную машину и смеются. На обороте: «Кай, береги её. Это твоя мечта. — Д.»', 'note': 'Тайник «Неона».'},
    'sec_neon_pin': {'type': 'item', 'name': 'Неоновый значок-лисичка', 'icon': 'charm', 'desc': 'Маленький значок в форме лисьей мордочки. Если сжать, мигает розовым.', 'note': 'Тайник «Неона».'},
    'sec_dasha_backup': {'type': 'clue', 'name': 'Запасные записи Даши', 'icon': 'note', 'desc': 'Копии расследования и флешка, спрятанные в подвале. Даша знала, что за ней придут.', 'note': 'Тайник подвала. Пригодится в главе 2.'},
})
wj('data/items.json', items)
docs = rj('data/ch1/docs.json')
docs['doc_sec_mom_letter'] = {'kind': 'note', 'kicker': 'Тайник под дубом', 'title': 'Листок из маминого сундучка', 'sub': 'Чернила выцвели · почерк мамы, но детский',
    'pages': ['«Ника, если ты когда-нибудь вернёшься в Лог, загляни в нашу нору. Я оставила тебе свечку. Я каждый вечер её зажигаю.\n\nТам, в городе, я обернулась, когда меня позвали. А ты нет. Ты пошла вперёд, к ним. Я до сих пор не знаю, кто из нас был прав».',
              '«Если это найдёт моя дочка, а она найдёт, она вся в меня, — Алёнушка, не сердись. Я хотела рассказать, когда ты вырастешь. Ты выросла слишком быстро. Мама»']}
docs['doc_sec_backup'] = {'kind': 'note', 'kicker': 'Тайник в подвале', 'title': 'Копии записей Даши', 'sub': 'Ксерокопии · на полях пометки ручкой',
    'pages': ['«Копия для себя. Если оригиналы пропали — значит, я была права.\n\n1. Каждые 13 лет. Всегда «нечистокровные». Всегда рядом с «Лисьей тропой».\n2. Крейн служит в участке ровно 26 лет. Два цикла.\n3. В обоих циклах кто-то из Лисьего Лога. Тринадцать лет назад — Вера Р. Двадцать шесть лет назад — девочка по имени Ника, тоже из Лога. Фамилию вымарали»',
              '«Флешка: фото, номера машин, расшифровка гроссбуха Монеты. Пароль — как звали кота у бабушки Алёны.\nАлёнка, ты помнишь. Я знаю, что помнишь».']}
wj('data/ch1/docs.json', docs)

# ---------------- подключение ----------------
gm = rj('data/game.json')
ch = gm['chapters'][0]
sc = ch['scripts'] if isinstance(ch['scripts'], list) else [ch['scripts']]
if 'data/ch1/secrets.json' not in sc: sc.append('data/ch1/secrets.json')
ch['scripts'] = sc
for mid, title in [('sec_den', 'Нора под старым дубом'), ('sec_zarya', 'Будка киномеханика «Зари»'), ('sec_neon', 'Старая гримёрка «Неона»'),
                   ('sec_basement', 'Кошачий подвал'), ('sec_shrine', 'Святилище тринадцати лисиц')]:
    if mid not in ch['maps']: ch['maps'].append(mid)
    gm['places'][mid] = title
wj('data/game.json', gm)
print('готово:', ', '.join(SPAWN))
