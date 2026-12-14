// Сцены и сохранения: переходы между картами, затемнение, автосохранение, старт/конец игры.
// Интерфейс (HUD и панели) берётся из ui/; связан с story/runtime.js, play/movement.js, engine/save.js.
import { checkAchievements } from '../ui/achievements.js';
import { T } from '../engine/util.js';
import { sfx, music, ambience } from '../engine/audio.js';
import { Saves, newState } from '../engine/save.js';
import { buildPxMap } from '../world/map-loader.js';
import { clearBarks } from '../story/detective.js';
import { runScript } from '../story/runtime.js';
import { blockedAt, tileKey, zoneAt, snapCam } from '../play/movement.js';
import { $, D, MAPS, G, P, S, setS } from './state.js';
import { updateHud } from '../ui/hud.js';
import { openPanel, closePanel } from '../ui/panels.js';

export function getMap(id) {
  if (!MAPS[id]) MAPS[id] = buildPxMap(D.mapDefs[id], id);
  return MAPS[id];
}

function findSafeSpot(m, x, y) {
  if (!blockedAt(x, y)) return [x, y];
  for (let r = 1; r <= 4; r++) {
    for (const [dx, dy] of [[0, r], [0, -r], [r, 0], [-r, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) {
      const nx = x + dx * T, ny = y + dy * T;
      if (nx >= T && ny >= T && nx < (m.w - 1) * T && ny < (m.h - 1) * T && !blockedAt(nx, ny)) return [nx, ny];
    }
  }
  const d = (m.def.doors || [])[0];
  if (d) return [d.x * T + 8, Math.max(1, d.y - 1) * T + 14];
  return [x, y];
}

// ---------------- сцены ----------------
export function enterScene(id, tx, ty, dir) {
  if (!D.mapDefs[id]) { id = D.game.start.scene; tx = D.game.start.x; ty = D.game.start.y; }
  const m = getMap(id);
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) { // без координат — у первой двери (или в центре карты)
    const d = (m.def.doors || [])[0];
    tx = d ? d.x : m.w >> 1; ty = d ? d.y - 1 : m.h >> 1;
  }
  G.map = m; S.scene = id;
  P.x = tx * T + 8; P.y = ty * T + 14; P.dir = dir || P.dir; P.dir8 = null; P.fr = 0;
  clearBarks();
  [P.x, P.y] = findSafeSpot(m, P.x, P.y);
  G.lastTile = tileKey(); G.zoneIn = zoneAt();
  snapCam();
  music(m.def.music); ambience(m.def.amb);
  S.place = D.game.places[id] || id;
  updateHud();
}
export async function go(id, tx, ty, dir) {
  G.busy++;
  sfx('door');
  await fade(1);
  enterScene(id, tx, ty, dir);
  autosave(true);
  await fade(0);
  G.busy--;
  const e = G.map.def.enter;
  if (e) await runScript(e);
}
export function fade(to) {
  return new Promise((r) => {
    const prev = G.fadeRes; G.fadeRes = null; prev && prev();
    G.fadeTo = to;
    if (Math.abs(G.fade - to) < 0.001) { G.fade = to; r(); } else G.fadeRes = r;
  });
}

// ---------------- сохранения ----------------
export function snapshot() {
  S.x = Math.floor(P.x / T); S.y = Math.floor((P.y - 2) / T); S.dir = P.dir;
  S.savedAt = Date.now();
  return JSON.parse(JSON.stringify(S));
}
let saveTimer = null;
export function autosave(force) {
  if (!S || G.mode !== 'play') return;
  if (G.devTravel) { G.dirty = false; return; } // после перемещения из меню отладки (F3) настоящее сохранение не трогаем
  G.dirty = false;
  const now = Date.now();
  if (!force && now - G.lastSave < 1500) { clearTimeout(saveTimer); saveTimer = setTimeout(() => autosave(true), 1600); return; }
  G.lastSave = now;
  Saves.write('auto', snapshot());
  flashSaved();
}
function flashSaved() { const s = $('#saved'); s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); }
export function initScenes() {
  addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && G.busy === 0) autosave(true); });
}

export function startGame(state) {
  setS(state);
  G.mode = 'play'; G.busy = 0; G.movers = []; G.fade = 1;
  G.bars = G.barsTo = 0; G.zoom = G.zoomTo = 1; G.flash = 0; G.shake = 0; // загрузка посреди кат-сцены не оставляет полос и наезда
  $('#title').hidden = true; closePanel(true);
  $('#hud').hidden = false;
  enterScene(S.scene, S.x, S.y, S.dir);
  G.fadeTo = 0;
  if (S.quest === 'done') { setTimeout(() => openPanel('end'), 300); return; }
  const e = G.map.def.enter; if (e) setTimeout(() => runScript(e), 400);
}
export function newGame() { startGame(newState(D.game.start)); }

export async function endChapter() {
  S.flags.ch1_done = true;
  S.quest = 'done';
  checkAchievements();
  await fade(1);
  autosave(true);
  openPanel('recap');   // сначала «Твои решения», потом итоговая карточка
}
