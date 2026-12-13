// Меню отладки (F3): перемещение по всем локациям и к началу ночей сюжета, смена цели задания.
// Пока режим отладки включён, автосохранение выключено — настоящее сохранение игрока не перезаписывается.
// Выход — кнопка «Выйти из отладки» (перезапуск на титульный экран, дальше «Продолжить» из своего сохранения).
import { D, G, S } from '../core/state.js';
import { go } from '../core/scenes.js';
import { runScript } from '../story/runtime.js';
import { updateHud, toast } from './hud.js';

let el = null;

/** Точки входа в каждую локацию: куда ведут двери с других карт (читаем прямо из .tmj, карты не строим). */
function entries() {
  const res = {};
  for (const def of Object.values(D.mapDefs)) {
    for (const l of def.layers || []) {
      for (const o of l.objects || []) {
        if ((o.type || o.class) !== 'door') continue;
        const p = Object.fromEntries((o.properties || []).map((q) => [q.name, q.value]));
        if (p.to && D.mapDefs[p.to] && !res[p.to] && p.tx != null) res[p.to] = { x: +p.tx, y: +p.ty, dir: p.dir };
      }
    }
  }
  // тайники и прочие карты без входящих дверей: ставим у их собственного выхода
  for (const [id, def] of Object.entries(D.mapDefs)) {
    if (res[id]) continue;
    for (const l of def.layers || []) for (const o of l.objects || []) {
      if ((o.type || o.class) === 'door' && !res[id]) res[id] = { x: Math.floor(o.x / 16), y: Math.floor(o.y / 16) - 1, dir: 'up' };
    }
  }
  return res;
}

const STORY = [
  ['Пролог: утро дома', async () => { await go('home', 3, 3, 'left'); }],
  ['Пролог: вечер и автобус', async () => { S.flags.got_bag = S.flags.got_pie = S.flags.got_letter = true; await go('village', 38, 14, 'right'); runScript('prologue_evening'); }],
  ['Приезд в Неоград', async () => { S.flags.got_bag = S.flags.got_pie = S.flags.got_letter = true; S.quest = 'bus'; await go('city', 3, 12, 'right'); }],
  ['Клуб «Неон»', async () => { S.flags.city_intro = true; S.quest = 'neon'; await go('party', 10, 11, 'up'); }],
  ['Ночь 2 — начало', async () => { await runScript('n2_start'); }],
  ['Ночь 3 — начало', async () => { await runScript('n3_start'); }],
  ['Станция «Лисья тропа»', async () => { S.quest = 'night3_station'; await go('station', 3, 3, 'down'); }],
  ['Тайный зал', async () => { await go('sanctum'); }],
  ['Финал главы (выбор за спиной)', async () => { await go('sanctum'); runScript('fin_start'); }],
  ['Бой: крыши (с начала)', async () => { runScript([{ brawl: 'rooftops' }]); }],
  ['Бой: босс Глыба', async () => { runScript([{ brawl: 'rooftops' }]); setTimeout(() => window.__brawl?.tp(4760, 250), 1500); }],
  ['Бой: станция', async () => { runScript([{ brawl: 'station_chase' }]); }],
];

function btn(label, onClick) {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = 'display:block;width:100%;text-align:left;margin:2px 0;padding:6px 10px;font:14px "JetBrains Mono",monospace;background:#2a2238;color:#f3e9ff;border:1px solid #5a4a78;border-radius:4px;cursor:pointer';
  b.onmouseenter = () => { b.style.background = '#43355c'; };
  b.onmouseleave = () => { b.style.background = '#2a2238'; };
  b.onclick = onClick;
  return b;
}
function section(title) {
  const h = document.createElement('div');
  h.textContent = title;
  h.style.cssText = 'margin:12px 0 4px;color:#ffb36b;font:bold 13px "JetBrains Mono",monospace;text-transform:uppercase;letter-spacing:1px';
  return h;
}
async function travel(fn) {
  closeDevMenu();
  if (!G.devTravel) { G.devTravel = true; toast('Режим отладки: автосохранение выключено'); }
  G.movers = [];
  await fn();
  updateHud();
}

/** Меню отладки есть только у разработчика: запуск из папки проекта (?dev) или локальный сервер. */
export const DEV = typeof location !== 'undefined' && (/[?&]dev\b/.test(location.search) || ['localhost', '127.0.0.1'].includes(location.hostname));

export function devMenuOpen() { return G.panel === 'dev'; }

export function openDevMenu() {
  if (G.mode !== 'play' || G.panel) return;
  if (G.busy) { toast('Меню отладки откроется, когда закончится сцена'); return; }
  G.panel = 'dev';
  el = document.createElement('div');
  el.id = 'devmenu';
  el.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(8,5,14,.72);display:flex;align-items:center;justify-content:center';
  const box = document.createElement('div');
  box.style.cssText = 'width:min(760px,92vw);max-height:86vh;overflow:auto;background:#17121f;border:2px solid #6b5a8c;border-radius:8px;padding:14px 18px;color:#f3e9ff;font:14px "JetBrains Mono",monospace;box-shadow:0 10px 40px #000';
  const head = document.createElement('div');
  head.innerHTML = '<b>Отладка — перемещение</b> <span style="opacity:.6">(F3, клавиша слева от 1 или Esc — закрыть)</span>';
  box.appendChild(head);
  const cols = document.createElement('div');
  cols.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:0 18px';
  const left = document.createElement('div'), right = document.createElement('div');
  cols.append(left, right); box.appendChild(cols);

  left.appendChild(section('Локации'));
  const ent = entries();
  for (const id of Object.keys(D.mapDefs)) {
    const name = D.game.places?.[id] || id;
    const e = ent[id] || {};
    left.appendChild(btn(name, () => travel(() => go(id, e.x, e.y, e.dir))));
  }

  right.appendChild(section('Сюжет'));
  for (const [label, fn] of STORY) right.appendChild(btn(label, () => travel(fn)));

  right.appendChild(section('Цель задания'));
  for (const [id, q] of Object.entries(D.quests)) {
    right.appendChild(btn((S.quest === id ? '▶ ' : '') + q.text.split(' — ')[0], () => { S.quest = id; updateHud(); closeDevMenu(); }));
  }

  box.appendChild(section('Выход'));
  box.appendChild(btn('Выйти из отладки (вернуться в главное меню, своё сохранение не тронуто)', () => location.reload()));
  const note = document.createElement('div');
  note.style.cssText = 'margin-top:8px;opacity:.6;font-size:12px';
  note.textContent = 'После перемещения автосохранение выключено, чтобы не испортить настоящее прохождение. Сюжетные сцены локаций запускаются как обычно.';
  box.appendChild(note);
  el.appendChild(box);
  el.addEventListener('mousedown', (e) => { if (e.target === el) closeDevMenu(); });
  document.body.appendChild(el);
}

export function closeDevMenu() {
  if (el) { el.remove(); el = null; }
  if (G.panel === 'dev') G.panel = null;
}

export function toggleDevMenu() { if (!DEV) return; if (devMenuOpen()) closeDevMenu(); else openDevMenu(); }
