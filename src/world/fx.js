// Атмосферные пиксельные частицы (320×180, строго целые координаты): редкая пыль, дождь с каплями, туман.
// Инициализируется лениво на карте (m.fxState); вызывается из play/movement.js и world/tilemap.js.
import { W, H, T, hsh } from '../engine/util.js';

function initFx(m) {
  const kinds = new Set(m.def.fx || []);
  const state = { dust: [], rain: [], splashes: [], fog: [] };
  const mw = Math.max(W, m.w * T), mh = Math.max(H, m.h * T);
  if (kinds.has('dust') || kinds.has('pollen')) {
    const pollen = kinds.has('pollen');
    const count = Math.min(28, Math.max(10, Math.round((m.w * m.h) / 14)));
    for (let i = 0; i < count; i++) {
      state.dust.push({
        x: hsh(i, 1, 31) * mw,
        y: hsh(i, 2, 37) * mh,
        vx: (hsh(i, 3, 41) - 0.45) * (pollen ? 7 : 3.5),
        vy: (hsh(i, 4, 43) - 0.55) * 2.5,
        ph: hsh(i, 5, 47) * 6.28,
        col: pollen ? '#ffe8b0' : '#d8cce8'
      });
    }
  }
  if (kinds.has('rain')) {
    for (let i = 0; i < 42; i++) {
      state.rain.push({
        x: hsh(i, 1, 71) * W,
        y: hsh(i, 2, 73) * H,
        sp: 150 + hsh(i, 3, 79) * 70
      });
    }
  }
  if (kinds.has('fog') || kinds.has('haze')) {
    for (let i = 0; i < 10; i++) {
      state.fog.push({
        x: hsh(i, 1, 101) * mw,
        y: (0.25 + hsh(i, 2, 103) * 0.7) * mh,
        w: 28 + ((hsh(i, 3, 107) * 28) | 0),
        sp: 3 + hsh(i, 4, 109) * 4
      });
    }
  }
  m.fxState = state;
  return state;
}

export function updatePxFx(m, dt) {
  if (!m) return;
  const fx = m.fxState || initFx(m);
  const mw = Math.max(W, m.w * T), mh = Math.max(H, m.h * T);
  for (const p of fx.dust) {
    p.ph += dt * 1.4;
    p.x = (p.x + (p.vx + Math.sin(p.ph) * 1.6) * dt + mw) % mw;
    p.y = (p.y + p.vy * dt + mh) % mh;
  }
  for (const r of fx.rain) {
    r.x -= r.sp * 0.22 * dt;
    r.y += r.sp * dt;
    if (r.y > H) {
      if (fx.splashes.length < 14 && Math.random() < 0.35) {
        fx.splashes.push({ x: ((r.x % W) + W) % W, y: H - 6 - ((Math.random() * 64) | 0), t: 0 });
      }
      r.y -= H + ((Math.random() * 20) | 0);
      r.x = Math.random() * (W + 40);
    }
    if (r.x < -10) r.x += W + 20;
  }
  for (let i = fx.splashes.length - 1; i >= 0; i--) {
    fx.splashes[i].t += dt;
    if (fx.splashes[i].t > 0.22) fx.splashes.splice(i, 1);
  }
  for (const f of fx.fog) {
    f.x = (f.x + f.sp * dt) % mw;
  }
}

export function drawPxFxUnderLight(g, m, ox, oy) {
  const fx = m.fxState || initFx(m);
  // Редкие полосы низкого тумана (пиксельные прямоугольники без градиентов)
  if (fx.fog.length) {
    g.fillStyle = 'rgba(180,175,210,0.08)';
    for (const f of fx.fog) {
      const X = Math.round(f.x) + ox, Y = Math.round(f.y) + oy;
      if (X > -f.w && X < W && Y > -8 && Y < H) {
        g.fillRect(X, Y, f.w, 3);
        g.fillRect(X + 4, Y - 1, f.w - 8, 5);
      }
    }
  }
  // Косой пиксельный дождь и маленькие круги-капли на асфальте
  if (fx.rain.length) {
    g.fillStyle = 'rgba(170,195,235,0.42)';
    for (const r of fx.rain) {
      const X = Math.round(r.x), Y = Math.round(r.y);
      g.fillRect(X, Y, 1, 3);
      g.fillRect(X - 1, Y + 3, 1, 3);
    }
    g.fillStyle = 'rgba(190,215,250,0.45)';
    for (const s of fx.splashes) {
      const X = Math.round(s.x), Y = Math.round(s.y);
      if (s.t < 0.11) g.fillRect(X, Y, 2, 1);
      else { g.fillRect(X - 2, Y, 1, 1); g.fillRect(X + 2, Y, 1, 1); }
    }
  }
}

export function drawPxFxOverLight(g, m, ox, oy) {
  const fx = m.fxState || initFx(m);
  for (const p of fx.dust) {
    const X = Math.round(p.x) + ox, Y = Math.round(p.y) + oy;
    if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
    const a = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(p.ph * 1.7));
    g.globalAlpha = a;
    g.fillStyle = p.col;
    g.fillRect(X, Y, 1, 1);
  }
  g.globalAlpha = 1;
}
