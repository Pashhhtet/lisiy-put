// Тесты Шага 1: целочисленный масштаб 320×180, плавная камера с округлением при отрисовке,
// импорт карт из Tiled (.tmj) и JSON со слоями/коллизиями/объектами, кадровые спрайт-листы (24×32 и LimeZu 16×32).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraTarget, snapCamera, stepCamera, cameraOffset, calcIntegerViewport } from '../src/core/camera.js';
import { FLIP_H, FLIP_D, GID_MASK, buildRuntimeTilesets, tileMeta } from '../src/world/tileset.js';
import { isPxMapDef, buildPxMap } from '../src/world/map-loader.js';
import { normalizeSheetMeta, setPxSpriteSource, updateSprites, playSpriteAnim, spriteState } from '../src/actors/sprite.js';

test('calcIntegerViewport: игра заполняет окно с сохранением 16:9', () => {
  // 1920×1080, dpr=1 → ровно ×6
  assert.deepEqual(calcIntegerViewport(1920, 1080, 1), { scale: 6, cvW: 1920, cvH: 1080, cssW: 1920, cssH: 1080 });
  // 1440×820 → ×4.5 (дробный множитель, без чёрных полей)
  const v = calcIntegerViewport(1440, 820, 1);
  assert.equal(v.cvW, 1440); assert.equal(v.cvH, 810);
});

test('камера: держит героиню без дрожи, cameraOffset всегда строго целые пиксели', () => {
  const cam = { x: 0, y: 0 };
  // Маленькая комната 12×9 тайлов (192×144 < 320×180) центрируется ровно в целых координатах (-64, -18)
  snapCamera(cam, 56, 62, 12, 9);
  assert.equal(cam.x, -64);
  assert.equal(cam.y, -18);
  assert.deepEqual(cameraOffset(cam), { ox: 64, oy: 18 });

  // Большая карта 40×30: камера держит героиню без запаздывания — на экране она стоит на месте, без дрожи в 1 px
  snapCamera(cam, 200, 200, 40, 30);
  for (const px of [250.3, 250.6, 251.2, 251.5, 252.9]) {
    stepCamera(cam, px, 225.4, 40, 30, 1 / 60, 0, 1.0);
    const o = cameraOffset(cam);
    assert.equal(Math.round(px) + o.ox, 160);
  }
  const off = cameraOffset(cam);
  assert.equal(off.ox, Math.trunc(off.ox));
  assert.equal(off.oy, Math.trunc(off.oy));

  // Тряска тоже целочисленная и дозированная (±1..2 px)
  stepCamera(cam, 250, 225, 40, 30, 1 / 60, 0.4, 1.25);
  const shook = cameraOffset(cam);
  assert.equal(Number.isInteger(shook.ox), true);
  assert.equal(Math.abs(cam.shakeX) <= 2 && Math.abs(cam.shakeY) <= 2, true);
});

test('buildPxMap: разбирает Tiled .tmj (слои ground/walls/decor/above/collisions, GID-флаги и объекты)', () => {
  const tmj = {
    type: 'map',
    width: 4,
    height: 3,
    tilewidth: 16,
    tileheight: 16,
    properties: [
      { name: 'music', type: 'string', value: 'home' },
      { name: 'dark', type: 'color', value: '#261e2e' },
      { name: 'fx', type: 'string', value: 'dust' },
      { name: 'enter', type: 'string', value: 'home_enter' }
    ],
    tilesets: [
      {
        firstgid: 1,
        name: 'stub_16',
        columns: 16,
        tilecount: 64,
        tiles: [
          { id: 0, properties: [{ name: 'surf', value: 'wood' }] },
          { id: 2, properties: [{ name: 'solid', value: true }, { name: 'surf', value: 'wood' }] }
        ]
      }
    ],
    layers: [
      { type: 'tilelayer', name: 'ground', width: 4, height: 3, data: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
      { type: 'tilelayer', name: 'walls', width: 4, height: 3, data: [3, 3, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0] },
      { type: 'tilelayer', name: 'decor', width: 4, height: 3, data: [0, 0, 0, 0, (5 | FLIP_H) >>> 0, 0, 0, 0, 0, 0, 0, 0] },
      { type: 'tilelayer', name: 'above', width: 4, height: 3, data: [0, 9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { type: 'tilelayer', name: 'collisions', width: 4, height: 3, visible: false, data: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0] },
      {
        type: 'objectgroup',
        name: 'entities',
        objects: [
          { name: 'exit', type: 'door', x: 32, y: 32, width: 16, height: 16, properties: [{ name: 'to', value: 'village' }, { name: 'tx', value: 6 }, { name: 'ty', value: 9 }, { name: 'dir', value: 'down' }] },
          { name: 'bed', type: 'act', x: 16, y: 16, width: 32, height: 16, properties: [{ name: 'run', value: 'home_bed' }] },
          { name: 'mom', type: 'npc', x: 16, y: 32, width: 16, height: 16, properties: [{ name: 'dir', value: 'right' }, { name: 'talk', value: 'talk_mom' }] },
          { name: 'home_mirror', type: 'trace', x: 48, y: 16, properties: [{ name: 'trace', value: 'writing' }, { name: 'text', value: 'не уезжай' }, { name: 'omen', value: true }] },
          { name: 'lamp', type: 'light', x: 32, y: 24, properties: [{ name: 'r', value: 64 }, { name: 'color', value: '#ffcc88' }, { name: 'flick', value: true }] }
        ]
      }
    ]
  };
  assert.equal(isPxMapDef(tmj), true);
  const m = buildPxMap(tmj, 'home');
  assert.equal(m.isPx, true);
  assert.equal(m.w, 4); assert.equal(m.h, 3);
  assert.equal(m.def.music, 'home');
  assert.equal(m.def.dark, '#261e2e');
  assert.deepEqual(m.def.fx, ['dust']);
  // Ряд y=0 непроходим из свойства тайла id=2 (GID 3), клетка (3,1) — из слоя collisions
  assert.equal(m.blocked(0, 0), true);
  assert.equal(m.blocked(1, 1), false);
  assert.equal(m.blocked(3, 1), true);
  assert.equal(m.surfAt(1, 1), 'wood');
  // Флаг отражения Tiled сохранён в слое decor
  assert.equal((m.layers.decor[0][4] & GID_MASK), 5);
  assert.notEqual((m.layers.decor[0][4] & FLIP_H), 0);
  // Объекты разобраны в игровой формат
  assert.equal(m.def.doors.length, 1);
  assert.equal(m.def.doors[0].to, 'village');
  assert.equal(m.def.acts.length, 1);
  assert.equal(m.def.acts[0].w, 2);
  assert.equal(m.npcs.length, 1);
  assert.equal(m.npcs[0].id, 'mom');
  assert.equal(m.def.traces[0].kind, 'writing');
  assert.equal(m.lights.length, 1);
  assert.equal(m.lights[0].flick, true);
});

test('buildRuntimeTilesets: GID с флагами FLIP_H | FLIP_D находит метаданные тайла', () => {
  const ts = buildRuntimeTilesets([{ firstgid: 1, columns: 16, tilecount: 32, tiles: [{ id: 4, solid: true, surf: 'stone' }] }]);
  const rawGid = (5 | FLIP_H | FLIP_D) >>> 0;
  assert.deepEqual(tileMeta(ts, rawGid), { solid: true, surf: 'stone', anim: null });
});

test('кадровые спрайты: своя таблица 24×32 и пресет limezu16 16×32', () => {
  const custom = normalizeSheetMeta('alena', {
    fw: 24, fh: 32,
    anims: {
      idle: { frames: [0, 1], fps: 4, loop: true },
      walk: { frames: [2, 3, 4, 5], fps: 8, loop: true },
      pick: { row: 4, frames: [0, 1], fps: 4, loop: false }
    }
  });
  assert.equal(custom.fw, 24);
  assert.deepEqual(custom.anims.walk.dirs.left, [[2, 3], [3, 3], [4, 3], [5, 3]]);

  const lime = normalizeSheetMeta('npc', { preset: 'limezu16' });
  assert.equal(lime.fw, 16); assert.equal(lime.fh, 32);
  assert.deepEqual(lime.anims.walk.dirs.down[0], [18, 1]);
  assert.equal(lime.anims.walk.dirs.down.length, 6);

  setPxSpriteSource({ alena: { meta: custom, img: null } });
  const actor = { isPlayer: true, x: 10, y: 10, dir: 'right', fr: 0 };
  updateSprites([actor], 0.1);
  assert.equal(spriteState(actor).anim, 'idle');

  // Движение со скоростью 60 px/с переключает на walk и двигает кадры
  actor.x += 6;
  updateSprites([actor], 0.1);
  assert.equal(spriteState(actor).anim, 'walk');
  actor.x += 9;
  updateSprites([actor], 0.15);
  assert.equal(spriteState(actor).frameIdx >= 1, true);

  // Сюжетная не-loop анимация pick после завершения сама возвращается в idle
  playSpriteAnim(actor, 'pick');
  assert.equal(spriteState(actor).anim, 'pick');
  updateSprites([actor], 0.6);
  assert.equal(spriteState(actor).anim, 'idle');
});
