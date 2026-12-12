// Тесты шага затемнения (src/core/fade-step.js): не должно зависать при ~30 fps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepFade } from '../src/core/fade-step.js';

function run(from, to, dt, max) {
  let f = from, n = 0, done = false;
  while (!done && n < max) {
    const r = stepFade(f, to, dt); f = r.fade; done = r.done; n++;
    assert.ok(from <= to ? f <= to : f >= to, 'перелёта нет');
  }
  return { f, n, done };
}

test('30 fps: 0 -> 1 завершается точно в 1', () => {
  const r = run(0, 1, 1 / 30, 20);
  assert.equal(r.done, true); assert.equal(r.f, 1);
});
test('30 fps: 1 -> 0 завершается точно в 0', () => {
  const r = run(1, 0, 1 / 30, 20);
  assert.equal(r.done, true); assert.equal(r.f, 0);
});
test('60 fps: доходит ровно до цели без перелёта', () => {
  const up = run(0, 1, 1 / 60, 60); assert.equal(up.done, true); assert.equal(up.f, 1);
  const dn = run(1, 0, 1 / 60, 60); assert.equal(dn.done, true); assert.equal(dn.f, 0);
});
test('большой dt: один шаг защёлкивает', () => {
  assert.deepEqual(stepFade(0, 1, 0.5), { fade: 1, done: true });
});
test('fade === to: done false', () => {
  assert.deepEqual(stepFade(1, 1, 1 / 30), { fade: 1, done: false });
});
