// 3D-уровень «Воспоминание Веры»: рейкастер в духе Doom/Wolfenstein, 320×180 поверх игры.
// Запуск из сценария: {"doom":"tropa"} → runDoom() → Promise<{done, secret}>.
// Перед уровнем катсцена: экран автомата глючит, молнии, Алёну затягивает внутрь.
// Управление: W/S или ↑/↓ — вперёд/назад, A/D — шаг вбок, ←/→ или мышь — поворот, клик/Z/пробел — выстрел,
// E/Enter — открыть, Shift — бег, Esc — пауза. Двери открываются и просто подходом.
import { input } from '../engine/input.js';
import { sfx } from '../engine/audio.js';
import { buildTextures } from './textures.js';
import { buildSprites } from './sprites.js';
import { LEVEL, MESSAGES } from './level.js';

const SW = 320, SH = 180, VH = 150, FOV = 0.7;
export function runDoom() {
  return new Promise(async (resolve) => {
    const wrap = document.createElement('div'); wrap.className = 'doom';
    const TOUCH = input.touch;
    wrap.innerHTML = '<canvas width="320" height="180"></canvas>' + (TOUCH
      ? '<div class="dm-t"><div class="dm-look"></div><div class="dm-stick"><div class="dm-knob"></div></div><div class="dm-btns"><button data-b="quit" class="dm-quit">Выйти</button><button data-b="use">Открыть</button><button data-b="fire" class="dm-fire">Огонь</button></div><button data-b="pause" class="dm-pause">II</button></div>'
      : '<p>W A S D · мышь или ←/→ · клик, Z или пробел: выстрел · E: открыть · Esc: пауза</p>');
    document.body.appendChild(wrap);
    const cvs = wrap.querySelector('canvas'), g = cvs.getContext('2d'); g.imageSmoothingEnabled = false;
    const img = g.createImageData(SW, VH), buf = new Uint32Array(img.data.buffer), zbuf = new Float32Array(SW);
    const TX = buildTextures(), { S: SP, hand: HAND } = await buildSprites();
    const face = {}; await Promise.all(['calm', 'angry', 'fear', 'shock', 'determined'].map((e) => new Promise((r) => { const im = new Image(); im.onload = () => { face[e] = im; r(); }; im.onerror = r; im.src = `assets/px/portraits/alena/${e}.png`; })));
    const snap = document.getElementById('cv');

    let tjx = 0, tjy = 0;   // сенсорный стик: шаг вбок и вперёд/назад
    let map, Wm, Hm, P, doors, ents, orbs, msg, keys = {}, mouseDX = 0, hurtT = 0, fireT = 0, handFrame = 0, bob = 0, paused = false, dead = false, won = false, finished = false;
    let hasKey = false, secret = false, kills = 0, total = 0, started = false, introT = 0, last = performance.now(), wonT = 0, deadT = 0;
    const solidCh = new Set(['#', 'M', 'B', 'C', 'D', 'L', 'S']);
    function reset() {
      map = LEVEL.map(r => r.split('')); Hm = map.length; Wm = map[0].length;
      doors = {}; ents = []; orbs = []; msg = null; hasKey = false; total = 0; kills = 0; dead = false; hurtT = 0;
      for (let y = 0; y < Hm; y++) for (let x = 0; x < Wm; x++) {
        const c = map[y][x];
        if (c === 'P') { P = { x: x + 0.5, y: y + 0.5, dx: 0, dy: -1, px: FOV, py: 0, hp: 100, ammo: 24 }; map[y][x] = '.'; }
        else if (c === 'e') { ents.push({ k: 'enemy', x: x + 0.5, y: y + 0.5, hp: 3, st: 'idle', t: Math.random(), cd: 1 + Math.random() }); total++; map[y][x] = '.'; }
        else if ('ahk'.includes(c)) { ents.push({ k: { a: 'ammo', h: 'health', k: 'key' }[c], x: x + 0.5, y: y + 0.5 }); map[y][x] = '.'; }
        else if (c === 'X') { ents.push({ k: 'exit', x: x + 0.5, y: y + 0.5 }); map[y][x] = '.'; }
        else if ('12345'.includes(c)) { ents.push({ k: 'trig', id: c, x: x + 0.5, y: y + 0.5 }); map[y][x] = '.'; }
        else if ('DLS'.includes(c)) doors[y * Wm + x] = { open: 0, opening: false };
      }
    }
    reset();
    const cell = (x, y) => (x < 0 || y < 0 || x >= Wm || y >= Hm) ? '#' : map[y][x];
    const blocks = (x, y) => { const c = cell(x | 0, y | 0); if (!solidCh.has(c)) return false; const d = doors[(y | 0) * Wm + (x | 0)]; return !d || d.open < 0.95; };
    const tex = (c) => c === 'M' ? TX.mosaic : c === 'B' ? TX.brick : c === 'C' ? TX.concrete : c === 'D' ? TX.door : c === 'L' ? TX.locked : c === 'S' ? TX.secret : TX.tile;
    const say = (t, dur = 4.5) => { msg = { t, life: dur }; };
    function tryOpen(cx, cy, use) {
      const c = cell(cx, cy), d = doors[cy * Wm + cx]; if (!d || d.opening) return;
      if (c === 'L' && !hasKey) { if (use) { say('Дверь с лисьим замком. Нужен ключ.', 2.5); sfx('error'); } return; }
      if (c === 'S' && !use) return;
      d.opening = true; sfx('door');
      if (c === 'S') { secret = true; say('Тайник! Плитка со спиралью была дверью.', 3); }
    }

    // ---------- ввод ----------
    const onKey = (e) => {
      e.stopPropagation(); if (e.key !== 'F12') e.preventDefault();
      const down = e.type === 'keydown'; keys[e.code] = down;
      if (!down || e.repeat) return;
      if (e.code === 'Escape') { paused = !paused; if (paused) document.exitPointerLock?.(); return; }
      if (paused) { if (e.code === 'KeyQ') finish(false); return; }
      if (dead && (e.code === 'KeyZ' || e.code === 'Enter' || e.code === 'Space')) { reset(); return; }
      if (won) return;
      if (e.code === 'KeyZ' || e.code === 'Space') fire();
      if (e.code === 'KeyE' || e.code === 'Enter') { const tx = (P.x + P.dx * 0.9) | 0, ty = (P.y + P.dy * 0.9) | 0; tryOpen(tx, ty, true); }
    };
    const onMouse = (e) => { if (document.pointerLockElement === cvs) mouseDX += e.movementX; };
    const onDown = (e) => { e.preventDefault(); if (paused) { paused = false; } if (document.pointerLockElement !== cvs) cvs.requestPointerLock?.(); else if (!dead && !won) fire(); };
    window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true);
    document.addEventListener('mousemove', onMouse); cvs.addEventListener('mousedown', onDown);
    // ---------- сенсорное управление (телефон): стик слева, поворот свайпом справа, кнопки ----------
    if (TOUCH) {
      const stick = wrap.querySelector('.dm-stick'), knob = wrap.querySelector('.dm-knob'), look = wrap.querySelector('.dm-look');
      let sid = null, lid = null, lx = 0;
      const sMove = (e) => {
        const r = stick.getBoundingClientRect(), R = r.width / 2;
        let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
        tjx = Math.abs(dx) > 0.25 ? dx : 0; tjy = Math.abs(dy) > 0.25 ? dy : 0;
        knob.style.transform = `translate(${dx * R * 0.6}px,${dy * R * 0.6}px)`;
      };
      stick.addEventListener('pointerdown', (e) => { sid = e.pointerId; try { stick.setPointerCapture(sid); } catch {} sMove(e); });
      stick.addEventListener('pointermove', (e) => { if (e.pointerId === sid) sMove(e); });
      const sEnd = (e) => { if (e.pointerId !== sid) return; sid = null; tjx = tjy = 0; knob.style.transform = ''; };
      stick.addEventListener('pointerup', sEnd); stick.addEventListener('pointercancel', sEnd);
      look.addEventListener('pointerdown', (e) => { lid = e.pointerId; lx = e.clientX; try { look.setPointerCapture(lid); } catch {} if (paused) paused = false; });
      look.addEventListener('pointermove', (e) => { if (e.pointerId !== lid) return; mouseDX += (e.clientX - lx) * 2.4; lx = e.clientX; });
      const lEnd = (e) => { if (e.pointerId === lid) lid = null; };
      look.addEventListener('pointerup', lEnd); look.addEventListener('pointercancel', lEnd);
      for (const b of wrap.querySelectorAll('.dm-t button')) b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        const k = b.dataset.b;
        if (k === 'pause') { paused = !paused; return; }
        if (k === 'quit') { finish(false); return; }
        if (paused) { paused = false; return; }
        if (dead) { reset(); return; }
        if (won) return;
        if (k === 'fire') fire();
        if (k === 'use') { const tx = (P.x + P.dx * 0.9) | 0, ty = (P.y + P.dy * 0.9) | 0; tryOpen(tx, ty, true); }
      });
    }
    function finish(done) {
      if (finished) return; finished = true;
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKey, true);
      document.removeEventListener('mousemove', onMouse); document.exitPointerLock?.();
      wrap.remove(); resolve({ done, secret, kills });
    }

    // ---------- стрельба ----------
    function fire() {
      if (!started || fireT > 0) return;
      if (P.ammo <= 0) { sfx('error'); say('Патроны кончились. Где-то тут были ящики.', 2); fireT = 0.4; return; }
      P.ammo--; fireT = 0.32; handFrame = 1; sfx('shot');
      let best = null;
      for (const e of ents) {
        if (e.k !== 'enemy' || e.st === 'dead') continue;
        const s = project(e); if (!s) continue;
        const half = s.size * 0.28;
        if (Math.abs(s.sx - SW / 2) < half && s.dist < zbuf[SW / 2 | 0] + 0.2 && (!best || s.dist < best.dist)) best = { e, dist: s.dist, center: Math.abs(s.sx - SW / 2) < half * 0.35 };
      }
      if (best) { const e = best.e; e.hp -= best.center ? 2 : 1; e.st = e.hp <= 0 ? 'dead' : 'hurt'; e.t = 0; sfx(e.hp <= 0 ? 'ko' : 'punch'); if (e.hp <= 0) kills++; }
    }
    function project(e) {
      const rx = e.x - P.x, ry = e.y - P.y, inv = 1 / (P.px * P.dy - P.dx * P.py);
      const tx = inv * (P.dy * rx - P.dx * ry), ty = inv * (-P.py * rx + P.px * ry);
      if (ty <= 0.15) return null;
      return { sx: (SW / 2) * (1 + tx / ty), size: Math.abs(VH / ty), dist: ty };
    }
    const los = (ax, ay, bx, by) => { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d * 4); for (let i = 1; i < n; i++) { const k = i / n; if (blocks(ax + (bx - ax) * k, ay + (by - ay) * k)) return false; } return true; };

    // ---------- логика ----------
    function update(dt) {
      if (msg) { msg.life -= dt; if (msg.life <= 0) msg = null; }
      fireT = Math.max(0, fireT - dt); if (fireT < 0.2) handFrame = fireT > 0.1 ? 2 : 0;
      hurtT = Math.max(0, hurtT - dt);
      for (const d of Object.values(doors)) if (d.opening && d.open < 1) d.open = Math.min(1, d.open + dt * 2.6);
      if (dead || won) return;
      // поворот и движение
      let rot = mouseDX * 0.0035; mouseDX = 0;
      if (keys.ArrowLeft) rot -= 2.6 * dt; if (keys.ArrowRight) rot += 2.6 * dt;
      if (rot) { const c = Math.cos(rot), s = Math.sin(rot); [P.dx, P.dy] = [P.dx * c - P.dy * s, P.dx * s + P.dy * c]; [P.px, P.py] = [P.px * c - P.py * s, P.px * s + P.py * c]; }
      const sp = (keys.ShiftLeft || keys.ShiftRight ? 4.2 : 2.8) * dt;
      let mx = 0, my = 0;
      if (keys.KeyW || keys.ArrowUp) { mx += P.dx; my += P.dy; } if (keys.KeyS || keys.ArrowDown) { mx -= P.dx; my -= P.dy; }
      if (keys.KeyA) { mx += P.dy; my -= P.dx; } if (keys.KeyD) { mx -= P.dy; my += P.dx; }
      if (tjx || tjy) { mx += P.dx * -tjy - P.dy * tjx; my += P.dy * -tjy + P.dx * tjx; }
      const ml = Math.hypot(mx, my);
      if (ml > 0) {
        mx = mx / ml * sp; my = my / ml * sp; const r = 0.22;
        if (!blocks(P.x + mx + Math.sign(mx) * r, P.y)) P.x += mx; else tryOpen((P.x + Math.sign(mx) * 0.8) | 0, P.y | 0, false);
        if (!blocks(P.x, P.y + my + Math.sign(my) * r)) P.y += my; else tryOpen(P.x | 0, (P.y + Math.sign(my) * 0.8) | 0, false);
        bob += dt * 9;
      }
      // предметы, подсказки, выход
      for (const e of ents) {
        const d = Math.hypot(e.x - P.x, e.y - P.y);
        if (e.k === 'ammo' && d < 0.55) { P.ammo += 12; e.k = 'gone'; sfx('pick'); say('+12 патронов', 1.4); }
        else if (e.k === 'health' && d < 0.55 && P.hp < 100) { P.hp = Math.min(100, P.hp + 25); e.k = 'gone'; sfx('item'); say('Кусочек маминого пирога. +25', 1.8); }
        else if (e.k === 'key' && d < 0.55) { hasKey = true; e.k = 'gone'; sfx('clue'); say(MESSAGES.key, 4); }
        else if (e.k === 'trig' && d < 0.9) { say(MESSAGES[e.id], 6); e.k = 'gone'; if (e.id === '5') secret = true; }
        else if (e.k === 'exit' && d < 0.6) { won = true; wonT = 0; say(MESSAGES.exit, 7); sfx('sense'); }
      }
      // враги
      for (const e of ents) {
        if (e.k !== 'enemy') continue; e.t += dt;
        if (e.st === 'dead') continue;
        if (e.st === 'hurt' && e.t > 0.25) { e.st = 'chase'; e.t = 0; }
        const d = Math.hypot(P.x - e.x, P.y - e.y), see = d < 9 && los(e.x, e.y, P.x, P.y);
        if (e.st === 'idle' && see) { e.st = 'chase'; e.t = 0; }
        if (e.st === 'chase' || e.st === 'attack') {
          if (d > 1.6 && see) { const v = 1.25 * dt; const nx = e.x + (P.x - e.x) / d * v, ny = e.y + (P.y - e.y) / d * v; if (!blocks(nx, e.y)) e.x = nx; if (!blocks(e.x, ny)) e.y = ny; }
          e.cd -= dt;
          if (see && e.cd <= 0) {
            e.st = 'attack'; e.t = 0; e.cd = 1.7 + Math.random() * 1.1;
            if (d < 1.2) { hit(9); }
            else orbs.push({ x: e.x, y: e.y, vx: (P.x - e.x) / d * 4.2, vy: (P.y - e.y) / d * 4.2 });
            sfx('whoosh');
          }
          if (e.st === 'attack' && e.t > 0.35) e.st = 'chase';
        }
      }
      for (const o of orbs) { o.x += o.vx * dt; o.y += o.vy * dt; if (blocks(o.x, o.y)) o.dead = true; else if (Math.hypot(o.x - P.x, o.y - P.y) < 0.35) { o.dead = true; hit(11); } }
      orbs = orbs.filter((o) => !o.dead);
    }
    function hit(n) { P.hp -= n; hurtT = 0.35; sfx('hurt'); if (P.hp <= 0) { P.hp = 0; dead = true; deadT = 0; document.exitPointerLock?.(); } }

    // ---------- отрисовка ----------
    const shade = (c, f) => { const r = (c & 255) * f, gg = ((c >> 8) & 255) * f, b = ((c >> 16) & 255) * f; return 0xff000000 | (b << 16) | (gg << 8) | r; };
    function render3D() {
      const fog = (d) => Math.max(0.08, Math.min(1, 1.15 - d / 9));
      // пол и потолок
      for (let y = VH / 2 + 1; y < VH; y++) {
        const rd = (0.5 * VH) / (y - VH / 2), f = fog(rd);
        const lx0 = P.dx - P.px, ly0 = P.dy - P.py, lx1 = P.dx + P.px, ly1 = P.dy + P.py;
        const stx = rd * (lx1 - lx0) / SW, sty = rd * (ly1 - ly0) / SW;
        let fx = P.x + rd * lx0, fy = P.y + rd * ly0;
        const row = y * SW, crow = (VH - y - 1) * SW;
        for (let x = 0; x < SW; x++) {
          const tx = ((fx * 64) & 63), ty = ((fy * 64) & 63), i = ty * 64 + tx;
          buf[row + x] = shade(TX.floor[i], f); buf[crow + x] = shade(TX.ceil[i], f * 0.9);
          fx += stx; fy += sty;
        }
      }
      buf.fill(0xff1a1418, (VH / 2) * SW, (VH / 2 + 1) * SW);
      // стены
      for (let x = 0; x < SW; x++) {
        const cx = 2 * x / SW - 1, rx = P.dx + P.px * cx, ry = P.dy + P.py * cx;
        let mx = P.x | 0, my = P.y | 0;
        const ddx = Math.abs(1 / rx), ddy = Math.abs(1 / ry);
        let sx, sy, sdx, sdy;
        if (rx < 0) { sx = -1; sdx = (P.x - mx) * ddx; } else { sx = 1; sdx = (mx + 1 - P.x) * ddx; }
        if (ry < 0) { sy = -1; sdy = (P.y - my) * ddy; } else { sy = 1; sdy = (my + 1 - P.y) * ddy; }
        let side = 0, c = '#', door = null, guard = 0;
        while (guard++ < 64) {
          if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; }
          c = cell(mx, my);
          if (!solidCh.has(c)) continue;
          const dd = doors[my * Wm + mx];
          if (dd && dd.open >= 0.95) continue;
          if (dd && dd.open > 0 && !door) { const pd = side === 0 ? sdx - ddx : sdy - ddy; door = { pd, c, open: dd.open, wx: side === 0 ? P.y + pd * ry : P.x + pd * rx, side }; continue; }
          break;
        }
        const drawCol = (pd, ch, wx, sd, open) => {
          const lh = VH / pd, top = (VH - lh) / 2, T = tex(ch), txx = ((wx - Math.floor(wx)) * 64) | 0;
          const f = fog(pd) * (sd ? 0.78 : 1), cut = top + lh * (1 - open);
          const y0 = Math.max(0, top | 0), y1 = Math.min(VH, (open ? cut : top + lh) | 0);
          for (let y = y0; y < y1; y++) { const ty = ((((y - top) / lh) + open) * 64) & 63; buf[y * SW + x] = shade(T[ty * 64 + txx], f); }
        };
        const pd = side === 0 ? sdx - ddx : sdy - ddy, wx = side === 0 ? P.y + pd * ry : P.x + pd * rx;
        drawCol(pd, c, wx, side, 0); zbuf[x] = pd;
        if (door) { drawCol(door.pd, door.c, door.wx, door.side, door.open); zbuf[x] = Math.min(zbuf[x], door.open < 0.5 ? door.pd : pd); }
      }
      // спрайты (дальние раньше)
      const list = [];
      for (const e of ents) {
        if (e.k === 'gone' || e.k === 'trig') continue;
        const s = project(e); if (!s) continue;
        let sp;
        if (e.k === 'enemy') sp = e.st === 'dead' ? SP[e.t < 0.15 ? 'dead1' : e.t < 0.3 ? 'dead2' : 'dead3'] : e.st === 'hurt' ? SP.hurt : e.st === 'attack' ? SP.attack : e.st === 'chase' ? SP[((e.t * 4) | 0) % 2 ? 'walk1' : 'walk2'] : SP.idle;
        else sp = SP[e.k];
        list.push({ s, sp, k: e.k });
      }
      for (const o of orbs) { const s = project(o); if (s) list.push({ s, sp: SP.orb, k: 'orb' }); }
      list.sort((a, b) => b.s.dist - a.s.dist);
      for (const { s, sp, k } of list) {
        const big = k === 'enemy' || k === 'exit', hgt = s.size * (big ? 0.95 * (k === 'enemy' ? sp.h / 48 : 1) : k === 'orb' ? 0.18 : 0.32), wid = hgt * sp.w / sp.h;
        const floorY = VH / 2 + s.size / 2, top = k === 'orb' ? VH / 2 - hgt / 2 : floorY - hgt, left = s.sx - wid / 2, f = k === 'exit' || k === 'orb' ? 1 : fog(s.dist);
        for (let x = Math.max(0, left | 0); x < Math.min(SW, left + wid); x++) {
          if (s.dist >= zbuf[x]) continue;
          const tx = (((x - left) / wid) * sp.w) | 0;
          for (let y = Math.max(0, top | 0); y < Math.min(VH, top + hgt); y++) {
            const c = sp.d[(((y - top) / hgt * sp.h) | 0) * sp.w + tx]; if (((c >>> 24) & 255) < 128) continue;
            buf[y * SW + x] = shade(c, f);
          }
        }
      }
      g.putImageData(img, 0, 0);
    }
    function hud(now) {
      // рука с пистолетом
      const h = HAND[handFrame] || HAND[0], hw = h.width, hh = h.height, bx = Math.round(SW / 2 - hw / 2 + Math.sin(bob) * 3), by = Math.round(SH - hh + 8 + Math.abs(Math.cos(bob)) * 3);
      g.drawImage(h, bx, by, hw, hh);
      g.fillStyle = '#16121c'; g.fillRect(0, VH, SW, SH - VH); g.fillStyle = '#4a2c70'; g.fillRect(0, VH, SW, 1);
      g.font = '700 14px "Pixelify Sans", monospace'; g.textBaseline = 'middle';
      g.fillStyle = '#ffd84f'; g.fillText(String(P.ammo), 14, VH + 16); g.font = '6px "JetBrains Mono", monospace'; g.fillStyle = '#9c8ca8'; g.fillText('ПАТРОНЫ', 14, VH + 26);
      const fe = P.hp <= 0 ? 'fear' : hurtT > 0 ? 'shock' : P.hp < 35 ? 'fear' : fireT > 0 ? 'angry' : P.hp < 70 ? 'determined' : 'calm';
      const fi = face[fe] || face.calm; g.fillStyle = '#2a1840'; g.fillRect(SW / 2 - 15, VH + 1, 30, 29);
      if (fi) g.drawImage(fi, 18, 6, 60, 60, SW / 2 - 14, VH + 2, 28, 28);
      g.font = '700 14px "Pixelify Sans", monospace'; g.fillStyle = P.hp < 35 ? '#ff5a5a' : '#e8f0e8'; g.fillText(P.hp + '%', 210, VH + 16);
      g.font = '6px "JetBrains Mono", monospace'; g.fillStyle = '#9c8ca8'; g.fillText('ЗДОРОВЬЕ', 210, VH + 26);
      if (hasKey) { g.fillStyle = '#e87838'; g.fillRect(270, VH + 8, 8, 8); g.fillStyle = '#c8a040'; g.fillRect(273, VH + 16, 2, 7); }
      g.fillStyle = '#9c8ca8'; g.fillText(`ВРАГИ ${kills}/${total}`, 252, VH + 26); if (secret) g.fillText('ТАЙНИК ✓', 96, VH + 26);
      // прицел
      g.fillStyle = 'rgba(232,240,232,.8)'; g.fillRect(SW / 2 - 4, VH / 2, 3, 1); g.fillRect(SW / 2 + 2, VH / 2, 3, 1); g.fillRect(SW / 2, VH / 2 - 4, 1, 3); g.fillRect(SW / 2, VH / 2 + 2, 1, 3);
      if (hurtT > 0) { g.fillStyle = `rgba(200,30,40,${hurtT})`; g.fillRect(0, 0, SW, VH); }
      if (msg) {
        g.font = '7px "JetBrains Mono", monospace'; g.textBaseline = 'top';
        const lines = wrapText(msg.t, 290); g.fillStyle = 'rgba(10,6,16,.75)'; g.fillRect(8, 6, SW - 16, lines.length * 9 + 6);
        g.fillStyle = msg.t.startsWith('Вера') ? '#c4a8ff' : '#ffd9a8'; lines.forEach((l, i) => g.fillText(l, 14, 9 + i * 9));
      }
      if (paused) overlay('ПАУЗА', TOUCH ? 'Коснись экрана: продолжить · «Выйти»: покинуть воспоминание' : 'Esc: продолжить · Q: выйти из воспоминания');
      if (dead) overlay('Алёна теряет сознание…', TOUCH ? '«Огонь»: попробовать снова · II, затем «Выйти»' : 'Z: попробовать снова · Esc, затем Q: выйти');
      if (TOUCH) wrap.classList.toggle('paused', paused);
    }
    function overlay(a, b) { g.fillStyle = 'rgba(10,6,16,.82)'; g.fillRect(0, 50, SW, 52); g.textBaseline = 'middle'; g.font = '700 12px "Pixelify Sans", monospace'; g.fillStyle = '#ffd84f'; g.fillText(a, SW / 2 - g.measureText(a).width / 2, 68); g.font = '7px "JetBrains Mono", monospace'; g.fillStyle = '#e8f0e8'; g.fillText(b, SW / 2 - g.measureText(b).width / 2, 86); }
    function wrapText(t, max) { const w = t.split(' '), out = []; let cur = ''; for (const s of w) { const n = cur ? cur + ' ' + s : s; if (g.measureText(n).width > max && cur) { out.push(cur); cur = s; } else cur = n; } if (cur) out.push(cur); return out; }

    // ---------- катсцена: глюк, молнии, затягивание ----------
    function intro(t) {
      const D = 3.2;
      g.fillStyle = '#000'; g.fillRect(0, 0, SW, SH);
      const z = 1 + Math.max(0, t - 2.1) * 3.2, sh = t > 0.8 && t < 2.2 ? (Math.random() - 0.5) * 6 : 0;
      g.save(); g.translate(SW / 2 + sh, SH / 2); g.scale(z, z); g.translate(-SW / 2, -SH / 2);
      if (snap) g.drawImage(snap, 0, 0, SW, SH);
      // глюк: рвущиеся полосы и цветовой сдвиг
      const k = Math.min(1, t / 1.2);
      for (let i = 0; i < 10 * k; i++) { const y = (Math.random() * SH) | 0, h = 2 + ((Math.random() * 10) | 0), o = ((Math.random() - 0.5) * 40 * k) | 0; if (snap) g.drawImage(snap, 0, y * (snap.height / SH), snap.width, h * (snap.height / SH), o, y, SW, h); }
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 * k;
      if (snap) { g.drawImage(snap, 3 * k, 0, SW, SH); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 400 * k; i++) { g.fillStyle = Math.random() < 0.5 ? '#ff4fa8' : '#4fd8ff'; g.fillRect((Math.random() * SW) | 0, (Math.random() * SH) | 0, 1, 1); }
      g.restore();
      // молнии
      if (t > 0.9 && t < 2.4 && Math.random() < 0.35) {
        g.strokeStyle = '#f0f4ff'; g.lineWidth = 1.5; g.beginPath(); let x = Math.random() * SW, y = 0; g.moveTo(x, y);
        while (y < SH) { x += (Math.random() - 0.5) * 30; y += 8 + Math.random() * 14; g.lineTo(x, y); } g.stroke();
        g.fillStyle = 'rgba(220,230,255,.35)'; g.fillRect(0, 0, SW, SH); if (Math.random() < 0.5) sfx('zap');
      }
      if (t > 1.3 && t < 2.3) { g.font = '700 10px "Pixelify Sans", monospace'; g.fillStyle = '#ffd9a8'; g.textBaseline = 'middle'; const s = 'А-А-А-А!'; g.fillText(s, SW / 2 - g.measureText(s).width / 2 + (Math.random() - 0.5) * 4, SH - 24); }
      if (t > 2.6) { g.fillStyle = `rgba(255,255,255,${Math.min(1, (t - 2.6) / 0.4)})`; g.fillRect(0, 0, SW, SH); }
      return t >= D;
    }
    sfx('zap');
    function frame(now) {
      if (finished) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!started) {
        introT += dt;
        if (intro(introT)) { started = true; say(MESSAGES.start, 6); }
        requestAnimationFrame(frame); return;
      }
      if (!paused) update(dt);
      if (dead) deadT += dt;
      if (won) { wonT += dt; }
      render3D(); hud(now);
      if (won) { g.fillStyle = `rgba(255,255,255,${Math.min(1, Math.max(0, wonT - 3) / 1.5)})`; g.fillRect(0, 0, SW, SH); if (wonT > 4.6) { finish(true); return; } }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
