// Достижения: общие для всех сохранений (localStorage lp_ach), как альбом иллюстраций.
// checkAchievements() вызывается при каждом изменении состояния (story/runtime.js → changed) и в конце главы.
import { S, D } from '../core/state.js';
import { toast } from './hud.js';
import { sfx } from '../engine/audio.js';
import { ALBUM, albumSeen } from '../world/cg.js';

const KEY = 'lp_ach';
const f = (k) => !!(S && S.flags[k]);
const clueCount = () => Object.entries(D.items || {}).filter(([, v]) => v.type === 'clue');
// [id, название, описание, условие, скрыто до получения]
export const ACH = [
  ['pie', 'Мамин пирог', 'Взять мамин пирог в дорогу.', () => S.inv.includes('pie') || f('got_pie')],
  ['trust', 'Доверие', 'Рассказать Каю правду о человеке в форме.', () => f('told_kai')],
  ['walk', 'Лисье слово', 'Погулять с Дашей по набережной.', () => f('mia_walk')],
  ['silent', 'Не отзывайся', 'Не открыть дверь голосу Даши.', () => f('n2_door_silent')],
  ['cocktail', 'В тумане', 'Заказать фирменный коктейль в баре.', () => f('bar_cocktail')],
  ['sniper', 'Лиса-снайпер', 'Поставить рекорд в «Тактике».', () => f('aim_champ')],
  ['doom', 'Воспоминание Веры', 'Пройти уровень внутри автомата.', () => f('doom_done'), true],
  ['doom_secret', 'Стена с секретом', 'Найти тайник в воспоминании Веры.', () => f('doom_secret'), true],
  ['debt', 'Расписка порвана', 'Освободить Кая от долга Монете.', () => f('kai_debt_free')],
  ['promise', 'Обещание', 'Найти комнату, которую спрятали только для тебя.', () => f('sec_promise_seen'), true],
  ['secrets', 'Все норы', 'Найти все 5 тайников главы.', () => f('all_secrets') || (S.vars.secrets || 0) >= 5],
  ['charms', 'Тринадцать лисичек', 'Собрать все лисьи безделушки.', () => f('all_charms') || (S.vars.charms || 0) >= 13],
  ['clues', 'Сыщица', 'Найти все улики главы 1.', () => { const c = clueCount(); return c.length > 0 && c.every(([k]) => S.clues.includes(k)); }],
  ['mom', 'Звони маме', 'Быть с мамой ласковой всю главу.', () => (S.rel.mom || 0) >= 2],
  ['still', 'Не оборачивайся', 'Не обернуться на зов за спиной.', () => f('stayed_still'), true],
  ['mark', 'Лисья метка', 'Обернуться на зов за спиной.', () => f('turned_back'), true],
  ['ch1', 'Глава 1 пройдена', 'Узнать, куда увезли Дашу.', () => f('ch1_done')],
  ['album', 'Фотоальбом', 'Открыть все иллюстрации главы.', () => { const s = albumSeen(); return ALBUM.every(([i]) => s.has(i)); }]
];

export function achGot() { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return new Set(); } }
function save(set) { try { localStorage.setItem(KEY, JSON.stringify([...set])); } catch {} }

export function checkAchievements() {
  if (!S) return;
  const got = achGot(); let changed = false;
  for (const [id, name, , test] of ACH) {
    if (got.has(id)) continue;
    let ok = false; try { ok = !!test(); } catch {}
    if (ok) { got.add(id); changed = true; toast('★ Достижение: ' + name); sfx('clue'); }
  }
  if (changed) save(got);
}

export function achHTML(esc) {
  const got = achGot();
  const rows = ACH.map(([id, name, desc, , hidden]) => {
    const ok = got.has(id);
    if (!ok && hidden) return `<li class="ach no"><b>???</b><span>Скрытое достижение</span></li>`;
    return `<li class="ach ${ok ? 'ok' : 'no'}"><b>${ok ? '★ ' : ''}${esc(name)}</b><span>${esc(desc)}</span></li>`;
  }).join('');
  return `<div class="card achs"><h2>Достижения</h2><p class="sub">Получено ${ACH.filter(([i]) => got.has(i)).length} из ${ACH.length}. Общие для всех сохранений.</p><ul class="ach-list">${rows}</ul><button data-a="back" class="ghost">Назад</button></div>`;
}
