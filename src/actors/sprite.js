// Кадровые спрайт-листы персонажей (assets/px/chars/index.json): 24×32 (свои) и 16×32 (пресет LimeZu),
// 4 направления, анимации idle/walk/run + сюжетные позы из JSON, простые пиксельные заглушки 16×32 / 24×32.
import { R } from '../engine/util.js';

const SHEETS = new Map();
let INDEX = {};

function loadImg(src) {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

/** Раскрывает описание листа (включая пресет "limezu16") в единый канонический формат кадров [col, row]. */
export function normalizeSheetMeta(id, raw = {}) {
  if (raw.preset === 'limezu16') {
    const fw = raw.fw || 16, fh = raw.fh || 32;
    const ir = raw.idleRow ?? 0, wr = raw.walkRow ?? 1;
    const mk = (row, base, n) => Array.from({ length: n }, (_, k) => [base + k, row]);
    return {
      id, file: raw.file || `${id}.png`, fw, fh,
      anchorX: raw.anchorX ?? (fw >> 1), footY: raw.footY ?? (fh - 1),
      flipLeft: false, hasShadow: !!raw.hasShadow,
      anims: {
        idle: { fps: raw.idleFps || 4, loop: true, dirs: { right: mk(ir, 0, 4), up: mk(ir, 6, 4), left: mk(ir, 12, 4), down: mk(ir, 18, 4) } },
        walk: { fps: raw.walkFps || 8, loop: true, dirs: { right: mk(wr, 0, 6), up: mk(wr, 6, 6), left: mk(wr, 12, 6), down: mk(wr, 18, 6) } },
        run:  { fps: raw.runFps  || 12, loop: true, dirs: { right: mk(wr, 0, 6), up: mk(wr, 6, 6), left: mk(wr, 12, 6), down: mk(wr, 18, 6) } }
      }
    };
  }
  const fw = raw.fw || 24, fh = raw.fh || 32;
  const rows = raw.rows || { down: 0, up: 1, right: 2, left: raw.flipLeft ? 2 : 3 };
  const flipLeft = !!raw.flipLeft;
  const rawAnims = raw.anims || {
    idle: { frames: [0, 1], fps: 3, loop: true },
    walk: { frames: [2, 3, 4, 5], fps: 8, loop: true }
  };
  const anims = {};
  for (const [name, a] of Object.entries(rawAnims)) {
    const dirs = {};
    for (const d of [...new Set(['down', 'up', 'right', 'left', ...Object.keys(a.dirs || {})])]) {
      const r = a.row ?? rows[d] ?? 0;
      const list = a.dirs?.[d] || (a.frames || [0]).map((c) => (Array.isArray(c) ? c : [c, r]));
      dirs[d] = list.map((c) => (Array.isArray(c) ? c : [c, r]));
    }
    anims[name] = { fps: a.fps || 6, loop: a.loop !== false, next: a.next || 'idle', dirs };
  }
  if (!anims.run && anims.walk) anims.run = { ...anims.walk, fps: Math.round(anims.walk.fps * 1.45) };
  return {
    id, file: raw.file || `${id}.png`, fw, fh,
    anchorX: raw.anchorX ?? (fw >> 1), footY: raw.footY ?? (fh - 2),
    flipLeft, hasShadow: !!raw.hasShadow, anims, scale: raw.scale || 1,
    // сдвиг точки привязки по направлению (px листа): в профиль фигура нарисована не по центру кадра
    anchorDX: raw.anchorDX || null
  };
}

/** Предзагружает описание и PNG всех спрайт-листов из assets/px/chars/index.json. */
export async function preloadPxSprites() {
  try {
    const r = await fetch('assets/px/chars/index.json', { cache: 'no-cache' });
    if (!r.ok) return;
    INDEX = (await r.json()) || {};
  } catch { return; }
  await Promise.all(Object.entries(INDEX).map(async ([id, raw]) => {
    if (!raw || typeof raw !== 'object') return;
    const meta = normalizeSheetMeta(id, raw);
    const img = await loadImg(`assets/px/chars/${meta.file}`);
    SHEETS.set(id, { ...meta, img });
  }));
}

export function setPxSpriteSource(mapObj) {
  SHEETS.clear();
  for (const [id, v] of Object.entries(mapObj || {})) {
    const meta = normalizeSheetMeta(id, v.meta || v);
    SHEETS.set(id, { ...meta, img: v.img || null });
  }
}

export const getPxSheet = (id) => (id ? SHEETS.get(id) || null : null);

/** Направление для картинки: у героини есть диагонали (dir8), пока они относятся к текущему dir. */
export function viewDir(actor) {
  return actor.dir8 && actor.dir8for === actor.dir ? actor.dir8 : actor.dir || 'down';
}
/** Кадры анимации по направлению: диагональ → её ряд, иначе горизонталь (вправо/влево), иначе вниз. */
function dirFrames(animDef, dir) {
  const ds = animDef?.dirs || {};
  return ds[dir] || (dir.includes('-') ? ds[dir.split('-')[1]] : null) || ds.down || [[0, 0]];
}

function actorSheetId(actor) {
  return actor.pxSprite || actor.look?.pxSprite || actor.char || actor.look?.id || (actor.isPlayer ? 'alena' : actor.id);
}

/** Инициализирует/возвращает кадровое состояние актёра. */
export function spriteState(actor) {
  if (!actor._spr) {
    actor._spr = { anim: 'idle', t: 0, frameIdx: 0, lx: actor.x, ly: actor.y, speed: 0, sceneAnim: false };
  }
  return actor._spr;
}

/** Переключает анимацию актёра (в том числе по команде сценария { "anim": "pick" }). */
export function playSpriteAnim(actor, name) {
  if (!actor) return;
  const st = spriteState(actor);
  const sh = getPxSheet(actorSheetId(actor));
  const exists = sh ? !!sh.anims[name] : ['idle', 'walk', 'run', 'pick', 'scared', 'sit', 'read', 'talk'].includes(name);
  const target = exists ? name : 'idle';
  if (st.anim !== target) { st.anim = target; st.t = 0; st.frameIdx = 0; }
  st.sceneAnim = !['idle', 'walk', 'run'].includes(target);
}

/** Обновляет фазу кадра у всех актёров на сцене по их реальной скорости движения. */
export function updateSprites(actors, dt) {
  if (!(dt > 0)) return;
  for (const a of actors) {
    const st = spriteState(a);
    const dx = a.x - st.lx, dy = a.y - st.ly, d = Math.hypot(dx, dy);
    st.lx = a.x; st.ly = a.y;
    const speed = d > 36 ? 0 : d / dt;
    st.speed = speed;
    const moving = speed >= 6 || a.fr > 0 || a.dance;
    if (st.sceneAnim && moving && speed >= 6) st.sceneAnim = false;
    if (!st.sceneAnim) {
      const want = speed > 75 ? 'run' : moving ? 'walk' : 'idle';
      if (st.anim !== want) { st.anim = want; st.t = 0; st.frameIdx = 0; }
    }
    const sh = getPxSheet(actorSheetId(a));
    const animDef = sh?.anims[st.anim] || sh?.anims.idle || { fps: st.anim === 'idle' ? 3 : st.anim === 'run' ? 12 : 8, loop: !st.sceneAnim, dirs: { down: [[0, 0], [1, 0], [2, 0], [3, 0]] } };
    const frames = dirFrames(animDef, viewDir(a));
    st.t += dt;
    const rawIdx = Math.floor(st.t * animDef.fps);
    if (animDef.loop !== false) {
      st.frameIdx = rawIdx % Math.max(1, frames.length);
    } else if (rawIdx >= frames.length) {
      st.anim = animDef.next || 'idle';
      st.sceneAnim = false;
      st.t = 0; st.frameIdx = 0;
    } else {
      st.frameIdx = rawIdx;
    }
  }
}

/** Простая пиксельная заглушка-силуэт 16×32 (или 24×32 с лисьими ушками/хвостом), пока нет PNG листа. */
function drawStubActor(g, actor, X, Y) {
  const c = actor.look || {};
  const feat = c.feat || [];
  const isFox = feat.includes('fox');
  const isCat = actor.char === 'cat_murka' || actor.id === 'murka';
  const st = spriteState(actor);
  const dir = actor.dir || 'down';
  const walk = st.anim === 'walk' || st.anim === 'run';
  const step = walk ? ([1, 0, -1, 0][st.frameIdx % 4]) : 0;
  const breathe = !walk && (st.frameIdx % 2 === 1) ? 1 : 0;
  const crouch = st.anim === 'pick' || st.anim === 'sit' ? 3 : 0;

  if (isCat) {
    R(g, X - 4, Y - 7, 8, 5, '#1d1826');
    R(g, X - 3, Y - 10, 6, 4, '#2a2336');
    R(g, X - 3, Y - 12, 2, 2, '#2a2336');
    R(g, X + 1, Y - 12, 2, 2, '#2a2336');
    if (dir !== 'up') { R(g, X - 2, Y - 9, 1, 1, '#f2c14e'); R(g, X + 1, Y - 9, 1, 1, '#f2c14e'); }
    return;
  }

  const out = '#120d1a';
  const hair = c.hair || c.color || '#6a5a7a';
  const skin = c.skin || '#eac6aa';
  const top = c.top || c.color || '#4a4466';
  const bot = c.bottom || '#241e30';

  // Хвост сзади/сбоку у лисы
  if (isFox && dir !== 'down') {
    const tx = dir === 'left' ? X + 4 : dir === 'right' ? X - 9 : X + 2;
    R(g, tx, Y - 11 + crouch, 5, 5, '#d96b2c');
    R(g, tx + (dir === 'left' ? 3 : 0), Y - 10 + crouch, 2, 3, '#fff0dc');
  }
  // Ноги (шаг по кадрам)
  const lOff = step > 0 ? -1 : 0, rOff = step < 0 ? -1 : 0;
  R(g, X - 4, Y - 8 + lOff, 3, 7 - lOff, out);
  R(g, X + 1, Y - 8 + rOff, 3, 7 - rOff, out);
  R(g, X - 3, Y - 7 + lOff, 2, 5 - lOff, bot);
  R(g, X + 1, Y - 7 + rOff, 2, 5 - rOff, bot);
  // Туловище в тёмном контуре
  const ty = Y - 17 + breathe + crouch;
  R(g, X - 6, ty - 1, 12, 10 - crouch, out);
  R(g, X - 5, ty, 10, 8 - crouch, top);
  if (c.vest) R(g, X - 4, ty + 1, 8, 6 - crouch, c.vest);
  // Голова + направление взгляда
  const hy = Y - 27 + breathe + crouch;
  R(g, X - 6, hy - 1, 12, 11, out);
  R(g, X - 5, hy, 10, 9, hair);
  if (dir === 'down') {
    R(g, X - 4, hy + 3, 8, 6, skin);
    R(g, X - 3, hy + 5, 2, 2, '#1a1222');
    R(g, X + 1, hy + 5, 2, 2, '#1a1222');
  } else if (dir === 'left') {
    R(g, X - 5, hy + 3, 5, 6, skin);
    R(g, X - 4, hy + 5, 2, 2, '#1a1222');
  } else if (dir === 'right') {
    R(g, X, hy + 3, 5, 6, skin);
    R(g, X + 2, hy + 5, 2, 2, '#1a1222');
  }
  // Лисьи уши
  if (isFox) {
    R(g, X - 5, hy - 4, 3, 3, out); R(g, X - 4, hy - 3, 2, 2, hair);
    R(g, X + 2, hy - 4, 3, 3, out); R(g, X + 2, hy - 3, 2, 2, hair);
  }
}

/** Рисует персонажа кадровым спрайтом 1:1 в целых координатах (x, y) — точка у ступней. */
export function drawActorSprite(g, actor, x, y, { alpha = 1, allowStub = true } = {}) {
  // зверьки и прочие мелкие существа рисуют себя сами (например, голубь в world/pigeon.js)
  if (actor.draw) { actor.draw(g, Math.round(x * 2) / 2, Math.round(y * 2) / 2); return true; }
  // scale — во сколько раз лист детальнее мира (48×64 при scale 2 = 24×32 логических px)
  const X = Math.round(x * 2) / 2;
  let Y = Math.round(y * 2) / 2;
  const sh = getPxSheet(actorSheetId(actor));
  const ga = g.globalAlpha;
  g.imageSmoothingEnabled = false;
  g.globalAlpha = ga * alpha;

  if (sh && sh.img) {
    const st = spriteState(actor);
    const dir = viewDir(actor);
    const anim = sh.anims[st.anim] || sh.anims.idle;
    const list = dirFrames(anim, dir);
    const [col, row] = list[st.frameIdx % list.length] || [0, 0];
    // Покачивание при шаге нарисовано в самих кадрах: ноги стоят на земле, корпус чуть оседает на каждом шаге.
    const sx = col * sh.fw, sy = row * sh.fh, k = sh.scale || 1;
    const dw = sh.fw / k, dh = sh.fh / k, ax = (sh.anchorX + (sh.anchorDX?.[dir] || 0)) / k, fy = sh.footY / k;
    const flip = sh.flipLeft && dir === 'left';
    if (flip) {
      g.save();
      g.translate(X, Y);
      g.scale(-1, 1);
      g.drawImage(sh.img, sx, sy, sh.fw, sh.fh, -ax, -fy, dw, dh);
      g.restore();
    } else {
      g.drawImage(sh.img, sx, sy, sh.fw, sh.fh, X - ax, Y - fy, dw, dh);
    }
    g.globalAlpha = ga;
    return true;
  }

  if (allowStub) {
    drawStubActor(g, actor, X, Y);
    g.globalAlpha = ga;
    return true;
  }
  g.globalAlpha = ga;
  return false;
}
