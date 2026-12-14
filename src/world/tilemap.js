// Отрисовка тайловой карты 16×16 (320×180, без сглаживания, строго целые пиксели):
// слои ground → walls → пиксельная тень у стен → decor → Y-сортировка объектов и актёров → above → частицы и свет.
import { W, H, T, R, oval, mkc } from '../engine/util.js';
import { drawIcon } from '../engine/sprites.js';
import { cameraOffset } from '../core/camera.js';
import { drawGid, findTileset, GID_MASK } from './tileset.js';
import { buildCity, drawCity, drawCityShadows } from './city.js';
import { buildStructures, drawHouseShadows, drawHouses, drawHouseTops, drawRails, drawFringes } from './structures.js';
import { drawActorSprite } from '../actors/sprite.js';
import { renderPxLighting } from './lighting.js';
import { drawPxFxUnderLight, drawPxFxOverLight } from './fx.js';
import { check } from '../story/script.js';

// Растительность: большие деревья и кусты (assets/px/props/flora.png, ×2) вместо тайлов ствол/крона/куст.
const FLORA = { img: null, items: null };
if (typeof Image !== 'undefined' && typeof fetch !== 'undefined') {
  fetch('assets/px/props/flora.json').then((r) => r.json()).then((j) => {
    const im = new Image();
    im.onload = () => { FLORA.items = j.items; FLORA.img = im; };
    im.src = 'assets/px/props/flora.png';
  }).catch(() => {});
}
const TREE_ID = 38, CANOPY_ID = 39, BUSH_ID = 28, SHRINE_ID = 37, FLOWERS_ID = 30, WHEAT_ID = 31, SOIL_ID = 29, GRASS_ID = 20, GRASS_IDS = new Set([20, 21, 22]);
const TREES = ['tree_oak', 'tree_oak2', 'tree_tall', 'tree_birch', 'tree_oak'];
const TUFTS = ['tuft_grass0', 'tuft_grass1', 'tuft_flowers0', 'tuft_grass0', 'tuft_flowers1', 'tuft_clover0', 'tuft_clover1', 'tuft_fern0', 'tuft_fern1', 'tuft_grass1'];
// мебель на полу: под ней мягкая тень, чтобы вещи стояли, а не были нарисованы на полу
const FURN = new Set([7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 56, 57, 58, 67, 68, 91, 137, 138, 139, 140, 141, 142, 143, 144, 145, 146, 147, 148, 149, 150, 151, 152]);
function furnShadows(m) {
  if (m._furn) return m._furn;
  const out = [];
  const isF = (i) => m.layers.decor.some((gr) => FURN.has(tileId(m.tilesets, gr[i])));
  for (let i = 0; i < m.w * m.h; i++) {
    if (!isF(i)) continue;
    const x = i % m.w, y = (i / m.w) | 0;
    if (y + 1 < m.h && isF(i + m.w)) continue;
    out.push({ x: x * T, y: y * T, r: !(x + 1 < m.w && isF(i + 1)) });
  }
  m._furn = out;
  return out;
}
const hash2 = (x, y) => (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663)) >>> 0;

function tileId(tilesets, gid) {
  const g = (gid >>> 0) & GID_MASK;
  if (!g) return -1;
  const ts = findTileset(tilesets, g);
  return ts && (ts.name || '').startsWith('stub_16') ? g - ts.firstgid : -1;
}

/** Один раз на карту: где стоят деревья, кусты и травяные кустики. */
function floraOf(m) {
  if (m._flora) return m._flora;
  const f = { trees: [], tufts: [], skip: new Set(), groundSkip: new Set(), fields: [], plants: [] };
  const occupied = (i) => m.layers.walls.some((gr) => gr[i]) || m.layers.decor.some((gr) => gr[i]);
  for (const grid of m.layers.decor) {
    for (let i = 0; i < grid.length; i++) {
      const id = tileId(m.tilesets, grid[i]);
      if (id === SHRINE_ID) {
        f.skip.add(grid[i] >>> 0);
        const x = i % m.w, y = (i / m.w) | 0;
        f.trees.push({ x: x * T + (T >> 1), y: (y + 1) * T - 2, name: 'statue', tree: false, statue: true, flip: 0 });
        continue;
      }
      if (id !== TREE_ID && id !== BUSH_ID) continue;
      const x = i % m.w, y = (i / m.w) | 0, h = hash2(x, y);
      f.skip.add(grid[i] >>> 0);
      const name = id === TREE_ID ? TREES[h % TREES.length] : (h % 3 === 0 ? 'bush_flower' : 'bush');
      f.trees.push({ x: x * T + (T >> 1), y: (y + 1) * T - 2, name, tree: id === TREE_ID, flip: (h >> 3) & 1 });
    }
  }
  for (const grid of m.layers.above) {
    for (let i = 0; i < grid.length; i++) if (tileId(m.tilesets, grid[i]) === CANOPY_ID) f.skip.add(grid[i] >>> 0);
  }
  // поля: вместо квадратных тайлов — земля по центру, трава по краю и отдельные кустики колосьев/эустом
  for (const grid of m.layers.ground) {
    const fid = (i) => tileId(m.tilesets, grid[i]);
    for (let i = 0; i < grid.length; i++) {
      const id = fid(i);
      if (id !== FLOWERS_ID && id !== WHEAT_ID) continue;
      f.groundSkip.add(grid[i] >>> 0);
      const x = i % m.w, y = (i / m.w) | 0, h = hash2(x * 5, y * 11);
      const same = (dx, dy) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < m.w && ny < m.h && fid(ny * m.w + nx) === id; };
      const inner = same(1, 0) && same(-1, 0) && same(0, 1) && same(0, -1);
      f.fields.push({ x: x * T, y: y * T, base: GRASS_ID });
      const n = id === WHEAT_ID ? (inner ? 4 : 2 + (h % 2)) : (inner ? 3 : 1 + (h % 2));
      for (let k = 0; k < n; k++) {
        const hh = hash2(x * 7 + k * 13, y * 3 + k * 29);
        const px = x * T + 2 + (hh % 13), py = y * T + 4 + ((hh >> 6) % 12);
        const name = (id === WHEAT_ID ? 'wheat' : 'eustoma') + ((hh >> 12) % 4);
        f.plants.push({ x: px, y: py, name, flip: (hh >> 4) & 1, ph: (hh % 628) / 100, wheat: id === WHEAT_ID });
      }
    }
  }
  for (const grid of m.layers.ground) {
    for (let i = 0; i < grid.length; i++) {
      if (!GRASS_IDS.has(tileId(m.tilesets, grid[i])) || occupied(i)) continue;
      const x = i % m.w, y = (i / m.w) | 0, h = hash2(x * 3, y * 7);
      if (h % 100 < 24) f.tufts.push({ x: x * T + ((h >> 8) % 5) - 2, y: y * T + ((h >> 12) % 5) - 2, name: TUFTS[(h >> 16) % TUFTS.length], flip: (h >> 5) & 1 });
    }
  }
  m._flora = f;
  return f;
}

function drawFlora(g, it, X, Y, flip) {
  const s = FLORA.items[it];
  if (!s) return;
  const w = s.w / 2, h = s.h / 2, ax = s.ax / 2, ay = s.ay / 2;
  if (flip) {
    g.save(); g.translate(X, Y); g.scale(-1, 1);
    g.drawImage(FLORA.img, s.x, s.y, s.w, s.h, -ax, -ay, w, h);
    g.restore();
  } else {
    g.drawImage(FLORA.img, s.x, s.y, s.w, s.h, X - ax, Y - ay, w, h);
  }
}

function drawLayerList(g, tilesets, list, w, x0, x1, y0, y1, ox, oy, timeMs, skip = null, cells = null) {
  for (const grid of list) {
    for (let y = y0; y < y1; y++) {
      const row = y * w, dy = y * T + oy;
      for (let x = x0; x < x1; x++) {
        const gid = grid[row + x];
        if (gid && !(skip && skip.has(gid >>> 0)) && !(cells && cells.has(row + x))) drawGid(g, tilesets, gid, x * T + ox, dy, timeMs);
      }
    }
  }
}

/** Ступенчатая пиксельная тень у стен на полу (вместо размытых линейных градиентов). */
function drawWallShade(g, m, x0, x1, y0, y1, ox, oy, skipCells = null) {
  const hasWall = (x, y) => {
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) return false;
    const i = y * m.w + x;
    if (skipCells && skipCells.has(i)) return false;
    for (const wGrid of m.layers.walls) if (wGrid[i]) return true;
    return false;
  };
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (hasWall(x, y)) continue;
      const X = x * T + ox, Y = y * T + oy;
      if (hasWall(x, y - 1)) {
        R(g, X, Y, T, 3, 'rgba(6,4,12,0.42)');
        R(g, X, Y + 3, T, 3, 'rgba(6,4,12,0.24)');
        R(g, X, Y + 6, T, 3, 'rgba(6,4,12,0.1)');
      }
      if (hasWall(x - 1, y)) R(g, X, Y, 2, T, 'rgba(6,4,12,0.22)');
      if (hasWall(x + 1, y)) R(g, X + T - 2, Y, 2, T, 'rgba(6,4,12,0.18)');
    }
  }
}

export function drawPxEmote(g, e, x, y, t) {
  const bob = Math.round(Math.sin(t * 5));
  const X = Math.round(x), Y = Math.round(y + bob);
  R(g, X - 6, Y - 7, 12, 10, '#140f1e');
  R(g, X - 5, Y - 6, 10, 8, '#f4ead8');
  R(g, X - 1, Y + 3, 2, 2, '#f4ead8');
  if (e === '♥') {
    R(g, X - 3, Y - 4, 2, 2, '#d83852'); R(g, X + 1, Y - 4, 2, 2, '#d83852');
    R(g, X - 3, Y - 3, 6, 2, '#d83852'); R(g, X - 2, Y - 1, 4, 1, '#d83852'); R(g, X - 1, Y, 2, 1, '#d83852');
  } else if (e === '!') {
    R(g, X - 1, Y - 5, 2, 4, '#d83852'); R(g, X - 1, Y, 2, 1, '#d83852');
  } else if (e === '?') {
    R(g, X - 2, Y - 5, 4, 1, '#24182e'); R(g, X + 1, Y - 4, 1, 2, '#24182e');
    R(g, X - 1, Y - 2, 2, 1, '#24182e'); R(g, X - 1, Y, 2, 1, '#24182e');
  } else if (e === '♪') {
    R(g, X, Y - 5, 1, 5, '#7a48b8'); R(g, X - 2, Y - 1, 3, 2, '#7a48b8'); R(g, X + 1, Y - 5, 2, 1, '#7a48b8');
  } else {
    R(g, X - 4, Y - 2, 2, 2, '#24182e'); R(g, X - 1, Y - 2, 2, 2, '#24182e'); R(g, X + 2, Y - 2, 2, 2, '#24182e');
  }
}

export function renderTilemap(g, m, cam, t, actors = [], state = null) {
  const { ox, oy } = cameraOffset(cam);
  const timeMs = Math.floor(t * 1000);
  g.imageSmoothingEnabled = false;
  g.fillStyle = m.def.bg || '#0a0812';
  g.fillRect(0, 0, W, H);

  const x0 = Math.max(0, Math.floor(-ox / T) - 1), x1 = Math.min(m.w, Math.ceil((-ox + W) / T) + 1);
  const y0 = Math.max(0, Math.floor(-oy / T) - 1), y1 = Math.min(m.h, Math.ceil((-oy + H) / T) + 1);

  const fl = FLORA.img ? floraOf(m) : null;
  if (!m._struct) m._struct = buildStructures(m, (gid) => tileId(m.tilesets, gid));
  const st = m._struct;
  if (!m._city) {
    m._city = buildCity(m, (gid) => tileId(m.tilesets, gid));
    for (const l of m._city.lights) m.lights.push(l);
    const hasH = st.houses.some((h) => h.img), hasC = !!m._city.cv;
    m._wallCells = new Set([...(hasH ? st.wallSkip : []), ...(hasC ? m._city.wallSkip : [])]);
    m._decorCells = new Set([...(hasH ? st.decorSkip : []), ...m._city.decorSkip]);
  }
  const ct = m._city;
  const stub = m.tilesets.find((ts) => (ts.name || '').startsWith('stub_16'));
  const skip = fl ? fl.skip : null;
  const vx0 = -ox - 48, vx1 = -ox + W + 48, vy0 = -oy - 16, vy1 = -oy + H + 80;
  drawLayerList(g, m.tilesets, m.layers.ground, m.w, x0, x1, y0, y1, ox, oy, timeMs, fl ? fl.groundSkip : null);
  if (fl && stub) {
    for (const c of fl.fields) {
      if (c.x < vx0 || c.x > vx1 || c.y < vy0 || c.y > vy1) continue;
      drawGid(g, m.tilesets, stub.firstgid + c.base, c.x + ox, c.y + oy, timeMs);
    }
  }
  if (stub) drawFringes(g, st, ox, oy, (id, X, Y) => drawGid(g, m.tilesets, stub.firstgid + id, X, Y, timeMs), x0, x1, y0, y1);
  drawHouseShadows(g, st, ox, oy);
  drawCityShadows(g, ct, ox, oy);
  if (fl) {
    for (const u of fl.tufts) {
      if (u.x < vx0 || u.x > vx1 || u.y < vy0 || u.y > vy1) continue;
      drawFlora(g, u.name, u.x + 8 + ox, u.y + 14 + oy, u.flip);
    }
  }
  drawLayerList(g, m.tilesets, m.layers.walls, m.w, x0, x1, y0, y1, ox, oy, timeMs, null, m._wallCells.size ? m._wallCells : null);
  drawHouses(g, st, ox, oy);
  drawCity(g, ct, ox, oy, W, H);
  drawWallShade(g, m, x0, x1, y0, y1, ox, oy, m._wallCells);
  for (const f of furnShadows(m)) {
    const X = f.x + ox, Y = f.y + oy;
    if (X < -T || X > W || Y < -T || Y > H) continue;
    g.fillStyle = 'rgba(8,4,12,.30)'; g.fillRect(X + 2, Y + T - 2, T - 1, 3);
    if (f.r) g.fillRect(X + T, Y + 3, 2, T - 2);
  }
  drawLayerList(g, m.tilesets, m.layers.decor, m.w, x0, x1, y0, y1, ox, oy, timeMs, skip, m._decorCells.size ? m._decorCells : null);
  drawRails(g, st, ox, oy);
  if (fl) {
    // у каждого кустика — свой клочок земли и тень, без квадратных краёв
    for (const u of fl.plants) {
      if (u.x < vx0 || u.x > vx1 || u.y < vy0 || u.y > vy1) continue;
      oval(g, u.x + ox, u.y + oy - 1, u.wheat ? 7 : 5, 2, u.wheat ? 'rgba(92,66,30,0.35)' : 'rgba(70,44,26,0.45)');
      oval(g, u.x + ox, u.y + oy - 1, 3, 1, 'rgba(10,14,8,0.35)');
    }
    // тени крон и кустов на земле
    for (const u of fl.trees) {
      if (u.x < vx0 || u.x > vx1 || u.y < vy0 || u.y > vy1) continue;
      if (u.tree) { oval(g, u.x + ox, u.y + oy - 1, 15, 4, 'rgba(6,10,8,0.32)'); oval(g, u.x + ox, u.y + oy - 1, 8, 2, 'rgba(6,10,8,0.3)'); }
      else oval(g, u.x + ox, u.y + oy - 1, 11, 3, 'rgba(6,10,8,0.3)');
    }
  }

  // Неподобранные предметы (acts[].pick): та же иконка, что в сумке, лежит на земле; рядом редкая искорка-подсказка
  for (const a of m.def.acts || []) {
    if (!a.pick || (state?.flags && state.flags['got_' + a.pick])) continue;
    if (a.if && !check(a.if, state)) continue;
    const px = Math.round((a.x + (a.w || 1) * 0.5) * T) + ox;
    const py = Math.round((a.y + (a.h || 1) * 0.5) * T) + oy;
    const img = groundIcon(D_ITEMS()?.[a.pick]?.icon || a.pick);
    oval(g, px, py + 5, 6, 2, 'rgba(6,4,14,0.35)');                         // тень
    g.drawImage(img, px - 9, py - 9, 18, 18);
    const ph = (t * 0.7 + (a.x * 0.37 + a.y * 0.61)) % 2.4;                   // искорка раз в пару секунд
    if (ph < 0.5) {
      const k = ph < 0.25 ? ph / 0.25 : (0.5 - ph) / 0.25, sx = px + 5, sy = py - 7;
      g.globalAlpha = k; R(g, sx, sy - 2, 1, 5, '#fff4c8'); R(g, sx - 2, sy, 5, 1, '#fff4c8'); R(g, sx, sy, 1, 1, '#ffffff'); g.globalAlpha = 1;
    }
  }

  // Пиксельные тени под ногами актёров
  for (const a of actors) {
    if (a.small) { if (!a.z || a.z < 12) oval(g, Math.round(a.x) + ox, Math.round(a.y) + oy - 1, 3, 1, 'rgba(6,4,14,0.4)'); continue; }
    oval(g, Math.round(a.x) + ox, Math.round(a.y) + oy - 1, 5, 2, 'rgba(6,4,14,0.45)');
  }

  // Y-сортировка динамических тайловых объектов и персонажей
  const list = [];
  for (const p of m.yProps) {
    if (!p.if || check(p.if, state)) list.push({ y: p.sy, p });
  }
  for (const a of actors) list.push({ y: Math.round(a.y), a });
  if (fl) {
    for (const u of fl.trees) {
      if (u.x < vx0 || u.x > vx1 || u.y < vy0 || u.y > vy1) continue;
      list.push({ y: u.y, f: u });
    }
    for (const u of fl.plants) {
      if (u.x < vx0 || u.x > vx1 || u.y < vy0 || u.y > vy1) continue;
      list.push({ y: u.y, f: u, sway: Math.round(Math.sin(t * 1.7 + u.ph + u.x * 0.05) * 0.7) });
    }
  }
  for (const o of ct.objs) {
    if (o.x < vx0 - 16 || o.x > vx1 + 16 || o.y < vy0 || o.y > vy1 + 40) continue;
    list.push({ y: o.y, o });
  }
  list.sort((u, v) => u.y - v.y);

  for (const item of list) {
    if (item.o) {
      const o = item.o;
      g.drawImage(o.img, Math.round(o.x - o.ax + ox), Math.round(o.y - o.ay + oy), o.img.width / 2, o.img.height / 2);
    } else if (item.f) {
      drawFlora(g, item.f.name, item.f.x + ox + (item.sway || 0), item.f.y + oy, item.f.flip);
    } else if (item.p) {
      const p = item.p;
      const gid = p.altGid && p.altIf && check(p.altIf, state) ? p.altGid : p.gid;
      if (gid) drawGid(g, m.tilesets, gid, p.x + ox, p.y + oy, timeMs);
    } else {
      const a = item.a;
      drawActorSprite(g, a, Math.round(a.x) + ox, Math.round(a.y) + oy, { allowStub: true });
    }
  }

  if (st.houses.length) drawHouseTops(g, st, ox, oy);   // герой за домом уходит за крышу
  drawLayerList(g, m.tilesets, m.layers.above, m.w, x0, x1, y0, y1, ox, oy, timeMs, skip);
  drawPxFxUnderLight(g, m, ox, oy);
  renderPxLighting(g, m, ox, oy, t, actors);
  drawPxFxOverLight(g, m, ox, oy);

  for (const a of actors) {
    if (a.emote) drawPxEmote(g, a.emote, Math.round(a.x) + ox, Math.round(a.y) + oy - 32, t);
  }
}

// Иконки предметов для земли: иконка 32×32 с тёмным контуром, рисуется в 18×18 мира (кэш).
const GROUND_ICONS = {};
let ITEMS_REF = null;
export function setGroundItems(items) { ITEMS_REF = items; }
const D_ITEMS = () => ITEMS_REF;
function groundIcon(key) {
  if (GROUND_ICONS[key]) return GROUND_ICONS[key];
  const [c, x] = mkc(36, 36);
  const [ic, ix] = mkc(32, 32); drawIcon(ix, key);
  x.drawImage(ic, 2, 2);
  const id = x.getImageData(0, 0, 36, 36), d = id.data, A = (i, j) => i >= 0 && j >= 0 && i < 36 && j < 36 && d[(j * 36 + i) * 4 + 3] > 40;
  const edge = [];
  for (let j = 0; j < 36; j++) for (let i = 0; i < 36; i++) if (!A(i, j) && (A(i + 1, j) || A(i - 1, j) || A(i, j + 1) || A(i, j - 1))) edge.push((j * 36 + i) * 4);
  for (const k of edge) { d[k] = 22; d[k + 1] = 16; d[k + 2] = 28; d[k + 3] = 255; }
  x.putImageData(id, 0, 0);
  return (GROUND_ICONS[key] = c);
}
