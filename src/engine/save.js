// Сохранения: версионированный JSON, 3 ручных слота + автосейв, миграции между версиями.
// Хранилища: Electron → файлы save_<slot>.json в папке пользователя;
// веб-ссылка claude.ai → облако аккаунта (если доступно) + localStorage; обычный браузер → localStorage.
export const SAVE_VERSION = 2;
export const SLOTS = ['auto', '1', '2', '3'];

// Миграции: ключ — версия, ИЗ которой мигрируем.
const MIGRATIONS = {
  // v1 -> v2 (переход на тайловые карты .tmj и продолжение после концовок ночи 1 во вторую ночь)
  1: (s) => {
    const next = { ...s, version: 2 };
    if (next.quest === 'done' && (next.flags?.told_kai || next.flags?.kept_silent) && !next.flags?.night3_done) {
      next.scene = 'mia_yard';
      next.x = 4; next.y = 11; next.dir = 'up';
      next.quest = 'mia_apt';
      next.flags = { ...next.flags, ch1_done: false };
    }
    return next;
  }
};

export function newState(start) {
  return {
    version: SAVE_VERSION, chapter: start.chapter, scene: start.scene,
    x: start.x, y: start.y, dir: start.dir || 'down',
    flags: {}, vars: {}, inv: [], clues: [], rel: {}, look: {}, seen: {},
    quest: start.quest || '', playTime: 0, savedAt: 0, place: ''
  };
}

const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const str = (v, d) => (typeof v === 'string' ? v.slice(0, 200) : d);
const strArr = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string').map((x) => x.slice(0, 60)) : []);
const flatMap = (o, test) => { const r = {}; if (isObj(o)) for (const k of Object.keys(o)) if (test(o[k])) r[k.slice(0, 60)] = o[k]; return r; };

export function migrate(raw) {
  let s = raw;
  if (typeof s === 'string') { try { s = JSON.parse(s); } catch { return null; } }
  if (!isObj(s)) return null;
  let v = num(s.version, 1);
  if (v > SAVE_VERSION) return null; // сейв из более новой версии игры
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v]; if (!m) break;
    s = m(s); v = num(s.version, v + 1);
  }
  return {
    version: SAVE_VERSION, chapter: str(s.chapter, 'prologue'), scene: str(s.scene, ''),
    x: num(s.x, 0), y: num(s.y, 0), dir: ['up', 'down', 'left', 'right'].includes(s.dir) ? s.dir : 'down',
    flags: flatMap(s.flags, (v) => v === true),
    vars: flatMap(s.vars, (v) => typeof v === 'number' || typeof v === 'string'),
    inv: strArr(s.inv), clues: strArr(s.clues),
    rel: flatMap(s.rel, (v) => typeof v === 'number'),
    look: isObj(s.look) ? Object.fromEntries(Object.entries(s.look).filter(([, v]) => isObj(v)).map(([k, v]) => [k, flatMap(v, (x) => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x))])) : {},
    seen: flatMap(s.seen, (v) => v === true),
    quest: str(s.quest, ''), playTime: num(s.playTime, 0), savedAt: num(s.savedAt, 0), place: str(s.place, '')
  };
}

// ---------- хранилища ----------
const LS = 'lisiy-put:save:';
const local = {
  read(slot) { try { return localStorage.getItem(LS + slot); } catch { return null; } },
  write(slot, text) { try { localStorage.setItem(LS + slot, text); return true; } catch { return false; } },
  remove(slot) { try { localStorage.removeItem(LS + slot); } catch {} }
};
const electron = typeof window !== 'undefined' && window.lisiySaves ? window.lisiySaves : null;
let cloud = null; // { col } — коллекция личных документов в облаке claude.ai
const busy = {}, queued = {};

export const Saves = {
  kind() { return electron ? (electron.kind || 'file') : cloud ? 'cloud' : 'local'; },
  async initCloud(onReady) {
    if (electron) return;
    // window.claude может появиться не сразу — ждём до 15 с
    for (let i = 0; i < 30 && !(window.claude && typeof window.claude.use === 'function'); i++) await new Promise((r) => setTimeout(r, 500));
    if (!window.claude || typeof window.claude.use !== 'function') return;
    try {
      const db = await window.claude.use('db'); const user = await window.claude.use('user');
      if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      cloud = { col: db.collection('data/users/' + id) };
      onReady && onReady();
    } catch { cloud = null; }
  },
  async read(slot) {
    let best = null;
    const consider = (text) => { const s = migrate(text); if (s && (!best || s.savedAt > best.savedAt)) best = s; };
    if (electron) { try { consider(await electron.read(slot)); } catch {} }
    consider(local.read(slot));
    if (cloud) {
      try {
        const snap = await withTimeout(cloud.col.doc('slot_' + slot).get(), 8000);
        const d = !snap ? null : typeof snap.data === 'function' ? (snap.exists === false ? null : snap.data()) : (snap.data ?? snap);
        { if (d && typeof d.json === 'string') consider(d.json); }
      } catch {}
    }
    return best;
  },
  async list() {
    const out = {};
    for (const s of SLOTS) out[s] = await this.read(s);
    return out;
  },
  async write(slot, state) {
    const text = JSON.stringify(state);
    local.write(slot, text);
    if (electron) { try { await electron.write(slot, JSON.stringify(state, null, 2)); } catch {} }
    if (cloud) {
      if (busy[slot]) { queued[slot] = text; return true; }
      busy[slot] = true;
      try {
        let t = text;
        while (t) { await cloud.col.doc('slot_' + slot).set({ json: t, savedAt: state.savedAt }); t = queued[slot]; queued[slot] = null; }
      } catch {} finally { busy[slot] = false; }
    }
    return true;
  },
  async remove(slot) {
    local.remove(slot);
    if (electron) { try { await electron.remove(slot); } catch {} }
    if (cloud) { try { await cloud.col.doc('slot_' + slot).delete(); } catch {} }
  }
};
function withTimeout(p, ms) { return Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]); }
