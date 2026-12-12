// Экшен-сцены «Лисьего пути»: платформер с видом сбоку + рукопашный бой.
// Уровень — data/levels/<id>.json; рисуется прямо в буфер 640×360 (1 единица мира = 1 пиксель буфера).
import { CH, ENV, BG, BRICK, drawFrame, animLen, loadBrawlAssets } from './assets.js';
import { input, forInput } from '../engine/input.js';
import { hsh, clamp, loadJSON } from '../engine/util.js';

const SW = 640, SH = 360;
const GRAV = 1650, RUN = 205, JUMP = 590, COYOTE = 0.1, JBUF = 0.13;
import { KEYS, labelOf } from './keybinds.js';

import { MOVES, EN } from './data.js';
const FPS = { idle: 7, walk: 9, run: 14, fall: 8 };

let L = null, B = null, hooks = null, finish = null;
const prevK = {};
let joyPrev = { up: false, down: false }, touchAtk = false;

// ---------- ввод ----------
function held(k) { const c = input.codes || {}; return KEYS[k].some((x) => c[x]); }
function pollInput() {
  const I = {};
  for (const k of Object.keys(KEYS)) { const h = held(k); I[k] = h; I[k + 'P'] = h && !prevK[k]; prevK[k] = h; }
  const jx = input.joy.x, jy = input.joy.y;
  if (jx < -0.3) I.left = true; if (jx > 0.3) I.right = true;
  const ju = jy < -0.55, jd = jy > 0.6;
  if (ju) { I.jump = true; if (!joyPrev.up) I.jumpP = true; }
  if (jd) { I.down = true; if (!joyPrev.down) I.dodgeP = true; }
  joyPrev = { up: ju, down: jd };
  if (touchAtk) { I.attackP = true; touchAtk = false; }
  I.x = (I.right ? 1 : 0) - (I.left ? 1 : 0);
  return I;
}

// ---------- запуск ----------
export async function startBrawl(id, h) {
  hooks = h;
  const [def] = await Promise.all([loadJSON(`data/levels/${id}.json`), loadBrawlAssets()]);
  L = def;
  for (const k of Object.keys(KEYS)) prevK[k] = held(k);
  B = {
    t: 0, cam: { x: 0, y: 0 }, shake: 0, stop: 0, flash: 0, parts: [], texts: [], enemies: [], ghosts: [], bullets: [], flashes: [], white: 0,
    cp: { x: L.start[0], y: L.start[1] }, lock: null, hint: null, hintT: 0, hintsSeen: {}, eventsDone: {},
    talking: false, paused: false, defeat: null, won: false, combo: 0, comboT: 0, boss: null, deaths: 0, banner: null,
    rain: Array.from({ length: L && L.theme === 'metro' ? 0 : 140 }, () => ({ x: Math.random() * SW, y: Math.random() * SH, s: 0.6 + Math.random() * 0.6 }))
  };
  B.cps = (L.checkpoints || []).map((c) => ({ ...c, on: false }));
  B.arenas = (L.arenas || []).map((a) => ({ ...a, started: false, cleared: false, wave: 0 }));
  resetTraps();
  spawnPlayer(B.cp.x, B.cp.y);
  snapCam();
  if (L.title) banner(L.title, L.sub);
  hooks.music?.(L.music || 'chase');
  return new Promise((res) => { finish = res; });
}
export const brawlActive = () => !!B && !B.won;

function spawnPlayer(x, y) {
  B.P = { x, y, vx: 0, vy: 0, w: 22, h: 66, face: 1, ground: null, state: 'move', st: 0, anim: 'idle', af: 0,
    hp: 100, sp: 100, spT: 0, windT: 0, stunT: 0, stumble: 0, inv: 1.0, coyote: 0, jbuf: 0, cut: false, move: null, queued: false, hit: new Set(),
    air: false, dropT: 0, barCd: 0, mash: 0, holder: null, safe: { x, y }, hpShow: 100, airUsed: false, landT: 0 };
}

function resetTraps() {
  B.traps = (L.traps || []).map((t) => ({ ...t, st: 0, ph: t.ph || 0, state: 'idle', y0: t.y, vy: 0, done: false }));
  B.plats = (L.plats || []).map((p) => ({ ...p }));
  for (const t of B.traps) if (t.t === 'roof') { t.plat = { x: t.x, y: t.y, w: t.w || 63, k: 'crumble', trap: t }; B.plats.push(t.plat); }
  B.solids = (L.blocks || []).map((b) => ({ ...b, h: b.h || 1400 }));
}

// ---------- управление извне ----------
export function brawlAction(a, e) {
  if (!B) return;
  if (e && e.type === 'pointerdown' && a === 'act') { if (B.defeat && B.defeat.t > 0.6) retry(); else touchAtk = true; return; }
  if (a === 'pause' && !B.defeat && !B.talking) { B.paused = !B.paused; hooks.sfx?.('ui'); }
}

// ---------- физика ----------
function overlapX(o, s) { return o.x - o.w / 2 < s.x + s.w && o.x + o.w / 2 > s.x; }
function pushOutX(o, px) {
  for (const s of B.solids) {
    if (!overlapX(o, s) || o.y <= s.y + 0.5 || o.y - o.h >= s.y + s.h) continue;
    const fromLeft = px + o.w / 2 <= s.x + 1 ? true : px - o.w / 2 >= s.x + s.w - 1 ? false : px < s.x + s.w / 2;
    if (fromLeft) { o.x = s.x - o.w / 2; o.hitWall = 1; } else { o.x = s.x + s.w + o.w / 2; o.hitWall = -1; }
    o.vx = 0;
  }
}
function moveBody(o, dt, isP) {
  o.vy = Math.min(o.vy + GRAV * dt * (o.gscale || 1), 950);
  o.hitWall = 0;
  // по горизонтали — мелкими шагами (≤ 6 px), сторону стены берём по прошлой позиции: быстрый отлёт не проносит сквозь ящики
  const dxAll = o.vx * dt, nSt = Math.max(1, Math.ceil(Math.abs(dxAll) / 6));
  for (let k = 0; k < nSt && !o.hitWall; k++) {
    const px = o.x; o.x += dxAll / nSt;
    pushOutX(o, px);
  }
  const lock = B.lock;
  if (lock && (isP || o.inside)) {
    const a = lock.x1 + o.w / 2 + 4, b = lock.x2 - o.w / 2 - 4;
    if (o.x < a) { o.x = a; o.hitWall = -1; if (o.vx < 0) o.vx = 0; }
    if (o.x > b) { o.x = b; o.hitWall = 1; if (o.vx > 0) o.vx = 0; }
  }
  const py = o.y; o.y += o.vy * dt; o.ground = null;
  if (o.vy >= 0) {
    for (const s of B.solids) if (overlapX(o, s) && py <= s.y + 0.5 && o.y >= s.y) { o.y = s.y; o.vy = 0; o.ground = s; }
    if (!o.ground) for (const p of B.plats) {
      if (p.gone) continue;
      if (o.dropT > 0 && p === o.dropFrom) continue;
      if (o.x > p.x - 4 && o.x < p.x + p.w + 4 && py <= p.y + 0.5 && o.y >= p.y) { o.y = p.y; o.vy = 0; o.ground = p; }
    }
  } else {
    for (const s of B.solids) if (overlapX(o, s) && py - o.h >= s.y + s.h - 0.5 && o.y - o.h < s.y + s.h) { o.y = s.y + s.h + o.h; o.vy = 0; }
  }
}
function groundAt(x, y) {
  for (const s of B.solids) if (x > s.x && x < s.x + s.w && y >= s.y - 2 && y <= s.y + 10) return true;
  for (const p of B.plats) if (!p.gone && x > p.x && x < p.x + p.w && Math.abs(y - p.y) < 6) return true;
  return false;
}
function surfaceBelow(x, y) {
  let best = 1e9;
  for (const s of B.solids) if (x > s.x && x < s.x + s.w && s.y >= y - 4 && s.y < best) best = s.y;
  for (const p of B.plats) if (!p.gone && x > p.x && x < p.x + p.w && p.y >= y - 4 && p.y < best) best = p.y;
  return best;
}

// ---------- эффекты ----------
function part(o) { B.parts.push({ life: 0.4, g: 0, r: 2, ...o, max: o.life || 0.4 }); }
function sparks(x, y, dir, n = 8, col = '#fff6c8') {
  for (let i = 0; i < n; i++) { const a = (Math.random() - 0.5) * 1.8 + (dir < 0 ? Math.PI : 0); const v = 160 + Math.random() * 260; part({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.16 + Math.random() * 0.14, col }); }
  part({ k: 'ring', x, y, life: 0.16, r: 6, col });
}
function dust(x, y, n = 5, spread = 1) {
  for (let i = 0; i < n; i++) part({ k: 'dust', x: x + (Math.random() - 0.5) * 14 * spread, y: y - 2, vx: (Math.random() - 0.5) * 80 * spread, vy: -20 - Math.random() * 40, life: 0.35 + Math.random() * 0.3, r: 3 + Math.random() * 4, g: -30 });
}
function floatText(x, y, t, col = '#fff') { B.texts.push({ x, y, t, col, life: 0.9 }); }
function banner(t, sub) { B.banner = { t, sub, life: 3.2 }; }
// подсказки уровней написаны под клавиши по умолчанию (Z/X/C) — подставляем те, что игрок назначил сам
const keyText = (t) => String(t).replace(/\bZ(?=[\s\-—–!.,:)]|$)/g, labelOf('attack')).replace(/\bX(?=[\s\-—–!.,:)]|$)/g, labelOf('jump')).replace(/\bC(?=[\s\-—–!.,:)]|$)/g, labelOf('dodge'));
function hint(t) { B.hint = forInput(keyText(t)); B.hintT = 5.5; }
const sfx = (n, a) => hooks.sfx?.(n, a);

// ---------- игрок ----------
function setState(P, s) { P.state = s; P.st = 0; P.af = 0; }
function startMove(P, id) {
  const m = MOVES[id];
  if (P.windT > 0) { floatText(P.x, P.y - 80, 'одышка…', '#ffd36a'); return false; }
  if (P.sp < m.cost) { floatText(P.x, P.y - 80, 'нет сил', '#ffd36a'); B.spFlash = 0.5; return false; }
  P.sp = Math.max(0, P.sp - m.cost); P.spT = 0.6;
  if (P.sp <= 0) winded(P);
  setState(P, 'atk'); P.move = id; P.queued = false; P.mashed = false; P.hit.clear();
  if (!m.air) P.vx = P.face * 60;
  else { P.vx = P.face * 250; P.vy = Math.min(P.vy, 120); P.airUsed = true; }
  sfx('whoosh');
  return true;
}
function winded(P) { P.windT = 0.9; floatText(P.x, P.y - 96, 'Выдохлась!', '#ffb050'); B.spFlash = 1; }
function updatePlayer(P, I, dt) {
  P.st += dt; P.inv = Math.max(0, P.inv - dt); P.dropT -= dt; P.barCd -= dt; P.landT -= dt;
  if (P.windT > 0) P.windT -= dt;
  if (P.spT > 0) P.spT -= dt; else P.sp = Math.min(100, P.sp + (P.windT > 0 ? 18 : 36) * dt);
  P.hpShow += (P.hp - P.hpShow) * Math.min(1, dt * 3);
  const wasGround = !!P.ground;
  switch (P.state) {
    case 'move': {
      if (I.jumpP) P.jbuf = JBUF; else P.jbuf -= dt;
      if (P.ground) { P.coyote = COYOTE; P.airUsed = false; } else P.coyote -= dt;
      const tv = I.x * RUN * (P.windT > 0 ? 0.5 : 1), acc = P.ground ? 2200 : 1500;
      P.vx += clamp(tv - P.vx, -acc * dt, acc * dt);
      if (I.x) P.face = I.x;
      if (P.jbuf > 0 && P.coyote > 0) {
        if (I.down && P.ground && B.plats.includes(P.ground)) { P.dropT = 0.25; P.dropFrom = P.ground; P.y += 2; }
        else { P.vy = -JUMP; P.cut = false; sfx('jump'); dust(P.x, P.y, 4); }
        P.jbuf = 0; P.coyote = 0; P.ground = null;
      }
      if (!I.jump && P.vy < -220 && !P.cut) { P.vy *= 0.5; P.cut = true; }
      if (P.stumble > 0) { P.stumble -= dt; P.vx *= 0.8; }
      else if (I.attackP) { if (P.ground || P.coyote > 0) startMove(P, 'punch1'); else if (!P.airUsed) startMove(P, 'airkick'); }
      else if (I.dodgeP && P.ground) tryDodge(P, I);
      if (P.state === 'move' && !P.ground && P.coyote <= 0) { if (tryLedge(P, I)) break; tryBar(P); }
      break;
    }
    case 'atk': {
      const m = MOVES[P.move], n = animLen('alena', m.anim), f = Math.floor(P.st / m.fd);
      P.af = Math.min(f, n - 1);
      // ритм: следующий удар принимается только после ударных кадров; ранние нажатия сбивают серию
      if (I.attackP) { if (P.af >= m.act[1]) P.queued = true; else if (P.st > 0.02 && !m.air) { P.mashed = true; P.queued = false; } }
      if (m.air) { if (P.ground) { setState(P, 'move'); P.landT = 0.12; dust(P.x, P.y, 5); sfx('land'); break; } }
      else P.vx *= Math.pow(0.002, dt);
      if (P.af >= m.act[0] && P.af <= m.act[1]) playerHits(P, m);
      if (I.dodgeP && P.af > m.act[1] && P.ground) { tryDodge(P, I); break; }
      const end = n * m.fd + (m.stop || 0);
      if (P.st >= end || (m.air && P.st >= n * m.fd + 0.25)) {
        if (P.queued && !P.mashed && m.next && P.ground) { if (I.x) P.face = I.x; if (!startMove(P, m.next)) setState(P, 'move'); }
        else {
          setState(P, 'move');
          if (P.mashed) { P.stumble = 0.28; floatText(P.x, P.y - 84, 'суета', '#b8b0c8'); }
        }
      }
      break;
    }
    case 'dodge': {
      const D = 0.38;
      P.vx = P.face * 320 * (1 - (P.st / D) * 0.6);
      P.af = Math.min(5, Math.floor((P.st / D) * 6));
      if (P.st < 0.3) P.inv = Math.max(P.inv, 0.02);
      if (P.st >= D) { setState(P, 'move'); P.vx *= 0.5; }
      break;
    }
    case 'hurt': P.vx *= Math.pow(0.01, dt); P.af = P.st < 0.12 ? 0 : 1; if (P.st > 0.3) setState(P, 'move'); break;
    case 'down': {
      if (P.ground) P.vx *= Math.pow(0.003, dt);
      P.af = Math.min(4, Math.floor(P.st / 0.1));
      if (P.st > 0.95 && P.ground) { setState(P, 'getup'); P.inv = 0.9; }
      break;
    }
    case 'getup': P.vx = 0; P.af = Math.min(3, Math.floor(P.st / 0.1)); if (P.st > 0.42) setState(P, 'move'); break;
    case 'ledge': {
      const k = Math.min(1, P.st / 0.42);
      P.af = Math.min(3, Math.floor(k * 4));
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      P.x = P.lx0 + (P.lx1 - P.lx0) * Math.max(0, (e - 0.35) / 0.65);
      P.y = P.ly0 + (P.ly1 - P.ly0) * Math.min(1, e * 1.3);
      P.vx = P.vy = 0;
      if (k >= 1) { setState(P, 'move'); P.ground = null; }
      return;
    }
    case 'hang': {
      P.vy = 0;
      const b = P.bar;
      P.vx = I.x * 95; if (I.x) P.face = I.x;
      P.x = clamp(P.x + P.vx * dt, b.x + 8, b.x + b.w - 8);
      P.y = b.y + 120;
      P.af = I.x ? Math.floor(B.t * 6) % 2 : 0;
      if (I.jumpP) { setState(P, 'move'); P.vy = -JUMP * 0.85; P.barCd = 0.35; sfx('jump'); }
      else if (I.down || I.dodgeP) { setState(P, 'move'); P.vy = 60; P.barCd = 0.4; }
      return;
    }
    case 'grabbed': {
      const h = P.holder;
      P.vx = P.vy = 0;
      if (!h || h.dead || (h.state !== 'hold' && h.state !== 'slam')) { setState(P, 'move'); P.inv = 0.5; break; }
      { const gx = P.x; P.x = h.x + h.face * 34; P.y = h.y - 6; P.face = -h.face; pushOutX(P, gx); P.hitWall = 0; }
      if (I.attackP || I.jumpP || I.dodgeP) { P.mash++; sparks(P.x, P.y - 50, -P.face, 2); B.shake = 0.06; sfx('blip'); }
      if (P.mash >= 10 && h.state === 'hold') {
        enemyHurt(h, 0.9); h.vx = -h.face * 120; setState(P, 'move'); P.vx = h.face * 220; P.vy = -200; P.inv = 0.6;
        floatText(P.x, P.y - 96, 'Вырвалась!', '#ffe08a'); sfx('kick');
      }
      return;
    }
    case 'ko': P.vx *= Math.pow(0.003, dt); P.af = Math.min(3, Math.floor(P.st / 0.16)); break;
  }
  moveBody(P, dt, true);
  if (P.ground && !wasGround && P.state !== 'ledge') { if (P.vyPrev > 380) { dust(P.x, P.y, 6); sfx('land'); P.landT = 0.1; } }
  P.vyPrev = P.vy;
  if (P.ground && !P.ground.k?.startsWith('crumble') && B.solids.includes(P.ground) && P.state === 'move') {
    const g = P.ground; if (P.x > g.x + 30 && P.x < g.x + g.w - 30) P.safe = { x: P.x, y: P.y };
  }
  // анимация
  if (P.state === 'move') {
    if (!P.ground) { if (P.vy < 60) { P.anim = 'jump'; P.af = P.vy < -330 ? 0 : P.vy < -60 ? 1 : 2; } else { P.anim = 'fall'; P.af = Math.floor(B.t * 8) % 2; } }
    else if (P.landT > 0) { P.anim = 'land'; P.af = P.landT > 0.05 ? 0 : 1; }
    else if (Math.abs(P.vx) > 30) { P.anim = 'run'; P.af = (P.af + dt * FPS.run * (Math.abs(P.vx) / RUN)) % 8; if (Math.floor(P.af) % 4 === 1 && P.stepF !== Math.floor(P.af)) { sfx('step', 'stone'); } P.stepF = Math.floor(P.af); }
    else { P.anim = 'idle'; P.af = (P.af + dt * FPS.idle) % 6; }
  } else P.anim = { atk: MOVES[P.move]?.anim, dodge: 'dodge', hurt: 'hurt', down: 'knockdown', getup: 'getup', ledge: 'climb', hang: 'hang', grabbed: 'hurt', ko: 'ko' }[P.state] || 'idle';
  // ловушки-провалы
  if (P.y > (L.deathY || 900)) pitFall(P);
}
function tryDodge(P, I) {
  if (P.sp < 20 || P.windT > 0) { floatText(P.x, P.y - 80, 'нет сил', '#ffd36a'); B.spFlash = 0.5; return; }
  P.sp = Math.max(0, P.sp - 22); P.spT = 0.55; if (P.sp <= 0) winded(P); if (I.x) P.face = I.x;
  setState(P, 'dodge'); P.inv = 0.3; sfx('whoosh'); dust(P.x, P.y, 4);
}
function tryLedge(P, I) {
  if (P.vy < -120 || !I.x) return false;
  const d = I.x;
  for (const s of B.solids) {
    if (s.noLedge) continue;
    const edge = d > 0 ? s.x : s.x + s.w;
    if (Math.abs(P.x + d * P.w / 2 - edge) > 5) continue;
    const dy = P.y - s.y;
    if (dy < 20 || dy > 92) continue;
    if (B.lock && (edge < B.lock.x1 || edge > B.lock.x2)) continue;
    setState(P, 'ledge'); P.face = d;
    P.lx0 = P.x; P.ly0 = P.y; P.lx1 = edge + d * 16; P.ly1 = s.y;
    P.vx = P.vy = 0; P.inv = Math.max(P.inv, 0.3); sfx('grab');
    return true;
  }
  return false;
}
function tryBar(P) {
  if (P.barCd > 0) return;
  for (const b of L.bars || []) {
    if (P.x < b.x + 6 || P.x > b.x + b.w - 6) continue;
    if (Math.abs(P.y - 120 - b.y) > 16 || P.vy < -320) continue;
    setState(P, 'hang'); P.bar = b; P.vx = 0; P.vy = 0; P.y = b.y + 120; sfx('grab');
    return;
  }
}
function pitFall(P) {
  hurtPlayer(15, 0, false, true);
  if (P.state === 'ko') { P.y = P.safe.y; P.x = P.safe.x; return; }
  P.x = P.safe.x; P.y = P.safe.y; P.vx = P.vy = 0; setState(P, 'move'); P.inv = 1.2;
  B.flash = 0.4; floatText(P.x, P.y - 90, '-15', '#ff6a6a');
}

function box(o, b) {
  const a = o.x + o.face * b[0], c = o.x + o.face * b[1];
  return { x0: Math.min(a, c), x1: Math.max(a, c), y0: o.y + b[2], y1: o.y + b[3] };
}
const body = (o) => ({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: o.y - o.h, y1: o.y });
const hits = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

function playerHits(P, m) {
  const hb = box(P, m.box);
  for (const e of B.enemies) {
    if (e.dead || P.hit.has(e) || e.inv > 0 || e.state === 'walkin' || e.state === 'enter' && e.y < e.ty - 4) continue;
    if (!hits(hb, body(e))) continue;
    P.hit.add(e);
    damageEnemy(e, m, P);
  }
}

function damageEnemy(e, m, P) {
  const D = EN[e.type], from = Math.sign(e.x - P.x) || P.face, front = Math.sign(P.x - e.x) === e.face;
  const hx = e.x - from * e.w / 3, hy = P.y - 48;
  if (e.state === 'phase') return;
  if (D.shield && front && e.state !== 'stun') {
    sparks(hx, hy, -from, 10, '#bfe3ff'); floatText(e.x, e.y - e.h - 14, 'щит', '#bfe3ff');
    P.vx = -from * 240; B.stop = 0.05; B.shake = 0.08; sfx('block');
    // упрямо бить в щит — получить им в ответ
    e.shieldHits = (e.shieldHits || 0) + 1;
    if (e.shieldHits >= 2 && ['idle', 'walk'].includes(e.state)) { e.state = 'wind'; e.st = D.wind * 0.4; e.shieldHits = 0; }
    return;
  }
  if (e.state === 'block' && front) {
    if (!m.brk) {
      sparks(hx, hy, -from, 8, '#bfe3ff'); floatText(e.x, e.y - e.h - 14, 'блок', '#bfe3ff');
      P.vx = -from * 170; B.stop = 0.04; sfx('block'); e.riposte = true; e.st = Math.min(e.st, 0.25);
      return;
    }
    floatText(e.x, e.y - e.h - 14, 'пробил!', '#ffe08a');
  }
  const dmg = m.dmg * (e.state === 'stun' ? 1.6 : 1);
  e.hp -= dmg; e.flash = 0.1;
  B.combo++; B.comboT = 1.6;
  B.stop = m.kd ? 0.09 : 0.055; B.shake = m.kd ? 0.16 : 0.08;
  sparks(hx, hy, from, m.kd ? 14 : 8);
  sfx(m.sfx || 'punch');
  if (D.phase2At && e.hp <= D.phase2At) { e.hp = D.phase2At; startPhase2(e); return; }
  if (e.hp <= 0) { killEnemy(e, from, m); return; }
  // выносливость врага: серия без пинка-добивания → вырывается и бьёт в ответ
  e.chain = B.t - (e.lastHit || -9) < 0.8 ? (e.chain || 0) + 1 : 1; e.lastHit = B.t;
  if (D.poise && !m.kd && e.chain >= D.poise && e.state !== 'stun') {
    e.chain = 0; e.state = 'counter'; e.st = 0; e.inv = 0.3; e.vx = 0; e.face = -from; releaseToken(e);
    floatText(e.x, e.y - e.h - 14, 'вырвался!', '#ff8a6a');
    return;
  }
  if (D.armor && !(m.kd || e.state === 'stun')) { e.vx = from * 30; if (D.boss) e.cdT = Math.max(0, e.cdT - 0.15); return; }
  if (e.state === 'stun') { e.vx = from * 60; return; }
  if (m.kd && !D.boss) { e.state = 'down'; e.st = 0; e.vx = from * m.kb; e.vy = -260; e.ground = null; e.chain = 0; releaseToken(e); return; }
  if (D.boss) { enemyHurt(e, 0.22); e.vx = from * 80; return; }
  enemyHurt(e, 0.26); e.vx = from * m.kb;
}
function enemyHurt(e, t) { e.state = 'hurt'; e.st = 0; e.hurtT = t; releaseToken(e); if (B.P.holder === e) B.P.holder = null; }
function killEnemy(e, from, m) {
  e.dead = true; e.state = 'dead'; e.st = 0; e.vx = from * Math.max(220, m.kb); e.vy = -300; e.ground = null; releaseToken(e);
  if (B.P.holder === e) B.P.holder = null;
  B.stop = 0.14; B.shake = 0.22; sfx('ko');
  if (EN[e.type].boss) { B.slowmo = 1.2; B.flash = 0.3; if (e.type === 'boss2') B.gotPistol = true; }
}
function releaseToken(e) { if (e.token) { e.token = false; B.tokens--; } }
function takeToken(e) { if (EN[e.type].boss) return true;
  // не замахиваться хором: между началами атак — хотя бы треть секунды
  if (B.enemies.some((x) => x !== e && !x.dead && ['wind', 'dwind', 'gwind', 'pwind'].includes(x.state) && x.st < 0.33)) return false;
  if (B.tokens >= (B.enemies.filter((x) => !x.dead && x.inside).length > 2 ? 3 : 2)) return false; B.tokens++; e.token = true; return true; }
function startPhase2(e) {
  e.state = 'phase'; e.st = 0; e.vx = 0; e.inv = 99; releaseToken(e);
  B.slowmo = 0.8; B.shake = 0.3; B.flash = 0.25; sfx('crash');
  for (let i = 0; i < 3; i++) debris(e.x + e.face * 20, e.y - 50, 8);
  talk([
    { who: 'riot', t: 'Щит?.. Да к чёрту щит.' },
    { who: 'riot', t: 'По-хорошему ты не понимаешь, лисичка. Будет по-плохому.' },
    { who: 'alena', e: 'fear', th: true, t: 'Пистолет. Он достал пистолет. Не стой на линии — двигайся!' }
  ]).then(() => {
    if (!B || e.dead) return;
    e.type = 'boss2'; e.spr = 'copbat'; e.scale = EN.boss2.scale; e.w = EN.boss2.w; e.inv = 0.6; e.state = 'idle'; e.st = 0; e.cdT = 0.8;
    if (B.P.hp < 70) { B.P.hp = 70; floatText(B.P.x, B.P.y - 96, 'второе дыхание', '#9cff9c'); }
    B.P.sp = 100; B.P.windT = 0;
    banner('Вторая фаза', 'Красный луч — прицел. Уклон или прыжок'); hooks.music?.('boss');
  });
}

function hurtPlayer(dmg, dir, kd, pit, kb = 180) {
  const P = B.P;
  if (!pit && (P.inv > 0 || P.state === 'ko' || P.state === 'ledge')) return false;
  if (P.windT > 0) dmg = Math.round(dmg * 1.25);
  P.hp = Math.max(0, P.hp - dmg);
  B.combo = 0; B.redFlash = 0.35; B.shake = 0.16; B.stop = 0.07;
  sfx('hurt');
  if (P.holder && P.state !== 'grabbed') P.holder = null;
  if (P.hp <= 0) { setState(P, 'ko'); P.vx = dir * 160; P.vy = -200; B.koT = 0; hooks.music?.(null); return true; }
  if (pit) return true;
  if (kd) { setState(P, 'down'); P.vx = dir * Math.max(kb, 200); P.vy = -300; P.ground = null; P.inv = 1.2; }
  else { setState(P, 'hurt'); P.vx = dir * kb; P.inv = 0.55; }
  return true;
}

// ---------- враги ----------
function spawnEnemy(s, arena) {
  const D = EN[s.t];
  const ty = s.y ?? surfaceBelow(s.x, (B.P.y - 260));
  const walk = s.walk && ty < 1e8;
  B.flank = (B.flank || 0) + 1;
  const e = { type: s.t, spr: D.spr || s.t, x: s.x, y: walk ? ty : ty - 170, ty, vx: 0, vy: 0, w: D.w, h: D.h, face: s.x > B.P.x ? -1 : 1, hp: D.hp, max: D.hp,
    state: walk ? 'walkin' : 'enter', st: 0, af: 0, cdT: 0.5 + Math.random() * 0.5, inv: 0, flash: 0, arena, inside: !walk, hurtT: 0, seed: Math.random(), dropT: 0,
    side: B.flank % 2 ? 1 : -1 };
  B.enemies.push(e);
  if (D.boss) B.boss = e;
}
function shoot(e, tx, ty) {
  const D = EN[e.type], mx = e.x + e.face * 44, my = e.y - 70;
  const a = Math.atan2(ty - my, tx - mx);
  B.bullets.push({ x: mx, y: my, vx: Math.cos(a) * D.gun.speed, vy: Math.sin(a) * D.gun.speed, life: 1.2, dmg: D.gun.dmg });
  part({ k: 'flash', x: mx, y: my, life: 0.07 }); B.shake = 0.1; sfx('shot');
}
function updateBullets(dt) {
  const P = B.P;
  for (const b of B.bullets) {
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    for (const s of B.solids) if (b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + s.h) { b.life = 0; sparks(b.x, b.y, -Math.sign(b.vx), 4); }
    if (b.life > 0 && hits({ x0: b.x - 4, x1: b.x + 4, y0: b.y - 2, y1: b.y + 2 }, body(P))) {
      if (hurtPlayer(b.dmg, Math.sign(b.vx), true, false, 240)) { b.life = 0; sparks(b.x, b.y, -Math.sign(b.vx), 10, '#ffb0a0'); }
    }
  }
  B.bullets = B.bullets.filter((b) => b.life > 0);
  for (const f of B.flashes) {
    f.vy += GRAV * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.t += dt;
    const sy = surfaceBelow(f.x, f.y - 20);
    if (f.y >= sy) { f.y = sy; f.vy *= -0.3; f.vx *= 0.5; }
    if (f.t > 1.1 && !f.done) {
      f.done = true; sfx('crash'); B.white = 1;
      if (Math.abs(P.x - f.x) < 170 && P.state !== 'dodge' && P.inv <= 0) { B.white = 1.6; hurtPlayer(6, Math.sign(P.x - f.x) || 1, false, false, 120); P.stunT = 0.5; floatText(P.x, P.y - 96, 'ослеплена!', '#fff'); }
    }
  }
  B.flashes = B.flashes.filter((f) => !f.done);
}
function updateEnemy(e, dt) {
  const D = EN[e.type], P = B.P;
  e.st += dt; e.inv = Math.max(0, e.inv - dt); e.flash = Math.max(0, e.flash - dt);
  const dx = P.x - e.x, adx = Math.abs(dx), dir = Math.sign(dx) || 1;
  const pAlive = P.state !== 'ko';
  const near = Math.abs(P.y - e.y) < 60;
  const spr = e.spr;
  let anim = 'idle', af = (e.st * FPS.idle + e.seed * 4) % animLen(spr, 'idle');
  const face = () => {
    if (!D.shield) { e.face = dir; return; }
    if (dir !== e.face) { e.turnT = (e.turnT || 0) + dt; if (e.turnT > (adx < 100 ? 0.4 : 0.65)) { e.face = dir; e.turnT = 0; if (adx < 100 && e.cdT < 0.4) { e.state = 'wind'; e.st = D.wind * 0.3; } } } else e.turnT = 0;
  };
  const crowd = B.enemies.filter((x) => !x.dead && x.inside && x !== e).length;
  switch (e.state) {
    case 'walkin': {
      e.face = Math.sign(((e.arena.x1 + e.arena.x2) / 2) - e.x) || 1;
      e.vx = e.face * D.sp * 1.2; anim = 'walk'; af = (e.st * FPS.walk * 1.3) % animLen(spr, 'walk');
      if (e.x > e.arena.x1 + 40 && e.x < e.arena.x2 - 40) { e.inside = true; e.state = 'idle'; e.st = 0; }
      break;
    }
    case 'enter': {
      e.vx = 0; anim = 'idle';
      if (e.ground) { e.state = 'idle'; e.st = 0; dust(e.x, e.y, 6); sfx('land'); }
      break;
    }
    case 'phase': { e.vx = 0; anim = 'hurt'; af = Math.floor(e.st * 4) % 2; break; }
    case 'idle': case 'walk': {
      if (e.state === 'idle' || e.st > 0.1) face();
      e.cdT -= dt;
      // окружают: второй враг заходит Алёне за спину
      let tx = e.x;
      if (pAlive) {
        if (D.keep && (e.cdT > 0 || e.type === 'boss2')) tx = P.x - dir * D.keep;
        else if (crowd > 0 && !D.boss) tx = P.x + e.side * (D.range - 10);
        else tx = P.x - dir * (D.range - 10);
      }
      let mv = Math.abs(tx - e.x) > 14 ? Math.sign(tx - e.x) : 0;
      if (mv && !groundAt(e.x + mv * (e.w / 2 + 6), e.y + 2)) mv = 0;
      e.vx = mv * D.sp * (e.token || D.boss ? 1 : 0.85);
      e.state = mv ? 'walk' : 'idle';
      if (mv) { anim = 'walk'; af = (e.st * FPS.walk * 1.2 + e.seed * 6) % animLen(spr, 'walk'); }
      // реакции на атаку Алёны
      const pAtk = P.state === 'atk' && P.st < 0.12 && adx < 110 && near && Math.sign(dx) === e.face;
      if (pAtk && D.block && (e.blockCd || 0) <= 0 && Math.random() < D.block) { e.state = 'block'; e.st = 0; e.vx = 0; e.blockCd = 1.1; break; }
      if (pAtk && D.evade && (e.evadeCd || 0) <= 0 && Math.random() < D.evade) { e.state = 'evade'; e.st = 0; e.evadeCd = 1.4; sfx('whoosh'); break; }
      if (e.blockCd > 0) e.blockCd -= dt;
      if (e.evadeCd > 0) e.evadeCd -= dt;
      if (e.cdT <= 0 && pAlive && near) {
        if (e.type === 'knife' && adx > 90 && adx < 240 && takeToken(e)) { e.state = 'dwind'; e.st = 0; e.vx = 0; e.feint = Math.random() < D.dash.feint; break; }
        if (e.type === 'riot' && adx > 160 && Math.random() < 0.8) { e.state = 'cwind'; e.st = 0; e.vx = 0; e.face = dir; sfx('alarm'); break; }
        if (e.type === 'boss2') {
          if (adx <= D.range + 10) { e.state = 'wind'; e.st = 0; e.vx = 0; e.face = dir; e.hits3 = 0; break; }
          const r = Math.random();
          if (r < 0.5) { e.state = 'aim'; e.st = 0; e.vx = 0; e.face = dir; e.burst = e.hp < 45 && Math.random() < 0.5 ? 2 : 1; sfx('alarm'); break; }
          if (r < 0.7 && adx > 120 && adx < 340 && B.flashes.length === 0) { e.state = 'throw'; e.st = 0; e.vx = 0; e.face = dir; break; }
          e.cdT = 0.6; break;
        }
        if (e.type === 'brute' && adx < 110 && Math.random() < 0.4 && takeToken(e)) { e.state = 'pwind'; e.st = 0; e.vx = 0; break; }
        if (adx <= D.range + 6 && takeToken(e)) { e.state = e.type === 'brute' ? 'gwind' : 'wind'; e.st = 0; e.vx = 0; e.face = D.shield ? e.face : dir; break; }
      }
      break;
    }
    case 'evade': {
      anim = 'walk'; af = (e.st * 20) % animLen(spr, 'walk');
      e.vx = -e.face * 330 * (1 - e.st / 0.24);
      if (!groundAt(e.x - e.face * (e.w / 2 + 8), e.y + 2)) e.vx = 0;
      if (e.st > 0.24) { e.state = 'idle'; e.st = 0; e.cdT = Math.min(e.cdT, 0.15); }
      break;
    }
    case 'counter': {
      // быстрый ответный толчок после «долбёжки»
      anim = D.atk ? D.atk.anim : 'grab'; af = e.st < 0.1 ? 1 : 2;
      e.tele = e.st < 0.1;
      if (e.st >= 0.12 && !e.hitDone && hits(box(e, [0, 70, -80, -20]), body(P))) { e.hitDone = true; hurtPlayer(10, e.face, e.type === 'copbat', false, 280); }
      if (e.st > 0.32) { e.state = 'recover'; e.st = 0.15; e.hitDone = false; }
      break;
    }
    case 'wind': {
      e.vx = 0; anim = D.atk.anim; af = e.st < D.wind * 0.5 ? 0 : 1;
      e.tele = true;
      if (e.st >= D.wind) { e.state = 'atk'; e.st = 0; e.hitDone = false; sfx('whoosh'); }
      break;
    }
    case 'atk': {
      const a = D.atk, n = animLen(spr, a.anim), f = Math.min(n - 1, 1 + Math.floor(e.st / a.fd));
      anim = a.anim; af = f;
      e.vx = e.face * (f <= a.act[1] ? 80 : 0);
      if (!e.hitDone && f >= a.act[0] && f <= a.act[1] && hits(box(e, a.box), body(P))) { e.hitDone = true; hurtPlayer(a.dmg, e.face, a.kd, false, a.kb); }
      if (e.st >= (n - 1) * a.fd + 0.06) {
        // шестёрка бьёт двойкой, сержант — тройкой дубинкой
        if (D.combo2 && !e.did2 && adx < D.range + 20 && Math.random() < D.combo2) { e.did2 = true; e.state = 'wind'; e.st = D.wind * 0.55; e.face = dir; break; }
        if (e.type === 'boss2' && (e.hits3 = (e.hits3 || 0) + 1) < 2 && adx < D.range + 30) { e.state = 'wind'; e.st = D.wind * 0.5; e.face = dir; break; }
        e.did2 = false; e.state = 'recover'; e.st = 0; releaseToken(e);
      }
      break;
    }
    case 'recover': {
      e.vx *= 0.8; anim = 'idle';
      if (e.st > 0.32) { e.state = 'idle'; e.st = 0; e.cdT = D.cd[0] + Math.random() * (D.cd[1] - D.cd[0]); }
      break;
    }
    case 'block': {
      e.vx = 0; anim = 'block'; af = e.st < 0.1 ? 0 : 1;
      if (e.st > 0.6) {
        e.state = 'idle'; e.st = 0;
        if (e.riposte && adx < D.range + 30) { e.riposte = false; e.state = 'wind'; e.st = D.wind * 0.45; e.face = dir; }
        else e.cdT = Math.min(e.cdT, 0.2);
      }
      break;
    }
    case 'dwind': {
      e.vx = 0; e.face = dir; anim = 'dash'; af = 0; e.tele = true;
      if (Math.floor(e.st * 20) % 3 === 0) part({ k: 'glint', x: e.x + e.face * 26, y: e.y - 52, life: 0.12 });
      // финт: делает вид, что рванёт, и бьёт с места, когда Алёна уже потратила уклон
      if (e.feint && e.st >= D.dash.wind * 0.6) { e.feint = false; if (adx < 150) { e.state = 'walk'; e.st = 0; e.cdT = 0; releaseToken(e); break; } }
      if (e.st >= D.dash.wind) { e.state = 'dash'; e.st = 0; e.hitDone = false; sfx('whoosh'); }
      break;
    }
    case 'dash': {
      anim = 'dash'; af = 1 + Math.floor(e.st * 10) % 2;
      e.vx = e.face * D.dash.speed;
      if (!groundAt(e.x + e.face * (e.w / 2 + 8), e.y + 2)) e.vx = 0;
      if (Math.random() < 0.6) part({ k: 'dust', x: e.x - e.face * 20, y: e.y - 2, vx: -e.face * 40, vy: -10, life: 0.3, r: 3, g: -20 });
      if (!e.hitDone && hits(body(e), body(P))) { e.hitDone = true; hurtPlayer(D.dash.dmg, e.face, true, false, 260); }
      if (e.st >= D.dash.dur || e.vx === 0) { e.state = 'recover'; e.st = -0.3; releaseToken(e); }
      break;
    }
    case 'gwind': {
      e.vx = 0; anim = 'grab'; af = 0; e.tele = true; e.face = dir;
      if (e.st >= D.wind) { e.state = 'grab'; e.st = 0; sfx('whoosh'); }
      break;
    }
    case 'grab': {
      anim = 'grab'; af = 1 + Math.min(2, Math.floor(e.st / 0.11));
      e.vx = e.face * D.grab.speed;
      if (!groundAt(e.x + e.face * (e.w / 2 + 8), e.y + 2)) e.vx = 0;
      if (hits(box(e, [6, 58, -80, -30]), body(P)) && P.inv <= 0 && ['move', 'atk', 'hurt'].includes(P.state)) {
        e.state = 'hold'; e.st = 0; e.vx = 0; setState(P, 'grabbed'); P.holder = e; P.mash = 0; sfx('grab');
        floatText(P.x, P.y - 100, `Жми ${labelOf('attack')}!`, '#ffe08a');
      } else if (e.st >= D.grab.dur) { e.state = 'recover'; e.st = -0.45; releaseToken(e); }
      break;
    }
    case 'hold': { e.vx = 0; anim = 'grab'; af = 3; if (e.st > 1.0) { e.state = 'slam'; e.st = 0; } break; }
    case 'slam': {
      e.vx = 0; anim = 'slam'; af = Math.min(4, Math.floor(e.st / 0.1));
      if (af >= 3 && !e.hitDone2) {
        e.hitDone2 = true; B.shake = 0.3; dust(e.x + e.face * 30, e.y, 10, 2); sfx('crash');
        if (P.state === 'grabbed') { P.holder = null; setState(P, 'move'); hurtPlayer(D.grab.dmg, e.face, true, false, 260); }
      }
      if (e.st > 0.6) { e.state = 'recover'; e.st = -0.3; e.hitDone2 = false; releaseToken(e); }
      break;
    }
    case 'pwind': {
      // удар по крыше: волна по земле — перепрыгнуть
      e.vx = 0; anim = 'slam'; af = e.st < D.pound.wind * 0.5 ? 0 : 1; e.tele = true;
      if (e.st >= D.pound.wind) { e.state = 'pound'; e.st = 0; e.hitDone = false; }
      break;
    }
    case 'pound': {
      anim = 'slam'; af = Math.min(4, 2 + Math.floor(e.st / 0.08));
      if (!e.hitDone && e.st > 0.1) {
        e.hitDone = true; B.shake = 0.35; sfx('crash'); dust(e.x + e.face * 30, e.y, 16, 4); part({ k: 'ring', x: e.x + e.face * 30, y: e.y - 4, life: 0.35, r: 10, col: '#c8b8a0' });
        if (P.ground && Math.abs(P.x - e.x) < D.pound.r && Math.abs(P.y - e.y) < 20) hurtPlayer(D.pound.dmg, dir, true, false, 240);
      }
      if (e.st > 0.55) { e.state = 'recover'; e.st = -0.2; releaseToken(e); }
      break;
    }
    case 'cwind': {
      e.vx = 0; anim = 'charge'; af = 0; e.tele = true;
      if (Math.random() < 0.3) dust(e.x - e.face * 20, e.y, 1);
      if (e.st >= D.charge.wind) { e.state = 'charge'; e.st = 0; e.hitDone = false; B.shake = 0.1; }
      break;
    }
    case 'charge': {
      anim = 'charge'; af = 1 + Math.floor(e.st * 12) % 3;
      e.vx = e.face * D.charge.speed;
      if (Math.random() < 0.7) part({ k: 'dust', x: e.x - e.face * 24, y: e.y - 2, vx: -e.face * 60, vy: -20, life: 0.4, r: 4, g: -20 });
      if (!e.hitDone && hits(box(e, [-10, 50, -90, -10]), body(P))) { e.hitDone = true; hurtPlayer(D.charge.dmg, e.face, true, false, 360); }
      if (e.hitWall) { e.state = 'stun'; e.st = 0; e.vx = -e.face * 120; B.shake = 0.35; sfx('crash'); sparks(e.x + e.face * 30, e.y - 60, -e.face, 16, '#bfe3ff'); floatText(e.x, e.y - e.h - 18, 'оглушён!', '#ffe08a'); }
      else if (e.st > D.charge.dur) { e.state = 'recover'; e.st = -0.2; }
      break;
    }
    case 'stun': { e.vx *= 0.85; anim = 'hurt'; af = Math.floor(e.st * 4) % 2; if (Math.floor(e.st * 6) % 2) part({ k: 'star', x: e.x + Math.sin(e.st * 6) * 14, y: e.y - e.h - 8, life: 0.15 }); if (e.st > 2.3) { e.state = 'idle'; e.st = 0; e.face = dir; e.cdT = 0.6; } break; }
    case 'aim': {
      // красный луч: первые 2/3 времени следит за Алёной, потом замирает — тогда и надо уйти с линии
      e.vx = 0; anim = 'attack'; af = 2; e.tele = e.st > D.gun.aim * 0.66;
      if (e.st < D.gun.aim * 0.66) { e.face = dir; e.ax = P.x; e.ay = P.y - 44; }
      if (e.st >= D.gun.aim) {
        shoot(e, e.ax, e.ay); e.burst--;
        if (e.burst > 0) { e.st = D.gun.aim - 0.17; } else { e.state = 'recover'; e.st = 0; }
      }
      break;
    }
    case 'throw': {
      anim = 'attack'; af = e.st < 0.25 ? 0 : 2; e.vx = 0; e.tele = e.st < 0.25;
      if (e.st >= 0.25 && !e.thrown) {
        e.thrown = true; const tt = 0.75;
        B.flashes.push({ x: e.x + e.face * 30, y: e.y - 80, vx: (P.x - e.x - e.face * 30) / tt, vy: -GRAV * tt / 2 + (P.y - e.y + 80) / tt, t: 0 });
        sfx('whoosh');
      }
      if (e.st > 0.5) { e.thrown = false; e.state = 'recover'; e.st = 0; }
      break;
    }
    case 'hurt': { anim = 'hurt'; af = e.st < 0.12 ? 0 : 1; e.vx *= Math.pow(0.02, dt); if (e.st > e.hurtT) { e.state = 'idle'; e.st = 0; e.cdT = Math.min(e.cdT, 0.2); } break; }
    case 'down': {
      anim = 'knockdown'; af = Math.min(animLen(spr, 'knockdown') - 1, Math.floor(e.st / 0.12));
      if (e.ground) e.vx *= Math.pow(0.002, dt);
      if (e.st > 0.85 && e.ground) { e.state = 'getup'; e.st = 0; e.inv = 0.45; }
      break;
    }
    case 'getup': {
      if (CH[spr].anims.getup) { anim = 'getup'; af = 0; } else { anim = 'knockdown'; af = 0; }
      if (e.st > 0.3) { e.state = 'idle'; e.st = 0; e.cdT = 0.25; }
      break;
    }
    case 'dead': {
      anim = e.st < 0.5 || !e.ground ? 'knockdown' : 'ko';
      af = anim === 'knockdown' ? Math.min(animLen(spr, 'knockdown') - 1, Math.floor(e.st / 0.12)) : Math.min(animLen(spr, 'ko') - 1, Math.floor((e.st - 0.5) / 0.15));
      if (e.ground) e.vx *= Math.pow(0.002, dt);
      break;
    }
  }
  if (!['wind', 'dwind', 'gwind', 'cwind', 'pwind', 'aim', 'throw', 'counter'].includes(e.state)) e.tele = false;
  if (e.state === 'hurt' || e.state === 'down' || e.state === 'dead') {
    if (e.ground && !groundAt(e.x + Math.sign(e.vx) * (e.w / 2 + 2), e.y + 2)) e.vx = 0;
  }
  moveBody(e, dt, false);
  if (e.y > (L.deathY || 900)) { e.hp = 0; e.dead = true; e.gone = true; releaseToken(e); }
  e.anim = anim; e.af = af;
}

// ---------- ловушки ----------
function updateTraps(dt) {
  const P = B.P, pb = body(P);
  for (const t of B.traps) {
    t.st += dt;
    if (t.t === 'steam' || t.t === 'wire') {
      const on = t.on || 1, off = t.off || 2, cyc = on + off, p = (B.t + t.ph) % cyc;
      const prev = t.state;
      t.state = p < off - 0.55 ? 'idle' : p < off ? 'warn' : 'on';
      if (t.state === 'on' && prev !== 'on' && Math.abs(P.x - t.x) < 500) sfx(t.t === 'steam' ? 'steam' : 'zap');
      if (t.state === 'warn' && Math.random() < 0.3) {
        if (t.t === 'steam') part({ k: 'steam', x: t.x + 22 * (t.dir || 1), y: t.y - 36, vx: (t.dir || 1) * 40, vy: -20, life: 0.4, r: 4 });
        else part({ k: 'spark', x: t.x + 20, y: t.y - 30, vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 160, life: 0.2, col: '#9fe6ff' });
      }
      if (t.state === 'on') {
        const r = t.t === 'steam' ? (t.dir || 1) > 0 ? { x0: t.x + 18, x1: t.x + 128, y0: t.y - 62, y1: t.y - 14 } : { x0: t.x - 128, x1: t.x - 18, y0: t.y - 62, y1: t.y - 14 }
          : { x0: t.x, x1: t.x + (t.w || 100), y0: t.y - 12, y1: t.y + 2 };
        if (t.t === 'steam' && Math.random() < 0.9) part({ k: 'steam', x: t.x + 20 * (t.dir || 1), y: t.y - 38 + (Math.random() - 0.5) * 8, vx: (t.dir || 1) * (260 + Math.random() * 140), vy: (Math.random() - 0.5) * 40, life: 0.45, r: 5 + Math.random() * 5 });
        if (hits(r, pb) && P.state !== 'dodge') {
          if (hurtPlayer(t.t === 'steam' ? 12 : 16, t.t === 'steam' ? (t.dir || 1) : -P.face, true, false, 240)) { if (t.t === 'wire') { B.zapT = 0.25; sparks(P.x, P.y - 30, 1, 14, '#9fe6ff'); } }
        }
        for (const e of B.enemies) if (!e.dead && e.inside && !(e.trapT > B.t) && hits(r, body(e)) && e.state !== 'down') { e.trapT = B.t + 1.2; e.hp -= 20; e.flash = 0.1; if (e.hp <= 0) killEnemy(e, t.dir || 1, { kb: 200 }); else if (!EN[e.type].armor) { e.state = 'down'; e.st = 0; e.vy = -200; e.vx = (t.dir || 1) * 160; releaseToken(e); } }
      }
    } else if (t.t === 'barbed') {
      const r = { x0: t.x + 4, x1: t.x + (t.w || 63) - 4, y0: t.y - 12, y1: t.y + 2 };
      if (hits(r, pb) && P.inv <= 0) { if (hurtPlayer(8, -P.face, false, false, 120)) { P.vy = -420; P.state = 'move'; P.inv = 0.7; sparks(P.x, P.y, 1, 6, '#ffb0a0'); } }
    } else if (t.t === 'sign') {
      if (t.state === 'idle' && Math.abs(P.x - (t.x + 28)) < 70 && P.y > t.y) { t.state = 'creak'; t.st = 0; sfx('creak'); }
      if (t.state === 'creak' && t.st > 0.42) { t.state = 'fall'; t.st = 0; t.vy = 0; t.gy = surfaceBelow(t.x + 28, t.y + 10); }
      if (t.state === 'fall') {
        t.vy += GRAV * dt; t.y += t.vy * dt;
        const r = { x0: t.x + 6, x1: t.x + 51, y0: t.y, y1: t.y + 50 };
        if (hits(r, pb)) { hurtPlayer(20, Math.sign(P.x - t.x - 28) || 1, true, false, 220); }
        if (t.y + 52 >= t.gy) { t.y = t.gy - 52; t.state = 'down'; B.shake = 0.25; dust(t.x + 28, t.gy, 12, 2.5); debris(t.x + 28, t.gy - 10, 8); sfx('crash'); }
      }
    } else if (t.t === 'roof') {
      const pl = t.plat;
      if (t.state === 'idle' && P.ground === pl) { t.state = 'shake'; t.st = 0; sfx('creak'); }
      if (t.state === 'shake' && t.st > 0.5) { t.state = 'fall'; t.st = 0; pl.gone = true; debris(t.x + 30, t.y, 10); sfx('crash'); t.vy = 0; }
      if (t.state === 'fall') { t.vy += GRAV * dt; t.y += t.vy * dt; if (t.st > 4.5) { t.state = 'idle'; t.y = t.y0; pl.gone = false; t.st = 0; } }
    }
  }
}
function debris(x, y, n) { for (let i = 0; i < n; i++) part({ k: 'chip', x, y, vx: (Math.random() - 0.5) * 300, vy: -100 - Math.random() * 250, life: 0.7 + Math.random() * 0.4, g: 1200, r: 2 + Math.random() * 3, rot: Math.random() * 6 }); }

// ---------- сценарий уровня ----------
async function talk(lines) {
  if (!lines || !lines.length || !hooks.say) return;
  B.talking = true;
  for (const l of lines) await hooks.say(l.who || null, l.t, l.e);
  if (!B) return;
  B.talking = false;
  for (const k of Object.keys(KEYS)) prevK[k] = held(k);
}
function updateLevel(dt) {
  const P = B.P;
  for (const c of B.cps) if (!c.on && P.x >= c.x && Math.abs(P.y - c.y) < 140) {
    c.on = true; B.cp = { x: c.x, y: c.y }; P.hp = Math.max(P.hp, 100); P.sp = 100;
    banner('Контрольная точка', 'Алёна переводит дух'); sfx('save');
  }
  for (const h of L.hints || []) if (!B.hintsSeen[h.x] && P.x >= h.x && P.x < h.x + 500 && (h.y == null || Math.abs(P.y - h.y) < 160)) { B.hintsSeen[h.x] = true; hint(h.t); }
  for (const ev of L.events || []) {
    if (B.eventsDone[ev.at] || P.x < ev.at) continue;
    if (ev.after && !B.arenas.find((a) => a.id === ev.after)?.cleared) continue;
    B.eventsDone[ev.at] = true;
    if (ev.ghost) { const gh = { ...ev.ghost, t: 0 }; B.ghosts.push(gh); if (ev.focus !== false) B.focus = gh; }
    if (ev.say) talk(ev.say);
  }
  for (const a of B.arenas) {
    if (a.cleared) continue;
    if (!a.started) {
      if (P.x >= a.trig && Math.abs(P.y - (a.y ?? P.y)) < 200) {
        a.started = true; B.lock = { x1: a.x1, x2: a.x2 }; a.wave = 0;
        if (a.music) hooks.music?.(a.music);
        const go = () => { if (!B || !a.started) return; for (const s of a.waves[0]) spawnEnemy(s, a); if (a.hint) hint(a.hint); sfx('alarm'); };
        if (a.say) talk(a.say).then(go); else go();
      }
      continue;
    }
    const alive = B.enemies.filter((e) => e.arena === a && !e.dead);
    if (a.summon && !a.summoned && B.boss && B.boss.arena === a && B.boss.hp < B.boss.max * 0.3) {
      a.summoned = true; for (const s of a.summon) spawnEnemy(s, a);
      if (a.summonSay) talk(a.summonSay);
    }
    if (alive.length === 0 && B.enemies.some((e) => e.arena === a)) {
      if (a.wave + 1 < a.waves.length) { a.wave++; for (const s of a.waves[a.wave]) spawnEnemy(s, a); }
      else if (!a.endT) a.endT = 0.9;
    }
    if (a.endT) {
      a.endT -= dt;
      if (a.endT <= 0) {
        a.cleared = true; B.lock = null; B.boss = null; banner(a.clear || 'Чисто', '→'); sfx('quest');
        if (a.music) hooks.music?.(L.music || 'chase');
        if (a.nextHint) hint(a.nextHint);
        if (a.after) talk(a.after);
      }
    }
  }
  if (L.exit && P.x >= L.exit.x && B.arenas.every((a) => a.cleared) && !B.won) win();
}
async function win() {
  B.won = true;
  if (L.outro) await talk(L.outro);
  await hooks.fade?.(1);
  const res = { deaths: B.deaths, hp: B.P.hp };
  B = null; L = null;
  const f = finish; finish = null; f && f(res);
}

function retry() {
  const P = B.P;
  B.deaths++;
  for (const a of B.arenas) if (a.started && !a.cleared) { a.started = false; a.wave = 0; a.endT = 0; a.summoned = false; }
  B.enemies = B.enemies.filter((e) => e.arena.cleared && e.dead);
  B.tokens = 0; B.lock = null; B.boss = null; B.defeat = null; B.combo = 0; B.parts = []; B.bullets = []; B.flashes = []; B.white = 0;
  resetTraps();
  spawnPlayer(B.cp.x, B.cp.y);
  P.hp = 100;
  snapCam(); B.flash = 0.5;
  hooks.music?.(L.music || 'chase');
  for (const k of Object.keys(KEYS)) prevK[k] = held(k);
}

// ---------- главный цикл ----------
export function brawlUpdate(dt) {
  if (!B || B.won) { if (B) updateFx(dt); return; }
  const I = pollInput();
  if (B.paused) { if (I.restartP) { B.paused = false; retry(); } return; }
  if (B.talking) { updateFx(dt * 0.35); if (B.focus) updateCam(dt); return; }
  if (B.defeat) {
    B.defeat.t += dt; updateFx(dt);
    if (B.defeat.t > 0.6 && (I.retryP || I.attackP || I.jumpP)) retry();
    return;
  }
  if (B.stop > 0) { B.stop -= dt; return; }
  if (B.slowmo > 0) { B.slowmo -= dt; dt *= 0.3; }
  B.t += dt;
  B.tokens = B.enemies.filter((e) => e.token).length;
  const P = B.P;
  if (P.stunT > 0) { P.stunT -= dt; for (const k of Object.keys(I)) if (k !== 'x') I[k] = false; I.x = 0; }
  updatePlayer(P, I, dt);
  updateBullets(dt);
  if (P.state === 'ko') { B.koT = (B.koT || 0) + dt; if (B.koT > 1.1 && !B.defeat) { B.defeat = { t: 0, line: DEFEAT[Math.floor(Math.random() * DEFEAT.length)] }; sfx('error'); } }
  for (const e of B.enemies) updateEnemy(e, dt);
  // враги не стоят друг в друге
  for (let i = 0; i < B.enemies.length; i++) for (let j = i + 1; j < B.enemies.length; j++) {
    const a = B.enemies[i], b = B.enemies[j]; if (a.dead || b.dead) continue;
    const d = b.x - a.x, m = (a.w + b.w) / 2 - 4;
    if (Math.abs(d) < m && Math.abs(a.y - b.y) < 30) { const p = (m - Math.abs(d)) / 2 * Math.sign(d || 1); const ax = a.x, bx = b.x, ha = a.hitWall, hb = b.hitWall, va = a.vx, vb = b.vx; a.x -= p * 0.5; b.x += p * 0.5; pushOutX(a, ax); pushOutX(b, bx); a.hitWall = ha; b.hitWall = hb; a.vx = va; b.vx = vb; }
  }
  B.enemies = B.enemies.filter((e) => !(e.gone) && !(e.dead && e.st > 3.2));
  updateTraps(dt);
  updateLevel(dt);
  if (B.comboT > 0) { B.comboT -= dt; if (B.comboT <= 0) B.combo = 0; }
  updateFx(dt);
  updateCam(dt);
}
const DEFEAT = ['Капюшон уходит всё дальше.', 'Город не прощает медленных.', 'Вставай. Кай ждёт правды.', 'Ещё раз. Теперь — умнее.', 'Боль — это просто информация.'];

function updateFx(dt) {
  if (!B) return;
  B.shake = Math.max(0, B.shake - dt); B.flash = Math.max(0, B.flash - dt); B.redFlash = Math.max(0, (B.redFlash || 0) - dt);
  B.zapT = Math.max(0, (B.zapT || 0) - dt); B.white = Math.max(0, (B.white || 0) - dt * 0.8); B.spFlash = Math.max(0, (B.spFlash || 0) - dt);
  for (const p of B.parts) { p.life -= dt; p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; p.vy = (p.vy || 0) + (p.g || 0) * dt; if (p.k === 'spark') { p.vx *= 0.9; p.vy *= 0.9; } if (p.k === 'steam') { p.vx *= Math.pow(0.08, dt); p.r += dt * 18; } }
  B.parts = B.parts.filter((p) => p.life > 0);
  if (B.parts.length > 500) B.parts.splice(0, B.parts.length - 500);
  for (const t of B.texts) { t.life -= dt; t.y -= dt * 30; }
  B.texts = B.texts.filter((t) => t.life > 0);
  for (const gh of B.ghosts) {
    gh.t += dt; gh.x += gh.vx * dt;
    if (gh.jumpAt != null && gh.vy == null && gh.x >= gh.jumpAt) gh.vy = -480;
    if (gh.vy != null) { gh.vy += GRAV * 0.8 * dt; gh.y += gh.vy * dt; }
  }
  B.ghosts = B.ghosts.filter((gh) => gh.t < (gh.dur || 3));
  if (B.focus && !B.ghosts.includes(B.focus)) B.focus = null;
  if (B.hintT > 0) B.hintT -= dt;
  if (B.banner) { B.banner.life -= dt; if (B.banner.life <= 0) B.banner = null; }
  for (const r of B.rain) { r.x += (-60 * r.s) * dt; r.y += 520 * r.s * dt; if (r.y > SH) { r.y -= SH + 20; r.x = Math.random() * (SW + 60); } if (r.x < -10) r.x += SW + 20; }
}

function camTarget() {
  const P = B.P, F = B.focus;
  let tx = P.x - SW * 0.42 + P.face * 40, ty = P.y - 238;
  if (F) { tx = (P.x + F.x) / 2 - SW / 2; return { tx: clamp(tx, 0, (L.width || 6000) - SW), ty: clamp(ty, ...(L.camY || [-200, 600])) }; }
  const [y0, y1] = L.camY || [-200, 600];
  if (B.lock) tx = clamp(tx, B.lock.x1, Math.max(B.lock.x1, B.lock.x2 - SW));
  tx = clamp(tx, 0, (L.width || 6000) - SW); ty = clamp(ty, y0, y1);
  return { tx, ty };
}
function snapCam() { const { tx, ty } = camTarget(); B.cam.x = tx; B.cam.y = ty; }
function updateCam(dt) {
  const { tx, ty } = camTarget();
  B.cam.x += (tx - B.cam.x) * (1 - Math.exp(-dt * 5));
  B.cam.y += (ty - B.cam.y) * (1 - Math.exp(-dt * 4));
}

// ---------- рисование ----------
function tileMirror(g, im, ox, y, w, k = 1) {
  const iw = im.width * k, ih = im.height * k;
  let i = Math.floor(-ox / iw);
  for (let x = ox + i * iw; x < SW; x += iw, i++) {
    if (i % 2 === 0) g.drawImage(im, Math.round(x), Math.round(y), iw, ih);
    else { g.save(); g.translate(Math.round(x + iw), Math.round(y)); g.scale(-1, 1); g.drawImage(im, 0, 0, iw, ih); g.restore(); }
  }
}
// Тема «метро» (уровень с theme: "metro"): туннель вместо неба и крыш — арки, колонны, кафель, синие лампы
function drawMetroBg(g, cx, cy) {
  const gr = g.createLinearGradient(0, 0, 0, SH); gr.addColorStop(0, '#05070c'); gr.addColorStop(1, '#0e1620');
  g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
  // дальние арки туннеля
  const fx = -cx * 0.15;
  for (let i = -1; i < 6; i++) {
    const x = Math.round(((fx % 220) + 220) % 220 + i * 220 - 220);
    g.fillStyle = '#0c121a'; g.fillRect(x, 70, 180, 230);
    g.fillStyle = '#070a10'; g.beginPath(); g.ellipse(x + 90, 130, 70, 60, 0, Math.PI, 0); g.fill(); g.fillRect(x + 20, 130, 140, 170);
    g.fillStyle = 'rgba(90,160,200,0.08)'; g.fillRect(x + 20, 120, 140, 3);
  }
  // ближние колонны с кафелем и лампами
  const mx = -cx * 0.45;
  for (let i = -1; i < 5; i++) {
    const x = Math.round(((mx % 260) + 260) % 260 + i * 260 - 260);
    g.fillStyle = '#2a3e46'; g.fillRect(x, 20, 46, 320);
    for (let y = 24; y < 340; y += 12) { g.fillStyle = (y / 12) % 2 ? '#30464e' : '#26383f'; g.fillRect(x + 2, y, 42, 10); }
    g.fillStyle = '#c8a838'; g.fillRect(x, 150, 46, 5);
    const fl = 0.7 + 0.3 * Math.sin(B.t * 13 + i * 7) * Math.sin(B.t * 3 + i);
    g.fillStyle = `rgba(120,190,255,${0.85 * fl})`; g.fillRect(x + 14, 40, 18, 6);
    const lg = g.createRadialGradient(x + 23, 46, 2, x + 23, 46, 110); lg.addColorStop(0, `rgba(90,160,230,${0.22 * fl})`); lg.addColorStop(1, 'rgba(90,160,230,0)');
    g.fillStyle = lg; g.fillRect(x - 90, -60, 230, 220);
  }
  // мозаика-лиса на дальней стене
  const lx = Math.round(600 - cx * 0.15);
  if (lx > -80 && lx < SW + 80) { g.fillStyle = 'rgba(200,104,52,0.55)'; g.fillRect(lx, 90, 40, 34); g.fillRect(lx, 84, 8, 8); g.fillRect(lx + 32, 84, 8, 8); g.fillStyle = 'rgba(240,224,200,0.5)'; g.fillRect(lx + 10, 112, 20, 8); }
}
function drawFoxMask(g, x, y, face) {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(face < 0 ? -1 : 1, 1);
  g.fillStyle = '#16101c'; g.beginPath(); g.ellipse(0, 0, 10, 11, 0, 0, 6.28); g.fill();
  g.fillStyle = '#f2ece4'; g.beginPath(); g.ellipse(0, 0, 9, 10, 0, 0, 6.28); g.fill();
  g.beginPath(); g.moveTo(-9, -4); g.lineTo(-7, -15); g.lineTo(-2, -8); g.fill(); g.beginPath(); g.moveTo(9, -4); g.lineTo(7, -15); g.lineTo(2, -8); g.fill();
  g.fillStyle = '#c8303c'; g.fillRect(-7, -3, 5, 2); g.fillRect(3, -3, 5, 2); g.fillRect(-1, -9, 2, 6);
  g.fillStyle = '#0a0810'; g.fillRect(-6, 0, 4, 2); g.fillRect(3, 0, 4, 2);
  g.restore();
}
function drawBg(g, cx, cy) {
  if (L.theme === 'metro') { drawMetroBg(g, cx, cy); return; }
  const dy = cy - 80;
  if (BG.sky) tileMirror(g, BG.sky, -cx * 0.03 - 120, -20 - clamp(dy * 0.04, 0, 60), SW, 2);
  else { g.fillStyle = '#16203a'; g.fillRect(0, 0, SW, SH); }
  const fy = 250 - dy * 0.12;
  if (BG.far) { tileMirror(g, BG.far, -cx * 0.12, fy - BG.far.height, SW); g.fillStyle = '#161a2a'; g.fillRect(0, fy - 2, SW, SH); }
  const hz = g.createLinearGradient(0, fy - 120, 0, fy + 20);
  hz.addColorStop(0, 'rgba(60,40,90,0)'); hz.addColorStop(1, 'rgba(70,50,100,0.35)');
  g.fillStyle = hz; g.fillRect(0, fy - 120, SW, 140);
  const my = 340 - dy * 0.3;
  if (BG.mid) { tileMirror(g, BG.mid, -cx * 0.38, my - BG.mid.height, SW); g.fillStyle = '#1a1b2a'; g.fillRect(0, my - 2, SW, SH); }
  const hz2 = g.createLinearGradient(0, my - 140, 0, SH);
  hz2.addColorStop(0, 'rgba(20,18,40,0)'); hz2.addColorStop(1, 'rgba(14,12,26,0.55)');
  g.fillStyle = hz2; g.fillRect(0, my - 140, SW, SH);
}
function fillBrick(g, x, y, w, h, dark) {
  if (h <= 0 || w <= 0) return;
  if (BRICK) { const p = g.createPattern(BRICK, 'repeat'); g.fillStyle = p; g.fillRect(x, y, w, h); } else { g.fillStyle = '#4a2e2a'; g.fillRect(x, y, w, h); }
  if (dark) { g.fillStyle = `rgba(10,8,20,${dark})`; g.fillRect(x, y, w, h); }
}
function drawFacade(g, f, view) {
  const x0 = Math.max(f.x, view.x0), x1 = Math.min(f.x + f.w, view.x1);
  if (x1 <= x0) return;
  const y1 = Math.min(f.y + f.h, view.y1);
  fillBrick(g, x0, f.y, x1 - x0, y1 - f.y, f.dark ?? 0.55);
  // окна
  if (f.win !== false) for (let wx = f.x + 40; wx < f.x + f.w - 40; wx += 96) for (let wy = f.y + 40; wy < f.y + f.h - 120; wy += 90) {
    if (wx + 34 < view.x0 || wx > view.x1) continue;
    const h = hsh(wx, wy, 7), lit = h > 0.62;
    g.fillStyle = '#15121e'; g.fillRect(wx - 3, wy - 3, 40, 52);
    g.fillStyle = lit ? (h > 0.85 ? '#f4c870' : '#d99a52') : '#262a3e'; g.fillRect(wx, wy, 34, 46);
    if (lit) { g.fillStyle = 'rgba(40,20,10,0.35)'; g.fillRect(wx + 16, wy, 2, 46); g.fillRect(wx, wy + 22, 34, 2); if (h > 0.9) { g.fillStyle = '#2a1a14'; g.fillRect(wx + 8, wy + 20, 12, 26); } }
    else { g.fillStyle = 'rgba(120,140,200,0.12)'; g.fillRect(wx + 2, wy + 2, 10, 20); }
    g.fillStyle = '#3a3440'; g.fillRect(wx - 5, wy + 48, 44, 4);
  }
  if (f.edge) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(f.x + f.w - 6, f.y, 6, y1 - f.y); }
}
function drawBlock(g, s, view) {
  if (s.x > view.x1 || s.x + s.w < view.x0 || s.y > view.y1) return;
  const bot = Math.min(s.y + s.h, view.y1 + 4);
  g.save(); g.beginPath(); g.rect(s.x, s.y - 30, s.w, bot - s.y + 30); g.clip();
  if (L.theme === 'metro' && s.k !== 'crates' && s.k !== 'ac') {
    // платформа станции: бетон, жёлтая кромка, кафель
    g.fillStyle = '#2a3036'; g.fillRect(s.x, s.y, s.w, bot - s.y);
    for (let y = s.y + 18; y < bot; y += 14) for (let x = s.x - ((y / 14) % 2) * 14; x < s.x + s.w; x += 28) { g.fillStyle = '#222830'; g.fillRect(x, y, 26, 12); }
    g.fillStyle = '#c8a838'; g.fillRect(s.x, s.y, s.w, 5); g.fillStyle = '#5a5e66'; g.fillRect(s.x, s.y + 5, s.w, 8);
    for (let x = s.x; x < s.x + s.w; x += 9) { g.fillStyle = '#1a1a1a'; g.fillRect(x, s.y + 1, 3, 3); }
    g.restore(); return;
  }
  if (s.k === 'crates' || s.k === 'ac') {
    g.restore();
    const im = ENV[s.k]; if (im) { footShadow(g, s.x + s.w / 2, s.y + s.h + 1, im.width); g.save(); g.filter = 'brightness(0.86) saturate(0.85)'; g.drawImage(im, Math.round(s.x + s.w / 2 - im.width / 2), Math.round(s.y + s.h - im.height + 2)); g.restore(); }
    return;
  }
  if (s.k === 'street') {
    const gr = g.createLinearGradient(0, s.y, 0, s.y + 120);
    gr.addColorStop(0, '#2b2c3a'); gr.addColorStop(1, '#14141e');
    g.fillStyle = gr; g.fillRect(s.x, s.y, s.w, bot - s.y);
    g.fillStyle = '#4a4a5a'; g.fillRect(s.x, s.y, s.w, 3);
    g.fillStyle = '#1c1c28'; g.fillRect(s.x, s.y + 3, s.w, 2);
    for (let x = Math.floor(Math.max(s.x, view.x0) / 70) * 70; x < Math.min(s.x + s.w, view.x1); x += 70) {
      const h = hsh(x, 3, 1);
      if (h > 0.55) { // лужа с отражением неона
        const w = 30 + h * 50;
        g.fillStyle = 'rgba(30,40,70,0.9)'; g.beginPath(); g.ellipse(x + 20, s.y + 12 + h * 10, w / 2, 3.5, 0, 0, 6.28); g.fill();
        g.fillStyle = `rgba(${h > 0.8 ? '255,80,170' : '90,200,255'},${0.18 + 0.08 * Math.sin(B.t * 2 + x)})`; g.beginPath(); g.ellipse(x + 20, s.y + 12 + h * 10, w / 3, 1.6, 0, 0, 6.28); g.fill();
      }
    }
  } else {
    const top = s.k === 'slab' ? ['slab', 'slab', 'slab'] : s.k === 'tin' ? ['roof_tin', 'roof_tin', 'roof_tin'] : ['wall_l', 'wall_m', 'wall_r'];
    const off = s.k === 'tin' ? 6 : 4;
    // тело
    if (s.k === 'slab') { g.fillStyle = '#3a3c48'; g.fillRect(s.x, s.y + 40, s.w, bot - s.y - 40); if (ENV.slab) { for (let y = s.y + 60; y < bot; y += 66) for (let x = s.x; x < s.x + s.w; x += 62) g.drawImage(ENV.slab, x, y); g.fillStyle = 'rgba(12,10,24,0.5)'; g.fillRect(s.x, s.y + 60, s.w, bot - s.y - 60); } }
    else fillBrick(g, s.x, s.y + 40, s.w, bot - s.y - 40, 0.35);
    const dg = g.createLinearGradient(0, s.y + 40, 0, s.y + 400);
    dg.addColorStop(0, 'rgba(10,8,20,0)'); dg.addColorStop(1, 'rgba(10,8,20,0.85)');
    g.fillStyle = dg; g.fillRect(s.x, s.y + 40, s.w, bot - s.y - 40);
    // карниз
    const n = Math.ceil(s.w / 62);
    for (let i = 0; i < n; i++) {
      const im = ENV[i === 0 ? top[0] : i === n - 1 ? top[2] : top[1]]; if (!im) continue;
      const x = i === n - 1 && n > 1 ? s.x + s.w - 62 : s.x + i * 62;
      g.drawImage(im, x, s.y - off);
      if (s.k === 'tin') { fillBrick(g, x, s.y - off + im.height, 63, 40 - im.height + off + 2, 0.35); }
    }
    // боковые грани темнее
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(s.x, s.y + 20, 3, bot - s.y); g.fillRect(s.x + s.w - 3, s.y + 20, 3, bot - s.y);
  }
  g.restore();
}
function drawPlat(g, p) {
  if (p.gone) return;
  if (p.k === 'fire') {
    if (ENV.grate) for (let x = p.x; x < p.x + p.w; x += 62) g.drawImage(ENV.grate, 0, 0, Math.min(63, p.x + p.w - x), 16, x, p.y - 3, Math.min(63, p.x + p.w - x), 16);
    g.fillStyle = '#2a2026'; g.fillRect(p.x, p.y + 12, p.w, 3);
    g.fillStyle = '#3d2f30'; for (let x = p.x + 4; x < p.x + p.w; x += 34) g.fillRect(x, p.y - 26, 3, 26);
    g.fillRect(p.x, p.y - 28, p.w, 3);
  } else if (p.k === 'slab') {
    if (ENV.slab) for (let x = p.x; x < p.x + p.w; x += 62) g.drawImage(ENV.slab, 0, 0, Math.min(63, p.x + p.w - x), 18, x, p.y - 4, Math.min(63, p.x + p.w - x), 18);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(p.x, p.y + 13, p.w, 4);
  } else if (p.k === 'ac') {
    if (ENV.ac) g.drawImage(ENV.ac, p.x - 4, p.y - 6);
  } else if (p.k === 'crumble') {
    const t = p.trap, sh = t.state === 'shake' ? (Math.random() - 0.5) * 3 : 0;
    if (ENV.trap_roof) g.drawImage(ENV.trap_roof, Math.round(p.x + sh), p.y - 8);
  }
}
function drawBars(g) {
  for (const b of L.bars || []) {
    g.fillStyle = '#1c1820'; g.fillRect(b.x, b.y - 4, b.w, 8);
    const gr = g.createLinearGradient(0, b.y - 3, 0, b.y + 3);
    gr.addColorStop(0, '#a8b0b8'); gr.addColorStop(0.5, '#5c646e'); gr.addColorStop(1, '#2e3238');
    g.fillStyle = gr; g.fillRect(b.x, b.y - 3, b.w, 6);
    g.fillStyle = '#3a3238';
    for (let x = b.x + 10; x < b.x + b.w; x += 70) { g.fillRect(x, b.y - 30, 3, 28); g.fillRect(x - 3, b.y - 4, 9, 8); }
    if (b.from != null) g.fillRect(b.x, b.from, 4, b.y - b.from);
  }
}
// контактная тень: предмет «стоит» на крыше, а не висит поверх неё
function footShadow(g, x, y, w) {
  g.fillStyle = 'rgba(6,4,14,0.45)'; g.beginPath(); g.ellipse(x, y - 1, w * 0.55, 4, 0, 0, 6.28); g.fill();
  g.fillStyle = 'rgba(6,4,14,0.35)'; g.fillRect(Math.round(x - w * 0.42), Math.round(y - 2), Math.round(w * 0.84), 2);
}
function drawProp(g, p) {
  const im = ENV[p.n]; if (!im) return;
  const s = p.s || 1, w = im.width * s, h = im.height * s;
  if (!(p.z < 0) && !p.noShadow) footShadow(g, p.x + w / 2, p.y, w);
  g.save();
  g.filter = p.dark ? `brightness(${1 - p.dark})` : (p.z < 0 ? 'none' : 'brightness(0.86) saturate(0.85)');
  if (p.flip) { g.translate(p.x + w, p.y - h); g.scale(-1, 1); g.drawImage(im, 0, 0, w, h); }
  else g.drawImage(im, p.x, p.y - h, w, h);
  g.restore();
}
function drawTrap(g, t) {
  if (t.t === 'steam') {
    const im = ENV.trap_steam; if (!im) return;
    const d = t.dir || 1;
    g.save(); g.translate(t.x, t.y - im.height); if (d < 0) { g.translate(26, 0); g.scale(-1, 1); }
    g.drawImage(im, 0, 0, 26, im.height, 0, 0, 26, im.height);
    g.restore();
    if (t.state === 'warn') { g.fillStyle = `rgba(255,90,60,${0.5 + 0.5 * Math.sin(B.t * 30)})`; g.fillRect(t.x + (d > 0 ? 20 : 2), t.y - 40, 4, 4); }
  } else if (t.t === 'wire') {
    const w = t.w || 100;
    g.fillStyle = 'rgba(40,60,100,0.85)'; g.beginPath(); g.ellipse(t.x + w / 2, t.y + 1, w / 2, 4, 0, 0, 6.28); g.fill();
    g.fillStyle = 'rgba(150,200,255,0.25)'; g.beginPath(); g.ellipse(t.x + w / 2 - 6, t.y, w / 3, 1.5, 0, 0, 6.28); g.fill();
    if (ENV.trap_wire) g.drawImage(ENV.trap_wire, 0, 0, 63, 41, t.x - 30, t.y - 34, 63, 41);
    if (t.state === 'on') {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.strokeStyle = '#9fe6ff'; g.lineWidth = 2;
      for (let k = 0; k < 3; k++) { g.beginPath(); let x = t.x, y = t.y - 2; g.moveTo(x, y); while (x < t.x + w) { x += 8 + Math.random() * 10; y = t.y - 2 - Math.random() * 12; g.lineTo(x, y); } g.stroke(); }
      const gl = g.createRadialGradient(t.x + w / 2, t.y, 4, t.x + w / 2, t.y, w);
      gl.addColorStop(0, 'rgba(120,210,255,0.45)'); gl.addColorStop(1, 'rgba(120,210,255,0)');
      g.fillStyle = gl; g.fillRect(t.x - w / 2, t.y - w, w * 2, w * 2);
      g.restore();
    }
  } else if (t.t === 'barbed') {
    if (ENV.wire_barbed) for (let x = t.x; x < t.x + (t.w || 63); x += 62) g.drawImage(ENV.wire_barbed, 0, 0, Math.min(63, t.x + (t.w || 63) - x), 35, x, t.y - 28, Math.min(63, t.x + (t.w || 63) - x), 35);
  } else if (t.t === 'sign') {
    const im = ENV.trap_sign; if (!im) return;
    g.fillStyle = '#2a2228'; g.fillRect(t.x - 10, t.y0 - 6, 80, 5); g.fillRect(t.x - 12, t.y0 - 8, 5, (t.gy0 || surfaceBelow(t.x - 10, t.y0)) - t.y0 + 8);
    g.save();
    const sway = t.state === 'creak' ? Math.sin(t.st * 40) * 0.08 : t.state === 'idle' ? Math.sin(B.t * 1.5) * 0.02 : 0;
    g.translate(t.x + 28, t.y); g.rotate(t.state === 'down' ? 0.12 : sway); g.drawImage(im, -28, 0);
    g.restore();
  } else if (t.t === 'roof' && t.state === 'fall') {
    if (ENV.trap_roof) { g.save(); g.translate(t.x + 30, t.y); g.rotate(t.st * 1.5); g.globalAlpha = Math.max(0, 1 - t.st / 1.5); g.drawImage(ENV.trap_roof, -30, -8); g.restore(); }
  }
}
function drawSteam(g) {
  for (const p of B.parts) if (p.k === 'steam') {
    const a = Math.max(0, p.life / p.max) * 0.55;
    g.fillStyle = `rgba(230,236,245,${a})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.28); g.fill();
  }
}
function drawParts(g) {
  for (const p of B.parts) {
    const a = Math.max(0, p.life / p.max);
    if (p.k === 'spark') { g.strokeStyle = p.col; g.globalAlpha = a; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.stroke(); g.globalAlpha = 1; }
    else if (p.k === 'ring') { g.strokeStyle = p.col; g.globalAlpha = a; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, p.r + (1 - a) * 22, 0, 6.28); g.stroke(); g.globalAlpha = 1; }
    else if (p.k === 'dust') { g.fillStyle = `rgba(150,140,160,${a * 0.5})`; g.beginPath(); g.arc(p.x, p.y, p.r * (1.5 - a * 0.5), 0, 6.28); g.fill(); }
    else if (p.k === 'chip') { g.fillStyle = `rgba(70,60,70,${Math.min(1, a * 2)})`; g.fillRect(p.x, p.y, p.r, p.r); }
    else if (p.k === 'glint') { g.fillStyle = '#fff'; g.fillRect(p.x - 4, p.y, 9, 1); g.fillRect(p.x, p.y - 4, 1, 9); }
    else if (p.k === 'flash') { g.fillStyle = `rgba(255,230,150,${a})`; g.beginPath(); g.arc(p.x, p.y, 9, 0, 6.28); g.fill(); }
    else if (p.k === 'star') { g.fillStyle = '#ffe08a'; g.fillRect(p.x - 2, p.y - 2, 4, 4); }
  }
}
function lampGlow(g, x, y, r, col, a) {
  const gr = g.createRadialGradient(x, y, 2, x, y, r);
  gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
// табельный пистолет в руке сержанта и лазерный прицел
function drawGun(g, e) {
  const aiming = e.state === 'aim';
  const hx = e.x + e.face * (aiming ? 44 : 20), hy = e.y - (aiming ? 70 : 52);
  g.save(); g.translate(hx, hy); g.scale(e.face, 1);
  g.fillStyle = '#16161c'; g.fillRect(-2, -3, 13, 5); g.fillRect(-2, 1, 4, 7);
  g.fillStyle = '#4a4a56'; g.fillRect(0, -3, 10, 1);
  g.restore();
  if (aiming) {
    const locked = e.st >= EN.boss2.gun.aim * 0.66;
    const a = locked ? 0.55 + 0.45 * Math.sin(B.t * 40) : 0.35;
    g.strokeStyle = `rgba(255,40,40,${a})`; g.lineWidth = locked ? 2 : 1;
    const ang = Math.atan2(e.ay - hy, e.ax - hx);
    g.beginPath(); g.moveTo(hx + e.face * 11, hy - 1); g.lineTo(hx + Math.cos(ang) * 900, hy + Math.sin(ang) * 900); g.stroke();
  }
}
function drawActor(g, id, anim, af, x, y, face, o) {
  // мягкая тень
  const sy = surfaceBelow(x, y - 2);
  if (sy < y + 200) {
    const k = clamp(1 - (sy - y) / 200, 0.2, 1);
    g.fillStyle = `rgba(0,0,0,${0.35 * k})`; g.beginPath(); g.ellipse(x, sy, 20 * k, 4 * k, 0, 0, 6.28); g.fill();
  }
  drawPixelated(g, id, anim, af, x, y, face, o);
}
// Персонажи чуть приглушаются под ночную сцену, чтобы не выглядеть яркой наклейкой поверх фона
const ACTOR_GRADE = 'brightness(0.92) saturate(0.88)';
function drawPixelated(g, id, anim, af, x, y, face, o) {
  g.save();
  if (!o.tint) g.filter = ACTOR_GRADE;
  drawFrame(g, id, anim, af, x, y, face, o);
  g.restore();
}

export function brawlRender(g) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = false;
  if (!B || !L) { g.fillStyle = '#0c0812'; g.fillRect(0, 0, SW, SH); return; }
  let cx = Math.round(B.cam.x), cy = Math.round(B.cam.y);
  if (B.shake > 0) { cx += Math.round((Math.random() - 0.5) * 10 * Math.min(1, B.shake * 5)); cy += Math.round((Math.random() - 0.5) * 8 * Math.min(1, B.shake * 5)); }
  drawBg(g, cx, cy);
  const view = { x0: cx - 20, x1: cx + SW + 20, y0: cy - 20, y1: cy + SH + 20 };
  g.save(); g.translate(-cx, -cy);
  for (const f of L.facades || []) drawFacade(g, f, view);
  for (const p of L.props || []) if (p.z < 0 && p.x < view.x1 && p.x + 200 > view.x0) drawProp(g, p);
  // источники света сзади
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const l of L.lights || []) if (l.x > view.x0 - 200 && l.x < view.x1 + 200) lampGlow(g, l.x, l.y, l.r || 90, l.c || '255,190,110', (l.a || 0.35) * (l.flick ? 0.75 + 0.25 * Math.sin(B.t * 23 + l.x) * Math.sin(B.t * 7) : 1));
  for (const c of B.cps) if (c.on) lampGlow(g, c.x, c.y - 70, 70, '255,200,120', 0.3);
  g.restore();
  for (const s of B.solids) drawBlock(g, s, view);
  for (const p of B.plats) drawPlat(g, p);
  drawBars(g);
  for (const t of B.traps) drawTrap(g, t);
  for (const p of L.props || []) if (!p.z && p.x < view.x1 && p.x + 200 > view.x0) drawProp(g, p);
  // контрольные точки
  for (const c of B.cps) {
    if (ENV.lamp) g.drawImage(ENV.lamp, c.x - 17, c.y - 53);
    if (!c.on) { g.fillStyle = 'rgba(10,8,20,0.5)'; g.fillRect(c.x - 9, c.y - 46, 18, 20); }
  }
  // призраки (силуэт Капюшона)
  for (const gh of B.ghosts) {
    const a = Math.min(1, gh.t * 4, ((gh.dur || 3) - gh.t) * 3);
    drawFrame(g, 'knife', gh.vy != null && gh.vy < 0 ? 'dash' : 'walk', Math.floor(gh.t * 12) % 6, gh.x, gh.y, Math.sign(gh.vx) || 1, { tint: '#151320', ta: 0.72, alpha: a });
  }
  // враги
  for (const e of B.enemies) {
    if (e.dead && e.st > 2.4 && Math.floor(e.st * 12) % 2) continue;
    const o = {};
    if (e.flash > 0) { o.tint = '#ffffff'; o.ta = 0.85; }
    else if (e.tele) { o.tint = '#ff3020'; o.ta = 0.25 + 0.2 * Math.sin(B.t * 30); }
    if (e.scale) o.scale = e.scale;
    if (L.theme === 'metro' && !o.tint) { o.tint = '#1a0f2a'; o.ta = 0.55; } // тёмные балахоны культистов
    drawActor(g, e.spr || e.type, e.anim || 'idle', e.af || 0, e.x, e.y, e.face, o);
    if (L.theme === 'metro' && !(e.dead && e.st > 0.4)) drawFoxMask(g, e.x + e.face * 3, e.y - e.h + 10, e.face);
    if (e.type === 'boss2' && !e.dead) drawGun(g, e);
    if (e.tele && !EN[e.type].boss) { g.fillStyle = '#ff4a3a'; g.font = '700 18px "Pixelify Sans", monospace'; g.textAlign = 'center'; g.fillText('!', e.x, e.y - e.h - 18 + Math.sin(B.t * 20) * 2); }
    if (!e.dead && !EN[e.type].boss && e.hp < e.max) { g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(e.x - 16, e.y - e.h - 12, 32, 4); g.fillStyle = '#e8524a'; g.fillRect(e.x - 16, e.y - e.h - 12, 32 * Math.max(0, e.hp / e.max), 4); }
  }
  // игрок
  const P = B.P;
  const blink = P.inv > 0 && P.state !== 'dodge' && P.state !== 'ledge' && P.state !== 'getup' && Math.floor(B.t * 20) % 2;
  if (P.state === 'dodge') for (let k = 1; k <= 2; k++) drawFrame(g, 'alena', 'dodge', P.af, P.x - P.vx * 0.03 * k, P.y, P.face, { alpha: 0.25 / k, tint: '#ff9a50', ta: 0.6 });
  drawActor(g, 'alena', P.anim, P.af, P.x, P.y, P.face, blink ? { alpha: 0.45 } : {});
  for (const p of L.props || []) if (p.z > 0 && p.x < view.x1 && p.x + 200 > view.x0) drawProp(g, p);
  drawSteam(g);
  for (const b of B.bullets) { g.strokeStyle = '#ffe9a0'; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02); g.stroke(); }
  for (const f of B.flashes) { g.fillStyle = '#3a4a3a'; g.fillRect(f.x - 3, f.y - 6, 6, 6); if (Math.floor(f.t * 12) % 2) { g.fillStyle = '#ff3030'; g.fillRect(f.x - 1, f.y - 8, 2, 2); } }
  drawParts(g);
  for (const t of B.texts) { g.globalAlpha = Math.min(1, t.life * 2); g.fillStyle = '#000'; g.font = '700 14px "Pixelify Sans", monospace'; g.textAlign = 'center'; g.fillText(t.t, t.x + 1, t.y + 1); g.fillStyle = t.col; g.fillText(t.t, t.x, t.y); g.globalAlpha = 1; }
  // общий ночной цвет: персонажи, ящики и декор получают одно освещение, а не выглядят вклеенными картинками
  g.save(); g.globalCompositeOperation = 'multiply';
  g.fillStyle = L.theme === 'metro' ? 'rgb(196,190,218)' : 'rgb(204,208,234)';
  g.fillRect(cx, cy, SW, SH);
  g.globalCompositeOperation = 'lighter';
  // фонари снова подсвечивают всё рядом с собой (тёплые пятна на предметах и героине)
  for (const l of L.lights || []) if (!l.front && l.x > view.x0 - 200 && l.x < view.x1 + 200) lampGlow(g, l.x, l.y + 30, (l.r || 90) * 1.25, l.c || '255,190,110', (l.a || 0.35) * 0.32);
  // лёгкий контровой свет от неба на героине, чтобы силуэт читался в темноте
  lampGlow(g, B.P.x, B.P.y - 70, 60, '120,140,220', 0.07);
  g.restore();
  // неон спереди
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const l of L.lights || []) if (l.front && l.x > view.x0 - 200 && l.x < view.x1 + 200) lampGlow(g, l.x, l.y, l.r || 90, l.c, (l.a || 0.2));
  g.restore();
  // туман внизу пропастей
  const fogY = (L.fogY || 700);
  const fg = g.createLinearGradient(0, fogY - 200, 0, fogY + 100);
  fg.addColorStop(0, 'rgba(14,12,26,0)'); fg.addColorStop(1, 'rgba(14,12,26,0.95)');
  g.fillStyle = fg; g.fillRect(cx, fogY - 200, SW, 300); g.fillStyle = 'rgba(14,12,26,0.95)'; g.fillRect(cx, fogY + 100, SW, 2000);
  g.restore();
  // дождь
  g.strokeStyle = 'rgba(170,190,230,0.22)'; g.lineWidth = 1; g.beginPath();
  for (const r of B.rain) { g.moveTo(r.x, r.y); g.lineTo(r.x - 3 * r.s, r.y + 12 * r.s); }
  g.stroke();
  // виньетка и цвет
  const vg = g.createRadialGradient(SW / 2, SH / 2, SH * 0.35, SW / 2, SH / 2, SW * 0.62);
  vg.addColorStop(0, 'rgba(8,6,16,0)'); vg.addColorStop(1, 'rgba(8,6,16,0.6)');
  g.fillStyle = vg; g.fillRect(0, 0, SW, SH);
  if (B.redFlash > 0) { g.fillStyle = `rgba(200,20,30,${B.redFlash * 0.6})`; g.fillRect(0, 0, SW, SH); }
  if (B.zapT > 0) { g.fillStyle = `rgba(150,220,255,${B.zapT})`; g.fillRect(0, 0, SW, SH); }
  if (B.white > 0) { g.fillStyle = `rgba(255,255,255,${Math.min(1, B.white)})`; g.fillRect(0, 0, SW, SH); }
  if (B.flash > 0) { g.fillStyle = `rgba(255,255,255,${B.flash * 0.6})`; g.fillRect(0, 0, SW, SH); }
  drawHud(g);
}

function bar(g, x, y, w, h, v, show, col, back = 'rgba(10,8,18,0.8)') {
  g.fillStyle = back; g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(x, y, w * clamp(show, 0, 1), h);
  g.fillStyle = col; g.fillRect(x, y, w * clamp(v, 0, 1), h);
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x, y, w * clamp(v, 0, 1), 2);
}
function drawHud(g) {
  const P = B.P;
  g.textAlign = 'left'; g.font = '700 15px "Pixelify Sans", monospace';
  g.fillStyle = '#000'; g.fillText('АЛЁНА', 17, 25); g.fillStyle = '#ffb27a'; g.fillText('АЛЁНА', 16, 24);
  bar(g, 76, 14, 170, 10, P.hp / 100, P.hpShow / 100, P.hp < 30 ? (Math.floor(B.t * 6) % 2 ? '#ff4a4a' : '#c0282e') : '#e0423e');
  bar(g, 76, 30, 120, 5, P.sp / 100, P.sp / 100, B.spFlash > 0 && Math.floor(B.t * 16) % 2 ? '#fff' : '#f2c14a');
  if (B.combo >= 3) {
    g.textAlign = 'right'; g.font = '700 22px "Pixelify Sans", monospace';
    g.fillStyle = '#000'; g.fillText(`${B.combo} ×`, SW - 15, 33); g.fillStyle = '#ffe08a'; g.fillText(`${B.combo} ×`, SW - 16, 32);
    g.font = '400 12px "Pixelify Sans", monospace'; g.fillStyle = '#e8d8c0'; g.fillText('серия', SW - 16, 46);
  }
  if (B.boss && !B.boss.dead) {
    const e = B.boss, w = 300;
    g.textAlign = 'center'; g.font = '700 14px "Pixelify Sans", monospace';
    g.fillStyle = '#000'; g.fillText(EN[e.type].name, SW / 2 + 1, SH - 33); g.fillStyle = '#e8e0f0'; g.fillText(EN[e.type].name, SW / 2, SH - 34);
    bar(g, SW / 2 - w / 2, SH - 26, w, 8, e.hp / e.max, e.hp / e.max, '#8a6ad8');
  }
  if (B.hint && B.hintT > 0 && !B.defeat) {
    const a = Math.min(1, B.hintT, (5.5 - B.hintT) * 3);
    g.globalAlpha = a; g.font = '400 14px "JetBrains Mono", monospace'; g.textAlign = 'center';
    const w = g.measureText(B.hint).width + 24, y = B.boss ? SH - 70 : SH - 30;
    g.fillStyle = 'rgba(12,10,22,0.78)'; g.fillRect(SW / 2 - w / 2, y - 16, w, 24);
    g.fillStyle = '#f0e6d8'; g.fillText(B.hint, SW / 2, y + 1); g.globalAlpha = 1;
  }
  if (B.banner) {
    const b = B.banner, a = Math.min(1, b.life * 2, (3.2 - b.life) * 4);
    g.globalAlpha = a; g.textAlign = 'center';
    g.fillStyle = 'rgba(10,8,18,0.6)'; g.fillRect(0, 70, SW, 54);
    g.font = '700 24px "Pixelify Sans", monospace'; g.fillStyle = '#ffd7a8'; g.fillText(b.t, SW / 2, 98);
    if (b.sub) { g.font = '400 13px "JetBrains Mono", monospace'; g.fillStyle = '#c8bcd8'; g.fillText(b.sub, SW / 2, 116); }
    g.globalAlpha = 1;
  }
  if (B.lock && !B.boss) {
    const a = 0.4 + 0.3 * Math.sin(B.t * 6);
    g.fillStyle = `rgba(255,60,60,${a})`;
    const lx = B.lock.x1 - B.cam.x, rx = B.lock.x2 - B.cam.x;
    if (lx > -4 && lx < SW) g.fillRect(lx, 0, 3, SH);
    if (rx > 0 && rx < SW + 4) g.fillRect(rx - 3, 0, 3, SH);
  }
  if (B.paused) {
    g.fillStyle = 'rgba(8,6,16,0.75)'; g.fillRect(0, 0, SW, SH);
    g.textAlign = 'center'; g.font = '700 30px "Pixelify Sans", monospace'; g.fillStyle = '#ffd7a8'; g.fillText('Пауза', SW / 2, 120);
    g.font = '400 14px "JetBrains Mono", monospace'; g.fillStyle = '#e0d6e8';
    const L1 = ['Esc — продолжить', 'R — с контрольной точки', '', `${labelOf('left')}/${labelOf('right')} — бег   ${labelOf('jump')} или ↑ — прыжок`, `${labelOf('attack')} — удар (серия ${labelOf('attack')}-${labelOf('attack')}-${labelOf('attack')}: удар, удар, пинок)`, `${labelOf('dodge')} — уклон   ↓ + ${labelOf('jump')} — спрыгнуть с площадки`, 'Прыгни к краю стены — Алёна подтянется'];
    L1.forEach((t, i) => g.fillText(t, SW / 2, 160 + i * 22));
  }
  if (B.defeat) {
    const a = Math.min(1, B.defeat.t * 2);
    g.fillStyle = `rgba(30,4,10,${0.72 * a})`; g.fillRect(0, 0, SW, SH);
    g.globalAlpha = a; g.textAlign = 'center';
    g.font = '700 40px "Pixelify Sans", monospace'; g.fillStyle = '#000'; g.fillText('НОКАУТ', SW / 2 + 2, 152); g.fillStyle = '#ff5a5a'; g.fillText('НОКАУТ', SW / 2, 150);
    g.font = '400 15px "JetBrains Mono", monospace'; g.fillStyle = '#f0d8d8'; g.fillText(B.defeat.line, SW / 2, 186);
    if (B.defeat.t > 0.6) { g.fillStyle = `rgba(255,220,190,${0.6 + 0.4 * Math.sin(B.t * 5 + B.defeat.t * 5)})`; g.fillText(`${labelOf('attack')} / Enter — снова в бой`, SW / 2, 232); }
    g.globalAlpha = 1;
  }
}

// Отладка из консоли: __brawl.B.P, __brawl.tp(x, y)
window.__brawl = { get B() { return B; }, get L() { return L; }, tp(x, y) { if (B) { B.P.x = x; B.P.y = y; B.P.vx = B.P.vy = 0; snapCam(); } } };
