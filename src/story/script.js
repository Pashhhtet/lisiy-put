// Исполнитель сценариев из data/<глава>/scripts.json. Каждый сценарий — список команд.
// Команды: say/t/e (реплика; без say — рассказчик; "th":true — мысль), choice, if/then/else, set, unset,
// give, take, rel+add, var+add/val, quest, sfx, music, wait, shake, fade, go, npc(+face/walk/hide/show/emote),
// doom (3D-уровень: флаги doom_done, doom_secret), cg (иллюстрация: id или null, fx), mini (мини-игра: счёт в var:mini_<id>), face, walk, emote, anim (анимация куклы: who + anim), look, run, save, toast, end, cam, brawl (экшен-сцена data/levels/<id>.json),
// present (допрос: показать улику; ok/yes/no/cancel/match).
// Условия (массив строк, все должны выполняться): "flag", "!flag", "has:item", "!has:item",
// "rel:kai>=2", "var:x==3", "quest:id".
export function check(conds, S) {
  if (!conds) return true;
  const list = Array.isArray(conds) ? conds : [conds];
  return list.every((c) => {
    let neg = false;
    if (c[0] === '!') { neg = true; c = c.slice(1); }
    let ok;
    if (c.startsWith('has:')) { const id = c.slice(4); ok = S.inv.includes(id) || S.clues.includes(id); }
    else if (c.startsWith('quest:')) ok = S.quest === c.slice(6);
    else if (c.startsWith('rel:') || c.startsWith('var:')) {
      const m = /^(rel|var):([\w-]+)(>=|<=|==|>|<)(-?\d+)$/.exec(c);
      if (!m) ok = false;
      else {
        const v = (m[1] === 'rel' ? S.rel[m[2]] : S.vars[m[2]]) || 0, n = +m[4];
        ok = { '>=': v >= n, '<=': v <= n, '==': v == n, '>': v > n, '<': v < n }[m[3]];
      }
    } else ok = !!S.flags[c];
    return neg ? !ok : ok;
  });
}

export function makeRunner(api) {
  const { scripts } = api;
  async function run(list) {
    if (typeof list === 'string') {
      const s = scripts()[list];
      if (!s) { console.warn('Нет сценария', list); return; }
      list = s;
    }
    for (const c of list || []) {
      if (api.aborted()) return;
      await exec(c);
    }
  }
  async function exec(c) {
    const S = api.state();
    if (c.if) { await run(check(c.if, S) ? c.then : c.else); return; }
    if (c.choice) {
      const avail = c.choice.filter((o) => check(o.if, S));
      const k = await api.choose(c.say || null, c.t || '', avail.map((o) => o.t), c.e);
      await run(avail[k].do || []);
      return;
    }
    if (c.present) {
      // допрос: игрок выбирает улику/вещь из дневника; match — ответ на конкретную, ok/yes — верные, no — мимо, cancel — ничего
      const id = await api.present(c);
      const ok = id && (c.ok || []).includes(id);
      await run(id == null ? (c.cancel ?? c.no) : (c.match && c.match[id]) || (ok ? c.yes : c.no));
      return;
    }
    if (c.t != null) { await api.say(c.say || null, c.t, c.e, c.th); return; }
    if (c.set) { for (const f of [].concat(c.set)) S.flags[f] = true; api.changed(); return; }
    if (c.unset) { for (const f of [].concat(c.unset)) delete S.flags[f]; api.changed(); return; }
    if (c.give) { await api.give(c.give, c.silent); return; }
    if (c.take) { S.inv = S.inv.filter((i) => i !== c.take); api.changed(); return; }
    if (c.rel) { S.rel[c.rel] = (S.rel[c.rel] || 0) + (c.add ?? 1); api.relChanged(c.rel, c.add ?? 1); api.changed(); return; }
    if (c.var) { S.vars[c.var] = c.val != null ? c.val : (S.vars[c.var] || 0) + (c.add ?? 1); api.changed(); return; }
    if (c.quest) { api.quest(c.quest); return; }
    if (c.sfx) { api.sfx(c.sfx); return; }
    if (c.music !== undefined) { api.music(c.music); return; }
    if (c.wait) { await api.wait(c.wait); return; }
    if (c.shake) { api.shake(c.shake); return; }
    if (c.fade) { await api.fade(c.fade === 'out' ? 1 : 0, c.color); return; }
    if (c.go) { await api.go(c.go, c.x, c.y, c.dir); return; }
    if (c.npc) { await api.npc(c); return; }
    if (c.face) { api.face(c.face); return; }
    if (c.walk) { await api.walk(null, c.walk, c.speed); return; }
    if (c.emote) { api.emote(c.who || 'player', c.emote, c.time); if (c.wait !== false) await api.wait(0.6); return; }
    if (c.anim) { api.anim(c.who || 'player', c.anim); return; }
    if (c.look) { S.look[c.look] = { ...(S.look[c.look] || {}), ...c.colors }; api.changed(); return; }
    if (c.run) { await run(c.run); return; }
    if (c.doom) { const r = (await api.doom(c.doom)) || {}; if (r.done) S.flags.doom_done = true; if (r.secret) S.flags.doom_secret = true; api.changed(); return; }
    if (c.cg !== undefined) { await api.cg(c.cg, c.fx); return; }
    if (c.mini) { const r = (await api.mini(c.mini)) || 0; S.vars['mini_' + c.mini] = r; S.vars['best_' + c.mini] = Math.max(S.vars['best_' + c.mini] || 0, r); api.changed(); return; }
    if (c.save) { api.autosave(); return; }
    if (c.toast) { api.toast(c.toast); return; }
    if (c.cam) { await api.cam(c.cam, c.time); return; }
    if (c.doc) { await api.doc(c.doc); return; }
    if (c.code) {
      // кодовый замок: { "code": "4172", "title", "hint", "ok": [...], "fail": [...], "cancel": [...] }
      const v = await api.code(c);
      await run(v == null ? (c.cancel || []) : v === String(c.code) ? (c.ok || []) : (c.fail || []));
      return;
    }
    if (c.flash) { api.flash(c.flash); return; }
    if (c.citymap) {
      const avail = c.citymap.filter((o) => check(o.if, S));
      const k = await api.citymap(avail);
      if (k != null) await run(avail[k].do || []);
      return;
    }
    if (c.bars !== undefined) { api.bars(c.bars); return; }   // кинополосы: 1 — показать, 0 — убрать
    if (c.zoom !== undefined) { api.zoom(c.zoom); return; }   // наезд камеры: 1.4 — крупнее, 1 — обычный
    if (c.brawl) { await api.brawl(c.brawl); return; }
    if (c.end) { await api.end(c.end); return; }
    console.warn('Неизвестная команда', c);
  }
  return { run };
}
