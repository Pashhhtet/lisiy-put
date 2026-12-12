// Счётчик кадров: среднее число кадров в секунду за последнюю секунду.
// tickFps(dt) вызывается из игрового цикла (main.js), getFps() — из window.__lp.fps.
// Считает по реальным меткам времени ts (мс), а не по урезанному dt игры
let t0 = null, frames = 0, fps = 0;

export function tickFps(ts) {
  if (t0 === null) t0 = ts;
  frames++;
  const acc = (ts - t0) / 1000;
  if (acc >= 1) { fps = frames / acc; t0 = ts; frames = 0; }
}

export function getFps() { return Math.round(fps); }
