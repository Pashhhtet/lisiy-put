// Проверка целостности данных игры: ссылки между сценариями, картами, предметами, персонажами и т.д.
// checkData(root) читает data/ и assets/ так же, как boot() в src/main.js, и возвращает список ошибок по-русски.
import fs from 'node:fs';
import path from 'node:path';
import { isPxMapDef, buildPxMap } from '../../src/world/map-loader.js';

export function checkData(root) {
  const errs = [];
  const err = (m) => errs.push(m);
  const readJSON = (rel, what, optional = false) => {
    const f = path.join(root, rel);
    if (!fs.existsSync(f)) { if (!optional) err(`${what}: нет файла ${rel}`); return null; }
    try { return JSON.parse(fs.readFileSync(f, 'utf8')); }
    catch (e) { err(`${what}: ${rel} не читается (${e.message})`); return null; }
  };

  const game = readJSON('data/game.json', 'игра');
  if (!game) return errs;
  const items = readJSON('data/items.json', 'предметы') || {};
  const chars = readJSON('data/characters.json', 'персонажи') || {};
  const quests = readJSON('data/quests.json', 'квесты') || {};
  const board = readJSON('data/board.json', 'доска', true) || { cases: [] };
  const docs = readJSON('data/ch1/docs.json', 'документы', true) || {};
  const anims = readJSON('data/anims.json', 'анимации', true) || {};
  const dolls = readJSON('assets/actors/index.json', 'индекс кукол', true) || {};

  const scripts = {}, barks = {}, maps = {};
  for (const ch of game.chapters || []) {
    for (const f of [].concat(ch.scripts)) Object.assign(scripts, readJSON(f, `глава ${ch.id}`) || {});
    for (const id of ch.maps || []) {
      const tmjRel = `data/maps/${id}.tmj`;
      const rel = fs.existsSync(path.join(root, tmjRel)) ? tmjRel : `data/maps/${id}.json`;
      const raw = readJSON(rel, `карта ${id}`);
      if (raw) maps[id] = isPxMapDef(raw) ? { ...buildPxMap(raw, id).def, _rawPx: raw } : raw;
    }
    if (ch.barks) Object.assign(barks, readJSON(ch.barks, `реплики главы ${ch.id}`, true) || {});
  }
  const mapIds = new Set(Object.keys(maps));
  const npcIds = new Set();
  for (const m of Object.values(maps)) for (const n of m.npcs || []) if (n.id) npcIds.add(n.id);

  // --- проверки отдельных ссылок ---
  const need = (set, id, where, what) => { if (!set(id)) err(`${where}: нет ${what} ${id}`); };
  const has = (o, id) => Object.hasOwn(o, id);
  const hasItem = (id) => has(items, id);
  const checkItem = (id, where) => need(hasItem, id, where, 'предмета');
  const checkCond = (conds, where) => {
    if (!conds) return;
    for (let c of [].concat(conds)) {
      if (typeof c !== 'string') continue;
      if (c[0] === '!') c = c.slice(1);
      if (c.startsWith('has:')) checkItem(c.slice(4), where);
    }
  };
  const checkRun = (r, where) => {
    if (typeof r === 'string') need((id) => has(scripts, id), r, where, 'сценария');
  };

  // Общий обход любого куска сценария или карты: команды узнаются по ключам.
  const walk = (o, where) => {
    if (Array.isArray(o)) { o.forEach((x) => walk(x, where)); return; }
    if (!o || typeof o !== 'object') return;
    if (o.if !== undefined) checkCond(o.if, where);
    if (typeof o.run === 'string') checkRun(o.run, where);
    if (typeof o.give === 'string') checkItem(o.give, where);
    if (typeof o.take === 'string') checkItem(o.take, where);
    if (typeof o.say === 'string' && o.say) need((id) => has(chars, id), o.say, where, 'говорящего');
    if (typeof o.go === 'string') need((id) => mapIds.has(id), o.go, where, 'сцены');
    if (typeof o.brawl === 'string') need((id) => fs.existsSync(path.join(root, 'data/levels', `${id}.json`)), o.brawl, where, 'уровня');
    if (typeof o.quest === 'string') need((id) => has(quests, id), o.quest, where, 'квеста');
    if (typeof o.doc === 'string') need((id) => has(docs, id), o.doc, where, 'документа');
    if (typeof o.anim === 'string') need((id) => has(anims, id), o.anim, where, 'анимации');
    if (typeof o.npc === 'string') need((id) => npcIds.has(id), o.npc, where, 'NPC');
    if (o.present !== undefined) {
      for (const id of o.ok || []) checkItem(id, where);
      for (const id of Object.keys(o.match || {})) checkItem(id, where);
    }
    for (const v of Object.values(o)) walk(v, where);
  };

  for (const [id, s] of Object.entries(scripts)) walk(s, `скрипт ${id}`);
  for (const [id, b] of Object.entries(barks)) walk(b, `реплики ${id}`);

  // --- карты ---
  for (const [id, m] of Object.entries(maps)) {
    const where = `карта ${id}`;
    if (m._rawPx) {
      const raw = m._rawPx, mw = raw.w || raw.width, mh = raw.h || raw.height;
      if (!(mw > 0 && mh > 0)) err(`${where}: некорректные размеры ${mw}×${mh}`);
      else if (Array.isArray(raw.layers)) {
        for (const l of raw.layers) {
          if (l.type === 'tilelayer' && Array.isArray(l.data) && l.data.length !== mw * mh) {
            err(`${where}: слой ${l.name} длины ${l.data.length}, ожидалось ${mw * mh}`);
          }
        }
      }
    } else {
      const w = (m.tiles || [])[0]?.length;
      (m.tiles || []).forEach((row, i) => { if (row.length !== w) err(`${where}: строка tiles ${i} длины ${row.length}, ожидалось ${w}`); });
    }
    // run/if/give/... внутри acts, npcs, doors и traces ловит walk() ниже; здесь только то, что walk не знает
    checkRun(m.enter, `${where} (enter)`);
    for (const a of m.acts || []) if (a.pick) checkItem(a.pick, `${where} (act ${a.x},${a.y})`);
    for (const d of m.doors || []) {
      // дверь может вести не в сцену, а запускать сценарий (run) — тогда `to` не нужен (main.js:338 использует его только без run)
      if (d.to !== undefined || !d.run) need((x) => mapIds.has(x), d.to, `${where} (дверь ${d.x},${d.y})`, 'сцены');
    }
    walk([m.acts, m.npcs, m.doors, m.traces, m.objects], where);
  }

  // --- доска расследования ---
  for (const c of board.cases || []) {
    for (const id of c.needs || []) checkItem(id, `доска ${c.id}`);
    if (c.out) checkItem(c.out, `доска ${c.id}`);
  }
  if (board.final) checkCond(board.final.if, 'доска (final)');

  // --- манифест пропсов ---
  const man = readJSON('assets/props/manifest.json', 'манифест пропсов', true) || {};
  for (const [loc, entries] of Object.entries(man)) {
    for (const [name, e] of Object.entries(entries || {})) {
      if (e?.file && !fs.existsSync(path.join(root, 'assets/props', e.file))) err(`манифест ${loc}/${name}: нет файла ${e.file}`);
    }
  }

  // --- текстуры карт (surfaces) ---
  const tex = readJSON('assets/tex/index.json', 'индекс текстур', true) || {};
  for (const [id, m] of Object.entries(maps)) {
    for (const [ch, name] of Object.entries(m.surfaces || {})) {
      const e = tex[name];
      if (!e) err(`карта ${id}: текстура «${name}» (тайл ${ch}) не описана в assets/tex/index.json`);
      else if (!e.file || !fs.existsSync(path.join(root, 'assets/tex', e.file))) err(`карта ${id}: нет файла текстуры ${e.file} («${name}»)`);
    }
  }

  // --- предметы-картинки (objects) и свет (lights) ---
  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  for (const [id, m] of Object.entries(maps)) {
    const known = (img) => { const [loc, name] = String(img).split('/'); return !!man[loc]?.[name]; };
    (m.objects || []).forEach((o, i) => {
      const where = `карта ${id} (объект ${i})`;
      if (typeof o.img !== 'string') { err(`${where}: img должен быть строкой`); return; }
      if (!isNum(o.x) || !isNum(o.y)) err(`${where}: x, y должны быть числами`);
      if (o.img !== undefined && !o.size && !known(o.img)) err(`${where}: нет картинки ${o.img} в манифесте`);
      if (o.alt?.img !== undefined && !known(o.alt.img)) err(`${where}: нет картинки ${o.alt.img} в манифесте`);
    });
    (m.lights || []).forEach((l, i) => {
      if (![l?.x, l?.y, l?.r].every(isNum)) err(`карта ${id} (свет ${i}): x, y, r должны быть числами`);
      if (l?.c !== undefined && !(Array.isArray(l.c) && l.c.length === 3 && l.c.every(isNum))) err(`карта ${id} (свет ${i}): c должен быть массивом из 3 чисел`);
      if (l?.a !== undefined && !isNum(l.a)) err(`карта ${id} (свет ${i}): a должно быть числом`);
    });
  }

  // --- куклы: персонажи, риги, анимации ---
  for (const [id, c] of Object.entries(chars)) {
    if (c?.doll !== undefined && !(typeof c.doll === 'string' && has(dolls, c.doll) && c.doll !== 'dollH')) err(`персонаж ${id}: кукла ${c.doll} не описана в assets/actors/index.json`);
  }
  for (const id of Object.keys(dolls)) {
    if (id === 'dollH') continue;
    const rig = readJSON(`assets/actors/${id}/rig.json`, `кукла ${id}`);
    if (!rig) continue;
    for (const [view, v] of Object.entries(rig.views || {})) {
      for (const p of v.parts || []) {
        for (const img of [p.img, p.blink]) {
          if (img && !fs.existsSync(path.join(root, 'assets/actors', id, img))) err(`кукла ${id}: нет картинки ${img} (вид ${view}, часть ${p.name})`);
        }
      }
    }
  }
  for (const [name, a] of Object.entries(anims)) {
    const where = `анимация ${name}`;
    if (!(a.dur > 0)) err(`${where}: dur должно быть больше 0`);
    if (!Array.isArray(a.keys) || !a.keys.length) { err(`${where}: нет ключей keys`); continue; }
    a.keys.forEach((k, i) => {
      if (!(k.t >= 0 && k.t <= 1)) err(`${where}: t ключа ${i} вне [0, 1]`);
      else if (i > 0 && !(k.t > a.keys[i - 1].t)) err(`${where}: t ключа ${i} не по возрастанию`);
    });
  }
  // --- пиксельные спрайт-листы персонажей (assets/px/chars/index.json) ---
  const pxChars = readJSON('assets/px/chars/index.json', 'пиксельные персонажи', true) || {};
  for (const [id, info] of Object.entries(pxChars)) {
    const file = info?.file || `${id}.png`;
    if (!fs.existsSync(path.join(root, 'assets/px/chars', file))) err(`px-персонаж ${id}: нет файла assets/px/chars/${file}`);
  }
  return errs;
}
