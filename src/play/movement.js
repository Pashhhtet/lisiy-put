// Движение в игре: обновление мира за кадр (сценарные ходоки, NPC, игрок, камера), столкновения, зоны и двери.
// update() вызывается из игрового цикла в main.js; blockedAt/zoneAt/tileKey/snapCam нужны ещё core/scenes.js.
import { T } from '../engine/util.js';
import { axis, input } from '../engine/input.js';
import { sfx } from '../engine/audio.js';
import { updatePxFx } from '../world/fx.js';
import { dialog, updateDialog } from '../story/dialog.js';
import { check } from '../story/script.js';
import { updateSprites } from '../actors/sprite.js';
import { G, P, S } from '../core/state.js';
import { snapCamera, stepCamera } from '../core/camera.js';
import { stepFade } from '../core/fade-step.js';
import { runScript } from '../story/runtime.js';
import { findTarget } from './interact.js';
import { updateDetective } from '../story/detective.js';
import { brawlUpdate } from '../brawl/brawl.js';
import { bodyRect, hits, moveBody } from '../world/collide.js';
import { allColliders } from '../world/colliders.js';
import { updatePigeons } from '../world/pigeon.js';

export function blockedAt(x, y) {
  return hits(bodyRect(x, y), allColliders(G.map, visibleNpcs()));
}
export const visibleNpcs = () => G.map.npcs.filter((n) => check(n.if, S) && !S.flags['hide_' + n.id]);
export const tileKey = () => Math.floor(P.x / T) + ',' + Math.floor((P.y - 2) / T);
export function zoneAt() {
  const tx = Math.floor(P.x / T), ty = Math.floor((P.y - 2) / T);
  return (G.map.def.zones || []).find((z) => tx >= z.x && tx < z.x + (z.w || 1) && ty >= z.y && ty < z.y + (z.h || 1)) || null;
}

// Подсказка, если игрок давно ничего не находит: мысль Алёны о следующем шаге текущей цели.
let stuckT = 0, stuckSig = '';
function stuckHint(dt) {
  if (!S || G.mode !== 'play') return;
  const sig = Object.keys(S.flags).length + ':' + S.inv.length + ':' + S.clues.length + ':' + S.quest;
  if (sig !== stuckSig) { stuckSig = sig; stuckT = 0; return; }
  if (G.busy || dialog.open || G.panel) return;
  stuckT += dt;
  if (stuckT < 150) return;
  stuckT = -150;
  const q = X.D?.quests?.[S.quest]; if (!q) return;
  const step = (q.steps || []).find((s) => !S.flags[s.flag]);
  X.toast('Мысль: ' + (step ? step.t : q.text).replace(/^./, (c) => c.toLowerCase()) + '…');
}
export const X = { D: null, toast: null }; // заполняет main.js (без кругового импорта)

export function update(dt) {
  G.t += dt;
  stuckHint(dt);
  updateDialog(dt);
  if (G.fadeTo !== G.fade) {
    const f = stepFade(G.fade, G.fadeTo, dt);
    G.fade = f.fade;
    if (f.done) { const r = G.fadeRes; G.fadeRes = null; r && r(); }
  }
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.4);
  if (G.mode === 'title') {
    if (G.map) updatePxFx(G.map, dt);
    G.cam.x = 260 + Math.sin(G.t * 0.07) * 150; G.cam.y = 120 + Math.sin(G.t * 0.05) * 30;
    return;
  }
  if (G.mode === 'brawl') { S.playTime += dt; brawlUpdate(dt); return; }
  if (G.mode !== 'play' || G.panel) return;
  S.playTime += dt;
  const m = G.map;
  // движение по сценарию
  for (let i = G.movers.length - 1; i >= 0; i--) {
    const mv = G.movers[i], e = mv.ent, [tx, ty] = mv.pts[mv.i];
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy), st = mv.speed * dt;
    if (d <= st) { e.x = tx; e.y = ty; mv.i++; if (mv.i >= mv.pts.length) { e.fr = 0; G.movers.splice(i, 1); mv.res(); continue; } }
    else { e.x += (dx / d) * st; e.y += (dy / d) * st; e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); e.dir8 = null; animate(e, dt, e === P); }
  }
  // NPC
  for (const n of m.npcs) {
    if (n.emoteT > 0) { n.emoteT -= dt; if (n.emoteT <= 0) n.emote = null; }
    n.blink = (G.t + n.seed * 3.1) % 4.2 < 0.13;
    if (n.dance) { n.dir = ['down', 'left', 'down', 'right'][Math.floor(G.t * 1.15 + n.seed) % 4]; n.fr = Math.floor(G.t * 4.6 + n.seed) % 2 ? 1 : 3; continue; }
    if (G.movers.some((mv) => mv.ent === n)) continue;
    if (n.route && !n.talking && G.busy === 0) {
      if (n.wait > 0) { n.wait -= dt; n.fr = 0; continue; }
      const [rx, ry] = n.route[n.ri], tx = rx * T + 8, ty = ry * T + 14;
      const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy), st = 26 * dt;
      if (d <= st) { n.x = tx; n.y = ty; n.ri = (n.ri + 1) % n.route.length; n.wait = 0.8 + Math.random() * 1.6; n.fr = 0; }
      else if (Math.hypot(P.x - (n.x + (dx / d) * 8), P.y - (n.y + (dy / d) * 8)) < 10) { n.fr = 0; }
      else { n.x += (dx / d) * st; n.y += (dy / d) * st; n.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); animate(n, dt, false); }
    }
  }
  if (P.emoteT > 0) { P.emoteT -= dt; if (P.emoteT <= 0) P.emote = null; }
  P.blink = (G.t + 1.3) % 3.7 < 0.12;
  // управление
  const free = G.busy === 0 && !dialog.open && !G.movers.some((mv) => mv.ent === P);
  if (free) {
    const a = axis();
    if (a.x || a.y) {
      const sp = (input.keys.run ? 92 : 60) * dt;
      const r = moveBody(P.x, P.y, a.x * sp, a.y * sp, allColliders(m, visibleNpcs()));
      P.x = r.x; P.y = r.y;
      // Диагональ: пока зажаты обе оси, остаёмся в текущем из двух направлений (без дёрганья), иначе — профиль
      const hx = a.x > 0 ? 'right' : 'left', vy = a.y > 0 ? 'down' : 'up';
      if (Math.abs(a.x) > 0.3 && Math.abs(a.y) > 0.3) P.dir = (P.dir === hx || P.dir === vy) ? P.dir : hx;
      else P.dir = Math.abs(a.x) > Math.abs(a.y) ? hx : vy;
      // для спрайта: при зажатых двух осях героиня смотрит по диагонали (вниз-вправо и т.д.)
      P.dir8 = Math.abs(a.x) > 0.3 && Math.abs(a.y) > 0.3 ? vy + '-' + hx : P.dir; P.dir8for = P.dir;
      animate(P, dt * (input.keys.run ? 1.5 : 1), true);
    } else { P.fr = 0; P.ft = 0; }
    const k = tileKey();
    if (k !== G.lastTile) { G.lastTile = k; onTile(); }
    const z = zoneAt();
    if (z !== G.zoneIn) { G.zoneIn = z; if (z) runScript(z.run); }
  } else if (!G.movers.some((mv) => mv.ent === P)) P.fr = 0;
  updateSprites([...visibleNpcs(), P], dt);
  updatePigeons(dt, free, blockedAt);
  updatePxFx(m, dt);
  updateCamera(dt);
  findTarget(dt, free);
  updateDetective(dt, free);
}
function animate(e, dt, steps) {
  e.ft += dt;
  if (e.ft > 0.14) {
    e.ft = 0; e.fr = (e.fr % 4) + 1;
    if (steps && (e.fr === 1 || e.fr === 3)) {
      const tx = Math.floor(e.x / T), ty = Math.floor((e.y - 2) / T);
      let s = G.map.surfAt ? G.map.surfAt(tx, ty) : 'floor';
      if (s === 'stone' && G.map.puddles.some(([px, py]) => px === tx && py === ty)) s = 'wet';
      sfx('step', s);
    }
  }
}
const doorAt = (tx, ty) => (G.map.def.doors || []).find((k) => tx >= k.x && tx < k.x + (k.w || 1) && ty >= k.y && ty < k.y + (k.h || 1));
let lastFree = null; // последняя позиция игрока не на клетке двери
function onTile() {
  const tx = Math.floor(P.x / T), ty = Math.floor((P.y - 2) / T);
  const d = doorAt(tx, ty);
  if (!d || !check(d.if, S)) { lastFree = { x: P.x, y: P.y, map: G.map }; return; }
  const back = lastFree && lastFree.map === G.map ? lastFree : null, map = G.map;
  const p = d.run ? runScript(d.run) : runScript([{ go: d.to, x: d.tx, y: d.ty, dir: d.dir }]);
  // дверь не пустила (заперто, нет ключа) — отступаем на шаг назад, а не стоим внутри стены над дверью
  Promise.resolve(p).then(() => {
    if (G.map !== map || !back) return;
    const cx = Math.floor(P.x / T), cy = Math.floor((P.y - 2) / T);
    if (doorAt(cx, cy) === d) { P.x = back.x; P.y = back.y; G.lastTile = tileKey(); }
  });
}
export function snapCam() {
  snapCamera(G.cam, P.x, P.y, G.map.w, G.map.h);
}
function updateCamera(dt) {
  stepCamera(G.cam, P.x, P.y, G.map.w, G.map.h, dt, G.shake, G.t);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
}
