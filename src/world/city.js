// Городские постройки из тайлов (bldg_brick / bldg_dark / club_wall_fr): крыши с парапетом, фасады с кладкой,
// карнизами и цоколем, окна с занавесками и тёплым светом, двери с козырьком, тени на тротуаре.
// Машины и фонари — отдельные объекты с сортировкой по глубине. Рисуется один раз на карту в холст ×2.
import { T, mkc } from '../engine/util.js';

const BRICK = 44, DARK = 45, WIN = 46, NEON = 47, LAMP = 48, CAR_R = 49, CAR_D = 50, CLUB = 55, DOOR = 35, CHAPEL = 76;
const BLD = new Set([BRICK, DARK, CLUB]);
const DOORSTEP = 4, HOUSE_IDS = new Set([32, 33, 34]), METRO = 83, STAFF_DOOR = 59;
const S = 32; // пикселей холста на клетку

const MAT = {
  [BRICK]: { base: '#6e3a30', lite: '#8a4a3a', dark: '#4e2620', mortar: '#3a1e1a', cap: '#5a5462' },
  [DARK]:  { base: '#3a3a4c', lite: '#4c4c62', dark: '#2a2a38', mortar: '#22222e', cap: '#55556a' },
  [CLUB]:  { base: '#2e2046', lite: '#3e2c5c', dark: '#1e1430', mortar: '#160e24', cap: '#4a3a66' }
};
const hash = (x, y, k = 0) => ((Math.imul(x + 7 + k * 13, 73856093) ^ Math.imul(y + 3, 19349663)) >>> 0) % 1000 / 1000;

function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }

function paintBrick(g, X, Y, m, x, y, rows = S) {
  px(g, X, Y, S, rows, m.mortar);
  for (let r = 0; r < rows; r += 5) {
    const off = ((r / 5) + y * 7) % 2 ? 4 : 0;
    for (let c = -off; c < S; c += 9) {
      const v = hash(x * 4 + c, y * 8 + r);
      const col = v < 0.18 ? m.dark : v > 0.86 ? m.lite : m.base;
      const bx = Math.max(0, c), bw = Math.min(S, c + 8) - bx;
      if (bw > 0) { px(g, X + bx, Y + r, bw, Math.min(4, rows - r), col); px(g, X + bx, Y + r, bw, 1, v > 0.5 ? m.lite : col); }
    }
  }
}

function paintWindow(g, X, Y, x, y, lit) {
  const wx = X + 5, wy = Y + 3, ww = 22, wh = 24;
  px(g, wx - 2, wy - 2, ww + 4, wh + 5, '#1a1420');                      // проём
  const glass = lit === 'warm' ? ['#ffcf7a', '#f0a050', '#c87838'] : lit === 'cold' ? ['#a8d0f0', '#6a98c8', '#4a6a98'] : ['#2a3044', '#1e2232', '#161a26'];
  px(g, wx, wy, ww, wh, glass[1]);
  px(g, wx, wy, ww, 6, glass[0]);
  px(g, wx, wy + wh - 4, ww, 4, glass[2]);
  if (lit) {                                                            // занавески
    const cc = hash(x, y, 5) < 0.5 ? '#c05a50' : '#6a8a6e';
    px(g, wx, wy, 4, wh, cc); px(g, wx + ww - 4, wy, 4, wh, cc);
    px(g, wx + 4, wy, 1, wh, 'rgba(0,0,0,.25)'); px(g, wx + ww - 5, wy, 1, wh, 'rgba(0,0,0,.25)');
    if (hash(x, y, 9) < 0.3) px(g, wx + 7, wy + wh - 9, 4, 9, 'rgba(30,20,30,.55)');   // силуэт на подоконнике (цветок/кот)
  } else {
    for (let k = 0; k < 5; k++) px(g, wx + 2 + k, wy + wh - 4 - k, 2, 1, '#4a5a7a');
  }
  px(g, wx + ww / 2 - 1, wy, 2, wh, '#1a1420'); px(g, wx, wy + 9, ww, 2, '#1a1420');
  px(g, wx - 3, wy + wh + 1, ww + 6, 3, '#8a8496'); px(g, wx - 3, wy + wh + 1, ww + 6, 1, '#b0aabb');  // подоконник
}

function paintDoor(g, X, Y, kind) {
  // дверь выше героев: 17×37 мира, низ на тротуаре, верх заходит в клетку над дверью
  const dw = 34, dh = 74, dx = X + (S - dw) / 2, dy = Y + S - dh;
  const club = kind === CLUB;
  px(g, dx - 3, dy - 3, dw + 6, dh + 3, '#18121c');                                          // проём
  px(g, dx, dy, dw, dh, club ? '#3a1e40' : '#4a3226');
  px(g, dx + 1, dy, 1, dh, club ? '#5a2e62' : '#6a4a36');
  px(g, dx + 4, dy + 5, dw - 8, 22, club ? '#ff4fa8' : '#e0b070');                          // освещённое окошко
  px(g, dx + 4, dy + 5, dw - 8, 3, club ? '#ffa0d0' : '#f4d090');
  px(g, dx + dw / 2 - 1, dy + 5, 2, 22, '#18121c'); px(g, dx + 4, dy + 15, dw - 8, 2, '#18121c');
  px(g, dx + 4, dy + 33, dw - 8, 1, '#18121c'); px(g, dx + 4, dy + dh - 10, dw - 8, 1, '#18121c');   // филёнки
  px(g, dx + dw - 7, dy + 42, 3, 4, '#f0c860');                                              // ручка
  px(g, dx - 7, dy - 9, dw + 14, 6, '#2a2430'); px(g, dx - 7, dy - 9, dw + 14, 1, '#6a6478');   // козырёк
  px(g, dx - 6, dy - 3, dw + 12, 2, 'rgba(0,0,0,.4)');
  px(g, dx - 4, Y + S - 3, dw + 8, 3, '#7a7488'); px(g, dx - 4, Y + S - 3, dw + 8, 1, '#a6a0b4');   // ступенька
}

/** Один раз на карту. Возвращает слой зданий и объекты для сортировки по глубине. */
export function buildCity(m, tileId) {
  const W = m.w, H = m.h, N = W * H;
  const top = (grids, i) => { for (const gr of grids) { const id = tileId(gr[i]); if (id >= 0) return id; } return -1; };
  const wall = new Int16Array(N), dec = new Int16Array(N), gnd = new Int16Array(N);
  let any = false;
  for (let i = 0; i < N; i++) { wall[i] = top(m.layers.walls, i); dec[i] = top(m.layers.decor, i); gnd[i] = top(m.layers.ground, i); if (BLD.has(wall[i])) any = true; }
  // уличные двери: клетка-порог (тайл 4) прямо под стеной здания (не деревенского дома — у него своя дверь)
  const streetDoors = [];
  for (let i = W; i < N; i++) if (gnd[i] === DOORSTEP && wall[i - W] >= 0 && !HOUSE_IDS.has(wall[i - W])) streetDoors.push(i);
  const res = { cv: null, wallSkip: new Set(), decorSkip: new Set(), objs: [], lights: [], shadows: [] };
  if (!any && !streetDoors.length && !dec.some((d) => d === LAMP || d === CAR_D || d === CAR_R || d === METRO) && !wall.some((w) => w === STAFF_DOOR)) return res;
  const isB = (x, y) => x >= 0 && y >= 0 && x < W && y < H && BLD.has(wall[y * W + x]);
  // какие клетки — крыша: сверху вниз по столбцу, пока в ряду этой постройки нет окон/неона/дверей
  const rowHasOpen = (x, y) => {
    let a = x, b = x;
    while (isB(a - 1, y)) a--; while (isB(b + 1, y)) b++;
    for (let k = a; k <= b; k++) { const d = dec[y * W + k]; if (d === WIN || d === NEON || d === DOOR) return true; }
    return false;
  };
  const roof = new Uint8Array(N);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      if (!isB(x, y) || isB(x, y - 1)) continue;
      let yy = y;
      while (isB(x, yy) && !rowHasOpen(x, yy) && isB(x, yy + 1)) { roof[yy * W + x] = 1; yy++; }
    }
  }
  if (typeof document === 'undefined') return res;
  const [cv, g] = mkc(W * S, H * S);
  res.cv = cv;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!isB(x, y)) continue;
    res.wallSkip.add(i);
    const X = x * S, Y = y * S, mt = MAT[wall[i]] || MAT[DARK];
    if (roof[i]) {
      // плоская крыша: рубероид, парапет по краю, вентиляция и кондиционеры
      px(g, X, Y, S, S, '#26242e');
      for (let k = 0; k < 14; k++) px(g, X + Math.floor(hash(x, y, k) * 30), Y + Math.floor(hash(y, x, k) * 30), 2, 1, hash(x, k) < 0.5 ? '#2e2c38' : '#201e28');
      const up = !isB(x, y - 1), dn = !roof[(y + 1) * W + x] || y + 1 >= H, lf = !isB(x - 1, y), rt = !isB(x + 1, y);
      if (up) { px(g, X, Y, S, 4, mt.cap); px(g, X, Y, S, 1, '#7a7488'); }
      if (lf) { px(g, X, Y, 4, S, mt.cap); px(g, X, Y, 1, S, '#7a7488'); }
      if (rt) { px(g, X + S - 4, Y, 4, S, '#3e3a4a'); }
      if (dn) { px(g, X, Y + S - 7, S, 4, mt.cap); px(g, X, Y + S - 7, S, 1, '#8a8498'); px(g, X, Y + S - 3, S, 3, '#14121a'); }
      const r = hash(x, y, 3);
      if (r < 0.12) { px(g, X + 9, Y + 8, 14, 11, '#6a6a78'); px(g, X + 9, Y + 8, 14, 2, '#8e8e9a'); px(g, X + 12, Y + 11, 8, 6, '#3a3a46'); px(g, X + 9, Y + 19, 14, 2, '#18161e'); }      // кондиционер
      else if (r < 0.2) { px(g, X + 12, Y + 6, 7, 12, '#4a4856'); px(g, X + 11, Y + 5, 9, 3, '#6a6878'); px(g, X + 12, Y + 18, 7, 2, '#14121a'); }                                         // вытяжка
      else if (r < 0.26) { px(g, X + 7, Y + 9, 18, 12, '#3a4a5e'); px(g, X + 8, Y + 10, 16, 4, '#5a7290'); px(g, X + 7, Y + 21, 18, 2, '#14121a'); }                                      // световой люк
    } else {
      const d = dec[i], club = wall[i] === CLUB;
      if (club) {
        px(g, X, Y, S, S, mt.base);
        for (let k = 0; k < S; k += 8) for (let j = 0; j < S; j += 8) px(g, X + k + ((j / 8) % 2) * 4, Y + j, 1, 1, '#5a3a86');
        px(g, X, Y, S, 1, mt.lite);
      } else paintBrick(g, X, Y, mt, x, y);
      if (roof[(y - 1) * W + x] && y > 0) { px(g, X, Y, S, 5, 'rgba(10,6,14,.55)'); px(g, X, Y + 5, S, 3, 'rgba(10,6,14,.25)'); }  // тень под карнизом
      if (!isB(x, y - 1)) { px(g, X, Y, S, 3, mt.cap); }
      if (!isB(x, y + 1)) { px(g, X, Y + S - 8, S, 8, '#4a4652'); px(g, X, Y + S - 8, S, 1, '#6a6474'); for (let k = (y % 2) * 5; k < S; k += 10) px(g, X + k, Y + S - 7, 1, 7, '#34303c'); }  // цоколь
      if (!isB(x - 1, y)) { px(g, X, Y, 3, S, mt.lite); px(g, X + 3, Y, 1, S, mt.dark); }                     // угол-пилястра
      if (!isB(x + 1, y)) { px(g, X + S - 3, Y, 3, S, mt.dark); }
      if ((y + 1) % 2 === 0 && isB(x, y + 1) && !roof[i] && hash(y, 1) >= 0) { px(g, X, Y + S - 2, S, 2, mt.dark); px(g, X, Y + S - 3, S, 1, mt.lite); } // междуэтажный карниз
      if (hash(x, 0, 7) < 0.08 && isB(x, y + 1) && !isB(x + 1, y)) { px(g, X + S - 8, Y, 3, S, '#5a5868'); px(g, X + S - 8, Y, 1, S, '#7a788a'); }  // водосток
      if (d === WIN && y + 1 < H && dec[i + W] === DOOR) { res.decorSkip.add(i); }
      else if (d === WIN) {
        res.decorSkip.add(i);
        const v = hash(x, y, 2), lit = v < 0.58 ? 'warm' : v < 0.72 ? 'cold' : null;
        paintWindow(g, X, Y, x, y, lit);
        if (lit) res.lights.push({ x: x * T + 8, y: y * T + 10, r: 16, c: lit === 'warm' ? [255, 196, 120] : [150, 190, 255], a: 0.32 });
      } else if (d === DOOR) {
        res.decorSkip.add(i); paintDoor(g, X, Y, wall[i]);
        res.lights.push({ x: x * T + 8, y: y * T - 6, r: 22, c: [255, 200, 130], a: 0.35 });
      }
    }
    // тень на землю справа и снизу
    if (!isB(x + 1, y) && x + 1 < W) res.shadows.push({ x: (x + 1) * T, y: y * T + (isB(x, y - 1) ? 0 : 4), w: 5, h: T });
    if (!isB(x, y + 1) && y + 1 < H) res.shadows.push({ x: x * T + 2, y: (y + 1) * T, w: T, h: 3 });
  }
  // машины (пары клеток) и фонари
  const seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const d = dec[i]; if (seen[i]) continue;
    const x = i % W, y = (i / W) | 0;
    if (d === CAR_D || d === CAR_R) {
      const horiz = x + 1 < W && dec[i + 1] === d;
      const vert = !horiz && y + 1 < H && dec[i + W] === d;
      seen[i] = 1; res.decorSkip.add(i);
      if (horiz) { seen[i + 1] = 1; res.decorSkip.add(i + 1); }
      if (vert) { seen[i + W] = 1; res.decorSkip.add(i + W); }
      const col = d === CAR_R ? ['#5e1a1e', '#9a2a2e', '#c8484a'] : hash(x, y) < 0.5 ? ['#1e2a3a', '#2e4a66', '#4a6e94'] : ['#2a2a30', '#4a4a54', '#6e6e7a'];
      const img = vert ? carV(col) : carH(col, hash(x, y, 4) < 0.5);
      const cw = img.width / 2, chh = img.height / 2;
      res.objs.push({ img, x: x * T + (vert ? 8 : 16), y: (y + (vert ? 2 : 1)) * T - 1, ax: cw / 2, ay: chh - 1 });
    } else if (d === LAMP) {
      res.decorSkip.add(i);
      res.objs.push({ img: lampImg(), x: x * T + 8, y: (y + 1) * T - 3, ax: 5, ay: 41 });
    }
  }
  // вагон метро: прямоугольник клеток METRO рисуется одним вагоном выше человека
  const seenM = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (seenM[i] || dec[i] !== METRO) continue;
    const x0 = i % W, y0 = (i / W) | 0; let x1 = x0, y1 = y0;
    while (x1 + 1 < W && dec[y0 * W + x1 + 1] === METRO) x1++;
    while (y1 + 1 < H && dec[(y1 + 1) * W + x0] === METRO) y1++;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { seenM[y * W + x] = 1; res.decorSkip.add(y * W + x); }
    const img = metroImg(x1 - x0 + 1, y1 - y0 + 1);
    res.objs.push({ img, x: x0 * T, y: (y1 + 1) * T - 1, ax: 0, ay: img.height / 2 - 1 });
  }
  // служебные двери внутри помещений: во весь рост
  for (let i = 0; i < N; i++) {
    if (wall[i] !== STAFF_DOOR) continue;
    res.wallSkip.add(i);
    const x = i % W, y = (i / W) | 0, img = staffDoorImg();
    res.objs.push({ img, x: x * T + 8, y: (y + 1) * T - 1, ax: img.width / 4, ay: img.height / 2 - 1 });
  }
  for (const i of streetDoors) {
    const x = i % W, y = (i / W) | 0, kind = wall[i - W];
    const img = doorImg(kind);
    res.objs.push({ img, x: x * T + 8, y: y * T + 3, ax: img.width / 4, ay: img.height / 2 - 14 });   // низ картинки = низ клетки-порога
    res.lights.push({ x: x * T + 8, y: y * T - 20, r: 24, c: kind === CLUB ? [255, 120, 200] : [255, 200, 130], a: 0.3 });
  }
  return res;
}

const DOOR_IMG = {};
/** Входная дверь выше героев (холст ×2: 44×86 → 22×43 мира). */
function doorImg(kind) {
  if (DOOR_IMG[kind]) return DOOR_IMG[kind];
  const club = kind === CLUB, chapel = kind === CHAPEL;
  const [c, g] = mkc(44, 112);
  const dw = 34, dh = 72, dx = 5, dy = 10;
  const wood = club ? ['#2a1430', '#3a1e40', '#5a2e62'] : chapel ? ['#2e2018', '#4a3426', '#6a4c36'] : ['#2e1e16', '#4a3226', '#6a4a36'];
  px(g, dx - 3, dy - 3, dw + 6, dh + 3, '#18121c');                                   // проём
  if (chapel) { px(g, dx - 1, dy - 7, dw + 2, 5, '#18121c'); px(g, dx + 3, dy - 10, dw - 6, 4, '#18121c'); }   // арка
  px(g, dx, dy, dw, dh, wood[1]);
  if (chapel) { px(g, dx + 2, dy - 4, dw - 4, 4, wood[1]); px(g, dx + 6, dy - 7, dw - 12, 3, wood[1]); }
  px(g, dx + 1, dy, 1, dh, wood[2]); px(g, dx + dw / 2, dy, 1, dh, wood[0]);
  for (let k = dx + 4; k < dx + dw - 2; k += 6) if (k !== dx + dw / 2) px(g, k, dy + 30, 1, dh - 34, wood[0]);   // доски
  const glow = club ? ['#ff4fa8', '#ffa0d0'] : chapel ? ['#d8a040', '#f0d080'] : ['#e0b070', '#f4d090'];
  px(g, dx + 5, dy + 5, dw - 10, 20, '#18121c');                                     // окошко
  px(g, dx + 6, dy + 6, dw - 12, 18, glow[0]); px(g, dx + 6, dy + 6, dw - 12, 3, glow[1]);
  px(g, dx + dw / 2 - 1, dy + 6, 2, 18, '#18121c'); px(g, dx + 6, dy + 14, dw - 12, 2, '#18121c');
  px(g, dx + dw - 8, dy + 42, 3, 5, '#f0c860'); px(g, dx + 5, dy + 42, 3, 5, '#f0c860');   // ручки
  if (!chapel) { px(g, 0, 0, 44, 6, '#2a2430'); px(g, 0, 0, 44, 1, '#6a6478'); px(g, 1, 6, 42, 2, 'rgba(0,0,0,.45)'); }   // козырёк
  px(g, 1, 80, 42, 6, '#6a6478'); px(g, 1, 80, 42, 1, '#a6a0b4'); px(g, 1, 85, 42, 1, '#3a3646');   // ступенька
  px(g, 3, 86, 38, 24, '#4a4656');                                                   // каменная площадка у входа
  for (let yy = 86; yy < 110; yy += 8) for (let xx = 3 + ((yy / 8) % 2) * 6; xx < 41; xx += 12) { px(g, xx, yy, 11, 7, '#565264'); px(g, xx, yy, 11, 1, '#6a6678'); }
  px(g, 8, 92, 28, 12, club ? '#5a2050' : '#6a3a2a'); px(g, 9, 93, 26, 10, club ? '#7a3068' : '#8a5236');   // коврик
  outline(g, 44, 112);
  DOOR_IMG[kind] = c; return c;
}

let LAMP_IMG = null;
function lampImg() {
  if (LAMP_IMG) return LAMP_IMG;
  const [c, g] = mkc(20, 84);
  px(g, 8, 10, 4, 70, '#1a1820'); px(g, 9, 10, 2, 70, '#4a4856'); px(g, 9, 10, 1, 70, '#6a6878');   // столб
  px(g, 5, 76, 10, 6, '#1a1820'); px(g, 6, 76, 8, 5, '#3a3846');                                    // основание
  px(g, 2, 2, 16, 4, '#1a1820'); px(g, 3, 3, 14, 2, '#3a3846');                                     // крышка
  px(g, 4, 6, 12, 6, '#ffe2a0'); px(g, 5, 6, 10, 2, '#fff6d8'); px(g, 3, 12, 14, 2, '#1a1820');    // плафон
  LAMP_IMG = c; return c;
}
function outline(g, w, h) {
  const id = g.getImageData(0, 0, w, h), d = id.data, a = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  const e = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!a(x, y) && (a(x + 1, y) || a(x - 1, y) || a(x, y + 1) || a(x, y - 1))) e.push((y * w + x) * 4);
  for (const i of e) { d[i] = 16; d[i + 1] = 12; d[i + 2] = 20; d[i + 3] = 255; }
  g.putImageData(id, 0, 0);
}
function carH(col, faceLeft) {
  const K = 1.5, W2 = Math.round(64 * K), H2 = Math.round(34 * K);
  const [c, g] = mkc(W2, H2);
  const px = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x * K), Math.round(y * K), Math.max(1, Math.round(w * K)), Math.max(1, Math.round(h * K))); };   // машины в 1,5 раза крупнее: длиннее героя
  px(g, 4, 26, 10, 6, '#0e0c12'); px(g, 48, 26, 10, 6, '#0e0c12');                     // колёса
  px(g, 2, 12, 60, 16, col[1]); px(g, 2, 12, 60, 2, col[2]); px(g, 2, 25, 60, 3, col[0]);  // кузов
  px(g, 14, 2, 34, 12, col[0]); px(g, 15, 3, 32, 10, col[1]); px(g, 15, 3, 32, 2, col[2]); // крыша
  px(g, 16, 5, 12, 7, '#5a7898'); px(g, 30, 5, 15, 7, '#4a6888'); px(g, 17, 5, 5, 2, '#a8c8e0'); // стёкла
  const fx = faceLeft ? 2 : 56, bx = faceLeft ? 56 : 2;
  px(g, fx, 15, 6, 4, '#fff0b0'); px(g, bx, 15, 6, 4, '#d83848');                        // фары
  px(g, 10, 19, 44, 1, col[0]); px(g, 30, 14, 1, 11, col[0]);                            // двери
  outline(g, W2, H2); return c;
}
function carV(col) {
  const K = 1.5, W2 = Math.round(34 * K), H2 = Math.round(66 * K);
  const [c, g] = mkc(W2, H2);
  const px = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x * K), Math.round(y * K), Math.max(1, Math.round(w * K)), Math.max(1, Math.round(h * K))); };   // машины в 1,5 раза крупнее: длиннее героя
  px(g, 2, 8, 30, 54, col[1]); px(g, 2, 8, 2, 54, col[2]); px(g, 30, 8, 2, 54, col[0]);
  px(g, 6, 18, 22, 26, col[0]); px(g, 7, 19, 20, 24, col[1]);
  px(g, 7, 19, 20, 7, '#5a7898'); px(g, 7, 38, 20, 5, '#4a6888'); px(g, 8, 20, 6, 2, '#a8c8e0');
  px(g, 5, 9, 6, 3, '#fff0b0'); px(g, 23, 9, 6, 3, '#fff0b0'); px(g, 5, 58, 6, 3, '#d83848'); px(g, 23, 58, 6, 3, '#d83848');
  px(g, 0, 14, 3, 10, '#0e0c12'); px(g, 31, 14, 3, 10, '#0e0c12'); px(g, 0, 46, 3, 10, '#0e0c12'); px(g, 31, 46, 3, 10, '#0e0c12');
  outline(g, W2, H2); return c;
}

export function drawCityShadows(g, st, ox, oy) {
  g.fillStyle = 'rgba(6,4,12,.32)';
  for (const s of st.shadows) g.fillRect(s.x + ox, s.y + oy, s.w, s.h);
}
export function drawCity(g, st, ox, oy, W, H) {
  if (!st.cv) return;
  const sx = Math.max(0, -ox), sy = Math.max(0, -oy);
  const sw = Math.min(st.cv.width / 2 - sx, W - Math.max(0, ox)), sh = Math.min(st.cv.height / 2 - sy, H - Math.max(0, oy));
  if (sw <= 0 || sh <= 0) return;
  g.drawImage(st.cv, sx * 2, sy * 2, sw * 2, sh * 2, sx + ox, sy + oy, sw, sh);
}

/** Вагон метро w×h клеток (холст ×2), на 14 мира выше своих клеток. */
function metroImg(w, h) {
  const CW = w * 32, CH = h * 32 + 28;
  const [c, g] = mkc(CW, CH);
  px(g, 0, 4, CW, CH - 8, '#7a8494'); px(g, 0, 4, CW, 3, '#a8b0be'); px(g, 0, 7, CW, 2, '#5a6272');    // кузов, крыша
  px(g, 0, CH - 16, CW, 10, '#4a5262'); px(g, 0, CH - 6, CW, 6, '#1a1e26');                          // низ и тележки
  for (let x = 12; x < CW - 20; x += 64) { px(g, x, CH - 8, 16, 6, '#0e0c12'); px(g, x + 24, CH - 8, 16, 6, '#0e0c12'); }
  px(g, 0, CH - 34, CW, 5, '#c83a3a'); px(g, 0, CH - 34, CW, 1, '#e86060');                          // полоса
  const wy = 16, wh = CH - 58;
  for (let x = 6, k = 0; x < CW - 6; k++) {
    if (k % 3 === 1) {                                                                            // двери
      const dw = 26; px(g, x, wy - 4, dw, CH - 22 - wy, '#3a4252'); px(g, x + 1, wy - 3, dw / 2 - 2, CH - 24 - wy, '#8a94a4'); px(g, x + dw / 2 + 1, wy - 3, dw / 2 - 2, CH - 24 - wy, '#8a94a4');
      px(g, x + 3, wy + 2, dw / 2 - 6, wh - 10, '#e8d49a'); px(g, x + dw / 2 + 3, wy + 2, dw / 2 - 6, wh - 10, '#e8d49a');
      x += dw + 6; continue;
    }
    const ww = 30; px(g, x, wy, ww, wh, '#1a2230'); px(g, x + 1, wy + 1, ww - 2, wh - 2, '#e8d49a'); px(g, x + 1, wy + 1, ww - 2, 4, '#fff0c0');
    if ((x * 7) % 3 === 0) { px(g, x + 8, wy + wh - 16, 7, 15, '#4a4038'); px(g, x + 9, wy + wh - 22, 5, 6, '#4a4038'); }   // пассажир
    x += ww + 6;
  }
  px(g, 0, 4, 3, CH - 10, '#5a6272'); px(g, CW - 3, 4, 3, CH - 10, '#4a5262');
  outline(g, CW, CH); return c;
}

let STAFF_IMG = null;
/** Служебная дверь во весь рост (холст ×2: 40×76 → 20×38 мира). */
function staffDoorImg() {
  if (STAFF_IMG) return STAFF_IMG;
  const [c, g] = mkc(40, 76);
  px(g, 2, 2, 36, 74, '#18121c'); px(g, 5, 5, 30, 71, '#3a3a4a'); px(g, 6, 5, 1, 71, '#5a5a6e');
  px(g, 10, 12, 20, 14, '#18121c'); px(g, 11, 13, 18, 12, '#2e4e66'); px(g, 11, 13, 18, 3, '#4a7090');   // окошко
  px(g, 9, 36, 22, 10, '#c8c0a8'); px(g, 11, 39, 18, 1, '#5a5048'); px(g, 11, 42, 12, 1, '#5a5048');   // табличка «Служебный вход»
  px(g, 29, 48, 3, 6, '#c8c0a8');                                                                         // ручка
  outline(g, 40, 76);
  STAFF_IMG = c; return c;
}
