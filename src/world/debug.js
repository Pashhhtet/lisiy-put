// Отладочная подсветка по F2 в буфере 320×180: коллайдеры (красные/оранжевые), зоны осмотра (голубые), двери (жёлтые), тело игрока (зелёное).
import { T } from '../engine/util.js';
import { cameraOffset } from '../core/camera.js';
import { staticColliders, npcRect, condActive } from './colliders.js';
import { S } from '../core/state.js';
import { bodyRect } from './collide.js';

export function drawDebug(g, m, cam, opts = {}) {
  const { ox, oy } = cameraOffset(cam);
  g.save();
  g.lineWidth = 1;
  const box = (r, col) => {
    g.strokeStyle = col;
    g.strokeRect(Math.round(r.x) + ox + 0.5, Math.round(r.y) + oy + 0.5, Math.max(1, Math.round(r.w) - 1), Math.max(1, Math.round(r.h) - 1));
  };
  const feet = new Set(m.footColliders || []);
  for (const r of staticColliders(m)) box(r, feet.has(r) ? '#ff9a20' : '#ff3030');
  for (const c of m.condColliders || []) if (S && condActive(c, S)) box(c.rect, '#ff9a20');
  g.strokeStyle = '#ff40ff';
  for (const p of m.yProps || []) {
    const y = Math.round(p.sy) + oy;
    g.beginPath(); g.moveTo(Math.round(p.x) + ox, y); g.lineTo(Math.round(p.x) + ox + 8, y); g.stroke();
  }
  for (const n of opts.npcs || []) {
    box(npcRect(n), '#ff3030');
    g.fillStyle = '#ffffff'; g.fillRect(Math.round(n.x) + ox, Math.round(n.y) + oy, 1, 1);
  }
  for (const a of m.def.acts || []) box({ x: a.x * T, y: a.y * T, w: (a.w || 1) * T, h: (a.h || 1) * T }, '#30d0ff');
  for (const d of m.def.doors || []) box({ x: d.x * T, y: d.y * T, w: (d.w || 1) * T, h: (d.h || 1) * T }, '#ffd030');
  if (opts.player) {
    const p = opts.player;
    box(bodyRect(p.x, p.y), '#30ff60');
    g.fillStyle = '#30ff60'; g.fillRect(Math.round(p.x) + ox, Math.round(p.y) + oy, 1, 1);
  }
  g.restore();
}
