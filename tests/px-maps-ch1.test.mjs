// Тесты Шага 3: все карты главы 1 в формате Tiled .tmj (home, village, city, party),
// проходимость дверей, старта, маршрутов NPC и точек сценариев, а также миграция сейвов v1 → v2.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPxMap } from '../src/world/map-loader.js';
import { staticColliders } from '../src/world/colliders.js';
import { bodyRect, hits } from '../src/world/collide.js';
import { migrate, SAVE_VERSION } from '../src/engine/save.js';

const T = 16;
const stubTsj = JSON.parse(fs.readFileSync(new URL('../assets/px/tiles/stub_16.tsj', import.meta.url), 'utf8'));
const game = JSON.parse(fs.readFileSync(new URL('../data/game.json', import.meta.url), 'utf8'));

const maps = {};
for (const ch of game.chapters) {
  for (const id of ch.maps) {
    const raw = JSON.parse(fs.readFileSync(new URL(`../data/maps/${id}.tmj`, import.meta.url), 'utf8'));
    maps[id] = buildPxMap({ ...raw, tilesets: [{ firstgid: 1, ...stubTsj }] }, id);
  }
}

const isBlocked = (id, tx, ty) => hits(bodyRect(tx * T + 8, ty * T + 14), staticColliders(maps[id]));

test('все карты из game.json загружаются из .tmj со слоями и коллайдерами', () => {
  for (const [id, m] of Object.entries(maps)) {
    assert.equal(m.isPx, true, id);
    assert.ok(m.w >= 10 && m.h >= 8, `${id}: размеры ${m.w}×${m.h}`);
    assert.ok(m.layers.ground.length >= 1, `${id}: слой ground`);
    assert.ok(staticColliders(m).length > 0, `${id}: статические коллайдеры`);
  }
});

test('точки старта и все двери (.tmj) достижимы и не зажаты в коллизиях', () => {
  assert.equal(isBlocked(game.start.scene, game.start.x, game.start.y), false, 'старт игры');
  for (const [id, m] of Object.entries(maps)) {
    for (const d of m.def.doors || []) {
      assert.equal(isBlocked(id, d.x, d.y), false, `${id}: клетка двери (${d.x},${d.y})`);
      if (d.to && maps[d.to]) {
        assert.equal(isBlocked(d.to, d.tx, d.ty), false, `${id} -> ${d.to}: приём (${d.tx},${d.ty})`);
      }
    }
  }
});

test('ключевые сценарные точки и маршруты NPC на village, city, party свободны', () => {
  // Автобус деревня -> город (3, 12), Мия подходит к (4, 12) и уходит к (19, 12), отскоки у дверей
  for (const [id, x, y] of [
    ['village', 40, 14], ['village', 12, 19], ['village', 22, 18],
    ['city', 3, 12], ['city', 4, 12], ['city', 17, 12], ['city', 19, 12], ['city', 36, 12],
    ['party', 10, 11], ['party', 10, 10], ['party', 12, 3], ['party', 17, 11]
  ]) {
    if (!maps[id]) continue;
    assert.equal(isBlocked(id, x, y), false, `${id}: точка (${x},${y}) в коллизии`);
  }
  for (const [id, m] of Object.entries(maps)) {
    for (const n of m.def.npcs || []) {
      for (const [rx, ry] of n.route || []) {
        assert.equal(isBlocked(id, rx, ry), false, `${id} маршрут ${n.id}: (${rx},${ry})`);
      }
    }
  }
});

test('миграция сейва v1 -> v2: концовка ночи 1 переводит игрока во двор Мии (ночь 2)', () => {
  const finishedNight1 = {
    version: 1, chapter: 'ch1', scene: 'party', x: 10, y: 11, dir: 'down',
    quest: 'done', flags: { told_kai: true, ch1_done: true }, inv: ['bag'], clues: ['note_kk']
  };
  const s = migrate(finishedNight1);
  assert.equal(s.version, SAVE_VERSION);
  assert.equal(s.scene, 'mia_yard');
  assert.equal(s.quest, 'mia_apt');
  assert.equal(s.flags.told_kai, true);
});
