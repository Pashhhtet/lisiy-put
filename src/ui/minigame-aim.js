// Мини-игра «Тактика» на автомате в баре «В тумане»: вид сверху, мишени выглядывают из-за укрытий,
// таймер закладки 40 с, очки за попадание (+1) и в голову (+2). Мышь или стрелки, выстрел: клик, Z, пробел, Enter.
// Возвращает Promise<number> со счётом. Своё окно поверх игры, ввод не уходит в игру.
import { input } from '../engine/input.js';
import { sfx } from '../engine/audio.js';

const LW = 240, LH = 150, TIME = 40;
const WALLS = [[0, 0, 240, 6], [0, 144, 240, 6], [0, 0, 6, 150], [234, 0, 6, 150],
  [40, 30, 34, 10], [96, 20, 10, 44], [150, 30, 44, 10], [30, 92, 44, 10], [120, 86, 10, 40], [170, 100, 40, 10], [204, 56, 10, 30]];
const CRATES = [[66, 56], [140, 66], [186, 74], [54, 118], [150, 124], [20, 60]];
const SPOTS = [[58, 44], [110, 30], [200, 44], [82, 72], [146, 54], [214, 92], [46, 108], [136, 100], [190, 122], [24, 76], [100, 128], [176, 90]];

export function runAim() {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'mini-aim';
    wrap.innerHTML = '<canvas width="240" height="150"></canvas><p>' + (input.touch ? 'Касайся целей, чтобы стрелять' : 'Мышь или стрелки: прицел · клик, Z или пробел: выстрел · Esc: выйти') + '</p>';
    document.body.appendChild(wrap);
    const cv = wrap.querySelector('canvas'), g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    let cx = LW / 2, cy = LH / 2, score = 0, hits = 0, shots = 0, hs = 0, t = 0, over = false, last = performance.now();
    let spawnT = 0.6, targets = [], fx = [], flash = 0, keys = {}, started = false, countdown = 2.2, done = false;
    const rnd = (a, b) => a + Math.random() * (b - a);
    function spawn() {
      const free = SPOTS.filter((s) => !targets.some((k) => k.s === s));
      if (!free.length) return;
      const s = free[Math.floor(Math.random() * free.length)];
      const life = Math.max(0.75, 1.5 - t * 0.017);
      targets.push({ s, x: s[0], y: s[1], t: 0, life, dir: Math.random() < 0.5 ? -1 : 1 });
    }
    function shoot() {
      if (!started || over) return;
      shots++; flash = 0.06; sfx('shot');
      for (let i = targets.length - 1; i >= 0; i--) {
        const k = targets[i], pop = popOf(k), hx = k.x, hy = k.y - 3 * pop;
        const dh = Math.hypot(cx - hx, cy - hy), db = Math.hypot(cx - k.x, cy - (k.y + 1));
        if (pop > 0.35 && (dh < 3.2 || db < 5.5)) {
          const head = dh < 3.2;
          score += head ? 2 : 1; hits++; if (head) hs++;
          fx.push({ x: k.x, y: k.y, t: 0, head });
          targets.splice(i, 1); sfx(head ? 'block' : 'punch');
          return;
        }
      }
      fx.push({ x: cx, y: cy, t: 0, miss: true });
    }
    const popOf = (k) => Math.min(1, k.t / 0.18, (k.life - k.t) / 0.18);
    const toLogic = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * LW, (e.clientY - r.top) / r.height * LH]; };
    const onMove = (e) => { [cx, cy] = toLogic(e); };
    const onDown = (e) => { e.preventDefault(); [cx, cy] = toLogic(e); shoot(); };
    const onKey = (e) => {
      e.stopPropagation(); e.preventDefault();
      if (e.type === 'keydown') {
        if (e.key === 'Escape') { finish(); return; }
        if (['z', 'Z', 'я', 'Я', ' ', 'Enter'].includes(e.key) && !e.repeat) { if (over) finish(); else shoot(); }
      }
      keys[e.key] = e.type === 'keydown';
    };
    cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerdown', onDown);   // pointer: мышь и касание
    window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true);
    function finish() {
      if (done) return; done = true;
      cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKey, true);
      wrap.remove(); resolve(score);
    }
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    function draw() {
      R(0, 0, LW, LH, '#1a2a20');
      for (let y = 0; y < LH; y += 12) for (let x = (y / 12) % 2 ? 6 : 0; x < LW; x += 12) R(x, y, 6, 6, '#1e3024');
      // точка закладки «A»
      R(112, 54, 28, 28, '#2a3a24'); R(112, 54, 28, 1, '#4a6a3a'); R(112, 81, 28, 1, '#4a6a3a'); R(112, 54, 1, 28, '#4a6a3a'); R(139, 54, 1, 28, '#4a6a3a');
      g.fillStyle = '#4a6a3a'; g.font = '8px monospace'; g.fillText('A', 115, 63);
      const blink = (Math.floor(t * (t > TIME - 10 ? 6 : 2)) % 2) === 0;
      R(124, 66, 6, 4, '#3a3028'); R(126, 64, 2, 2, blink ? '#ff3a3a' : '#5a1a1a');
      for (const [x, y, w, h] of WALLS) { R(x, y, w, h, '#4a5a4a'); R(x, y, w, 1, '#6a7a6a'); R(x, y + h - 1, w, 1, '#2a342a'); }
      for (const [x, y] of CRATES) { R(x - 5, y - 5, 10, 10, '#7a5a34'); R(x - 5, y - 5, 10, 1, '#a07a4a'); R(x - 4, y - 1, 8, 1, '#5a4024'); }
      for (const k of targets) {
        const p = popOf(k); if (p <= 0) continue;
        g.globalAlpha = Math.min(1, p * 1.4);
        R(k.x - 4, k.y - 1, 8, 6, '#6a3a3a'); R(k.x - 4, k.y - 1, 8, 1, '#8a4a4a');                   // плечи
        R(k.x - 2, k.y - 3 * p - 2, 5, 5, '#c8a888'); R(k.x - 2, k.y - 3 * p - 2, 5, 2, '#3a2a2a');   // голова в шапке
        R(k.x + 3 * k.dir, k.y + 1, 5 * k.dir, 1, '#2a2a2a');                                         // ствол
        g.globalAlpha = 1;
      }
      for (const f of fx) {
        const a = 1 - f.t / 0.5; if (a <= 0) continue; g.globalAlpha = a;
        if (f.miss) { R(f.x, f.y, 1, 1, '#c8c0a0'); }
        else { const c = f.head ? '#ffd84f' : '#ffffff'; R(f.x - 4, f.y - 4, 2, 2, c); R(f.x + 3, f.y - 4, 2, 2, c); R(f.x - 4, f.y + 3, 2, 2, c); R(f.x + 3, f.y + 3, 2, 2, c);
          if (f.head) { g.fillStyle = '#ffd84f'; g.font = '7px monospace'; g.fillText('+2', f.x + 5, f.y - 6 - f.t * 10); } }
        g.globalAlpha = 1;
      }
      if (flash > 0) { g.globalAlpha = 0.18; R(0, 0, LW, LH, '#fff4d0'); g.globalAlpha = 1; }
      // прицел
      const gap = 2 + flash * 40;
      R(cx - 6 - gap + 2, cy, 5, 1, '#e8ffe8'); R(cx + gap, cy, 5, 1, '#e8ffe8'); R(cx, cy - 6 - gap + 2, 1, 5, '#e8ffe8'); R(cx, cy + gap, 1, 5, '#e8ffe8'); R(cx, cy, 1, 1, '#ff4040');
      // интерфейс
      R(0, 0, LW, 11, 'rgba(10,14,12,.8)');
      g.font = '8px monospace'; g.fillStyle = '#e8f0e8';
      const left = Math.max(0, TIME - t);
      g.fillText(`СЧЁТ ${score}`, 6, 8); g.fillText(`В ГОЛОВУ ${hs}`, 62, 8);
      g.fillStyle = left < 10 && blink ? '#ff5050' : '#ffd84f'; g.fillText(`БОМБА 0:${String(Math.ceil(left)).padStart(2, '0')}`, 170, 8);
      if (!started) {
        R(40, 58, 160, 36, 'rgba(10,14,12,.88)'); g.fillStyle = '#ffd84f'; g.font = '9px monospace';
        g.fillText('БОМБА ЗАЛОЖЕНА НА «A»', 62, 72); g.fillStyle = '#e8f0e8'; g.fillText(`Удержи точку! ${Math.ceil(countdown)}`, 76, 86);
      }
      if (over) {
        R(40, 50, 160, 50, 'rgba(10,14,12,.92)'); g.fillStyle = '#ffd84f'; g.font = '9px monospace';
        g.fillText('РАУНД ОКОНЧЕН', 86, 64); g.fillStyle = '#e8f0e8';
        g.fillText(`Счёт ${score} · точность ${shots ? Math.round(hits / shots * 100) : 0}%`, 56, 78);
        g.fillText(input.touch ? 'Коснись: дальше' : 'Z или клик: дальше', input.touch ? 88 : 76, 92);
      }
    }
    function step(now) {
      if (done) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const sp = 110 * dt;
      if (keys.ArrowLeft) cx -= sp; if (keys.ArrowRight) cx += sp; if (keys.ArrowUp) cy -= sp; if (keys.ArrowDown) cy += sp;
      cx = Math.max(2, Math.min(LW - 2, cx)); cy = Math.max(12, Math.min(LH - 2, cy));
      flash = Math.max(0, flash - dt);
      for (const f of fx) f.t += dt; fx = fx.filter((f) => f.t < 0.5);
      if (!started) { countdown -= dt; if (countdown <= 0) { started = true; sfx('alarm'); } }
      else if (!over) {
        t += dt; spawnT -= dt;
        if (spawnT <= 0) { spawn(); if (Math.random() < Math.min(0.5, t / 60)) spawn(); spawnT = rnd(0.55, 1.05); }
        for (const k of targets) k.t += dt;
        targets = targets.filter((k) => k.t < k.life);
        if (t >= TIME) { over = true; targets = []; sfx(score >= 24 ? 'quest' : 'ko'); }
      }
      draw(); requestAnimationFrame(step);
    }
    cv.addEventListener('click', () => { if (over) finish(); });
    requestAnimationFrame(step);
  });
}
