// Общие помощники: размеры, шум, канвасы, примитивы пиксельного рисования.
export const W = 320, H = 180, T = 16;
// RES = 2: мир считается в логических 320×180, а буфер 640×360 — тайлы 32×32 и персонажи 48×64
// рисуются в клетку 16 логических px один к одному (вдвое больше деталей, та же механика).
export const RES = 2;
// SC — только для устаревших процедурных холстов hd() до их удаления на Шаге 3
export const SC = 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function hsh(x, y, s = 0) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function mkc(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  return [c, x];
}
export function R(x, X, Y, w, h, c) { x.fillStyle = c; x.fillRect(X | 0, Y | 0, w | 0, h | 0); }
export function disc(x, cx, cy, r, c) {
  x.fillStyle = c;
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)) + 0.35);
    x.fillRect((cx - w) | 0, (cy + y) | 0, w * 2 + 1, 1);
  }
}
export function oval(x, cx, cy, rx, ry, c) {
  x.fillStyle = c;
  for (let y = -ry; y <= ry; y++) {
    const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))) + 0.35);
    x.fillRect((cx - w) | 0, (cy + y) | 0, w * 2 + 1, 1);
  }
}
export function shade(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => clamp(Math.round(a < 0 ? v * (1 + a) : v + (255 - v) * a), 0, 255);
  return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
}
export const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export async function loadJSON(p) {
  const r = await fetch(p, { cache: 'no-cache' });
  if (!r.ok) throw new Error(p + ': ' + r.status);
  return r.json();
}
