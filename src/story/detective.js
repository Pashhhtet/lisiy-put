// Детектив: «Лисье чутьё» (V) — скрытые следы и «аура» лжи, живые реплики NPC над головами,
// доска расследования в дневнике. Рисуется поверх мира в логических координатах (320×180).
import { T, W, H, esc, clamp } from '../engine/util.js';
import { cameraOffset } from '../core/camera.js';
import { check } from './script.js';

let X = null; // контекст из main.js: { G, P, S(), D, sfx, toast, runScript, give, npcs() }
export const SENSE = { t: 0, max: 7, cd: 0, ring: 0, k: 0 };
const BARKS = [];   // активные пузыри { ent, t, life, max }
let barkGap = 4;

export function initDetective(ctx) { X = ctx; }

// ---------------- лисье чутьё ----------------
const traces = () => (X.G.map?.def.traces || []).filter((tr) => check(tr.if, X.S()));
const auras = () => X.npcs().filter((n) => n.aura && check(n.aura.if, X.S()));
export function senseStart() {
  if (SENSE.cd > 0 || SENSE.t > 0) return false;
  const S = X.S(), P = X.P;
  SENSE.t = SENSE.max; SENSE.ring = 0; X.sfx('sense');
  if (!S.flags.sense_used) { S.flags.sense_used = true; X.G.dirty = true; }
  // героиня коротко «чует», есть ли что-то рядом
  const near = traces().filter((tr) => !S.flags['tr_' + tr.id]).some((tr) => Math.hypot(tr.x * T - P.x, tr.y * T - P.y) < 150);
  const liar = auras().some((n) => Math.hypot(n.x - P.x, n.y - P.y) < 150);
  const lines = near ? ['Чую… здесь кто-то был.', 'Запах железа. Рядом.', 'Что-то не так. Совсем рядом.']
    : liar ? ['От него пахнет страхом.', 'Он что-то скрывает. Чую.']
    : ['Ничего. Только дождь.', 'Пусто. Просто улица.', 'Тихо…'];
  bark(P, lines[Math.floor(Math.random() * lines.length)], 2.4);
  return true;
}
export function updateDetective(dt, free) {
  const S = X.S();
  if (SENSE.t > 0) { SENSE.t -= dt; SENSE.ring += dt; if (SENSE.t <= 0) { SENSE.t = 0; SENSE.cd = 1.2; } }
  else if (SENSE.cd > 0) SENSE.cd -= dt;
  const target = SENSE.t > 0 ? Math.min(1, SENSE.t / 0.6, (SENSE.max - SENSE.t) / 0.35 + 0.15) : 0;
  SENSE.k += (target - SENSE.k) * Math.min(1, dt * 8);
  // пузыри реплик
  for (let i = BARKS.length - 1; i >= 0; i--) { const b = BARKS[i]; b.t += dt; if (b.t > b.life) BARKS.splice(i, 1); }
  for (const n of X.npcs()) if (n.barkCd > 0) n.barkCd -= dt;
  barkGap -= dt;
  if (!free || barkGap > 0 || !S) return;
  const book = X.D.barks?.[S.scene]; if (!book) return;
  const P = X.P;
  let best = null, bd = 1e9;
  for (const n of X.npcs()) {
    if (n.talking || n.barkCd > 0 || !book[n.id] || BARKS.some((b) => b.ent === n)) continue;
    const d = Math.hypot(n.x - P.x, n.y - P.y);
    if (d < 70 && d > 14 && d < bd) { bd = d; best = n; }
  }
  if (!best) return;
  const pool = book[best.id].filter((l) => check(l.if, S));
  if (!pool.length) { best.barkCd = 8; return; }
  const fresh = pool.filter((l) => l.t !== best.lastBark);
  const l = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length || pool.length))];
  best.lastBark = l.t; best.barkCd = 13 + Math.random() * 9; barkGap = 3.2;
  bark(best, l.t);
  if (l.reply) {
    const o = X.npcs().find((k) => k.id === l.reply.id);
    if (o) setTimeout(() => { if (X.G.map?.npcs.includes(o)) { bark(o, l.reply.t); o.barkCd = 12; } }, 1900);
  }
  if (l.set) { S.flags[l.set] = true; X.G.dirty = true; }
}
export function bark(ent, t, life) {
  for (let i = BARKS.length - 1; i >= 0; i--) if (BARKS[i].ent === ent) BARKS.splice(i, 1);
  BARKS.push({ ent, text: t, t: 0, life: life || clamp(2.2 + t.length * 0.05, 2.6, 5.5) });
}
export function clearBarks() { BARKS.length = 0; SENSE.t = 0; SENSE.k = 0; }

// цели взаимодействия: найденные чутьём следы
export function traceTargets() {
  if (SENSE.t <= 0.05) return [];
  const S = X.S();
  return traces().filter((tr) => tr.run && !S.flags['tr_' + tr.id]).map((tr) => ({ tr, x: tr.x * T, y: tr.y * T }));
}
export async function useTrace(tr) {
  const S = X.S();
  S.flags['tr_' + tr.id] = true;
  if (tr.omen) S.vars.omens = (S.vars.omens || 0) + 1;
  X.G.dirty = true; X.sfx('clue');
  await X.runScript(tr.run);
}

// ---------------- рендер ----------------
export function renderDetective(g, cam, t) {
  const { ox, oy } = cameraOffset(cam), k = SENSE.k;
  g.imageSmoothingEnabled = false;
  if (k > 0.01) {
    // мир блекнет и краснеет, по краям пульсирует тьма
    g.save();
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = k * 0.75; g.fillStyle = '#6a4a78'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const vg = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 210);
    vg.addColorStop(0, 'rgba(40,0,10,0)'); vg.addColorStop(1, `rgba(60,0,14,${(0.55 + Math.sin(t * 3) * 0.08) * k})`);
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    // волна от героини
    if (SENSE.ring < 1.2) {
      const r = SENSE.ring * 260, a = (1 - SENSE.ring / 1.2) * 0.6;
      g.strokeStyle = `rgba(255,120,130,${a})`; g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(X.P.x + ox, X.P.y + oy - 8, r, r * 0.6, 0, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
    const S = X.S();
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const tr of traces()) {
      const done = S.flags['tr_' + tr.id];
      drawTrace(g, tr, ox, oy, t, k * (done ? 0.45 : 1));
    }
    for (const n of auras()) {
      const x = n.x + ox, y = n.y + oy - 12, a = k * (0.45 + Math.sin(t * 5 + n.seed * 9) * 0.15);
      const gr = g.createRadialGradient(x, y, 2, x, y, 20);
      gr.addColorStop(0, `rgba(255,40,60,${a})`); gr.addColorStop(1, 'rgba(255,40,60,0)');
      g.fillStyle = gr; g.fillRect(x - 22, y - 26, 44, 44);
    }
    g.restore();
  }
  // пузыри реплик
  g.save();
  g.font = BARK_FONT; // моноширинный читается на мелком кегле
  for (const b of BARKS) drawBark(g, b, ox, oy);
  g.restore();
}
function drawTrace(g, tr, ox, oy, t, a) {
  if (a < 0.01) return;
  const red = (al) => `rgba(255,${50 + Math.sin(t * 4) * 20 | 0},70,${al * a})`;
  const pale = (al) => `rgba(190,170,255,${al * a})`;
  const at = (x, y) => [x * T + ox, y * T + oy];
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  const halo = (x, y, r, c) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const pts = tr.pts || [[tr.x, tr.y]];
  if (tr.kind === 'drops') {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = at(...pts[i]), [bx, by] = at(...pts[i + 1]), n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 7));
      for (let j = 0; j < n; j++) { const f = j / n, x = ax + (bx - ax) * f + Math.sin(j * 7.3) * 1.5, y = ay + (by - ay) * f + Math.cos(j * 5.1); halo(x, y, 4, red(0.35)); dot(x, y, 0.9 + (j % 3) * 0.3, red(0.95)); }
    }
    const [ex, ey] = at(...pts[pts.length - 1]); halo(ex, ey, 9, red(0.4)); dot(ex, ey, 2.2, red(0.9));
  } else if (tr.kind === 'prints') {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = at(...pts[i]), [bx, by] = at(...pts[i + 1]), d = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(d / 6));
      const ang = Math.atan2(by - ay, bx - ax), nx = -Math.sin(ang), ny = Math.cos(ang);
      for (let j = 0; j < n; j++) {
        const f = j / n, s = j % 2 ? 1.6 : -1.6, x = ax + (bx - ax) * f + nx * s, y = ay + (by - ay) * f + ny * s;
        g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = red(0.85); g.fillRect(-2, -0.9, 3, 1.8); g.fillRect(1.6, -0.8, 1, 1.6); g.restore();
      }
    }
    const [ex, ey] = at(...pts[pts.length - 1]); halo(ex, ey, 8, red(0.3));
  } else if (tr.kind === 'sign') {
    const [x, y] = at(tr.x, tr.y); halo(x, y, 12, pale(0.35));
    g.strokeStyle = pale(0.95); g.lineWidth = 0.8; g.beginPath();
    for (let i = 0; i < 40; i++) { const an = i * 0.42 + t * 0.6, r = 0.4 + i * 0.13; const px = x + Math.cos(an) * r, py = y + Math.sin(an) * r * 0.8; i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
  } else if (tr.kind === 'scratch') {
    const [x, y] = at(tr.x, tr.y); halo(x, y, 10, red(0.3)); g.strokeStyle = red(0.95); g.lineWidth = 0.8;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - 4 + i * 3, y - 5); g.lineTo(x - 1 + i * 3, y + 4); g.stroke(); }
  } else if (tr.kind === 'hand') {
    const [x, y] = at(tr.x, tr.y); halo(x, y, 10, red(0.35)); g.fillStyle = red(0.85);
    g.beginPath(); g.ellipse(x, y + 1.5, 2.6, 3, 0, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 4; i++) g.fillRect(x - 2.6 + i * 1.6, y - 4.5 + Math.abs(i - 1.5) * 0.6, 1, 3.5);
    g.fillRect(x + 2.6, y - 0.5, 2, 1);
  } else if (tr.kind === 'writing') {
    const [x, y] = at(tr.x, tr.y); halo(x, y, 14, pale(0.3));
    g.font = '400 5px "Pixelify Sans", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = pale(0.5 + Math.sin(t * 2.3) * 0.25); g.fillText(tr.text || '…', x, y);
  } else { // glint — что-то маленькое и блестящее
    const [x, y] = at(tr.x, tr.y); halo(x, y, 9, red(0.4)); dot(x, y, 1.4, red(1));
    g.fillStyle = red(0.8); g.fillRect(x - 4, y - 0.25, 8, 0.5); g.fillRect(x - 0.25, y - 4, 0.5, 8);
  }
}
function wrap(g, text, max) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const s = cur ? cur + ' ' + w : w; if (g.measureText(s).width > max && cur) { lines.push(cur); cur = w; } else cur = s; }
  if (cur) lines.push(cur);
  return lines;
}
const BARK_FONT = '600 6px "JetBrains Mono", monospace';
function drawBark(g, b, ox, oy) {
  const e = b.ent, inA = Math.min(1, b.t / 0.18), outA = Math.min(1, (b.life - b.t) / 0.35), a = Math.max(0, Math.min(inA, outA));
  if (a <= 0) return;
  // шрифт задаём здесь же, а перенос пересчитываем, если шрифт сменился (например, догрузился после первого кадра)
  g.font = BARK_FONT; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  if (!b.lines || b.font !== g.font) { b.lines = wrap(g, b.text, 110); b.font = g.font; }
  const lines = b.lines, LH = 8, PX = 4, PY = 3;
  // высоту букв меряем по-настоящему: на Mac и Windows «верх» строки у браузера разный, из-за этого текст ехал вверх
  const mt = g.measureText('ЁЙАжру'), asc = Math.ceil(mt.actualBoundingBoxAscent || 5), desc = Math.ceil(mt.actualBoundingBoxDescent || 2);
  const textH = (lines.length - 1) * LH + asc + desc;
  const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + PX * 2, h = textH + PY * 2;
  let x = Math.round(e.x + ox - w / 2), y = Math.round(e.y + oy - 44 - h + (1 - inA) * 3);
  x = clamp(x, 2, W - w - 2);
  // у верхнего края экрана пузырь залезал под цель задания и кнопки: тогда показываем его под персонажем
  if (y < 30) y = Math.round(e.y + oy + 6);
  y = clamp(y, 2, H - h - 4);
  g.globalAlpha = a * 0.94;
  const me = e.isPlayer;
  g.fillStyle = me ? '#2a1c30' : '#fff8ee';
  g.fillRect(x + 1, y, w - 2, h); g.fillRect(x, y + 1, w, h - 2);
  const tx = clamp(Math.round(e.x + ox), x + 4, x + w - 4);
  g.fillRect(tx - 1.5, y + h, 3, 1.5); g.fillRect(tx - 0.5, y + h + 1.5, 1, 1.5);
  g.globalAlpha = a;
  g.fillStyle = me ? '#ffd9a8' : '#2a1a2a';
  lines.forEach((l, i) => g.fillText(l, x + PX, y + PY + asc + i * LH));
  g.globalAlpha = 1;
}

// ---------------- доска расследования ----------------
const has = (S, id) => S.inv.includes(id) || S.clues.includes(id);
export function boardReady() {
  const S = X.S(), B = X.D.board; if (!B || !S) return false;
  return B.cases.some((c) => check(c.if, S) && !has(S, c.out) && c.needs.every((id) => has(S, id)));
}
export function boardHTML() {
  const S = X.S(), B = X.D.board || { cases: [] }, D = X.D;
  const cases = B.cases.filter((c) => check(c.if, S));
  const card = (c) => {
    const solved = has(S, c.out), ready = !solved && c.needs.every((id) => has(S, id));
    const slots = c.needs.map((id) => {
      const ok = has(S, id), it = D.items[id] || {};
      return `<div class="bd-pin ${ok ? 'ok' : ''}">${ok ? `<canvas data-icon="${esc(it.icon || '')}" width="32" height="32"></canvas><span>${esc(it.name || id)}</span>` : '<i>?</i><span>Не хватает улики</span>'}</div>`;
    }).join('<b class="bd-thread"></b>');
    const out = D.items[c.out] || {};
    return `<div data-case="${esc(c.id)}" class="bd-case ${solved ? 'solved' : ready ? 'ready' : ''}"><h4>${esc(c.title)}</h4><p class="bd-q">${esc(c.q)}</p>
      <div class="bd-pins">${slots}</div>
      ${solved ? `<div class="bd-out"><canvas data-icon="${esc(out.icon || '')}" width="32" height="32"></canvas><div><b>${esc(out.name || '')}</b><p>${esc(out.desc || '')}</p></div></div>`
        : ready ? `<button data-a="bd-link" data-id="${esc(c.id)}">Связать улики</button>` : `<p class="bd-miss">Улик: ${c.needs.filter((id) => has(S, id)).length} из ${c.needs.length}</p>`}</div>`;
  };
  const fin = B.final && check(B.final.if, S) ? `<div class="bd-case final"><h4>${esc(B.final.title)}</h4><p class="bd-q">${esc(B.final.q)}</p><p class="bd-miss">${esc(B.final.t)}</p></div>` : '';
  return `<div class="board">${cases.map(card).join('')}${fin}</div>`;
}
export function boardLink(id) {
  const S = X.S(), c = X.D.board.cases.find((k) => k.id === id);
  if (!c || has(S, c.out) || !c.needs.every((k) => has(S, k))) return null;
  X.give(c.out, true); S.flags['solved_' + c.id] = true; S.seen[c.out] = true; X.G.dirty = true;
  X.sfx('clue'); X.toast(`Вывод: ${X.D.items[c.out]?.name || c.out}`);
  return c;
}
