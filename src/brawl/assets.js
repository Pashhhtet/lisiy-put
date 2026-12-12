// Загрузка ресурсов экшен-сцен: анимации бойцов (assets/side/<id>/anims.json), куски окружения и фоны.
import { mkc } from '../engine/util.js';

export const CH = {};   // id -> { anims: { name: { img, fw, fh, n, ax, ay } } }
export const ENV = {};  // имя -> Image
export const BG = {};   // sky / far / mid
let loading = null;

function img(src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
async function loadChar(id) {
  const r = await fetch(`assets/side/${id}/anims.json`, { cache: 'no-cache' });
  if (!r.ok) return;
  const meta = await r.json(), anims = {};
  await Promise.all(Object.entries(meta.anims).map(async ([k, a]) => {
    const im = await img(`assets/side/${id}/${a.file}`);
    if (im) anims[k] = { ...a, img: im };
  }));
  CH[id] = { anims };
}
export function loadBrawlAssets() {
  if (loading) return loading;
  loading = (async () => {
    const man = await (await fetch('assets/side/env/manifest.json', { cache: 'no-cache' })).json();
    const jobs = ['alena', 'thug', 'knife', 'copbat', 'brute', 'riot'].map(loadChar);
    for (const k of Object.keys(man)) if (!k.startsWith('bg_')) jobs.push(img(`assets/side/env/${k}.png`).then((i) => { if (i) ENV[k] = i; }));
    for (const k of ['sky', 'far', 'mid']) jobs.push(img(`assets/side/bg/roofs/${k}.png`).then((i) => { if (i) BG[k] = i; }));
    await Promise.all(jobs);
    buildBrick();
  })();
  return loading;
}

// Кирпичная «плоть» здания под карнизом: нижняя часть wall_m, повторяемая по вертикали.
export let BRICK = null;
function buildBrick() {
  const w = ENV.wall_m; if (!w) return;
  const [c, x] = mkc(w.width, 40);
  x.drawImage(w, 0, 24, w.width, 40, 0, 0, w.width, 40);
  BRICK = c;
}

// Кадр с подкраской (вспышка при ударе, подсветка замаха)
const [tc, tg] = mkc(220, 220);
export function drawFrame(g, id, anim, fi, x, y, face, o = {}) {
  const ch = CH[id]; if (!ch) return;
  const a = ch.anims[anim] || ch.anims.idle; if (!a) return;
  const n = Math.max(0, Math.min(a.n - 1, fi | 0));
  let src = a.img, sx = n * a.fw;
  if (o.tint) {
    tg.globalCompositeOperation = 'source-over'; tg.globalAlpha = 1;
    tg.clearRect(0, 0, a.fw + 2, a.fh + 2);
    tg.drawImage(a.img, sx, 0, a.fw, a.fh, 0, 0, a.fw, a.fh);
    tg.globalCompositeOperation = 'source-atop'; tg.globalAlpha = o.ta ?? 0.8;
    tg.fillStyle = o.tint; tg.fillRect(0, 0, a.fw, a.fh);
    tg.globalCompositeOperation = 'source-over'; tg.globalAlpha = 1;
    src = tc; sx = 0;
  }
  g.save();
  g.translate(Math.round(x), Math.round(y));
  const k = o.scale || 1;
  g.scale(face < 0 ? -k : k, k);
  if (o.alpha != null) g.globalAlpha = o.alpha;
  g.drawImage(src, sx, 0, a.fw, a.fh, -a.ax, -a.ay, a.fw, a.fh);
  g.restore();
}
export const animLen = (id, anim) => (CH[id]?.anims[anim]?.n) || 1;
