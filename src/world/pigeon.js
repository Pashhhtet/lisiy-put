// Голубь на улице Неограда: клюёт, переступает; когда Алёна подходит — она кричит «Голубь!» (один раз за игру),
// а голубь вспархивает и улетает. Рисуется пикселями по полупиксельной сетке (буфер 640×360), как персонажи 48×64.
import { T } from '../engine/util.js';
import { G, P, S } from '../core/state.js';
import { bark } from '../story/detective.js';
import { emote } from '../story/runtime.js';
import { sfx } from '../engine/audio.js';

// Голубь вправо, 16×14 клеток по 0.5 px. o — контур, g/l/d — серое тело, n/p — переливы шеи, e — глаз, b — клюв, t — хвост, f — лапки
const BODY = [
  '................',
  '................',
  '................',
  '................',
  '..ooooooo.......',
  '.oggggggpoo.....',
  'otdddgggggpo....',
  'ottddddggggo....',
  '.ootddddgglo....',
  '...oooddgllo....',
  '......ooooo.....',
  '.......f.f......',
  '......ff.ff.....',
  '................',
];
const HEAD = [   // голова с шеей; ставится над грудью
  '..ooo...',
  '.olllo..',
  '.olleob.',
  'onnlo...',
  'opno....',
];
const WING_UP = [
  '..oo........',
  '.oldo.......',
  '.olddo......',
  '.oldddoo....',
  '..oddddo....',
];
const WING_DOWN = [
  '..oodddo....',
  '.oldddo.....',
  '.olddo......',
  '..ooo.......',
];
const COL = { o: '#262230', g: '#8d93a8', l: '#c3c7d6', d: '#5d6379', n: '#4f8f78', p: '#7c5a96', e: '#f08a24', b: '#3a3640', t: '#3c4052', f: '#d77484' };

function blit(g, pat, x0, y0, flip, skip) {
  for (let r = 0; r < pat.length; r++) {
    const row = pat[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.' || (skip && skip.includes(ch))) continue;
      const cx = flip ? row.length - 1 - c : c;
      g.fillStyle = COL[ch];
      g.fillRect(x0 + cx * 0.5, y0 + r * 0.5, 0.5, 0.5);
    }
  }
}

function drawPigeon(g, X, Y) {
  const b = this;
  const flip = b.face < 0;              // рисунок смотрит вправо, влево — зеркально
  const x = X - 4, y = Y - 6.5 - b.z;     // низ лапок — на земле (Y); в полёте поднимается на z
  const W = 16;                         // ширина тела в клетках по 0.5 px
  const put = (pat, col, row, skip) => blit(g, pat, x + (flip ? W - col - pat[0].length : col) * 0.5, y + row * 0.5, flip, skip);
  const fly = b.state === 'fly';
  put(BODY, 0, 0, fly ? 'f' : '');
  const peck = b.state === 'peck' && b.peckDown;
  const startle = b.state === 'alarm';
  put(HEAD, 9 + (peck ? 2 : 0), (peck ? 5 : 0) + (startle ? -1 : 0));
  if (fly) {
    const up = Math.floor(b.t * 14) % 2 === 0;
    if (up) put(WING_UP, 1, 0); else put(WING_DOWN, 1, 6);
  }
}

let mapRef = null, birds = [];
const SPOTS = [[15, 11], [17, 11], [13, 11], [19, 11], [21, 11], [16, 10]];  // тротуар по дороге от остановки к «Неону»

function spawn(blockedAt) {
  for (const [tx, ty] of SPOTS) {
    const x = tx * T + 8, y = ty * T + 12;
    if (blockedAt(x, y)) continue;
    if ((G.map.npcs || []).some((n) => Math.hypot(n.x - x, n.y - y) < 28)) continue;
    return [{ id: 'pigeon', x, y, z: 0, face: -1, state: 'idle', t: 0, wait: 1, peckDown: false, gone: false, draw: drawPigeon, small: true }];
  }
  return [];
}

/** Обновление голубей; вызывается из play/movement.js каждый кадр. */
export function updatePigeons(dt, free, blockedAt) {
  if (G.map !== mapRef) { mapRef = G.map; birds = S && S.scene === 'city' ? spawn(blockedAt) : []; }
  for (const b of birds) {
    b.t += dt;
    const d = Math.hypot(P.x - b.x, P.y - b.y);
    if (b.state === 'idle' || b.state === 'peck' || b.state === 'hop') {
      // заметила голубя
      if (free && d < 46 && !S.flags.pigeon_shout) {
        S.flags.pigeon_shout = true; G.dirty = true;
        P.dir = b.x > P.x ? 'right' : 'left'; P.dir8 = null;
        emote(P, '!', 1.2);
        bark(P, 'Голубь!', 2.4);
        b.state = 'alarm'; b.t = 0; b.face = b.x > P.x ? 1 : -1;
        continue;
      }
      if (d < 26) { b.state = 'alarm'; b.t = 0.36; b.face = b.x > P.x ? 1 : -1; continue; }
      b.wait -= dt;
      if (b.state === 'peck') b.peckDown = Math.floor(b.t * 6) % 2 === 0;
      if (b.state === 'hop') { b.x += b.face * 10 * dt; b.z = Math.abs(Math.sin(b.t * Math.PI * 3)) * 1.5; }
      if (b.wait <= 0) {
        const r = Math.random();
        b.z = 0; b.peckDown = false; b.t = 0;
        if (r < 0.45) { b.state = 'peck'; b.wait = 0.6 + Math.random() * 0.8; }
        else if (r < 0.7) { b.state = 'hop'; b.wait = 0.33; if (Math.random() < 0.5) b.face = -b.face; }
        else { b.state = 'idle'; b.wait = 0.8 + Math.random() * 1.4; }
      }
    } else if (b.state === 'alarm') {
      // секунда испуга, потом взлёт
      if (b.t > 0.9) { b.state = 'fly'; b.t = 0; sfx('blip', 1400); }
    } else if (b.state === 'fly') {
      b.x += b.face * 70 * dt;
      b.y -= 6 * dt;
      b.z += (28 + b.t * 30) * dt;
      if (b.t > 3) b.gone = true;
    }
  }
  birds = birds.filter((b) => !b.gone);
}

/** Голуби для отрисовки вместе с персонажами (Y-сортировка). */
export const pigeons = () => birds;
