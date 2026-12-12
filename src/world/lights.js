// Свет и темнота карты из данных: def.lights (клетки → пиксели мира) и def.dark (цвет темноты).
import { T } from '../engine/util.js';

/** Переводит lights из данных карты ({x,y} в клетках, допускаются дроби) в формат m.lights ({x,y} в пикселях). */
export function lightsFromDef(list) {
  return (list || []).map((l) => {
    // Умолчания: слабое тёплое свечение радиусом 60 px
    const o = { x: l.x * T, y: l.y * T, r: l.r ?? 60, c: Array.isArray(l.c) ? l.c : [255, 220, 170], a: l.a ?? 0.5 };
    if (l.flick) o.flick = true;
    return o;
  });
}

/** Цвет темноты: def.dark перекрывает пресет по def.light. */
export function darkColor(def, presets) {
  return def.dark || presets[def.light] || null;
}
