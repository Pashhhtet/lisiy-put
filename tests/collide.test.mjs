// Тесты коллизий прямоугольниками: пересечение, движение тела с обходом углов, слияние тайлов в полосы.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodyRect, overlaps, hits, moveBody } from '../src/world/collide.js';
import { staticColliders, npcRect, allColliders } from '../src/world/colliders.js';

const wall = { x: 16, y: 0, w: 16, h: 16 };

test('bodyRect: те же точки, что проверял blockedAt', () => {
  assert.deepEqual(bodyRect(100, 50), { x: 95, y: 46, w: 10, h: 4 });
});
test('overlaps: касание краями — не пересечение, 1 px — пересечение', () => {
  assert.equal(overlaps({ x: 0, y: 0, w: 16, h: 16 }, wall), false);
  assert.equal(overlaps({ x: 1, y: 0, w: 16, h: 16 }, wall), true);
  assert.equal(hits({ x: 0, y: 0, w: 16, h: 16 }, [wall]), false);
  assert.equal(hits({ x: 1, y: 0, w: 16, h: 16 }, [wall]), true);
});
test('moveBody: тело ниже стены идёт вправо свободно', () => {
  assert.deepEqual(moveBody(10, 20, 5, 0, [wall]), { x: 15, y: 20 });
});
test('moveBody: лбом в стену — обход слишком далёк, тело стоит', () => {
  assert.deepEqual(moveBody(10, 12, 5, 0, [wall]), { x: 10, y: 12 });
});
test('moveBody: задевает низ стены на 3 px — съезжает вниз', () => {
  assert.deepEqual(moveBody(10, 17, 5, 0, [wall]), { x: 10, y: 20 });
});
test('moveBody: проём между блоками и обход угла', () => {
  const list = [{ x: 0, y: 0, w: 16, h: 16 }, { x: 32, y: 0, w: 16, h: 16 }];
  assert.deepEqual(moveBody(24, 20, 0, -3, list), { x: 24, y: 17 });
  assert.deepEqual(moveBody(21, 20, 0, -3, list), { x: 21, y: 17 });
  assert.deepEqual(moveBody(19, 20, 0, -3, list), { x: 21, y: 20 });
});
test('moveBody: nudge = 0 отключает обход', () => {
  assert.deepEqual(moveBody(10, 17, 5, 0, [wall], 0), { x: 10, y: 17 });
});
test('staticColliders: тайлы сливаются в полосы по рядам, foot добавляется, кэш', () => {
  const m = { w: 4, h: 2, solid: Uint8Array.from([1, 1, 0, 1, 0, 0, 0, 0]), footColliders: [{ x: 5, y: 6, w: 7, h: 8 }] };
  const r = staticColliders(m);
  for (const e of [{ x: 0, y: 0, w: 32, h: 16 }, { x: 48, y: 0, w: 16, h: 16 }, { x: 5, y: 6, w: 7, h: 8 }]) assert.ok(r.some((q) => q.x === e.x && q.y === e.y && q.w === e.w && q.h === e.h), JSON.stringify(e));
  assert.equal(staticColliders(m), r);
  assert.equal(hits(bodyRect(-8, 8), r), true, 'за краем карты — стена');
});
test('npcRect и allColliders', () => {
  assert.deepEqual(npcRect({ x: 50, y: 40 }), { x: 45, y: 34, w: 10, h: 8 });
  const m = { w: 1, h: 1, solid: new Uint8Array(1), footColliders: [] };
  assert.equal(allColliders(m, [{ x: 8, y: 8 }]).length, staticColliders(m).length + 1);
});
test('moveBody: подталкивание не заходит в занятое место', () => {
  // обход найден за узкой помехой (k=4), но шаг dx=3 попал бы в неё — тело стоит
  const list = [wall, { x: 0, y: 17, w: 8, h: 1 }];
  assert.deepEqual(moveBody(10, 17, 3, 0, list), { x: 10, y: 17 });
});
