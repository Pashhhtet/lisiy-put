// Пиксельные портреты 96×96 для диалогов (assets/px/portraits/<id>/<эмоция>.png + опционально _talk.png).
// Без сглаживания, без CSS-вращения и без векторных ртов. Нет PNG — рисуется чистая пиксельная заглушка 96×96.
import { R } from './util.js';

const SZ = 96;
const PX_BASE = new URL('../../assets/px/portraits/', import.meta.url).href;
let PX_SET = new Set();
const IMG = new Map();
const LIVE = new Set();

const ready = fetch(PX_BASE + 'index.json')
  .then((r) => (r.ok ? r.json() : []))
  .catch(() => [])
  .then((l) => { PX_SET = new Set(Array.isArray(l) ? l : l.files || []); });

function getImage(file) {
  let im = IMG.get(file);
  if (!im) {
    im = new Image();
    im.decoding = 'async';
    im.src = PX_BASE + file;
    IMG.set(file, im);
  }
  return im;
}

export async function preloadPortraits() {
  await ready;
  const jobs = [...PX_SET].map((f) => { const im = getImage(f); return im.decode ? im.decode().catch(() => {}) : null; });
  await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 2000))]);
}

export function pickPortrait(id, emo = 'calm') {
  if (PX_SET.has(`${id}/${emo}.png`)) return `${id}/${emo}.png`;
  if (PX_SET.has(`${id}/calm.png`)) return `${id}/calm.png`;
  for (const f of PX_SET) if (f.startsWith(id + '/')) return f;
  return null;
}

export function hasPortrait(id) {
  return !!pickPortrait(id, 'calm');
}

export function renderPortrait(el, id, charDef, emo = 'calm') {
  // Нет нарисованного портрета — окно портрета не показываем (вместо квадратной заглушки)
  if (!id || !pickPortrait(id, emo)) {
    el.innerHTML = ''; el._por = null; LIVE.delete(el); return false;
  }
  let p = el._por;
  if (!p || !p.cv.isConnected) {
    el.innerHTML = `<div class="por-px-wrap"><canvas class="por-px" width="${SZ}" height="${SZ}"></canvas></div>`;
    const cv = el.querySelector('canvas');
    const x = cv.getContext('2d');
    x.imageSmoothingEnabled = false;
    p = el._por = { cv, x, id: null, emo: null, talking: false, hold: 0 };
  }
  const file = pickPortrait(id, emo);
  const talkFile = file && PX_SET.has(file.replace('.png', '_talk.png')) ? file.replace('.png', '_talk.png') : null;
  p.id = id; p.char = charDef || {}; p.emo = emo || 'calm';
  p.file = file; p.talkFile = talkFile;
  p.img = file ? getImage(file) : null;
  p.talkImg = talkFile ? getImage(talkFile) : null;
  if (p.img && !p.img.complete) p.img.onload = () => drawPxPortrait(p);
  LIVE.add(el);
  drawPxPortrait(p);
  return true;
}

const VOW = /[аеёиоуыэюяaeiouy]/i, PAUSE = /[\s.,!?…—–\-:;«»"()]/;
export function speak(el, ch) {
  const p = el && el._por;
  if (!p) return;
  if (PAUSE.test(ch)) { p.talking = false; p.hold = 0; }
  else if (VOW.test(ch)) { p.talking = true; p.hold = 0.08; }
  else { p.talking = !p.talking; p.hold = 0.05; }
  drawPxPortrait(p);
}

export function tickPortraits(dt) {
  for (const el of LIVE) {
    const p = el._por;
    if (!p || !el.isConnected) { LIVE.delete(el); continue; }
    if (p.hold > 0) {
      p.hold -= dt;
      if (p.hold <= 0) { p.talking = false; drawPxPortrait(p); }
    }
  }
}

/** Простая пиксельная заглушка 96×96 (сетка 48×48 × 2 px) в цветах героя из data/characters.json. */
function drawStubPortrait(x, p) {
  const c = p.char || {}, feat = c.feat || [];
  const P = (px, py, w, h, col) => R(x, px * 2, py * 2, w * 2, h * 2, col);
  P(0, 0, 48, 48, '#140f1e');
  P(2, 2, 44, 44, '#1d162b');
  const hair = c.hair || c.color || '#6e5c84';
  const skin = c.skin || '#eac6aa';
  const top = c.top || c.color || '#3e3858';
  const eye = c.eye || '#1c1424';
  // Плечи и одежда
  P(10, 32, 28, 16, '#0e0a16');
  P(12, 34, 24, 14, top);
  // Лисьи уши или фуражка/капюшон
  if (feat.includes('fox')) {
    P(12, 6, 6, 7, '#0e0a16'); P(13, 7, 4, 5, hair); P(14, 9, 2, 3, '#f6e4d4');
    P(30, 6, 6, 7, '#0e0a16'); P(31, 7, 4, 5, hair); P(32, 9, 2, 3, '#f6e4d4');
  }
  // Волосы и лицо
  P(13, 11, 22, 21, '#0e0a16');
  P(14, 12, 20, 19, hair);
  P(16, 17, 16, 13, feat.includes('hood') ? '#1a1822' : skin);
  if (feat.includes('cap')) { P(12, 10, 24, 5, c.capC || top); P(11, 14, 26, 2, '#0e0a16'); }
  // Глаза по эмоции
  const ey = 21;
  if (p.emo === 'sad' || p.emo === 'sleepy' || p.emo === 'tired') {
    P(18, ey + 1, 4, 1, '#181020'); P(26, ey + 1, 4, 1, '#181020');
  } else if (p.emo === 'happy' || p.emo === 'smile') {
    P(18, ey, 4, 1, '#181020'); P(26, ey, 4, 1, '#181020');
  } else {
    P(19, ey, 2, 3, eye); P(27, ey, 2, 3, eye);
    if (p.emo === 'angry') { P(18, ey - 2, 4, 1, '#181020'); P(26, ey - 2, 4, 1, '#181020'); }
    if (p.emo === 'shock' || p.emo === 'fear') { P(18, ey - 2, 4, 1, '#181020'); P(26, ey - 2, 4, 1, '#181020'); }
  }
  // Рот (1–2 пикселя, при речи приоткрывается)
  if (p.talking) P(22, 26, 4, 2, '#3a1822');
  else if (p.emo === 'happy' || p.emo === 'smirk') P(21, 26, 6, 1, '#5a2a34');
  else P(22, 26, 4, 1, '#5a2a34');
}

function drawPxPortrait(p) {
  const { x } = p;
  x.imageSmoothingEnabled = false;
  x.clearRect(0, 0, SZ, SZ);
  const im = p.talking && p.talkImg?.complete && p.talkImg.naturalWidth ? p.talkImg : p.img;
  if (im && im.complete && im.naturalWidth) {
    x.drawImage(im, 0, 0, SZ, SZ);
    return;
  }
  drawStubPortrait(x, p);
}
