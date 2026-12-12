// Камера 320×180: плавное движение цели во float, округление до целого пикселя только при отрисовке.
// Чистый модуль без DOM; используется в play/movement.js, core/scenes.js и play/render.js.
import { W, H, T, clamp, hsh } from '../engine/util.js';

/** Целевая точка верхнего левого угла камеры (в логических пикселях мира). */
export function cameraTarget(px, py, mapW, mapH, viewW = W, viewH = H) {
  const mw = mapW * T, mh = mapH * T;
  const tx = mw <= viewW ? Math.floor((mw - viewW) / 2) : clamp(px - viewW / 2, 0, mw - viewW);
  const ty = mh <= viewH ? Math.floor((mh - viewH) / 2) : clamp(py - 10 - viewH / 2, 0, mh - viewH);
  return { x: tx, y: ty };
}

/** Мгновенная установка камеры на цель (при входе в сцену). */
export function snapCamera(cam, px, py, mapW, mapH, viewW = W, viewH = H) {
  const t = cameraTarget(px, py, mapW, mapH, viewW, viewH);
  cam.x = t.x; cam.y = t.y;
  cam.shakeX = 0; cam.shakeY = 0;
  return cam;
}

/** Плавный шаг камеры за кадр + дозированная целочисленная тряска (±1..2 px). */
export function stepCamera(cam, px, py, mapW, mapH, dt, shake = 0, clock = 0) {
  // Камера жёстко держит героиню (как в Paper Lily): цель = позиция героини, без догоняющего сглаживания.
  // Сглаживание с запаздыванием округлялось отдельно от героини, и она дрожала на экране на 1 px.
  const t = cameraTarget(px, py, mapW, mapH);
  cam.x = t.x;
  cam.y = t.y;
  if (shake > 0) {
    const amp = shake > 0.25 ? 2 : 1;
    const tick = Math.floor(clock * 32);
    cam.shakeX = Math.round((hsh(tick, 1, 91) * 2 - 1) * amp);
    cam.shakeY = Math.round((hsh(tick, 2, 97) * 2 - 1) * amp);
  } else {
    cam.shakeX = 0; cam.shakeY = 0;
  }
  return cam;
}

/** Целочисленное смещение мира для отрисовки: без рывков и без субпикселей. */
export function cameraOffset(cam) {
  return {
    ox: -Math.round(cam.x) + (cam.shakeX | 0),
    oy: -Math.round(cam.y) + (cam.shakeY | 0)
  };
}

/** Расчёт целочисленного масштаба вывода (в физических пикселях экрана) для вьюпорта availW×availH. */
export function calcIntegerViewport(availW, availH, dpr = 1, baseW = W, baseH = H) {
  const safeDpr = dpr > 0 ? dpr : 1;
  const physW = Math.max(1, Math.floor(availW * safeDpr));
  const physH = Math.max(1, Math.floor(availH * safeDpr));
  // Заполняем окно целиком (дробный множитель): на буфере 640×360 неравномерность пикселей почти не видна,
  // а чёрные поля вокруг игры пропадают.
  const fit = Math.min(physW / baseW, physH / baseH);
  const scale = fit >= 1 ? fit : 1;
  const cvW = Math.round(baseW * scale), cvH = Math.round(baseH * scale);
  // Если экран совсем крошечный (< 320×180 физ. px), вписываем по ширине/высоте с сохранением 16:9
  if (physW < baseW || physH < baseH) {
    const k = Math.min(availW / baseW, availH / baseH);
    return { scale: 1, cvW: baseW, cvH: baseH, cssW: Math.max(1, Math.floor(baseW * k)), cssH: Math.max(1, Math.floor(baseH * k)) };
  }
  return { scale, cvW, cvH, cssW: cvW / safeDpr, cssH: cvH / safeDpr };
}
