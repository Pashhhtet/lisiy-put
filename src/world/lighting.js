// Пиксельный свет и атмосфера Paper Lily (320×180, без сглаживания): ограниченная тёмная палитра,
// ступенчатые световые пятна (квантованные кольца вместо размытых градиентов), мерцание и пиксельная виньетка.
import { W, H, mkc, disc, oval, rgba, hsh } from '../engine/util.js';
import { darkColor } from './lights.js';

const PRESETS = {
  night: '#141326',
  interior: '#261e2e',
  club: '#1a122e',
  dark: '#0c0b16',
  metro: '#0e131e',
  morning: '#d9cdbf' // утро: тёплое и светлое, лишь лёгкий тон
};

let LM = null;
let VIG = null;

function getVignette() {
  if (VIG) return VIG;
  const [c, x] = mkc(W, H);
  // Ступенчатая пиксельная виньетка по краям 320×180 (4 пояса прозрачности)
  const bands = [
    [6, 'rgba(6,4,12,0.48)'],
    [14, 'rgba(6,4,12,0.26)'],
    [26, 'rgba(6,4,12,0.14)'],
    [40, 'rgba(6,4,12,0.06)']
  ];
  for (const [b, col] of bands) {
    x.fillStyle = col;
    x.fillRect(0, 0, W, b);
    x.fillRect(0, H - b, W, b);
    x.fillRect(0, b, b, H - b * 2);
    x.fillRect(W - b, b, b, H - b * 2);
  }
  VIG = c;
  return c;
}

function lightFactor(l, t, idx) {
  if (!l.flick) return 1;
  const s = l.seed ?? (idx * 7 + 3);
  const drop = hsh(Math.floor(t * 11), s, 19) < 0.06 ? 0.55 : 1;
  return (0.88 + Math.sin(t * 7 + s) * 0.08) * drop;
}

/** Ступенчатое пиксельное пятно света: 4 концентрических пиксельных круга без сглаживания. */
function drawSteppedSpot(lx, cx, cy, r, col, alpha) {
  const X = Math.round(cx), Y = Math.round(cy), R = Math.max(4, Math.round(r));
  if (X < -R || X > W + R || Y < -R || Y > H + R || alpha <= 0.01) return;
  const steps = [
    [1.0, 0.14],
    [0.74, 0.22],
    [0.48, 0.30],
    [0.24, 0.34]
  ];
  for (const [kr, ka] of steps) {
    disc(lx, X, Y, Math.max(2, Math.round(R * kr)), rgba(col, Math.min(1, alpha * ka)));
  }
}

// Темнота умножается на картинку: чистый тёмный цвет (#261e2e ≈ 15 %) прячет всё. Поднимаем его к сиреневому серому,
// чтобы ночь оставалась ночью, но комнаты и персонажи читались.
const LIFT = 0.5;
function liftDark(hex) {
  if (!hex) return hex;
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255], to = [190, 182, 214];
  return '#' + c.map((v, i) => Math.round(v + (to[i] - v) * LIFT).toString(16).padStart(2, '0')).join('');
}

// Время суток на улице: цветокоррекция + солнечный свет вместо затемнения.
// mul — общий тон (умножение), tint — тёплая/холодная вуаль, sun — свет из верхнего левого угла, vig — сила виньетки.
const GRADE = {
  morning: { mul: '#fff2e0', tint: 'rgba(255,186,120,0.10)', sun: [255, 214, 150], sunA: 0.26, rays: 0.07, vig: 0.45 },
  day:     { mul: null,      tint: 'rgba(255,250,236,0.04)', sun: [255, 250, 230], sunA: 0.10, rays: 0.03, vig: 0.35 },
  evening: { mul: '#f0c2a6', tint: 'rgba(255,110,70,0.09)',  sun: [255, 150, 90],  sunA: 0.22, rays: 0.06, vig: 0.8 }
};

function renderGrade(g, m, ox, oy, t, P) {
  if (P.mul) { g.globalCompositeOperation = 'multiply'; g.fillStyle = P.mul; g.fillRect(0, 0, W, H); }
  g.globalCompositeOperation = 'screen';
  g.fillStyle = P.tint; g.fillRect(0, 0, W, H);
  // солнце: ступенчатый тёплый свет из угла
  const sg = g.createRadialGradient(-20, -30, 10, -20, -30, 300);
  sg.addColorStop(0, rgba(P.sun, P.sunA)); sg.addColorStop(0.55, rgba(P.sun, P.sunA * 0.35)); sg.addColorStop(1, rgba(P.sun, 0));
  g.fillStyle = sg; g.fillRect(0, 0, W, H);
  // косые лучи, медленно дышат
  const k = 0.75 + Math.sin(t * 0.6) * 0.25;
  g.fillStyle = rgba(P.sun, P.rays * k);
  for (const [x0, bw] of [[30, 22], [96, 12], [150, 30], [230, 10]]) {
    for (let y = 0; y < H; y += 2) g.fillRect(Math.round(x0 - y * 0.55), y, bw, 2);
  }
  // мягкие тёплые пятна от источников «sun» на карте
  m.lights.forEach((l) => {
    const X = Math.round(l.x + ox), Y = Math.round(l.y + oy);
    if (X < -l.r || X > W + l.r || Y < -l.r || Y > H + l.r) return;
    drawSteppedSpot(g, X, Y, l.r, l.c, (l.a ?? 0.5) * 0.35);
  });
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = P.vig;
  g.drawImage(getVignette(), 0, 0);
  g.globalAlpha = 1;
}

export function renderPxLighting(g, m, ox, oy, t, actors = []) {
  const L = m.def.light;
  g.save();
  g.imageSmoothingEnabled = false;

  if (GRADE[L]) { renderGrade(g, m, ox, oy, t, GRADE[L]); g.restore(); return; }
  const amb = liftDark(darkColor(m.def, PRESETS));
  if (amb) {
    if (!LM) LM = mkc(W, H);
    const [lc, lx] = LM;
    lx.imageSmoothingEnabled = false;
    lx.globalCompositeOperation = 'source-over';
    lx.fillStyle = amb;
    lx.fillRect(0, 0, W, H);
    lx.globalCompositeOperation = 'lighter';

    // Мягкий базовый ореол вокруг самой героини в глубокой темноте, чтобы силуэт всегда читался
    const hero = actors.find((a) => a.isPlayer);
    if (hero && L !== 'morning') {
      drawSteppedSpot(lx, hero.x + ox, hero.y - 10 + oy, 30, [180, 170, 210], 0.38);
    }

    m.lights.forEach((l, i) => {
      const sx = l.x + ox, sy = l.y + oy, rr = l.r + (l.beam ? (l.bh || 56) : 0);
      if (sx < -rr || sx > W + rr || sy < -rr || sy > H + rr) return; // источник за экраном — не рисуем
      const a = (l.a ?? 0.55) * lightFactor(l, t, i);
      drawSteppedSpot(lx, l.x + ox, l.y + oy, l.r, l.c, a * 1.45);
      if (l.beam) {
        const bx = Math.round(l.x + ox), by = Math.round(l.y + oy), bw = Math.round(l.bw || 26), bh = Math.round(l.bh || 56);
        lx.fillStyle = rgba(l.c, Math.min(1, a * 0.42));
        for (let dy = 0; dy < bh; dy++) lx.fillRect(bx - (bw >> 1) + (dy >> 2), by + dy, bw, 1);
      }
    });

    g.globalCompositeOperation = 'multiply';
    g.drawImage(lc, 0, 0);

    // Деликатный тёплый/неоновый ореол прямо у источников света
    g.globalCompositeOperation = 'screen';
    m.lights.forEach((l, i) => {
      const a = (l.a ?? 0.55) * lightFactor(l, t, i);
      const X = Math.round(l.x + ox), Y = Math.round(l.y + oy);
      if (X < -l.r || X > W + l.r || Y < -l.r || Y > H + l.r) return;
      oval(g, X, Y, Math.max(4, Math.round(l.r * 0.34)), Math.max(3, Math.round(l.r * 0.26)), rgba(l.c, a * 0.16));
      disc(g, X, Y, Math.max(2, Math.round(l.r * 0.14)), rgba(l.c, a * 0.22));
    });
  }

  g.globalCompositeOperation = 'source-over';
  g.drawImage(getVignette(), 0, 0);
  g.restore();
}
