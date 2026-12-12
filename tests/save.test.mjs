// Тесты сохранений (src/engine/save.js): migrate, newState, SAVE_VERSION.
import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate, newState, SAVE_VERSION } from '../src/engine/save.js';

const base = () => newState({ chapter: 'ch1', scene: 'city', x: 3, y: 12, quest: 'pack' });

test('migrate: объект состояния сохраняет поля и ставит версию', () => {
  const s = migrate(base());
  assert.equal(s.scene, 'city'); assert.equal(s.x, 3); assert.equal(s.y, 12); assert.equal(s.quest, 'pack');
  assert.equal(s.version, SAVE_VERSION);
});

test('migrate: JSON-строка', () => {
  const s = migrate(JSON.stringify(base()));
  assert.equal(s.scene, 'city'); assert.equal(s.x, 3); assert.equal(s.y, 12); assert.equal(s.quest, 'pack');
  assert.equal(s.version, SAVE_VERSION);
});

test('migrate: мусор -> null', () => {
  assert.equal(migrate('мусор'), null);
});

test('migrate: неизвестные поля отбрасываются, flags сохраняются', () => {
  const s = migrate({ ...base(), flags: { a: true }, extra: 1 });
  assert.equal(s.flags.a, true);
  assert.equal('extra' in s, false);
});

test('migrate: старый v1-сейв без поля version', () => {
  const v1 = {
    chapter: 'ch1', scene: 'village', x: 5, y: 7, dir: 'left',
    flags: { got_pie: true, nope: false }, inv: ['pie'], clues: ['clue_leak'], rel: { kai: 2 },
    seen: { pie: true, wrench: false }, quest: 'pack', hack: 'x', legacyField: { a: 1 }
  };
  const s = migrate(v1);
  assert.equal(s.version, SAVE_VERSION);
  assert.equal(s.scene, 'village'); assert.equal(s.x, 5); assert.equal(s.y, 7); assert.equal(s.dir, 'left');
  assert.deepEqual(s.flags, { got_pie: true });
  assert.deepEqual(s.inv, ['pie']); assert.deepEqual(s.clues, ['clue_leak']); assert.deepEqual(s.rel, { kai: 2 });
  assert.deepEqual(s.seen, { pie: true });
  assert.equal('hack' in s, false); assert.equal('legacyField' in s, false);
});
