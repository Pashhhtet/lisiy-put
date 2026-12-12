# Карта кода «Лисьего пути»

Игра — ES-модули, которые браузер (и Electron) грузит напрямую, без сборщика. Холст Canvas, данные — JSON.
Один файл — одна задача, не длиннее ~300 строк, в начале каждого файла 1–7 строк «что здесь и с чем связано».

## Дерево `src/`

```
src/main.js              boot (загрузка данных, инициализация), loop (кадр), window.__lp для отладки
src/core/
  state.js               общее состояние: $, D (данные), MAPS, G (режим, камера), P (игрок), S (сохраняемое) + setS()
  screen.js              холст, буфер, blit, layout (подгонка под окно)
  fps.js                 счётчик кадров (tickFps из loop, getFps → __lp.fps)
  scenes.js              getMap, enterScene, go, fade, snapshot/autosave, startGame, newGame, endChapter
src/story/
  script.js              check(условия) и makeRunner(api): интерпретатор команд сценариев
  runtime.js             runScript: api интерпретатора (give, setQuest, emote, walk, runBrawl, present)
  dialog.js              печать текста, портреты, выбор ответа
  detective.js           лисье чутьё (V), следы, барки, доска расследования
src/play/
  movement.js            update(dt): ходьба, коллизии, камера, зоны, NPC
  interact.js            findTarget, interact: что рядом и действие (Z)
  render.js              render(): мир, подсказка, чутьё, затемнение
src/ui/
  hud.js                 updateHud (цель, точки «новое»), toast
  keys.js                onAction: клавиши по режимам (меню, драка, игра)
  title.js               титульный экран, bindUI, продолжить/новая игра
  panels.js              пауза, сохранение/загрузка, настройки, допрос, подтверждение, конец главы
  journal.js             дневник (вещи, улики, доска, люди), сумка, соединение предметов
src/world/
  collide.js             Rect, bodyRect, overlaps, hits, moveBody (ход с обходом углов); чистые функции без импортов
  colliders.js           staticColliders (тайлы полосами + foot + края карты, кэш m._colliders), npcRect, allColliders
  legacy-foot.js         LEGACY_FOOT: таблица оснований старых высоких предметов (дерево, фонарь, колодец, идол, указатель, остановка, киоск, автомат, полки, зеркало, колонка, растение) — полоса 8 px у низа box
  objects.js             предметы-картинки map.objects: footRect, sortY, buildObjects (слои, условия, заглушки)
  surfaces.js            wallRowIndex (ряд стены 0|1), paintSurfaces(m, getTex): пол/стены из текстур по def.surfaces, затенение у стен
  lights.js              lightsFromDef (def.lights: клетки → пиксели m.lights), darkColor (def.dark перекрывает пресет light)
  debug.js               drawDebug: рамки коллайдеров (тайлы красные, foot оранжевые), зон, дверей, тела игрока, линии сортировки по F2 (G.debug)
src/brawl/
  brawl.js               экшен-сцены: платформер и драка по data/levels/<id>.json
  assets.js              загрузка спрайтов для драк
src/actors/
  rig.js                 чистый риг куклы: buildPose(вид rig.json, поза, {dollH, scale, mirror, sizes}) → [{img, m, z}] (матрица для g.transform + drawImage(img,0,0)); viewFor(dir) → {view, mirror}
  doll.js                кукла в мире: getDoll(id), dollState(actor) (лениво, actor._doll), updateDolls(actors, dt) раз за кадр (скорость = смещение/dt → idle/walk/run: бег > 75 px/с), playAnim (команда сценария `anim`), drawDoll(g, actor, x, y, t, {scale, alpha}) → false, если куклы нет (тогда drawChar), dollJoints для F2; источник данных подменяется setDollSource (тесты)
  anims.js               чистый модуль анимаций кукол: samplePose(anim, t) (ключи из data/anims.json, loop/inOut), blend(a, b, k), stepSpring (пружины хвоста/подола), blinkAt(t, seed), makeDollState/setAnim/tickDoll (переход 0.15 с, выбор idle/walk/run по скорости, «сценные» анимации не перебиваются); sy в позе — множитель (1 = без растяжения)
src/engine/
  world.js               ЭТАП 2 ЗАМЕНИТ: карты из JSON, рисование земли, объектов, света, частиц
  ground16.js            ЭТАП 2 ЗАМЕНИТ: рисование земли 16×16
  building16.js          ЭТАП 2 ЗАМЕНИТ: рисование зданий
  sprites.js             персонажи (процедурные), иконки предметов
  portraits.js           портреты с эмоциями
  assets.js              загрузка картинок из assets/
  audio.js               звуки, музыка, эмбиент, громкость
  input.js               клавиатура и касания → действия
  save.js                формат сохранения, миграции, слоты, облако
  util.js                константы (W, H, T, RES, SC), loadJSON, esc, clamp
```

`src/engine/world.js` и рисование мира (`ground16.js`, `building16.js`) на этапе 2 заменяются; остальное устроено так, чтобы замена их не задевала.

Куклы в игре. У персонажа в `data/characters.json` необязательное поле `"doll": "<id из assets/actors/index.json>"`; без поля или без рига/картинок персонаж рисуется спрайтом (`drawChar`), без ошибок. `main.js` после загрузки данных зовёт `preloadDolls(id куклы из characters.json)` (`engine/assets.js`: rig.json + картинки частей + `data/anims.json`; не загрузилась хоть одна картинка — куклы нет). `renderWorld` рисует `drawDoll` вместо `drawChar`; эмоция над куклой поднимается на `dollH + 4`. Команда сценария `{ "anim": "<имя>", "who"?: "<id NPC | player | alena>" }` запускает анимацию из `data/anims.json` (неизвестное имя — idle; ждать конца не нужно). F2 рисует суставы кукол точками. Куклы есть у Алёны, Мии, мамы, Ефима, капитана, Монеты, Совы и Ланской (`doll` = id персонажа); остальные пока спрайты. В `data/ch1/scripts.json` анимации `pick` стоят перед выдачей пирога, письма, гаечного ключа и пистолета, `scared`+`idle` — в `c_hood`. Галерея кукол — карта `dollroom` (в игру двери нет, вход `__lp.go('dollroom', 1, 5)`): 17 NPC `doll_<id>` (персонажи `doll_<id>` в `characters.json`, имя = имя героя) в ряд, разговор запускает `dr_<id>` (talk, pick, scared, read, look). `npm run check` проверяет `characters[].doll` по индексу кукол, `rig.json` и картинки частей каждой куклы, имена `anim` в сценариях и `data/anims.json` (`dur > 0`, `keys` непусты, `t` в [0, 1] по возрастанию).

Правило импортов: модули ссылаются друг на друга по кругу (например, `core/scenes.js` ↔ `ui/panels.js`), поэтому импортированные функции нельзя вызывать на верхнем уровне модуля. Исключения: `makeRunner(api)` в `src/story/runtime.js` и функции из модулей без импортов (`engine/util.js`, `core/state.js`, `core/fade-step.js`) — например, `screen.js` вызывает `$` и `mkc`. `main.js` никто не импортирует.

**Поверхности и свет из данных (карта).** `surfaces: { "<символ тайла>": "<текстура>" }` — если поле есть, `m.ground` строит `paintSurfaces` (холст в плотности RES), иначе старый `paintGround`. Текстура из `assets/tex/<имя>.png`, список — `assets/tex/index.json` (`{ имя: { file, w, h } }`, пишет нарезка); пол 256×256 (4×4 клетки, повтор по мировым координатам), стена 256×128 (два ряда в вертикальной полосе); нет текстуры — заливка `#3a3446`, `npm run check` сообщает. `dark: "#rrggbb"` — цвет темноты (перекрывает `light`; `ambient` — это звуки/погода, не трогать). `lights: [{ x, y, r, c, a, flick? }]` — `x,y` в клетках (можно дробные).

## Поток кадра

`requestAnimationFrame` → `loop(ts)` в `src/main.js` → `update(dt)` (`play/movement.js`) → `render()` (`play/render.js`; внутри — рисование мира и `blit` из `core/screen.js`). В режиме драки `update`/`render` передают управление `brawlUpdate`/`brawlRender` из `brawl/brawl.js`.

## Поток скрипта

Цель (NPC, предмет `acts`, след) каждый кадр находит `findTarget()` (`play/interact.js`, вызывается из `update()`); нажатие Z → `onAction` (`ui/keys.js`) → `interact()` берёт найденную цель → `runScript(id)` (`story/runtime.js`). Двери срабатывают сами через `onTile()` в `play/movement.js`, когда игрок наступает на клетку, — не по Z. `runScript` → `makeRunner(api)` (`story/script.js`) идёт по командам сценария и вызывает `api`: диалоги (`story/dialog.js`), `give`, `setQuest`, `go`/`fade` (`core/scenes.js`), `runBrawl`, `present`. Изменения состояния — в `S` (`core/state.js`); HUD обновляется через `updateHud`.

## Где лежат данные

| Файл | Что внутри |
|---|---|
| `data/game.json` | `title`, `start` (глава, сцена, x, y, цель), `chapters[]` (`id`, `scripts`, `maps[]`, `barks`), `relations` (имена для сердечек), `places` |
| `data/maps/<id>.json` | `id`, `style`, `light`, `music`, `amb`, `tiles` (строки символов), `props[]` (у старых предметов необязательное `foot: [fx, fy, fw, fh]` — логические пиксели от `(x*16, y*16)`: прямоугольник-коллайдер вместо закраски клеток `box`; если `foot` не задан, для высоких типов он берётся из `LEGACY_FOOT` (`src/world/legacy-foot.js`) — коллизия только нижняя полоса 8 px, верх предмета игрок обходит сзади; данные карты приоритетнее таблицы; лежачие вещи и здания — по-прежнему клетками `box`), `npcs[]`, `acts[]` (клетки с `run`), `doors[]`, `zones[]`, `critters[]`, `traces[]`, `enter` (сценарий при входе) |
| `data/ch1/scripts.json` | объект `{ id_сценария: [команды] }`; команды и условия описаны в шапке `src/story/script.js` |
| `data/ch1/barks.json` | реплики «в сторону» по сценам и NPC: `{ сцена: { npc: [{ t, if?, reply?: { id, t }, set? }] } }` (`reply` — ответная реплика другого NPC, `set` — флаг) |
| `data/items.json` | `{ id: { type: "item"\|"clue", name, icon, desc, note?, read? } }` |
| `data/recipes.json` | `list[]` (`a`, `b`, `out`, `say`, `e`, `keep?`, `need?`), `hints[]`, `fails[]` |
| `data/board.json` | `cases[]` доски: `id`, `title`, `q`, `needs[]`, `out`, `say`, `e`, `if?`; `final` (`if`, `title`, `q`, `t`); `_doc` — пояснение |
| `data/quests.json` | `{ id: { chapter, text, steps[{ flag, t }] } }` — цель в HUD |
| `data/characters.json` | внешний вид персонажей (цвета, черты) для `engine/sprites.js` |
| `data/music.json` | мелодии |
| `data/levels/<id>.json` | уровни драк: `width`, `start`, `exit`, `blocks[]`, враги и т. д. |

Сохранения: `src/engine/save.js`, `SAVE_VERSION = 1`; формат не менять без миграции.

## Рецепты «как добавить»

**Локацию.** 1) Создать `data/maps/<id>.json` по образцу `data/maps/village.json` (тайлы, `props`, `doors`). 2) Добавить `<id>` в `maps` нужной главы в `data/game.json` и название в `places`. 3) Дверью из соседней карты: `{ "x", "y", "to": "<id>", "tx", "ty", "dir" }` в `doors`. 4) Для сценария входа — поле `enter` и сценарий в `data/ch1/scripts.json`. 5) `npm run check`.

**Поставить предмет-картинку.** В `objects[]` карты: `{ "img": "<loc>/<name>", "x", "y", "foot"?, "layer"?, "size"?, "if"?, "alt"? }`. `x, y` — клетки (можно дробные), левый верхний угол картинки; мировой размер = пиксели / `RES` (нарезка 64 px на клетку). `foot: [fx, fy, fw, fh]` — основание-коллайдер в логических px от угла картинки (по умолчанию нижние 6 px во всю ширину; `null` — без коллизии); по низу основания предмет сортируется с героями. `layer`: `"floor"` (ковры, под всеми), `"wall"` (окна, картины, после пола), `"top"` (над всеми, до света); без `layer` — обычный сортируемый, с коллизией. `size: [w, h]` (клетки) — размер заглушки, пока нет картинки (без `size` 1×1). `if: [условия]` — показывать только при условиях; `alt: { "if": [...], "img" }` — другая картинка при условии (коллизия от текущей). Условные коллизии лежат в `m.condColliders` и проверяются в `allColliders` каждый кадр. F2 показывает основания оранжевым и линию сортировки пурпурным.

**NPC.** В `npcs[]` карты: `{ "id", "char", "x", "y", "dir", "talk": [{ "if": [...], "run": "<сценарий>" }] }`; первая подходящая запись `talk` выигрывает. Внешность `char` — запись в `data/characters.json`, портреты в `assets/`. Реплики — в `data/ch1/scripts.json`. Отношения (♥) — если id есть в `relations` из `data/game.json`.

**Предмет или улику.** 1) Запись в `data/items.json` (`type`: `item` или `clue`, `icon`, `desc`). 2) Выдать из сценария командой `{ "give": "<id>" }` в `data/ch1/scripts.json`. 3) Объект на карте — `acts[]` (`{ "x", "y", "run" }`), сценарий делает `give`. 4) Соединение двух вещей — `list[]` в `data/recipes.json`.

**Сценарий.** Добавить ключ в `data/ch1/scripts.json`: массив команд (`say`, `choice`, `if`/`then`, `set`, `give`, `quest`, `go`, `brawl` …). Условия — массив строк (`"flag"`, `"!flag"`, `"has:item"`, `"rel:kai>=2"`, `"quest:id"`). Запустить из `npcs[].talk`, `acts`, `zones`, `traces` или другого сценария (`{ "run": "id" }`). Список команд — шапка `src/story/script.js`.

**Дело на доске.** Запись в `cases[]` файла `data/board.json`: `needs` — улики/вещи, которые нужно связать, `out` — id новой улики (она должна быть в `data/items.json`), `say`/`e` — реплика Алёны. Показ и связывание — `boardHTML`, `boardLink` в `src/story/detective.js`.

**След для лисьего чутья.** В `traces[]` карты: `{ "id", "kind": "drops"|"prints"|"sign"|"scratch"|"hand"|"writing"|иное (блик), "x", "y", "pts"?, "text"?, "if"?: [...], "run": "tr_<id>" }`; `pts` (`[[x, y], …]`) нужен только для `drops`/`prints`, `text` — для `writing`, любой другой `kind` рисуется как блик. Сценарий `tr_<id>` лежит в `data/ch1/scripts.json`; повторно след не показывается, пока стоит флаг `tr_<id>`. Рисование — `src/story/detective.js`.

**Графику из листов (нарезка).** Листы лежат в `assets/_raw/` (не в git). Связь «лист → имена» — только в `tools/slice/catalog.json`: `kind` `props` (предметы на прозрачном фоне; `items` в порядке областей `components()`: `{ name, tiles, loc? }`, `{ skip, why }`, `{ part_of: <номер области> }`; у листа `merge_gap`/`min_area`/`alpha_min`), `textures` (сетка JPEG; `{ name, h: 256|128, fit?: "squash"|"crop" }`), `portraits` (сетка 4×4 → `{ id, emotion }` 512×512), `image` (заставка cover 1280×720), `image-grid` (фоны чтения), `doll` (кукла персонажа: `{ file, id, regions?, merge_gap?, parts }`, `parts` в порядке областей внутри `regions` — `{ name: "<часть>_<ракурс>" }` или `{ skip, why }`; пара `legs_*`/`arms_*` делится на `leg_<ракурс>_l/_r`), `skip`. Номера областей — `tools/.venv/bin/python tools/slice/preview.py <лист> <превью.png>`. Сборка: `python3 -m venv tools/.venv && tools/.venv/bin/pip install -r tools/slice/requirements.txt`, затем `tools/.venv/bin/python tools/slice/build.py` — пишет `assets/props/<loc>/` + `manifest.json` (локации из каталога целиком, старые не трогает), `assets/tex/` + `index.json`, `assets/portraits/` + `index.json`, `assets/cg/`, `assets/read/`, `assets/actors/<id>/<часть>.png` + `index.json` (`{ "dollH": <рост куклы в лог. px>, "<id>": { views, h, parts } }`; все части куклы — один масштаб, `full_front` = `dollH × 4` px; `dollH` = 31 — видимая высота нынешнего спрайта Алёны при `CHAR_W 26 × 1.08`, его читают и нарезка, и игра) и контактные листы для проверки глазами (общий и кукол по ракурсам). Тесты: `tools/.venv/bin/python -m unittest tools/slice/test_slice.py tools/slice/test_dolls.py`.

**Уровень драки.** Файл `data/levels/<id>.json` по образцу `data/levels/rooftops.json` (`start`, `exit`, `blocks`, `deathY`, `music`). Запуск из сценария: `{ "brawl": "<id>" }`. Код — `src/brawl/brawl.js`.

## Как проверять

- `npm test` — модульные тесты (`tests/`): проверка данных, сохранения, интерпретатор сценариев.
- `npm run check` — проверка целостности данных (`tools/check-data.mjs`); тишина про ошибки и «Данные в порядке» — успех.
- Дымовой прогон: `npm run web` → `http://localhost:8077`. Консоль без ошибок, «Новая игра», ходьба, диалог (Z), переход `__lp.go('city', 3, 12)`, выбор ответа у NPC, драка `__lp.runScript('chase_start')`, дневник (C) и сумка (I), чутьё (V).
- Отладка из консоли: `window.__lp` — `G`, `P`, `S`, `runScript`, `go`, `give`.
