// Объёмные постройки из тайлов: дома (стена/крыша/дверь) рисуются целиком как пиксель-арт ×2,
// мост получает перила и тень на воде, на краях дорог и берегов — травяная кромка.
// Вызывается из world/tilemap.js; ничего не меняет в данных карты.
import { T, mkc } from '../engine/util.js';

const WALL = 32, ROOF_R = 33, ROOF_B = 34, DOOR = 35, BRIDGE = 26, DIRT = 23, WATER1 = 24, WATER2 = 25;
const GRASSY = new Set([20, 21, 22, 29, 30, 31]);
const STONY = new Set([40, 41, 74]);
const HOUSE = new Set([WALL, ROOF_R, ROOF_B]);

const ROOFS = {
  r: ['#3e1618', '#5e2224', '#7e2e2a', '#9a3e32', '#b85440', '#d27458'],
  b: ['#141c30', '#1e2a44', '#2a3a5e', '#3a4e78', '#4e6694', '#7088b4']
};
const SHUTTER = { r: ['#2e4c40', '#4f7a6a', '#6e9a88'], b: ['#6e2c1e', '#a8502e', '#cc7448'] };

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; };
}

/** Рисует дом на холсте ×2. cells: w×h; roofRows; doors — номера столбцов двери; kind 'r'|'b'. */
function paintHouse(w, h, roofRows, doors, kind, seed) {
  const S = 32, PAD = 6, LIFT = 24, B = h * S + LIFT, CW = w * S + PAD * 2, CH = B + 4;   // LIFT: стена выше клеток карты, чтобы дверь была выше героев
  const [cv, g] = mkc(CW, CH);
  const rnd = rng(seed);
  const R = (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(x, y, ww, hh); };
  const roofH = roofRows * S + 4;                 // крыша нависает над стеной
  const wallY = roofRows * S - 2, wallH = B - wallY;
  const X0 = PAD, X1 = PAD + w * S;
  // ---- стена: штукатурка, брус по углам, фундамент ----
  R(X0, wallY, w * S, wallH, '#d6c39c');
  for (let i = 0; i < w * S * wallH / 26; i++) {           // фактура штукатурки
    const x = X0 + Math.floor(rnd() * w * S), y = wallY + Math.floor(rnd() * (wallH - 8));
    R(x, y, 1 + (rnd() < 0.3), 1, rnd() < 0.5 ? '#c4ae86' : '#e4d4b2');
  }
  R(X0, wallY, w * S, 2, '#e8dabc');
  R(X0, wallY, 5, wallH, '#6a4630'); R(X0 + 1, wallY, 1, wallH, '#8e6444');
  R(X1 - 5, wallY, 5, wallH, '#5a3a26'); R(X1 - 4, wallY, 1, wallH, '#7a5234');
  R(X0, B - 10, w * S, 10, '#6c6672');                  // фундамент из камня
  for (let x = X0, k = 0; x < X1; k++) { const bw = 8 + Math.floor(rnd() * 6); R(x, B - 10, bw - 1, 4, k % 2 ? '#8a8492' : '#7c7686'); R(x + 3, B - 5, bw - 1, 4, k % 2 ? '#7c7686' : '#8a8492'); R(x, B - 10, bw - 1, 1, '#a6a0ae'); x += bw; }
  R(X0, B - 1, w * S, 1, '#3e3a44');
  // ---- окна и дверь в нижнем ряду стены ----
  const wy = Math.max(wallY + 12, B - 10 - 74 + 12);
  for (let c = 0; c < w; c++) {
    const cx = X0 + c * S + S / 2;
    if (doors.includes(c)) {
      const dw = 34, dh = 74, dx = cx - dw / 2, dy = B - 10 - dh + 2;
      R(dx - 3, dy - 3, dw + 6, dh + 3, '#3a2418');                     // наличник
      R(dx, dy, dw, dh, '#7a4e2e');
      for (let p = 0; p < dw; p += 6) R(dx + p, dy, 1, dh, '#5e3a22');
      R(dx + 6, dy + 8, dw - 12, 14, '#3a2418'); R(dx + 7, dy + 9, dw - 14, 12, '#e8c070'); R(dx + dw / 2 - 1, dy + 9, 2, 12, '#3a2418');   // окошко в двери
      R(dx + 1, dy, 1, dh, '#9a6a42');
      R(dx + 2, dy + 28, dw - 4, 1, '#5e3a22'); R(dx + 2, dy + dh - 12, dw - 4, 1, '#5e3a22');
      R(dx + dw - 7, dy + dh / 2 + 4, 3, 3, '#f0c860');
      const kc = ROOFS[kind];
      R(dx - 6, dy - 8, dw + 12, 5, kc[2]); R(dx - 6, dy - 8, dw + 12, 1, kc[4]); R(dx - 5, dy - 3, dw + 10, 2, 'rgba(20,10,10,.45)');  // козырёк
      R(dx - 4, B - 4, dw + 8, 4, '#9a94a2'); R(dx - 4, B - 4, dw + 8, 1, '#c2bcc8');   // ступенька
      continue;
    }
    if (doors.some((d) => Math.abs(d - c) === 1)) continue;              // рядом с широкой дверью окна не помещаются
    const ww = 20, wh = 26, y = wy;
    const x = cx - ww / 2 + (c === 0 ? 4 : c === w - 1 ? -4 : 0);          // у углов окно чуть внутрь, мимо бруса
    const sh = SHUTTER[kind];
    R(x - 5, y - 1, 4, wh + 2, sh[1]); R(x - 5, y - 1, 1, wh + 2, sh[2]); R(x - 2, y - 1, 1, wh + 2, sh[0]);
    R(x + ww + 1, y - 1, 4, wh + 2, sh[1]); R(x + ww + 1, y - 1, 1, wh + 2, sh[2]); R(x + ww + 4, y - 1, 1, wh + 2, sh[0]);
    for (let k = 2; k < wh; k += 4) { R(x - 4, y + k, 2, 1, sh[0]); R(x + ww + 2, y + k, 2, 1, sh[0]); }
    R(x - 1, y - 2, ww + 2, wh + 3, '#3a2418');                          // рама
    R(x, y, ww, wh, '#4f7d9c');
    R(x, y, ww, 2, '#2e4e66');                                            // тень от рамы сверху
    for (let k = 0; k < 8; k++) R(x + 2 + k, y + wh - 3 - k, 2, 1, '#a8d4e8');   // блик
    R(x + ww / 2 - 1, y, 2, wh, '#3a2418'); R(x, y + wh / 2 - 1, ww, 2, '#3a2418');
    R(x - 3, y + wh + 1, ww + 6, 3, '#b48a5a'); R(x - 3, y + wh + 1, ww + 6, 1, '#d4aa78'); // подоконник
    if (rnd() < 0.55) {                                                   // ящик с эустомами
      R(x - 1, y + wh + 4, ww + 2, 5, '#6a4630'); R(x - 1, y + wh + 4, ww + 2, 1, '#8e6444');
      for (let k = 0; k < 6; k++) { const fx = x + 1 + k * 3; R(fx, y + wh + 1, 2, 3, '#4d7d3f'); R(fx, y + wh, 2, 2, ['#f4f0ff', '#b69ae8', '#ee9cc0'][k % 3]); }
    }
  }
  // тень под карнизом
  R(X0, wallY, w * S, 6, 'rgba(30,14,10,.38)'); R(X0, wallY + 6, w * S, 3, 'rgba(30,14,10,.18)');
  // ---- крыша ----
  const c = ROOFS[kind], rx0 = X0 - PAD + 1, rw = w * S + PAD * 2 - 2;
  R(rx0, 0, rw, roofH, c[2]);
  for (let y = 6, row = 0; y < roofH - 6; y += 6, row++) {
    const off = (row % 2) * 5, light = 1 - y / roofH;
    for (let x = rx0 + 2 - off; x < rx0 + rw - 2; x += 10) {
      const v = rnd(), base = light > 0.66 ? c[4] : light > 0.33 ? c[3] : c[2];
      const col = v < 0.15 ? c[Math.max(1, c.indexOf(base) - 1)] : v > 0.9 ? c[Math.min(5, c.indexOf(base) + 1)] : base;
      R(Math.max(rx0 + 2, x), y, 9, 5, col);
      R(Math.max(rx0 + 2, x), y, 9, 1, c[Math.min(5, c.indexOf(base) + 1)]);
      R(Math.max(rx0 + 2, x), y + 5, 10, 1, c[1]);
      R(x + 9, y, 1, 5, c[1]);
    }
  }
  R(rx0, 0, rw, 6, c[1]); R(rx0 + 2, 1, rw - 4, 2, c[5]); R(rx0 + 2, 3, rw - 4, 2, c[3]);   // конёк
  R(rx0, roofH - 6, rw, 3, c[1]); R(rx0, roofH - 3, rw, 3, '#4a2e1c'); R(rx0, roofH - 3, rw, 1, '#7a5234'); // карниз
  R(rx0, 0, 3, roofH, c[1]); R(rx0 + 3, 6, 1, roofH - 12, c[4]);                             // торцы
  R(rx0 + rw - 3, 0, 3, roofH, c[0]); R(rx0 + rw - 4, 6, 1, roofH - 12, c[2]);
  if (w >= 4) {                                                           // труба
    const tx = X0 + Math.floor(w * S * 0.7), ty = 2;
    R(tx, ty, 12, 18, '#7a3c30');
    for (let y = ty + 2; y < ty + 18; y += 4) for (let x = tx + ((y / 4) % 2 ? 0 : 3); x < tx + 12; x += 6) R(x, y, 5, 3, '#94503e');
    R(tx - 2, ty - 1, 16, 4, '#3a2622'); R(tx - 2, ty - 1, 16, 1, '#5a4038'); R(tx + 10, ty + 3, 2, 15, '#5a2a22');
  }
  // ---- общий тёмный контур ----
  const id = g.getImageData(0, 0, CW, CH), d = id.data, a = (x, y) => x >= 0 && y >= 0 && x < CW && y < CH && d[(y * CW + x) * 4 + 3] > 0;
  const edge = [];
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (!a(x, y) && (a(x + 1, y) || a(x - 1, y) || a(x, y + 1) || a(x, y - 1))) edge.push((y * CW + x) * 4);
  for (const i of edge) { d[i] = 26; d[i + 1] = 18; d[i + 2] = 22; d[i + 3] = 255; }
  g.putImageData(id, 0, 0);
  return { cv, pad: PAD / 2, lift: LIFT / 2 };
}

/** Один раз на карту: дома, мосты, края травы. tileId(gid) → id тайла stub_16 или -1. */
export function buildStructures(m, tileId) {
  const W = m.w, H = m.h, N = W * H;
  const at = (grids, i) => { for (const gr of grids) { const id = tileId(gr[i]); if (id >= 0) return id; } return -1; };
  const wallId = new Int16Array(N), groundId = new Int16Array(N), decorId = new Int16Array(N);
  for (let i = 0; i < N; i++) { wallId[i] = at(m.layers.walls, i); groundId[i] = at(m.layers.ground, i); decorId[i] = at(m.layers.decor, i); }
  const res = { houses: [], wallSkip: new Set(), decorSkip: new Set(), rails: [], fringes: [] };
  const seen = new Uint8Array(N);
  const canDoc = typeof document !== 'undefined';
  for (let i = 0; i < N; i++) {
    if (seen[i] || !HOUSE.has(wallId[i])) continue;
    const st = [i], cells = []; seen[i] = 1;
    while (st.length) {
      const k = st.pop(); cells.push(k);
      const x = k % W, y = (k / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, n = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[n] || !HOUSE.has(wallId[n])) continue;
        seen[n] = 1; st.push(n);
      }
    }
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (const k of cells) { const x = k % W, y = (k / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w < 2 || h < 2) continue;
    let roofRows = 0, kind = 'r';
    for (let y = y0; y <= y1; y++) {
      const ids = []; for (let x = x0; x <= x1; x++) ids.push(wallId[y * W + x]);
      if (ids.some((v) => v === ROOF_R || v === ROOF_B)) { roofRows++; if (ids.includes(ROOF_B)) kind = 'b'; } else break;
    }
    if (!roofRows || roofRows >= h) continue;
    const doors = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * W + x;
      if (decorId[k] === DOOR) { res.decorSkip.add(k); if (!doors.includes(x - x0)) doors.push(x - x0); }
      if (y === y1 && wallId[k] < 0 && !doors.includes(x - x0)) doors.push(x - x0);
      if (wallId[k] >= 0) res.wallSkip.add(k);
    }
    const house = { x: x0 * T, y: y0 * T, w, h, roofRows, doors, kind, img: null };
    if (canDoc) { const p = paintHouse(w, h, roofRows, doors, kind, x0 * 131 + y0 * 977); house.img = p.cv; house.pad = p.pad; house.lift = p.lift; }
    res.houses.push(house);
  }
  // мосты: перила по верхнему и нижнему краю каждой полосы моста
  const seenB = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (seenB[i] || groundId[i] !== BRIDGE) continue;
    let x0 = i % W, y0 = (i / W) | 0, x1 = x0, y1 = y0;
    while (x1 + 1 < W && groundId[y0 * W + x1 + 1] === BRIDGE) x1++;
    while (y1 + 1 < H && groundId[(y1 + 1) * W + x0] === BRIDGE) y1++;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) seenB[y * W + x] = 1;
    const horiz = (x1 - x0) >= (y1 - y0);
    res.rails.push({ x0: x0 * T, y0: y0 * T, x1: (x1 + 1) * T, y1: (y1 + 1) * T, horiz });
  }
  // травяная кромка над дорогой и водой
  for (let i = 0; i < N; i++) {
    const g = groundId[i];
    if (g !== DIRT && g !== WATER1 && g !== WATER2) continue;
    const x = i % W, y = (i / W) | 0, base = g === DIRT ? 162 : 166;
    [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy], k) => {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;
      const n = ny * W + nx;
      if (GRASSY.has(groundId[n]) && !HOUSE.has(wallId[n])) res.fringes.push({ x: x * T, y: y * T, id: base + k });
      else if (g !== DIRT && STONY.has(groundId[n])) res.fringes.push({ x: x * T, y: y * T, id: 170 + k });
    });
  }
  return res;
}

const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

/** Тени домов на земле (до стен). Свет сверху-слева → тень вправо-вниз. */
export function drawHouseShadows(g, st, ox, oy) {
  for (const h of st.houses) {
    const X = h.x + ox, Y = h.y + oy, w = h.w * T, hh = h.h * T;
    R(g, X + w, Y + 6, 6, hh - 3, 'rgba(10,16,8,.26)');
    R(g, X + 3, Y + hh, w + 3, 3, 'rgba(10,16,8,.26)');
    R(g, X + w + 6, Y + 10, 2, hh - 7, 'rgba(10,16,8,.12)');
  }
}

export function drawHouses(g, st, ox, oy) {
  for (const h of st.houses) {
    if (!h.img) continue;
    g.drawImage(h.img, h.x + ox - h.pad, h.y + oy - (h.lift || 0), h.img.width / 2, h.img.height / 2);
  }
}

/** Верх крыши, поднятый над клетками дома (lift): рисуется поверх актёров, чтобы герой за домом уходил за крышу, а не стоял на ней. */
export function drawHouseTops(g, st, ox, oy) {
  for (const h of st.houses) {
    if (!h.img || !h.lift) continue;
    g.drawImage(h.img, 0, 0, h.img.width, h.lift * 2, h.x + ox - h.pad, h.y + oy - h.lift, h.img.width / 2, h.lift);
  }
}

/** Перила моста: доски на столбиках + тень на воде. */
export function drawRails(g, st, ox, oy) {
  for (const r of st.rails) {
    if (r.horiz) {
      const X0 = r.x0 + ox, X1 = r.x1 + ox, w = X1 - X0;
      R(g, X0, r.y1 + oy, w, 3, 'rgba(8,16,24,.38)');                       // тень на воде
      for (const [yb, top] of [[r.y0 + oy + 1, true], [r.y1 + oy, false]]) {
        for (let x = X0; x <= X1 - 2; x += 8) { R(g, x, yb - 6, 2, 6, '#2a1a14'); R(g, x, yb - 6, 1, 5, '#9a6c44'); }
        R(g, X0 - 1, yb - 7, w + 2, 3, '#2a1a14'); R(g, X0, yb - 6, w, 1, '#b9875a'); R(g, X0, yb - 5, w, 1, '#7a5234');
        if (!top) R(g, X0, yb - 1, w, 1, 'rgba(20,10,6,.5)');
      }
    } else {
      const Y0 = r.y0 + oy, Y1 = r.y1 + oy, h = Y1 - Y0;
      for (const xb of [r.x0 + ox, r.x1 + ox - 2]) {
        R(g, xb, Y0 - 4, 2, h + 4, '#2a1a14'); R(g, xb, Y0 - 4, 1, h + 4, '#b9875a');
        for (let y = Y0; y < Y1; y += 8) R(g, xb - 1, y, 4, 3, '#5a3a26');
      }
    }
  }
}

export function drawFringes(g, st, ox, oy, drawId, x0, x1, y0, y1) {
  for (const f of st.fringes) {
    const tx = f.x / T, ty = f.y / T;
    if (tx < x0 || tx >= x1 || ty < y0 || ty >= y1) continue;
    drawId(f.id, f.x + ox, f.y + oy);
  }
}
