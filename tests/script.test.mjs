// Тесты интерпретатора сценариев (src/story/script.js): условия check и команды makeRunner.
// Фейковый api без DOM; сценарии и состояние задаются в самом тесте.
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, makeRunner } from '../src/story/script.js';

const mkState = (o = {}) => ({ flags: {}, vars: {}, inv: [], clues: [], rel: {}, look: {}, quest: '', ...o });

function mk(scripts, S = mkState(), extra = {}) {
  const log = [];
  const noop = () => {};
  const api = {
    scripts: () => scripts, state: () => S, aborted: () => false, log,
    say: async (who, t) => { log.push([who, t]); },
    choose: async () => 0,
    give: async (id) => { S.inv.push(id); },
    present: async () => null,
    changed: noop, relChanged: noop, quest: noop, sfx: noop, music: noop, shake: noop, face: noop,
    emote: noop, autosave: noop, toast: noop,
    wait: async () => {}, fade: async () => {}, go: async () => {}, npc: async () => {}, walk: async () => {},
    cam: async () => {}, brawl: async () => {}, end: async () => {},
    ...extra
  };
  return { api, S, log, run: makeRunner(api).run };
}

test('check: флаги', () => {
  assert.equal(check(['flag'], mkState({ flags: { flag: true } })), true);
  assert.equal(check(['flag'], mkState()), false);
  assert.equal(check(['!flag'], mkState()), true);
  assert.equal(check(['!flag'], mkState({ flags: { flag: true } })), false);
});

test('check: has: в inv и в clues', () => {
  assert.equal(check(['has:pie'], mkState({ inv: ['pie'] })), true);
  assert.equal(check(['has:pie'], mkState({ clues: ['pie'] })), true);
  assert.equal(check(['has:pie'], mkState()), false);
});

test('check: rel, var, quest, пустое условие', () => {
  assert.equal(check(['rel:kai>=2'], mkState({ rel: { kai: 2 } })), true);
  assert.equal(check(['rel:kai>=2'], mkState({ rel: { kai: 1 } })), false);
  assert.equal(check(['var:x==3'], mkState({ vars: { x: 3 } })), true);
  assert.equal(check(['var:x==3'], mkState({ vars: { x: 2 } })), false);
  assert.equal(check(['quest:pack'], mkState({ quest: 'pack' })), true);
  assert.equal(check(['quest:pack'], mkState({ quest: 'other' })), false);
  assert.equal(check([], mkState()), true);
  assert.equal(check(undefined, mkState()), true);
});

test('run: set, give, if/then/else, вложенный run', async () => {
  const t = mk({
    main: [{ set: 'a' }, { give: 'key' }, { if: ['a'], then: [{ t: 'yes' }], else: [{ t: 'no' }] }, { run: 'sub' }],
    sub: [{ say: 'kai', t: 'hi' }]
  });
  await t.run('main');
  assert.equal(t.S.flags.a, true);
  assert.deepEqual(t.S.inv, ['key']);
  assert.deepEqual(t.log, [[null, 'yes'], ['kai', 'hi']]);
});

test('run: choice выполняет do выбранного, скрывает варианты с ложным if', async () => {
  let shown;
  const t = mk({
    m: [{ choice: [
      { t: 'A', do: [{ t: 'a' }] },
      { t: 'B', do: [{ t: 'b' }] },
      { t: 'C', if: ['hidden'], do: [{ t: 'c' }] }
    ] }]
  }, mkState(), { choose: async (w, t, opts) => { shown = opts; return 1; } });
  await t.run('m');
  assert.deepEqual(shown, ['A', 'B']);
  assert.deepEqual(t.log, [[null, 'b']]);
});

test('run: rel и var', async () => {
  const t = mk({ m: [{ rel: 'kai', add: 2 }, { rel: 'kai' }, { var: 'x', val: 5 }, { var: 'x', add: 2 }, { var: 'y' }] });
  await t.run('m');
  assert.equal(t.S.rel.kai, 3);
  assert.equal(t.S.vars.x, 7);
  assert.equal(t.S.vars.y, 1);
});

test('run: present — ok/yes, match, cancel, no', async () => {
  const scr = { m: [{ present: 1, ok: ['clue_a'], yes: [{ t: 'yes' }], no: [{ t: 'no' }], cancel: [{ t: 'cancel' }],
    match: { clue_b: [{ t: 'match' }] } }] };
  const go = async (ans, s = scr) => { const t = mk(s, mkState(), { present: async () => ans }); await t.run('m'); return t.log[0][1]; };
  assert.equal(await go('clue_a'), 'yes');
  assert.equal(await go('clue_b'), 'match');
  assert.equal(await go('clue_z'), 'no');
  assert.equal(await go(null), 'cancel');
  const noCancel = { m: [{ present: 1, ok: ['clue_a'], yes: [{ t: 'yes' }], no: [{ t: 'no' }] }] };
  assert.equal(await go(null, noCancel), 'no');
});

test('run: aborted() останавливает после первой команды', async () => {
  let said = false;
  const t = mk({ m: [{ t: 'one' }, { t: 'two' }, { t: 'three' }] }, mkState(), {
    aborted: () => said,
    say: async (who, text) => { said = true; t.log.push([who, text]); }
  });
  await t.run('m');
  assert.deepEqual(t.log, [[null, 'one']]);
});
