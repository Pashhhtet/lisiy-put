// Тесты Шага 2 (вертикальный срез — дом Алёны home.tmj):
// проверка загрузки Tiled-карты, коллизий, точки спавна, двери, 12 интеракций, чутья и сохранения.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPxMap } from '../src/world/map-loader.js';
import { buildRuntimeTilesets } from '../src/world/tileset.js';
import { staticColliders } from '../src/world/colliders.js';
import { bodyRect, hits, moveBody } from '../src/world/collide.js';
import { newState, migrate } from '../src/engine/save.js';

const rawHome = JSON.parse(fs.readFileSync(new URL('../data/maps/home.tmj', import.meta.url), 'utf8'));
const stubTsj = JSON.parse(fs.readFileSync(new URL('../assets/px/tiles/stub_16.tsj', import.meta.url), 'utf8'));
const game = JSON.parse(fs.readFileSync(new URL('../data/game.json', import.meta.url), 'utf8'));

// Подставляем прочитанный с диска stub_16.tsj (в браузере его грузит preloadTilesets)
const homeWithTsj = { ...rawHome, tilesets: [{ firstgid: 1, ...stubTsj }] };

test('home.tmj: загружается как тайловая карта 12×9 со всеми слоями и объектами', () => {
  const m = buildPxMap(homeWithTsj, 'home');
  assert.equal(m.isPx, true);
  assert.equal(m.w, 12);
  assert.equal(m.h, 9);
  assert.equal(m.def.enter, 'home_enter');
  assert.equal(m.def.acts.length, 12);
  assert.equal(m.def.doors.length, 1);
  assert.equal(m.def.traces.length, 2);
  assert.equal(m.yProps.length, 1); // сундук с altGid при got_bag
  assert.equal(m.lights.length, 2);
  assert.equal(m.surfAt(3, 3), 'wood');
});

test('home.tmj: старт Алёны (3,3) и выход (6,8) свободны, стены и кровать непроходимы', () => {
  const m = buildPxMap(homeWithTsj, 'home');
  const cols = staticColliders(m);
  const startX = game.start.x * 16 + 8, startY = game.start.y * 16 + 14;
  assert.equal(hits(bodyRect(startX, startY), cols), false, 'старт свободен');
  const door = m.def.doors[0];
  assert.equal(hits(bodyRect(door.x * 16 + 8, door.y * 16 + 14), cols), false, 'дверь достижима');
  // Стена сверху (y=1) и кровать слева (1,3) блокируют шаг
  assert.equal(m.blocked(3, 1), true);
  assert.equal(m.blocked(1, 3), true);
  // Игрок может свободно шагнуть вниз от точки старта
  const stepped = moveBody(startX, startY, 0, 8, cols);
  assert.equal(stepped.y, startY + 8);
});

test('home.tmj: сохранение в доме корректно проходит migrate()', () => {
  const s = newState(game.start);
  s.flags.got_bag = true;
  s.inv.push('bag', 'hairpin');
  const loaded = migrate(JSON.stringify(s));
  assert.equal(loaded.scene, 'home');
  assert.equal(loaded.x, 3);
  assert.equal(loaded.y, 3);
  assert.equal(loaded.flags.got_bag, true);
  assert.deepEqual(loaded.inv, ['bag', 'hairpin']);
});
