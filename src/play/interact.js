// Взаимодействие: поиск цели рядом с игроком (NPC, объекты, следы) и действие по кнопке «Z / A».
// findTarget вызывается из update() в movement.js, interact — из onAction в ui/keys.js.
import { T } from '../engine/util.js';
import { check } from '../story/script.js';
import { traceTargets, useTrace } from '../story/detective.js';
import { D, G, P, S } from '../core/state.js';
import { runScript } from '../story/runtime.js';
import { visibleNpcs } from './movement.js';

export function findTarget(dt, free) {
  let best = null, bs = 1e9;
  if (free) {
    const px = P.x, py = P.y - 6;
    const fx = { left: -1, right: 1, up: 0, down: 0 }[P.dir], fy = { up: -1, down: 1, left: 0, right: 0 }[P.dir];
    for (const n of visibleNpcs()) {
      if (!n.talk) continue;
      const dx = n.x - P.x, dy = n.y - P.y, d = Math.hypot(dx, dy);
      if (d > (n.reach || 24)) continue;
      const s = d - (dx * fx + dy * fy > 0 ? 8 : 0) - (n.reach ? 28 : 0);
      if (s < bs) { bs = s; best = { kind: "npc", n, x: n.x, y: n.y - 32 }; }
    }
    for (const a of G.map.def.acts || []) {
      if (a.if && !check(a.if, S)) continue;
      if (a.pick && S.flags['got_' + a.pick]) continue;
      const rx = a.x * T, ry = a.y * T, rw = (a.w || 1) * T, rh = (a.h || 1) * T;
      const dx = Math.max(rx - px, 0, px - (rx + rw)), dy = Math.max(ry - py, 0, py - (ry + rh));
      const d = Math.hypot(dx, dy);
      if (d > 14) continue;
      const cx = rx + rw / 2, cy = ry + rh / 2;
      const s = d + 4 - (((cx - px) * fx + (cy - py) * fy) > 0 ? 8 : 0);
      if (s < bs) { bs = s; best = { kind: 'act', a, x: cx, y: ry - 6 }; }
    }
    for (const c of traceTargets()) {
      const d = Math.hypot(c.x - px, c.y - py);
      if (d > 18) continue;
      if (d - 30 < bs) { bs = d - 30; best = { kind: 'trace', tr: c.tr, x: c.x, y: c.y - 10 }; }
    }
  }
  G.target = best;
  G.promptA += ((best ? 1 : 0) - G.promptA) * Math.min(1, dt * 10);
  if (best) {
    if (!G.promptPos) G.promptPos = { x: best.x, y: best.y };
    G.promptPos.x += (best.x - G.promptPos.x) * Math.min(1, dt * 14);
    G.promptPos.y += (best.y - G.promptPos.y) * Math.min(1, dt * 14);
  }
}
export async function interact() {
  const tg = G.target; if (!tg) return;
  if (tg.kind === 'trace') { await useTrace(tg.tr); return; }
  if (tg.kind === 'npc') {
    const n = tg.n;
    const dx = P.x - n.x, dy = P.y - n.y;
    const prev = n.dir;
    if (!n.dance) n.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    P.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : (dy > 0 ? 'up' : 'down'); P.dir8 = null;
    n.talking = true;
    const entry = n.talk.find((t) => check(t.if, S));
    if (entry) await runScript(entry.run);
    n.talking = false;
    if (!n.route && !n.dance && !n.keepFace) setTimeout(() => { if (!n.talking) n.dir = n.home || prev; }, 1200);
  } else {
    const a = tg.a;
    if (a.pick) { if (!S.flags['got_' + a.pick]) await runScript([{ say: D.game.player, e: a.e || 'happy', t: a.t || 'Пригодится.' }, { give: a.pick }]); return; }
    if (a.talk) { const e = a.talk.find((t) => check(t.if, S)); if (e) await runScript(e.run); }
    else await runScript(a.run);
  }
}
