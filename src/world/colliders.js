// Коллайдеры карты: твёрдые тайлы, слитые в полосы, подставки предметов (foot) и NPC. Связан с play/movement.js и world/debug.js.
// Условные коллайдеры (m.condColliders: предметы с if/alt) проверяются по живому состоянию и в кэш не попадают.
import { T } from '../engine/util.js';
import { check } from '../story/script.js';
import { S } from '../core/state.js';

const EDGE = 64; // толщина невидимых стен за краем карты (раньше выход за карту считался твёрдым)

// Статичные коллайдеры карты; считаются один раз и кэшируются в m._colliders
export function staticColliders(m) {
  if (m._colliders) return m._colliders;
  const out = [];
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      if (m.solid[y * m.w + x] !== 1) continue;
      let x2 = x + 1;
      while (x2 < m.w && m.solid[y * m.w + x2] === 1) x2++;
      out.push({ x: x * T, y: y * T, w: (x2 - x) * T, h: T });
      x = x2;
    }
  }
  const w = m.w * T, h = m.h * T;
  out.push({ x: -EDGE, y: -EDGE, w: EDGE, h: h + 2 * EDGE }, { x: w, y: -EDGE, w: EDGE, h: h + 2 * EDGE },
    { x: 0, y: -EDGE, w, h: EDGE }, { x: 0, y: h, w, h: EDGE });
  for (const f of m.footColliders || []) out.push(f);
  return (m._colliders = out);
}
// NPC: тот же размер, что давала проверка |dx| < 9 && |dy| < 6 относительно тела
export const npcRect = (n) => ({ x: n.x - 5, y: n.y - 6, w: 10, h: 8 });
// Условные: { rect, if } или { rect, test(S) }; st — состояние (по умолчанию живое S)
export const condActive = (c, st) => (c.test ? c.test(st) : check(c.if, st));
export function allColliders(m, npcs, st = S) {
  const out = staticColliders(m).concat(npcs.map(npcRect));
  for (const c of m.condColliders || []) if (condActive(c, st)) out.push(c.rect);
  return out;
}
