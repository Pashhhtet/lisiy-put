// Исполнитель сценариев в игре: связывает интерпретатор (story/script.js) с диалогами, картой, звуком и драками.
// Здесь же выдача предметов, смена цели, эмоции, ходьба по сценарию и экшен-сцена. Вызывается из движения, взаимодействия, сцен.
import { checkAchievements } from '../ui/achievements.js';
import { T } from '../engine/util.js';
import { sfx, music, ambience } from '../engine/audio.js';
import { say, choose } from './dialog.js';
import { makeRunner } from './script.js';
import { $, D, G, P, S } from '../core/state.js';
import { fade, go, autosave, endChapter } from '../core/scenes.js';
import { startBrawl } from '../brawl/brawl.js';
import { playSpriteAnim } from '../actors/sprite.js';
import { drawPrompt } from '../play/render.js';
import { toast, updateHud } from '../ui/hud.js';
import { openPanel } from '../ui/panels.js';
import { runAim } from '../ui/minigame-aim.js';
import { setCG, clearCG } from '../world/cg.js';
import { runDoom } from '../doom/doom.js';

const api = {
  scripts: () => D.scripts,
  state: () => S,
  aborted: () => G.mode !== 'play' && G.mode !== 'brawl',
  say: (who, t, e, th) => say(who, t, e, th),
  choose: (who, t, opts, e) => choose(who, t, opts, e),
  changed: () => { G.dirty = true; updateHud(); checkAchievements(); },
  give: (id, silent) => give(id, silent),
  relChanged: (who, n) => { if (n > 0) toast(`${D.game.relations[who] || who} запомнит это  ♥`); },
  quest: (id) => setQuest(id),
  sfx: (n) => sfx(n),
  music: (n) => music(n),
  wait: (s) => new Promise((r) => setTimeout(r, s * 1000)),
  shake: (s) => { G.shake = s; },
  fade: (v) => fade(v),
  go: (id, x, y, dir) => { clearCG(); return go(id, x, y, dir); },
  cg: (id, fx) => setCG(id, fx),
  npc: async (c) => {
    const n = G.map.npcs.find((k) => k.id === c.npc); if (!n) return;
    if (c.at) { n.x = c.at[0] * T + 8; n.y = c.at[1] * T + 14; S.flags['hide_' + n.id] = false; }
    if (c.face) n.dir = c.face;
    if (c.emote) emote(n, c.emote);
    if (c.hide) S.flags['hide_' + n.id] = true;
    if (c.walk) await walk(n, c.walk, c.speed);
  },
  face: (d) => { P.dir = d; P.dir8 = null; },
  walk: (_w, pts, sp) => walk(P, pts, sp),
  emote: (who, e, time) => emote(who === 'player' ? P : G.map.npcs.find((n) => n.id === who), e, time),
  anim: (who, name) => playSpriteAnim(who === 'player' || who === 'alena' ? P : G.map.npcs.find((n) => n.id === who), name),
  autosave: () => autosave(true),
  toast: (t) => toast(t),
  cam: async () => {},
  flash: (v) => { G.flash = Number(v) || 0.55; },
  citymap: (opts) => new Promise((resolve) => openPanel('citymap', { opts, resolve })),
  bars: (v) => { G.barsTo = v ? 1 : 0; },
  zoom: (v) => { G.zoomTo = Number(v) || 1; },
  doc: (id) => new Promise((resolve) => openPanel('doc', { id, resolve })),
  code: (c) => new Promise((resolve) => openPanel('code', { ...c, resolve })),
  end: (id) => endChapter(id),
  brawl: (id) => runBrawl(id),
  doom: async () => { G.busy++; music('chase'); try { return await runDoom(); } finally { G.busy--; if (G.map?.def.music) music(G.map.def.music); } },
  mini: async (id) => { if (id !== 'aim') return 0; G.busy++; try { return await runAim(); } finally { G.busy--; } },
  present: (c) => new Promise((resolve) => openPanel('present', { who: c.say, t: c.present, e: c.e, resolve }))
};
// Экшен-сцена: мир прячется, рисует и обновляет модуль brawl, по победе возвращаемся в ту же точку.
export async function runBrawl(id) {
  G.busy++;
  await fade(1);
  const prevMusic = G.map?.def.music;
  G.mode = 'brawl'; G.target = null;
  $('#hud').hidden = true; drawPrompt(false);
  document.documentElement.classList.add('brawl');
  const p = startBrawl(id, {
    say: (who, t, e) => say(who, t, e),
    sfx: (n, a) => sfx(n, a),
    music: (n) => music(n),
    fade: (v) => fade(v)
  });
  setTimeout(() => fade(0), 350);
  const res = await p;
  G.mode = 'play';
  document.documentElement.classList.remove('brawl');
  $('#hud').hidden = false;
  music(prevMusic); ambience(G.map?.def.amb);
  S.vars.brawl_deaths = (S.vars.brawl_deaths || 0) + (res?.deaths || 0);
  G.dirty = true;
  await fade(0);
  G.busy--;
  return res;
}
const runner = makeRunner(api);
export async function runScript(s) {
  G.busy++;
  try { await runner.run(s); } catch (e) { console.error(e); }
  G.busy--;
  if (!G.busy) { G.barsTo = 0; G.zoomTo = 1; setCG(null); } // сценарий закончился: кинополосы, наезд и иллюстрация не должны «залипать»
  if (G.dirty) autosave();
  updateHud();
}
export function emote(ent, e, time = 1.6) { if (ent) { ent.emote = e; ent.emoteT = time; } }
export function walk(ent, pts, speed = 55) {
  return new Promise((res) => G.movers.push({ ent, pts: pts.map(([x, y]) => [x * T + 8, y * T + 14]), i: 0, speed, res }));
}
export function give(id, silent) {
  const it = D.items[id]; if (!it) return;
  const list = it.type === 'clue' ? S.clues : S.inv;
  if (!list.includes(id)) list.push(id);
  S.flags['got_' + id] = true; S.seen[id] = false;
  if (!silent) {
    sfx(it.type === 'clue' ? 'clue' : 'pick');
    toast(it.type === 'clue' ? `Новая улика: ${it.name}` : `Получено: ${it.name}`);
    if (it.type === 'clue' && S.clues.length === 1) setTimeout(() => toast('Улики собираются в дневнике — клавиша C'), 2600);
  }
  G.dirty = true; updateHud(); checkAchievements();
}
export function setQuest(id) {
  if (S.quest === id) return;
  S.quest = id; sfx('quest');
  const q = D.quests[id]; if (q) toast(`Новая цель: ${q.text}`);
  G.dirty = true; updateHud();
}
