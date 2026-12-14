// Дневник и сумка: вкладки вещей/улик/доски/людей, подсказки Алёны, соединение предметов.
// Состояние (вкладка, выбор, INV) живёт только здесь; ui/panels.js работает через экспортированные функции.
import { esc } from '../engine/util.js';
import { sfx } from '../engine/audio.js';
import { look, drawIcon } from '../engine/sprites.js';
import { renderPortrait } from '../engine/portraits.js';
import { check } from '../story/script.js';
import { give } from '../story/runtime.js';
import { boardHTML, boardLink, boardReady } from '../story/detective.js';
import { $, D, S } from '../core/state.js';
import { autosave } from '../core/scenes.js';
import { updateHud, toast } from './hud.js';

let journalTab = 'quest', journalSel = null, readOpen = false;
const INV = { sel: null, combine: null, msg: null, read: false };

// Клики по кнопкам дневника и сумки (data-a); true — клик обработан здесь.
export function onJournalClick(a, b) {
  if (a === 'tab') { journalTab = b.dataset.t; journalSel = null; readOpen = false; sfx('ui'); renderJournal(); }
  else if (a === 'pick') { journalSel = b.dataset.id; readOpen = false; S.seen[journalSel] = true; sfx('item'); renderJournal(); updateHud(); }
  else if (a === 'read') { readOpen = !readOpen; sfx('journal'); renderJournal(); }
  else if (a === 'iv-pick') { const id = b.dataset.id; if (INV.combine && INV.combine !== id) combine(INV.combine, id); else { INV.sel = id; INV.combine = null; INV.msg = null; INV.read = false; S.seen[id] = true; sfx('item'); renderInv(); updateHud(); } }
  else if (a === 'bd-link') { const id = b.dataset.id, c = boardLink(id); renderJournal(c); $('#panel').querySelector(`[data-case="${id}"]`)?.scrollIntoView({ block: 'nearest' }); }
  else if (a === 'iv-read') { INV.read = !INV.read; sfx('journal'); renderInv(); }
  else if (a === 'iv-comb') { INV.combine = INV.sel; INV.msg = null; sfx('select'); renderInv(); }
  else if (a === 'iv-cancel') { INV.combine = null; sfx('uiBack'); renderInv(); }
  else return false;
  return true;
}
export function resetRead() { readOpen = false; }
export function openInv() { INV.combine = null; INV.msg = null; renderInv(); }

export function alenaHint() {
  if (!S) return '';
  if (boardReady()) return 'Кажется, улики складываются в картину. На вкладке «Доска» их можно связать.';
  const has = (id) => S.inv.includes(id) || S.clues.includes(id);
  if (S.quest === 'pack') {
    const miss = [];
    if (!S.flags.got_bag) miss.push('сумку из сундука в комнате');
    if (!S.flags.got_pie) miss.push('попрощаться с мамой в огороде');
    if (!S.flags.got_letter) miss.push('забрать письмо Даши у деда Ефима, он рыбачит у пруда');
    if (miss.length) return `Нужно не забыть: ${miss.join(', ')}.` + (!S.flags.got_hairpin && S.scene === 'home' ? ' А ещё под зеркалом что-то блестело…' : '');
    return 'Кажется, всё собрано! Пора к остановке на востоке.';
  }
  if (S.quest === 'bus') {
    if (has('charm') && has('ribbon') && !has('amulet')) return 'У меня есть лисий оберег и красная лента. В сумке (I) их можно соединить.';
    return 'Автобусная остановка на востоке деревни, за мостом.' + (!has('charm') && !has('amulet') ? ' По пути можно заглянуть к мшистому камню-оберегу у огорода.' : '');
  }
  if (S.quest === 'neon') {
    if (S.flags.saw_hood && !has('clue_drain') && S.scene === 'city') return 'Что этот тип в капюшоне делал у машины? Лисье чутьё (V) может показать следы, которых не видно глазами.';
    if (has('hairpin') && has('wire') && !has('lockpick')) return 'Шпилька и проволока в сумке (I) могут пригодиться, если скрутить их вместе.';
    if (S.flags.saw_hood && has('napkin') && has('pen') && !has('clue_plate')) return 'Я видела странного типа у красной машины. Можно записать её номер на салфетке ручкой (I).';
    if (!S.flags.saw_hood) return 'Клуб «Неон» на северо-востоке улицы, за зеброй. Заодно стоит присмотреться к переулку и машинам у входа.';
    return 'Пора заглянуть внутрь клуба «Неон»: дверь под розовой вывеской.';
  }
  if (S.scene === 'party' && S.flags.got_wrench && !has('clue_chip')) return S.flags.bt_done ? 'Бармен сказал: тот тип бросил жетон в диван у служебной двери. Чутьё (V) поможет найти.' : 'Тот тип весь вечер сидел на диване у служебки. Стоит присмотреться чутьём (V) или расспросить бармена.';
  if (S.quest === 'mia') return 'Даша ждёт у барной стойки слева. Пора поздороваться!';
  if (S.quest === 'kai') return 'Кай стоит в верхней части зала, у окна с видом на улицу.';
  if (S.quest === 'leave') {
    if (has('clue_leak') && has('wrench') && !has('clue_brakes')) return 'Стоит сопоставить маслянистую лужу и найденный ключ на 10 в сумке (I). Картина как-то тревожно складывается…';
    if (has('hairpin') && has('wire') && !has('lockpick')) return 'В сумке лежат шпилька и проволока. На всякий случай их можно соединить в отмычку.';
    return 'Кай ждёт у выхода внизу клуба. Пора ехать к Лунному мосту.';
  }
  if (S.quest === 'mia_yard') return 'Зоя Павловна стоит у подъезда Даши. Может, у неё есть запасной ключ? Заодно стоит расспросить парня у гаражей.';
  if (S.quest === 'mia_apt') return 'Осмотрю пробковую доску в комнате, мусорное ведро и кошачью миску на кухне, а в ванной прислушаюсь к лисьему чутью (V).';
  if (S.quest === 'night2_leads') return 'Четыре зацепки из квартиры ведут в город: калитка во дворе Даши выведет к проявочной «Негатив», архиву газеты, подвалу «Монеты» и приёмной полиции.';
  if (S.quest === 'night2_board') return 'Все нити второй ночи собраны. Свяжу выводы на вкладке «Доска» (C) и вернусь переночевать в квартиру Даши.';
  if (S.quest === 'night3_low') return 'Дорога ведёт в Нижний город к реке: дед Лука знает старые сказки о Шёпоте, а в часовне должен быть спуск вниз.';
  if (S.quest === 'night3_station') return 'Станция «Лисья тропа». Чутьё (V) покажет старый след вдоль платформы, а за вагоном темнеет проход глубже под землю.';
  if (S.quest === 'night3_sanctum') return 'Тайный зал под станцией. Осмотрю клетку и дневник на каменном столе.';
  return '';
}

// ---------- подсказки про тайники ----------
// Первый раз в дневнике на этой карте: намёк. Со второго раза: где именно и что для этого нужно.
export function noteJournalOpen() { const k = 'jopen_' + S.scene; S.vars[k] = (S.vars[k] || 0) + 1; }
function secretHint() {
  const f = S.flags, has = (id) => S.inv.includes(id) || S.clues.includes(id);
  const exact = (S.vars['jopen_' + S.scene] || 0) >= 2;
  const H = {
    village: !f.sec_den_seen && ['В детстве я искала в Логе тайную нору. Мама говорила «туда не лазь». Где в деревне самые старые корни?',
      'Старый дуб посреди деревни. У его корней лисье чутьё (V) покажет следы, они уходят под землю.'],
    city: !f.sec_zarya_seen && ['Кинотеатр «Заря» закрыт лет десять. Но к его служебной двери кто-то протоптал дорожку.',
      has('lockpick') ? 'Служебная дверь «Зари» в переулке между домами. Отмычка у меня есть, чутьё (V) покажет царапины у замка.'
        : 'Служебная дверь «Зари» в переулке между домами. Без ключа не открыть, но из шпильки и проволоки в сумке (I) выйдет отмычка.'],
    party: !f.sec_neon_seen && ['В «Неоне» откуда-то тянет холодом, хотя все окна закрыты.',
      'Зеркальная панель у бара слева. Чутьё (V) покажет на стекле отпечаток ладони.'],
    mia_yard: !f.sec_basement_seen && ['Мурка всё время ныряет в подвальное окошко. Куда она ходит?',
      f.got_film_roll ? 'Подвальное окошко во дворе. Мурка сыта и покажет дорогу, чутьё (V) подскажет, где окошко.'
        : 'Подвальное окошко во дворе. Одна я туда не полезу, а Мурка проведёт, если её покормить: миска на кухне у Даши.'],
    bar: !f.sec_promise_seen && ['Под стеклом столика у окна записки-обещания. Одна из них новее остальных.',
      f.promise_clue ? 'Третья полка с бутылками за стойкой. Одна бутылка без даты.' : 'Столик у окна. Присмотрись к запискам под стеклом ещё раз, и ещё.'],
    lowtown: !f.sec_shrine_seen && ['В Нижнем городе за какой-то решёткой мерцает тёплый свет. Как от свечей.',
      'Ливневая решётка в тупике справа, чутьё (V). Внутри пригодятся оберег на ленте и все лисички, что найду по дороге.'],
  };
  const h = H[S.scene];
  return h ? h[exact ? 1 : 0] : '';
}

export function renderJournal(linked) {
  const el = $('#panel');
  const tabs = [['quest', 'Задания'], ['item', 'Вещи'], ['clue', 'Улики'], ['board', 'Доска'], ['people', 'Люди']];
  const ids = journalTab === 'item' ? S.inv : journalTab === 'clue' ? S.clues : [];
  if ((journalTab === 'item' || journalTab === 'clue') && !journalSel && ids.length) { journalSel = ids[ids.length - 1]; S.seen[journalSel] = true; }
  let body;
  if (journalTab === 'quest') {
    const q = D.quests[S.quest];
    if (!q) body = '<p class="empty">Сейчас никаких заданий.</p>';
    else {
      const [head, ...rest] = q.text.split(' — ');
      body = `<div class="jq"><small>${esc(q.chapter)}</small><h3>${esc(head)}</h3>${rest.length ? `<p class="jq-where">${esc(rest.join(' — '))}</p>` : ''}
        ${q.steps ? `<ul class="jq-steps">${q.steps.map((s) => `<li class="${S.flags[s.flag] ? 'ok' : ''}">${esc(s.t)}</li>`).join('')}</ul>` : ''}</div>`;
    }
  } else if (journalTab === 'board') {
    body = boardHTML() + (linked ? `<div class="iv-msg ok"><div class="por-box" data-por="${esc(D.game.player)}" data-emo="${esc(linked.e || 'think')}"></div><p>${esc(linked.say)}</p></div>` : '');
  } else if (journalTab === 'people') {
    body = `<div class="people">${Object.entries(D.game.relations).map(([k, n]) => `<div class="person"><div class="por-box" data-por="${k}"></div><div><b>${esc(n)}</b><span class="hearts">${'♥'.repeat(Math.max(0, S.rel[k] || 0))}<i>${'♥'.repeat(Math.max(0, 5 - (S.rel[k] || 0)))}</i></span></div></div>`).join('')}</div>`;
  } else if (!ids.length) {
    body = `<p class="empty">${journalTab === 'clue' ? 'Пока ни одной улики. Осматривайте всё подозрительное.' : 'Сумка пуста. Пока.'}</p>`;
  } else {
    const it = D.items[journalSel] || {};
    body = `<div class="jl">${ids.map((id) => `<button class="ji ${id === journalSel ? 'on' : ''} ${S.seen[id] === false ? 'new' : ''}" data-a="pick" data-id="${esc(id)}"><canvas data-icon="${esc(D.items[id]?.icon || '')}" width="32" height="32"></canvas><span>${esc(D.items[id]?.name || id)}</span></button>`).join('')}</div>
      <div class="jd"><canvas class="big" data-icon="${esc(it.icon || '')}" width="32" height="32"></canvas><h3>${esc(it.name || '')}</h3>
      <p>${esc(it.desc || '')}</p>${it.read ? `<button data-a="read" class="ghost small">${readOpen ? 'Свернуть' : 'Прочитать'}</button>${readOpen ? `<blockquote>${esc(it.read)}</blockquote>` : ''}` : ''}
      ${it.note ? `<p class="note">${esc(it.note)}</p>` : ''}</div>`;
  }
  const thought = journalTab === 'board' ? '' : alenaHint();
  const secret = journalTab === 'quest' ? secretHint() : '';
  el.innerHTML = `<div class="card journal"><div class="jh"><h2>Дневник Алёны</h2><button data-a="close" class="ghost small">Закрыть</button></div>
    <div class="tabs">${tabs.map(([k, n]) => `<button data-a="tab" data-t="${k}" class="${k === journalTab ? 'on' : ''}">${n}${k === 'board' ? (boardReady() ? '<em></em>' : '') : k !== 'people' && k !== 'quest' && (k === 'item' ? S.inv : S.clues).some((id) => S.seen[id] === false) ? '<em></em>' : ''}</button>`).join('')}</div>${body}${thought ? `<div class="j-hint"><b>Мысль Алёны:</b>${esc(thought)}</div>` : ''}${secret ? `<div class="j-hint secret"><b>Лисье чутьё:</b>${esc(secret)}</div>` : ''}</div>`;
  el.querySelectorAll('canvas[data-icon]').forEach((c) => { const x = c.getContext('2d'); drawIcon(x, c.dataset.icon); });
  el.querySelectorAll('[data-por]').forEach((c) => renderPortrait(c, c.dataset.por, look(c.dataset.por, S), c.dataset.emo || ((S.rel[c.dataset.por] || 0) >= 2 ? 'happy' : 'calm')));
  updateHud();
}

// ---------------- сумка и соединение предметов ----------------
const BAG_TOOLS = new Set(['hairpin', 'wire', 'lockpick', 'napkin', 'pen', 'glowstick', 'ribbon', 'charm', 'amulet', 'wrench', 'pistol', 'recorder']);
const BAG_KEYS = new Set(['bag', 'pie', 'letter', 'photo', 'key_mia', 'key_desk', 'tape_1', 'tape_2', 'film_roll', 'diary_page', 'diary_mia', 'diary_last_page', 'fox_mark']);
function sortBag(ids) {
  const g = { keys: [], tools: [], found: [], fox: [], misc: [] };
  for (const id of ids) {
    if (id.startsWith('fox_charm_')) g.fox.push(id);
    else if (id.startsWith('sec_') || id === 'aim_badge') g.found.push(id);
    else if (BAG_KEYS.has(id)) g.keys.push(id);
    else if (BAG_TOOLS.has(id)) g.tools.push(id);
    else g.misc.push(id);
  }
  g.fox.sort((a, b) => parseInt(a.slice(10)) - parseInt(b.slice(10)));
  return [['Важное', g.keys], ['Инструменты', g.tools], ['Разное', g.misc], ['Находки из тайников', g.found], [`Лисички ${g.fox.length}/13`, g.fox]].filter(([, l]) => l.length);
}
export function renderInv() {
  const el = $('#panel'), ids = [...S.inv, ...S.clues];
  if (!ids.includes(INV.sel)) { INV.sel = ids[ids.length - 1] || null; INV.read = false; }
  if (INV.sel) S.seen[INV.sel] = true;
  const it = D.items[INV.sel] || {};
  // вещи, у которых в сумке уже есть пара для соединения (и рецепт ещё не сделан) — помечаются ✦
  const have = new Set(ids), mix = new Map();
  for (const r of (D.recipes?.list || [])) {
    if (!have.has(r.a) || !have.has(r.b) || have.has(r.out) || (r.need && !check(r.need, S))) continue;
    mix.set(r.a, r.b); mix.set(r.b, r.a);
  }
  const slot = (id) => { const v = D.items[id] || {}; return `<button class="iv-slot ${mix.has(id) ? 'mix' : ''} ${id === INV.sel ? 'on' : ''} ${id === INV.combine ? 'held' : ''} ${v.type === 'clue' ? 'clue' : ''} ${S.seen[id] === false ? 'new' : ''}" data-a="iv-pick" data-id="${esc(id)}" draggable="true" title="${esc(v.name || id)}"><canvas data-icon="${esc(v.icon || '')}" width="32" height="32"></canvas><span>${esc(v.name || id)}</span></button>`; };
  const empty = (n) => Array.from({ length: n }, () => '<div class="iv-slot empty"></div>').join('');
  // Сумка разложена по полочкам: Алёна любит, когда всё на своём месте
  const groups = sortBag(S.inv);
  const items = groups.map(([title, list]) => `<h3>${esc(title)}</h3><div class="iv-grid">${list.map(slot).join('')}</div>`).join('') || `<div class="iv-grid">${empty(8)}</div>`;
  const clues = S.clues.map(slot).join('');
  const msg = INV.msg ? `<div class="iv-msg ${INV.msg.ok ? 'ok' : ''}"><div class="por-box" data-por="${esc(D.game.player)}" data-emo="${esc(INV.msg.e || 'calm')}"></div><p>${esc(INV.msg.t)}</p></div>` : '';
  const hint = INV.combine ? `<p class="iv-hint">Соединить «${esc(D.items[INV.combine]?.name || '')}» с… — выберите вторую вещь или перетащите одну на другую.</p>` : (mix.size ? '<p class="iv-hint">✦ — эти вещи можно соединить друг с другом. Перетащите одну на другую или нажмите «Соединить с…».</p>' : '<p class="iv-hint dim">Сейчас соединять нечего. Когда у двух вещей появится пара, они загорятся значком ✦.</p>');
  el.innerHTML = `<div class="card inv"><div class="jh"><h2>Сумка Алёны</h2><button data-a="close" class="ghost small">Закрыть</button></div>
    <div class="iv-body"><div class="iv-grid-wrap">${items}${clues ? `<h3>Улики</h3><div class="iv-grid">${clues}</div>` : ''}</div>
    <div class="iv-side">${INV.sel ? `<canvas class="big" data-icon="${esc(it.icon || '')}" width="32" height="32"></canvas><h3>${esc(it.name || '')}</h3><p class="kind">${it.type === 'clue' ? 'Улика' : 'Вещь'}</p><p>${esc(it.desc || '')}</p>${mix.has(INV.sel) ? `<p class="iv-pair">✦ Можно соединить с: <b>${esc(D.items[mix.get(INV.sel)]?.name || '')}</b></p>` : ''}${it.read && INV.read ? `<div class="iv-read">${esc(it.read)}</div>` : ''}${it.note ? `<p class="note">${esc(it.note)}</p>` : ''}
      <div class="iv-act">${INV.combine ? '<button data-a="iv-cancel" class="ghost small">Отмена</button>' : '<button data-a="iv-comb" class="small">Соединить с…</button>'}${it.read ? `<button data-a="iv-read" class="ghost small">${INV.read ? 'Свернуть' : 'Прочитать'}</button>` : ''}</div>` : '<p class="empty">Сумка пуста.</p>'}</div></div>${hint}${msg}</div>`;
  el.querySelectorAll('canvas[data-icon]').forEach((c) => drawIcon(c.getContext('2d'), c.dataset.icon));
  el.querySelectorAll('[data-por]').forEach((c) => renderPortrait(c, c.dataset.por, look(c.dataset.por, S), c.dataset.emo));
  el.querySelectorAll('.iv-slot[draggable]').forEach((b) => {
    b.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', b.dataset.id); b.classList.add('drag'); });
    b.addEventListener('dragend', () => b.classList.remove('drag'));
    b.addEventListener('dragover', (e) => { e.preventDefault(); b.classList.add('over'); });
    b.addEventListener('dragleave', () => b.classList.remove('over'));
    b.addEventListener('drop', (e) => { e.preventDefault(); const a = e.dataTransfer.getData('text/plain'); if (a && a !== b.dataset.id) combine(a, b.dataset.id); });
  });
  updateHud();
}
export function combine(a, b) {
  const R = D.recipes || { list: [], hints: [], fails: [] };
  const r = R.list.find((k) => (k.a === a && k.b === b) || (k.a === b && k.b === a));
  INV.combine = null;
  if (!r) {
    const h = (R.hints || []).find((k) => (k.a === a && k.b === b) || (k.a === b && k.b === a));
    if (h) { INV.msg = { t: h.t, e: h.e || 'think', ok: true }; sfx('select'); renderInv(); return; }
  }
  if (!r || (r.need && !check(r.need, S))) {
    const f = R.fails || ['Это не соединяется.'];
    INV.msg = { t: r && r.fail ? r.fail : f[Math.floor(Math.random() * f.length)], e: 'think' };
    sfx('uiBack'); renderInv(); return;
  }
  if (S.inv.includes(r.out) || S.clues.includes(r.out)) {
    INV.sel = r.out; INV.msg = { t: 'Я уже это сделала.', e: 'calm' };
    sfx('ui'); renderInv(); return;
  }
  for (const id of [r.a, r.b]) if (!(r.keep || []).includes(id)) { S.inv = S.inv.filter((x) => x !== id); S.clues = S.clues.filter((x) => x !== id); }
  give(r.out, true); S.flags['craft_' + r.out] = true; S.seen[r.out] = false;
  sfx(D.items[r.out]?.type === 'clue' ? 'clue' : 'quest');
  INV.sel = r.out; INV.msg = { t: r.say || `Получилось: ${D.items[r.out]?.name || r.out}`, e: r.e || 'happy', ok: true };
  toast(`${D.items[r.out]?.type === 'clue' ? 'Новая улика' : 'Создано'}: ${D.items[r.out]?.name || r.out}`);
  renderInv(); autosave(true);
}
