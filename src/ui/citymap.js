// Пиксельная карта Неограда для поездок (команда сценария { "citymap": [ { t, x, y, if?, do } ] }).
// Рисуется кодом в холст 320×180 (река, кварталы, улицы), поверх — кнопки-метки мест в процентах.
import { esc } from '../engine/util.js';

export function cityMapHTML(opts) {
  const pins = opts.map((o, i) => `<button class="cm-pin" data-a="cm-go" data-i="${i}" style="left:${o.x}%;top:${o.y}%"><i></i><span>${esc(o.t)}</span></button>`).join('');
  return `<div class="card citymap"><p class="kicker">Неоград · ночь</p><h2>Куда поехать?</h2>
    <div class="cm-wrap"><canvas class="cm-cv" width="320" height="180"></canvas>${pins}</div>
    <button data-a="cm-cancel" class="ghost">Остаться здесь</button></div>`;
}

export function drawCityMap(cv) {
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#141826'; g.fillRect(0, 0, 320, 180);
  // кварталы
  for (let y = 4; y < 176; y += 22) for (let x = 4; x < 316; x += 30) {
    const w = 22 + (rnd() * 4 | 0), h = 15 + (rnd() * 3 | 0);
    g.fillStyle = rnd() < 0.5 ? '#232a3c' : '#1e2434'; g.fillRect(x, y, w, h);
    for (let i = 0; i < 3; i++) if (rnd() < 0.6) { g.fillStyle = rnd() < 0.7 ? '#d8a050' : '#4fd8ff'; g.fillRect(x + 2 + (rnd() * (w - 4) | 0), y + 2 + (rnd() * (h - 4) | 0), 1, 1); }
  }
  // река Нижнего города
  g.fillStyle = '#1b3a52';
  for (let x = 0; x < 320; x++) { const y = 132 + Math.round(Math.sin(x / 30) * 8); g.fillRect(x, y, 1, 18); }
  g.fillStyle = '#2c5a78'; for (let x = 0; x < 320; x += 7) g.fillRect(x, 139 + Math.round(Math.sin(x / 30) * 8), 3, 1);
  // главные улицы
  g.fillStyle = '#3a3e52'; g.fillRect(0, 84, 320, 3); g.fillRect(150, 0, 3, 180); g.fillRect(60, 0, 2, 130);
  // парк и станция
  g.fillStyle = '#22382a'; g.fillRect(230, 20, 50, 34);
  g.fillStyle = '#6a2a34'; g.fillRect(268, 150, 8, 8); g.fillStyle = '#c86834'; g.fillRect(270, 152, 4, 4);
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < 180; y += 2) g.fillRect(0, y, 320, 1);
}
