// Тесты проверки целостности данных: настоящие данные игры и намеренно битая фикстура.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { checkData } from '../tools/lib/check-data.mjs';
const root = (p) => fileURLToPath(new URL(p, import.meta.url));

test('настоящие данные игры без ошибок', () => {
  assert.deepEqual(checkData(root('..')), []);
});
test('ловит каждую ошибку фикстуры ровно один раз', () => {
  const errs = checkData(root('./fixtures/broken'));
  const expected = [
    'скрипт a: нет сценария nope', // run
    'скрипт a: нет предмета ghost_item', // give
    'скрипт a: нет говорящего nobody', // say
    'скрипт a: нет сцены nowhere', // go
    'скрипт a: нет анимации nope', // anim
    'скрипт b: нет уровня no_level', // brawl
    'скрипт b: нет квеста no_quest', // quest
    'скрипт b: нет NPC no_npc', // npc
    'скрипт b: нет предмета ghost_has', // has: в if
    'скрипт b: нет предмета ghost_ok', // present.ok
    'скрипт b: нет предмета ghost_match', // present.match
    'скрипт b: нет предмета toString', // прототипные имена не считаются предметами
    'скрипт b: нет сценария constructor',
    'карта m: строка tiles 1 длины 4, ожидалось 3', // tiles
    'карта m (act 0,0): нет предмета ghost_pick', // acts[].pick
    'карта m (дверь 1,1): нет сцены nomap', // doors[].to
    'карта m: нет предмета ghost_alt', // objects[].alt.if
    'доска c1: нет предмета ghost_need', // board.needs
    'доска c1: нет предмета ghost_out', // board.out
    'манифест m/tree: нет файла missing_file.png', // manifest
    'карта m: текстура «ghost_tex» (тайл _) не описана в assets/tex/index.json', // surfaces
    'карта m (объект 1): нет картинки m/nopic в манифесте', // objects[].img
    'карта m (объект 3): img должен быть строкой',
    'карта m (объект 4): x, y должны быть числами',
    'карта m (объект 5): нет картинки m/tree_typo в манифесте', // objects[].alt.img
    'карта m (свет 1): x, y, r должны быть числами', // lights[]
    'карта m (свет 2): c должен быть массивом из 3 чисел',
    'карта m (свет 3): a должно быть числом',
    'персонаж x: кукла ghost_doll не описана в assets/actors/index.json', // characters[].doll
    'кукла bad: нет картинки rig/head_front.png (вид front, часть head)', // rig: img части
    'кукла bad: нет картинки rig/head_blink.png (вид front, часть head)', // rig: blink
    'кукла norig: нет файла assets/actors/norig/rig.json', // rig.json куклы из индекса
    'анимация wobble: t ключа 2 не по возрастанию' // anims: t не по порядку
  ];
  assert.deepEqual(errs, expected);
  assert.equal(errs.length, 33);
});
