// Иллюстрации в ключевых сценах (элемент визуальной новеллы).
// Сценарий: {"cg":"cg03_dasha_zont"} — плавно показать картинку на весь экран (диалог идёт поверх),
// {"cg":"id","fx":"zoom"|"pan"|"panr"|"still"} — медленный наезд / панорама; {"cg":null} — убрать.
// Картинки: assets/cg/<id>.png, 640×360 (рисуются в 320×180). Нет файла — команда тихо пропускается.
// Открытые картинки запоминаются для «Альбома» (localStorage, общие для всех сохранений).
import { W, H } from '../engine/util.js';
import { G } from '../core/state.js';

const CACHE = {};
const FADE = 0.6;
export const ALBUM = [
  ['cg01_mama_ogorod', 'Мама в огороде'], ['cg02_avtobus', 'Автобус в тумане'], ['cg03_dasha_zont', 'Даша под зонтом'],
  ['cg04_naberezhnaya', 'Фонари как бусы'], ['cg05_kai_neon', 'Кай в «Неоне»'], ['cg06_krysha', 'Крыша после погони'],
  ['cg07_stuk_v_dver', 'Стук в дверь'], ['cg08_vera_zerkalo', 'Вера в зеркале'], ['cg09_kletka', 'Пустая клетка'],
  ['cg10_ne_oborachivaysya', 'Не оборачивайся'], ['cg11_rassvet_most', 'Рассвет на Лунном мосту'], ['cg12_obeshchanie', 'Обещание']
];

function load(id) {
  if (CACHE[id] !== undefined) return CACHE[id];
  CACHE[id] = new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = `assets/cg/${id}.png`;
  });
  return CACHE[id];
}
export function preloadCG(ids) { for (const id of ids) load(id); }

export async function setCG(id, fx) {
  if (!id) { if (G.cg?.cur) G.cg = { prev: G.cg.cur, cur: null, t: 0 }; return; }
  const im = await load(id);
  if (!im) return;                                   // картинки ещё нет — сцена идёт как раньше
  unlock(id);
  G.cg = { prev: G.cg?.cur || null, cur: { im, id, fx: fx || 'zoom', t0: performance.now() / 1000 }, t: 0 };
  await new Promise((r) => setTimeout(r, FADE * 1000));
}
export function clearCG() { G.cg = null; }

function drawOne(g, c, a) {
  if (!c || a <= 0) return;
  const el = performance.now() / 1000 - c.t0, k = Math.min(1, el / 14);
  let s = 1, dx = 0;
  if (c.fx === 'zoom') s = 1 + 0.06 * k;
  if (c.fx === 'pan') { s = 1.08; dx = (0.5 - k) * W * 0.06; }
  if (c.fx === 'panr') { s = 1.08; dx = (k - 0.5) * W * 0.06; }
  const w = W * s, h = H * s;
  g.globalAlpha = a;
  g.drawImage(c.im, Math.round((W - w) / 2 + dx), Math.round((H - h) / 2), Math.round(w), Math.round(h));
  g.globalAlpha = 1;
}
export function drawCG(g, dt) {
  const s = G.cg; if (!s) return;
  s.t += dt;
  const a = Math.min(1, s.t / FADE);
  if (s.prev) drawOne(g, s.prev, s.cur ? 1 : 1 - a);
  if (s.cur) drawOne(g, s.cur, a);
  if (!s.cur && a >= 1) G.cg = null;
}

// ---------- альбом ----------
const KEY = 'lp_album';
export function albumSeen() { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return new Set(); } }
function unlock(id) { try { const s = albumSeen(); if (!s.has(id)) { s.add(id); localStorage.setItem(KEY, JSON.stringify([...s])); } } catch {} }
