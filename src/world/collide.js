// Коллизии прямоугольниками: тело игрока, пересечения и движение с обходом углов. Без импортов, чистые функции.
// Rect = { x, y, w, h } в логических пикселях мира, полуоткрытый [x, x+w) × [y, y+h). Используют play/movement.js и world/colliders.js.

// Ступни игрока: те же точки, что раньше проверял blockedAt
export const bodyRect = (x, y) => ({ x: x - 5, y: y - 4, w: 10, h: 4 }); // шире на 2 px — спрайт меньше заходит в стены и мебель сбоку

// Строго: касание краями не считается пересечением
export const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export const hits = (r, list) => { for (const b of list) if (overlaps(r, b)) return true; return false; };

const free = (x, y, list) => !hits(bodyRect(x, y), list);

// Шаг тела: сначала X, потом Y. Если шаг упёрся в угол и по другой оси игрок не жмёт —
// тело подталкивается вдоль стены к ближайшему проходу (до nudge пикселей), чтобы не цепляться за углы.
export function moveBody(x, y, dx, dy, list, nudge = 6) {
  if (dx) {
    if (free(x + dx, y, list)) x += dx;
    else if (dy === 0) {
      const s = slide(x + dx, y, nudge, list, true);
      if (s) {
        const ny = y + Math.sign(s) * Math.min(Math.abs(s), Math.abs(dx));
        if (free(x, ny, list)) return { x, y: ny }; // подталкиваем, только если место свободно
      }
    }
  }
  if (dy) {
    if (free(x, y + dy, list)) y += dy;
    else if (dx === 0) {
      const s = slide(x, y + dy, nudge, list, false);
      if (s) {
        const nx = x + Math.sign(s) * Math.min(Math.abs(s), Math.abs(dy));
        if (free(nx, y, list)) return { x: nx, y };
      }
    }
  }
  return { x, y };
}
// Ближайший свободный сдвиг (со знаком) поперёк движения: меньший k раньше, при равенстве — вверх/влево
function slide(x, y, nudge, list, byY) {
  for (let k = 1; k <= nudge; k++) for (const sg of [-1, 1]) {
    if (byY ? free(x, y + sg * k, list) : free(x + sg * k, y, list)) return sg * k;
  }
  return 0;
}
