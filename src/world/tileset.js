// Тайлсеты 16×16: загрузка PNG и метаданных Tiled (.tsj), GID-флаги отражения/поворота, пиксельные заглушки.
// Связан с world/map-loader.js (разбор карт) и world/tilemap.js (отрисовка слоёв).
import { T, mkc } from '../engine/util.js';

export const FLIP_H = 0x80000000;
export const FLIP_V = 0x40000000;
export const FLIP_D = 0x20000000;
export const GID_MASK = 0x1fffffff;

const IMAGES = new Map();
const TSJ = new Map();
let STUB = null;

// Палитра простых заглушек 16×16 (тёмный нуар: плоские квадраты с рамкой 1 px)
const STUB_COLORS = [
  '#2b2233', '#3b2d26', '#4a382c', '#20192b', '#171222', '#5c2c38', '#2a382c', '#3c4f36',
  '#63533e', '#223b4f', '#262530', '#45434f', '#38304c', '#4f3a2c', '#3b4a54', '#523442'
];

function getStubCanvas() {
  if (STUB) return STUB;
  if (typeof document === 'undefined') return null;
  const [c, g] = mkc(256, 256);
  for (let id = 0; id < 256; id++) {
    const x = (id % 16) * T, y = (id >> 4) * T;
    const base = STUB_COLORS[id % STUB_COLORS.length];
    g.fillStyle = base;
    g.fillRect(x, y, T, T);
    g.fillStyle = 'rgba(255,255,255,0.09)';
    g.fillRect(x, y, T, 1);
    g.fillRect(x, y, 1, T);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(x, y + T - 1, T, 1);
    g.fillRect(x + T - 1, y, 1, T);
  }
  STUB = c;
  return c;
}

function loadImg(src) {
  if (IMAGES.has(src)) return Promise.resolve(IMAGES.get(src));
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => { IMAGES.set(src, im); res(im); };
    im.onerror = () => res(null);
    im.src = src;
  });
}

async function loadTsj(src) {
  if (TSJ.has(src)) return TSJ.get(src);
  try {
    let r = await fetch(src, { cache: 'no-cache' });
    // веб-хостинг может не отдавать .tsj — тогда берём ту же копию с расширением .json
    if (!r.ok && /\.tsj$/.test(src)) r = await fetch(src.replace(/\.tsj$/, '.json'), { cache: 'no-cache' });
    if (!r.ok) return null;
    const j = await r.json();
    TSJ.set(src, j);
    return j;
  } catch { return null; }
}

/** Нормализует путь к картинке или .tsj из Tiled (например "../../assets/px/tiles/foo.png" → "assets/px/tiles/foo.png"). */
export function resolveAssetPath(raw, baseDir = 'assets/px/tiles/') {
  if (!raw) return '';
  const clean = String(raw).replace(/\\/g, '/');
  const idx = clean.indexOf('assets/');
  if (idx >= 0) return clean.slice(idx);
  const name = clean.split('/').pop();
  return baseDir + name;
}

/** Предзагружает тайлсеты из assets/px/tiles/index.json и все внешние .tsj карт из mapDefs. */
export async function preloadTilesets(mapDefs = {}) {
  const jobs = [];
  try {
    const r = await fetch('assets/px/tiles/index.json', { cache: 'no-cache' });
    if (r.ok) {
      const idx = await r.json();
      for (const item of idx.tilesets || []) {
        if (item.tsj) jobs.push(loadTsj(resolveAssetPath(item.tsj)).then((t) => t?.image && loadImg(resolveAssetPath(t.image))));
        if (item.image) jobs.push(loadImg(resolveAssetPath(item.image)));
      }
    }
  } catch {}
  for (const def of Object.values(mapDefs)) {
    for (const ts of def?.tilesets || []) {
      if (ts.source) {
        const p = resolveAssetPath(ts.source);
        jobs.push(loadTsj(p).then((t) => t?.image && loadImg(resolveAssetPath(t.image))));
      } else if (ts.image) {
        jobs.push(loadImg(resolveAssetPath(ts.image)));
      }
    }
  }
  await Promise.all(jobs);
}

/** Собирает рантайм-описания тайлсетов карты (отсортированы по убыванию firstgid для быстрого поиска). */
export function buildRuntimeTilesets(rawList = []) {
  const list = rawList.length ? rawList : [{ firstgid: 1, name: 'stub_16', columns: 16, tilecount: 256 }];
  return list.map((raw) => {
    const ext = raw.source ? TSJ.get(resolveAssetPath(raw.source)) : null;
    const src = { ...ext, ...raw };
    const imgPath = src.image ? resolveAssetPath(src.image) : '';
    const img = (imgPath && IMAGES.get(imgPath)) || null;
    const tw = src.tilewidth || T, th = src.tileheight || T;
    const columns = src.columns || (img ? Math.max(1, Math.floor(img.width / tw)) : 16);
    const tilecount = src.tilecount || (img ? columns * Math.max(1, Math.floor(img.height / th)) : 256);
    const meta = new Map();
    for (const t of src.tiles || []) {
      const props = {};
      for (const p of t.properties || []) props[p.name] = p.value;
      if (t.solid !== undefined) props.solid = !!t.solid;
      if (t.surf !== undefined) props.surf = t.surf;
      meta.set(t.id, { ...props, anim: t.animation || null });
    }
    return { firstgid: src.firstgid || 1, name: src.name || 'stub_16', tw, th, columns, tilecount, img, meta };
  }).sort((a, b) => b.firstgid - a.firstgid);
}

export function findTileset(tilesets, gid) {
  for (const ts of tilesets) {
    if (gid >= ts.firstgid && gid < ts.firstgid + ts.tilecount) return ts;
  }
  return null;
}

export function tileMeta(tilesets, rawGid) {
  const gid = (rawGid >>> 0) & GID_MASK;
  if (!gid) return null;
  const ts = findTileset(tilesets, gid);
  return ts ? ts.meta.get(gid - ts.firstgid) || null : null;
}

function resolveAnimTileId(ts, localId, timeMs) {
  const m = ts.meta.get(localId);
  if (!m?.anim || !m.anim.length) return localId;
  let total = 0;
  for (const fr of m.anim) total += fr.duration || 150;
  if (total <= 0) return localId;
  let rem = ((timeMs | 0) % total + total) % total;
  for (const fr of m.anim) {
    rem -= fr.duration || 150;
    if (rem < 0) return fr.tileid;
  }
  return m.anim[0].tileid;
}

/** Рисует один тайл 16×16 по rawGid (с поддержкой флагов отражения/поворота Tiled) в целые координаты (dx, dy). */
export function drawGid(g, tilesets, rawGid, dx, dy, timeMs = 0) {
  const u = rawGid >>> 0;
  const gid = u & GID_MASK;
  if (!gid) return;
  const ts = findTileset(tilesets, gid);
  if (!ts) return;
  const im = ts.img || getStubCanvas();
  if (!im) return;
  const localId = resolveAnimTileId(ts, gid - ts.firstgid, timeMs);
  const sx = (localId % ts.columns) * ts.tw;
  const sy = Math.floor(localId / ts.columns) * ts.th;
  const X = dx | 0, Y = dy | 0;
  const fh = (u & FLIP_H) !== 0, fv = (u & FLIP_V) !== 0, fd = (u & FLIP_D) !== 0;
  g.imageSmoothingEnabled = false;
  if (!fh && !fv && !fd) {
    g.drawImage(im, sx, sy, ts.tw, ts.th, X, Y, T, T);
    return;
  }
  g.save();
  g.translate(X + T / 2, Y + T / 2);
  if (fd) {
    // Tiled применяет антидиагональное отражение ДО горизонтального и вертикального
    if (fh && fv) { g.rotate(Math.PI / 2); g.scale(1, -1); }
    else if (fh) { g.rotate(Math.PI / 2); }
    else if (fv) { g.rotate(-Math.PI / 2); }
    else { g.rotate(Math.PI / 2); g.scale(-1, 1); }
  } else {
    g.scale(fh ? -1 : 1, fv ? -1 : 1);
  }
  g.drawImage(im, sx, sy, ts.tw, ts.th, -T / 2, -T / 2, T, T);
  g.restore();
}
