// Шаг затемнения экрана: чистая функция без импортов, чтобы её можно было тестировать отдельно.
// Используется в play/movement.js (update); окно «защёлки» не меньше шага, иначе при ~30 fps затемнение перелетало цель вечно.
export function stepFade(fade, to, dt) {
  if (fade === to) return { fade, done: false };
  const d = to - fade, st = dt * 2.6;
  if (Math.abs(d) <= Math.max(st, 0.03)) return { fade: to, done: true };
  return { fade: fade + Math.sign(d) * st, done: false };
}
