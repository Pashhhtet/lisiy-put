// Панели поверх игры: пауза, сохранение/загрузка, настройки, допрос, подтверждение, конец главы.
// Дневник и сумка рисуются в ui/journal.js. Здесь же настройки (SET) и форматирование времени.
import { forInput } from '../engine/input.js';
import { achHTML } from './achievements.js';
import { esc } from '../engine/util.js';
import { noteJournalOpen } from './journal.js';
import { sfx, setVol, getVol } from '../engine/audio.js';
import { Saves, SLOTS } from '../engine/save.js';
import { look, drawIcon } from '../engine/sprites.js';
import { renderPortrait } from '../engine/portraits.js';
import { setTextSpeed } from '../story/dialog.js';
import { $, D, G, S, setS } from '../core/state.js';
import { snapshot, autosave, startGame, newGame } from '../core/scenes.js';
import { updateHud, toast } from './hud.js';
import { showTitle } from './title.js';
import { renderJournal, openInv, resetRead, onJournalClick } from './journal.js';
import { openDocState, clearDocResolve, onDocClick } from './doc-reader.js';
import { cityMapHTML, drawCityMap } from './citymap.js';
import { ALBUM, albumSeen } from '../world/cg.js';
import { REBINDABLE, KEYS as BKEYS, setKey, resetKeys, keyLabel } from '../brawl/keybinds.js';

export const fmtTime = (s) => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} ч ${m} мин` : `${m} мин`; };
export const fmtDate = (t) => { if (!t) return ''; const d = new Date(t); return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); };

// ---------------- панели ----------------
let panelArg = null;
export async function openPanel(kind, arg) {
  G.panel = kind; panelArg = arg || null;
  const el = $('#panel'); el.hidden = false; el.className = 'screen panel-' + kind;
  sfx(kind === 'journal' ? 'journal' : kind === 'inv' ? 'bag' : 'menu');
  if (kind === 'pause') {
    el.innerHTML = `<div class="card menu"><h2>Пауза</h2><p class="sub">${esc(S.place || '')} · ${esc(fmtTime(S.playTime))}</p>
      <button data-a="close">Продолжить</button><button data-a="journal">Дневник</button><button data-a="save">Сохранить</button>
      <button data-a="load">Загрузить</button><button data-a="settings">Настройки</button>${albumSeen().size ? '<button data-a="album">Альбом</button>' : ''}<button data-a="ach">Достижения</button><button data-a="title" class="ghost">Главное меню</button></div>`;
  } else if (kind === 'ach') {
    el.innerHTML = achHTML(esc);
  } else if (kind === 'album') {
    const seen = albumSeen(), view = panelArg && panelArg.view;
    el.innerHTML = view ? `<div class="card album-view"><img src="assets/cg/${esc(view)}.png" alt=""><p>${esc((ALBUM.find(([i]) => i === view) || [])[1] || '')}</p><button data-a="album">Назад к альбому</button></div>`
      : `<div class="card album"><h2>Альбом</h2><p class="sub">Открыто ${ALBUM.filter(([i]) => seen.has(i)).length} из ${ALBUM.length}. Картинки открываются в ключевых моментах истории.</p><div class="al-grid">${ALBUM.map(([i, t]) => seen.has(i) ? `<button data-a="album-view" data-id="${esc(i)}"><img src="assets/cg/${esc(i)}.png" alt=""><span>${esc(t)}</span></button>` : '<div class="al-lock"><span>?</span></div>').join('')}</div><button data-a="back" class="ghost">Назад</button></div>`;
  } else if (kind === 'save' || kind === 'load') {
    el.innerHTML = `<div class="card slots"><h2>${kind === 'save' ? 'Сохранить игру' : 'Загрузить игру'}</h2><div class="list"><p class="sub">Читаю сохранения…</p></div><button data-a="back" class="ghost">Назад</button></div>`;
    const list = await Saves.list(); if (G.panel !== kind) return;
    const rows = SLOTS.filter((s) => kind === 'load' || s !== 'auto').map((s) => {
      const v = list[s];
      const name = s === 'auto' ? 'Автосохранение' : `Слот ${s}`;
      const info = v ? `<b>${esc(v.place || '')}</b><span>${esc(fmtDate(v.savedAt))} · в игре ${esc(fmtTime(v.playTime))}</span>` : '<span>Пусто</span>';
      const dis = kind === 'load' && !v ? 'disabled' : '';
      return `<button class="slot" data-a="${kind}-slot" data-s="${s}" ${dis}><i>${name}</i>${info}</button>`;
    }).join('');
    el.querySelector('.list').innerHTML = rows;
  } else if (kind === 'settings') {
    const v = getVol();
    el.innerHTML = `<div class="card menu settings"><h2>Настройки</h2>
      <label>Музыка <input type="range" min="0" max="1" step="0.05" value="${v.music}" data-set="music"></label>
      <label>Звуки <input type="range" min="0" max="1" step="0.05" value="${v.sfx}" data-set="sfx"></label>
      <label>Эмбиент <input type="range" min="0" max="1" step="0.05" value="${v.amb ?? v.sfx}" data-set="amb"></label>
      <label>Скорость текста <input type="range" min="20" max="90" step="5" value="${SET.speed}" data-set="speed"></label>
      <label>Размер текста <input type="range" min="0.85" max="1.4" step="0.05" value="${SET.ts}" data-set="ts"></label>
      <label class="row"><input type="checkbox" data-set="muted" ${v.muted ? 'checked' : ''}> Без звука</label>
      <button data-a="fullscreen">Во весь экран</button>
      <p class="sub">Клавиши платформера (нажмите кнопку и затем нужную клавишу):</p>
      <div class="keybinds">${REBINDABLE.map(([k, n]) => `<button data-a="rebind" data-k="${k}">${n}: <b>${esc(keyLabel(BKEYS[k][0]))}</b></button>`).join('')}<button data-a="rebind-reset" class="ghost">Сбросить клавиши</button></div>
      <p class="sub keys">Ходить — стрелки · Действие — Z или Enter · Бег — X (держать) · Дневник — C · Лисье чутьё — V · Сумка — I · Меню — Esc</p>
      <button data-a="back" class="ghost">Назад</button></div>`;
  } else if (kind === 'journal') {
    noteJournalOpen();
    renderJournal();
  } else if (kind === 'present') {
    const ids = [...S.clues, ...S.inv];
    el.innerHTML = `<div class="card present"><div class="pr-head"><div class="por-box" data-por="${esc(arg.who || D.game.player)}"></div><div><p class="kicker">Допрос</p><h2>${esc(arg.t)}</h2><p class="sub">Выберите улику или вещь. Неверная — и собеседник закроется.</p></div></div>
      <div class="pr-grid">${ids.map((id) => { const v = D.items[id] || {}; return `<button class="iv-slot ${v.type === 'clue' ? 'clue' : ''}" data-a="pr-pick" data-id="${esc(id)}" title="${esc(v.desc || '')}"><canvas data-icon="${esc(v.icon || '')}" width="32" height="32"></canvas><span>${esc(v.name || id)}</span></button>`; }).join('')}</div>
      <button data-a="pr-none" class="ghost">Ничего не показывать</button></div>`;
    el.querySelectorAll('canvas[data-icon]').forEach((c) => drawIcon(c.getContext('2d'), c.dataset.icon));
    el.querySelectorAll('[data-por]').forEach((c) => renderPortrait(c, c.dataset.por, look(c.dataset.por, S), arg.e || 'cold'));
  } else if (kind === 'inv') {
    openInv();
  } else if (kind === 'citymap') {
    el.innerHTML = cityMapHTML(arg.opts);
    drawCityMap(el.querySelector('.cm-cv'));
  } else if (kind === 'code') {
    arg.digits = arg.digits || Array(String(arg.code).length).fill(0);
    const d = arg.digits.map((v, i) => `<div class="cl-d"><button data-a="code-up" data-i="${i}">▲</button><b>${v}</b><button data-a="code-down" data-i="${i}">▼</button></div>`).join('');
    el.innerHTML = `<div class="card menu codelock"><p class="kicker">${esc(arg.title || 'Кодовый замок')}</p>${arg.hint ? `<p class="sub">${esc(arg.hint)}</p>` : ''}
      <div class="cl-row">${d}</div><button data-a="code-ok">Открыть</button><button data-a="code-cancel" class="ghost">Отойти</button></div>`;
  } else if (kind === 'doc') {
    G.docShownAt = performance.now();
    openDocState(arg.id, arg.resolve);
  } else if (kind === 'confirm') {
    el.innerHTML = `<div class="card menu"><p class="q">${esc(arg.text)}</p><button data-a="${arg.yes}">Да</button><button data-a="back" class="ghost">Отмена</button></div>`;
  } else if (kind === 'recap') {
    G.endShownAt = performance.now();
    const rows = recapRows(); G.recapWait = (0.6 + rows.length * 0.7) * 1000;
    el.innerHTML = `<div class="card recap"><p class="kicker">Глава 1. «Пропавшая Даша»</p><h2>Твои решения</h2>
      <ul class="rc">${rows.map(([t, c, d], i) => `<li style="--d:${0.5 + i * 0.7}s"><span class="rc-t">${esc(t)}</span><b>${esc(c)}</b>${d ? `<em>${esc(d)}</em>` : ''}</li>`).join('')}</ul>
      <button data-a="recap-next" style="--d:${0.6 + rows.length * 0.7}s">Дальше</button></div>`;
  } else if (kind === 'end') {
    G.endShownAt = performance.now();
    const allClues = Object.entries(D.items).filter(([, v]) => v.type === 'clue');
    const found = allClues.filter(([k]) => S.clues.includes(k));
    const rel = Object.entries(D.game.relations).map(([k, n]) => `<li><span>${esc(n)}</span><b>${'♥'.repeat(Math.max(0, S.rel[k] || 0)) || '—'}</b></li>`).join('');
    const lead = S.flags.night3_done
      ? (S.flags.turned_back
        ? 'Дневник Даши раскрыл ловушку: письмо писала не она. Когда за спиной прозвучало её имя, Алёна обернулась и встретилась взглядом с тем, кто ждал её под станцией тринадцать лет.'
        : 'Дневник Даши раскрыл ловушку: письмо писала не она. Вспомнив слова мамы, Алёна не обернулась на зов Шёпота и шагнула из тайного зала в темноту туннеля живой.')
      : (S.flags.told_kai
        ? 'Такси увозит их сквозь дождь. Красная машина осталась у «Неона», а человек в форме явно никого не спасал.'
        : 'Мотор заурчал, и красная машина нырнула в ночной дождь. Алёна ещё не знает, что эта ночь только начинается.');
    const decs = [];
    if (S.flags.chase_done) decs.push(`Ночь 1: <b>${S.flags.told_kai ? 'доверилась Каю' : 'промолчала'}</b>`);
    if (S.flags.n2_door_opened || S.flags.n2_door_silent) decs.push(`Ночь 2: <b>${S.flags.n2_door_opened ? 'открыла дверь на голос' : 'не отозвалась'}</b>`);
    if (S.flags.turned_back || S.flags.stayed_still) decs.push(`Финал: <b>${S.flags.turned_back ? 'обернулась' : 'не обернулась'}</b>`);
    el.innerHTML = `<div class="card end"><p class="kicker">Конец Главы 1</p><h2>Глава 1. «Пропавшая Даша»</h2>
      <p class="lead">${lead}</p>
      <p class="sub">Выводов на доске: <b>${(D.board.cases || []).filter((c) => S.clues.includes(c.out)).length} из ${(D.board.cases || []).length}</b>${S.vars.omens ? ` · Лисьих знаков: <b>${S.vars.omens}</b>` : ''} · Тайников: <b>${S.vars.secrets || 0} из 5</b></p>
      ${decs.length ? `<p class="sub">${decs.join(' · ')}</p>` : ''}
      <div class="cols"><div><h3>Улики: ${found.length} из ${allClues.length}</h3><ul>${[...allClues].sort((a, b) => S.clues.includes(b[0]) - S.clues.includes(a[0])).map(([k, v]) => `<li class="${S.clues.includes(k) ? 'ok' : 'no'}">${S.clues.includes(k) ? esc(v.name) : 'Не найдено'}</li>`).join('')}</ul></div>
      <div><h3>Отношения</h3><ul class="rel">${rel}</ul></div></div>
      ${carryHTML()}
      <p class="next"><b>Продолжение следует.</b> Глава 2 «Участок № 4» — изолятор капитана Крейна, куда увезли Дашу, и цена лисьей крови.</p>
      <p class="sub">Время в игре: ${esc(fmtTime(S.playTime))}. Прогресс сохранён — новая глава продолжится с этого места.</p>
      <button data-a="title">Главное меню</button><button data-a="new-yes" class="ghost">Сыграть главу заново</button></div>`;
  }
  const f = el.querySelector('button:not([disabled])'); if (f && kind !== 'journal' && kind !== 'inv') f.focus({ preventScroll: true });
  if (kind === 'present') el.querySelector('.pr-grid button')?.focus({ preventScroll: true });
}
// Экран «Твои решения» (как в играх Telltale): ключевые выборы главы по порядку и что они значат
function recapRows() {
  const f = S.flags, has = (id) => S.inv.includes(id) || S.clues.includes(id), r = [];
  if (f.chase_done) r.push(['Ночь 1. Человек в форме', f.told_kai ? 'Ты доверилась Каю' : 'Ты промолчала', f.told_kai ? 'Кай это запомнит.' : 'Кай остался один. Он это запомнит.']);
  if (f.mia_walk) r.push(['Ночь 1. Набережная', 'Ты погуляла с Дашей', 'Лисье слово сказано.']);
  if (f.n2_door_opened || f.n2_door_silent) r.push(['Ночь 2. Голос за дверью', f.n2_door_opened ? 'Ты открыла дверь' : 'Ты не отозвалась', f.n2_door_opened ? 'Шёпот запомнил твой голос.' : 'Даша просила именно об этом.']);
  if (f.kai_debt_free) r.push(['Расписка Кая', 'Ты её порвала', 'Монете больше нечем давить на Кая.']);
  if (f.plate_to_lanskaya) r.push(['Номер машины', 'Ты отдала его Ланской', 'В участке № 4 у тебя есть союзник.']);
  if (f.turned_back || f.stayed_still) r.push(['Финал. Зов за спиной', f.turned_back ? 'Ты обернулась' : 'Ты не обернулась', f.turned_back ? 'На запястье осталась лисья метка.' : 'Мамины слова спасли тебе жизнь.']);
  r.push(['Комната «Обещание»', f.sec_promise_seen ? 'Найдена' : 'Не найдена', f.sec_promise_seen ? 'Кто-то пообещал и сдержал слово.' : 'Где-то в городе тебя ждёт одна тайная комната.']);
  const sec = S.vars.secrets || 0, ch = S.vars.charms || 0;
  r.push(['Тайники и лисички', `${sec} из 5 · ${ch} из 13`, sec >= 5 && ch >= 13 ? 'Ты нашла всё. Настоящая лиса.' : forInput('Не всё найдено. Лисье чутьё (V) подскажет.')]);
  return r;
}

// Что Алёна уносит в главу 2: вещи и решения, которые «выстрелят» в её финале
function carryHTML() {
  const f = S.flags, has = (id) => S.inv.includes(id) || S.clues.includes(id), out = [];
  if (f.turned_back) out.push(['Лисья метка', 'Спираль на запястье. Шёпот знает твоё имя, и откроет одну дверь, которую не открыть ничем другим.']);
  if (f.stayed_still) out.push(['Последняя страница дневника', 'Номер камеры и шифр Даши. Без него в изолятор придётся пробиваться силой.']);
  out.push(f.told_kai ? ['Кай — союзник', 'Он помнит, что ты ему доверилась. В главе 2 у тебя будет машина для побега.']
                      : ['Кай в больнице', 'Он винит себя, а не тебя. Сбежит из больницы, но в главе 2 найдёт тебя не сразу. Помощь придётся искать у Совы из «Подвала».']);
  if (has('clue_fox_mask')) out.push(['Осколок маски', 'Из него можно собрать маску и пройти на собрание культа своей.']);
  else if (f.stayed_silent) out.push(['Путь Веры', 'Призрак девочки знает тайные ходы под городом.']);
  if (f.editor_tip) out.push(['Наводка редактора', 'Звонок шёл из изолятора участка № 4. Ты знаешь, где искать, ещё до допроса.']);
  if (f.kai_debt_free) out.push(['Расписка порвана', 'Кай больше ничего не должен Монете. Монете нечем на него давить.']);
  if (f.fox_blessing) out.push(['Лисье благословение', 'Оберег из святилища под Нижним городом. Шёпот отдёргивается от него, как от огня.']);
  if (has('sec_dasha_backup')) out.push(['Запасные записи Даши', 'Копии расследования и флешка из кошачьего подвала. Пароль Даша оставила только тебе.']);
  const sec = S.vars.secrets || 0;
  out.push(['Тайники: ' + sec + ' из 5', sec >= 5 ? 'Все найдены. Ты знаешь про маму и Нику больше, чем кто-либо.' : forInput('В главе 1 спрятано пять тайников. Лисье чутьё (V) видит их входы.')]);
  if (f.sec_promise_seen) out.push(['Комната «Обещание»', 'Найдена. Кто-то пообещал и сдержал слово.']);
  if (f.aim_champ) out.push(['Значок «Лиса-снайпер»', 'Рекорд «Тактики» в баре «В тумане» теперь твой.']);
  const ch = S.vars.charms || 0;
  out.push(['Лисьи безделушки: ' + ch + ' из 13', ch >= 13 ? 'Все собраны. Лиса придёт на помощь.' : 'Чем больше найдено, тем больше откроется в главе 2.']);
  return `<h3>С собой в главу 2</h3><ul class="carry">${out.map(([t, d]) => `<li><b>${esc(t)}.</b> ${esc(d)}</li>`).join('')}</ul>`;
}

export function closePanel(silent) {
  if (!G.panel) return;
  if (G.panel === 'end' || G.panel === 'recap') return;
  // документ не закрывается в первые 0,7 с: Z/Enter, зажатые после реплики, не пролистают его непрочитанным
  if (G.panel === 'doc' && !silent && performance.now() - (G.docShownAt || 0) < 700) return;
  if (G.panel === 'doc') { const r = clearDocResolve(); G.panel = null; $('#panel').hidden = true; $('#panel').innerHTML = ''; if (!silent) sfx('journal'); r && r(); return; }
  if (G.panel === 'citymap' && panelArg?.resolve) { const r = panelArg.resolve; panelArg.resolve = null; G.panel = null; $('#panel').hidden = true; $('#panel').innerHTML = ''; r(null); return; }
  if (G.panel === 'code' && panelArg?.resolve) { const r = panelArg.resolve; panelArg.resolve = null; G.panel = null; $('#panel').hidden = true; $('#panel').innerHTML = ''; r(null); return; }
  if (G.panel === 'present' && panelArg?.resolve) { const r = panelArg.resolve; panelArg.resolve = null; G.panel = null; $('#panel').hidden = true; $('#panel').innerHTML = ''; r(null); return; }
  G.panel = null; resetRead();
  const el = $('#panel'); el.hidden = true; el.innerHTML = '';
  if (!silent) sfx('close');
  if (G.mode === 'play') updateHud();
}
export async function onPanelClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const a = b.dataset.a;
  // экран конца главы: первые 2 с кнопки не срабатывают, чтобы Z/Enter после последней реплики не закрыли его непрочитанным
  if (G.panel === 'end' && performance.now() - (G.endShownAt || 0) < 2000) return;
  if (G.panel === 'recap' && performance.now() - (G.endShownAt || 0) < G.recapWait) return;   // пока решения появляются
  if (a === 'close') closePanel();
  else if (a === 'back') { if (G.mode === 'title') closePanel(); else openPanel('pause'); }
  else if (a === 'journal') openPanel('journal');
  else if (a === 'album') openPanel('album');
  else if (a === 'ach') openPanel('ach');
  else if (a === 'album-view') openPanel('album', { view: b.dataset.id });
  else if (a === 'save' || a === 'load' || a === 'settings') openPanel(a);
  else if (a === 'save-slot') { await Saves.write(b.dataset.s, snapshot()); sfx('save'); toast(`Сохранено в слот ${b.dataset.s}`); openPanel('save'); }
  else if (a === 'load-slot') { const s = await Saves.read(b.dataset.s); if (s) { G.panel = null; $('#panel').hidden = true; startGame(s); } }
  else if (a === 'title') { if (G.mode === 'play' && S.quest !== 'done' && G.busy === 0) autosave(true); G.panel = null; $('#panel').hidden = true; setS(null); G.busy = 0; G.movers = []; showTitle(); }
  else if (a === 'recap-next') { openPanel('end'); }
  else if (a === 'new-yes') { G.panel = null; $('#panel').hidden = true; newGame(); }
  else if (a === 'rebind-reset') { resetKeys(); openPanel('settings'); }
  else if (a === 'rebind') {
    b.innerHTML = 'Нажмите клавишу… (Esc — отмена)';
    const h = (ev) => {
      ev.preventDefault(); ev.stopImmediatePropagation();
      removeEventListener('keydown', h, true);
      if (ev.code !== 'Escape') setKey(b.dataset.k, ev.code);
      if (G.panel === 'settings') openPanel('settings');
    };
    addEventListener('keydown', h, true);
  }
  else if (a === 'fullscreen') { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch {} }
  else if (a === 'pr-pick' || a === 'pr-none') {
    const r = panelArg?.resolve; if (!r) return; panelArg.resolve = null;
    sfx(a === 'pr-pick' ? 'select' : 'uiBack');
    G.panel = null; $('#panel').hidden = true; $('#panel').innerHTML = '';
    r(a === 'pr-pick' ? b.dataset.id : null);
  }
  else if (a === 'cm-go' || a === 'cm-cancel') {
    const r = panelArg?.resolve; if (!r) return; panelArg.resolve = null;
    sfx(a === 'cm-go' ? 'select' : 'uiBack');
    G.panel = null; $('#panel').hidden = true; $('#panel').innerHTML = '';
    r(a === 'cm-go' ? +b.dataset.i : null);
  }
  else if (a === 'code-up' || a === 'code-down') {
    const i = +b.dataset.i; panelArg.digits[i] = (panelArg.digits[i] + (a === 'code-up' ? 1 : 9)) % 10; sfx('blip', 500 + i * 80);
    openPanel('code', panelArg); $('#panel').querySelector(`[data-a="${a}"][data-i="${i}"]`)?.focus({ preventScroll: true });
  }
  else if (a === 'code-ok' || a === 'code-cancel') {
    const r = panelArg?.resolve; if (!r) return; panelArg.resolve = null;
    const v = a === 'code-ok' ? panelArg.digits.join('') : null;
    sfx(a === 'code-ok' ? 'select' : 'uiBack');
    G.panel = null; $('#panel').hidden = true; $('#panel').innerHTML = '';
    r(v);
  }
  else if (onDocClick(a)) return;
  else onJournalClick(a, b);
}
const SET = { speed: 42, ts: 1 };
const applyTs = () => document.documentElement.style.setProperty('--ts', SET.ts);
export function loadSettings() {
  try { const s = JSON.parse(localStorage.getItem('lisiy-put:settings') || '{}'); if (s.speed) SET.speed = s.speed; if (s.ts) SET.ts = s.ts; applyTs(); setVol({ music: s.music ?? 0.55, sfx: s.sfx ?? 0.8, amb: s.amb ?? s.sfx ?? 0.75, muted: !!s.muted }); } catch {}
  setTextSpeed(SET.speed);
}
function saveSettings() { try { localStorage.setItem('lisiy-put:settings', JSON.stringify({ ...getVol(), speed: SET.speed, ts: SET.ts })); } catch {} }
export function onPanelInput(e) {
  const k = e.target.dataset.set; if (!k) return;
  if (k === 'speed') { SET.speed = +e.target.value; setTextSpeed(SET.speed); }
  else if (k === 'ts') { SET.ts = +e.target.value; applyTs(); }
  else if (k === 'muted') setVol({ muted: e.target.checked });
  else { setVol({ [k]: +e.target.value }); if (k === 'sfx') sfx('blip', 600); }
  saveSettings();
}
