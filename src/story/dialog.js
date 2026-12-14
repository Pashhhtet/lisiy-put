// Диалоги в стиле визуальной новеллы: портрет с эмоциями, печать текста со звуком, выбор реплик.
// updateDialog вызывается из play/movement.js, запуск диалогов — из story/runtime.js.
import { look } from '../engine/sprites.js';
import { renderPortrait, speak, tickPortraits } from '../engine/portraits.js';
import { sfx } from '../engine/audio.js';
import { forInput } from '../engine/input.js';

const el = {}, por = { ctx: null };
let cur = null, speed = 42, getState = () => null;
// «Авто» (R): реплика листается сама после паузы на чтение; запоминается. «Пропуск» (Q): быстро до следующего выбора.
let autoOn = (() => { try { return localStorage.getItem('lp_auto') === '1'; } catch { return false; } })(), skipOn = false, skipIdle = null;
export const dialog = { get open() { return !!cur; }, get choosing() { return !!(cur && cur.choice); } };

export function initDialog(stateFn) {
  for (const id of ['dlg', 'who', 'txt', 'opts', 'more', 'por']) el[id] = document.getElementById(id);
  getState = stateFn;
  el.dlg.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; if (skipOn) { setSkip(false); return; } advance(); });
  for (const b of el.dlg.querySelectorAll('#dlgctl button')) b.addEventListener('click', (e) => { e.stopPropagation(); (b.dataset.dc === 'auto' ? toggleAuto : toggleSkip)(); });
  syncCtl();
}
export function setTextSpeed(v) { speed = v; }
function syncCtl() {
  const c = el.dlg && el.dlg.querySelector('#dlgctl'); if (!c) return;
  c.querySelector('[data-dc=auto]').classList.toggle('on', autoOn);
  c.querySelector('[data-dc=skip]').classList.toggle('on', skipOn);
}
function setSkip(v) { skipOn = v; clearTimeout(skipIdle); syncCtl(); }
export function toggleAuto() { autoOn = !autoOn; try { localStorage.setItem('lp_auto', autoOn ? '1' : '0'); } catch {} if (autoOn) setSkip(false); syncCtl(); sfx('select'); }
export function toggleSkip() { setSkip(!skipOn); sfx('select'); }

function show(who, emo, thought) {
  const c = who ? look(who, getState()) : null;
  el.dlg.hidden = false;
  el.dlg.classList.toggle('narr', !c);
  el.dlg.classList.toggle('thought', !!thought);
  el.who.textContent = c ? c.name : '';
  el.who.style.setProperty('--nc', c ? c.color || '#f0a35e' : '#f0a35e');
  el.por.hidden = !c;
  if (c) {
    cur.look = c; cur.emo = emo || 'calm';
    if (!renderPortrait(el.por, who, c, cur.emo)) { el.por.hidden = true; por.sig = null; return; }
    const sig = who + '|' + (emo || 'calm');
    if (sig !== por.sig) { // новый говорящий или новая эмоция — портрет «выпрыгивает»
      el.por.classList.remove('pop'); void el.por.offsetWidth; el.por.classList.add('pop');
      el.por.classList.toggle('shake', emo === 'shock' || emo === 'angry' || emo === 'fear');
      por.sig = sig;
    }
  } else por.sig = null;
}

export function say(who, text, emo, thought) {
  return new Promise((res) => {
    const lk = (who && look(who, getState())) || {};
    cur = { who, full: forInput(String(text)), i: 0, acc: 0, res, voice: { p: lk.voice || 520, t: lk.vtype }, lastV: 0, autoT: 0 };
    el.opts.innerHTML = ''; el.txt.textContent = ''; el.more.hidden = true;
    show(who, emo, thought);
  });
}

export function choose(who, text, options, emo) {
  return new Promise((res) => {
    const lk = (who && look(who, getState())) || {};
    cur = { who, full: forInput(String(text || '')), i: 0, acc: 0, choice: true, res, voice: { p: lk.voice || 520, t: lk.vtype }, lastV: 0, opts: options, sel: 0, armAt: now() + 450 };
    el.txt.textContent = ''; el.more.hidden = true;
    show(who, emo, false);
    el.opts.innerHTML = '';
    options.forEach((o, k) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'opt'; b.textContent = `${k + 1}. ${o}`;
      b.addEventListener('click', () => pick(k));
      b.addEventListener('pointerenter', () => setSel(k));
      el.opts.append(b);
    });
    setSel(0);
    if (!cur.full) { cur.i = 0; }
  });
}
function setSel(k) { if (!cur || !cur.choice) return; cur.sel = k; [...el.opts.children].forEach((b, i) => b.classList.toggle('on', i === k)); }
function pick(k) {
  if (!cur || !cur.choice) return;
  sfx('select');
  const r = cur.res; cur = null; el.opts.innerHTML = ''; hideSoon(); r(k);
}
function hideSoon() { if (skipOn) { clearTimeout(skipIdle); skipIdle = setTimeout(() => { if (!cur) setSkip(false); }, 2500); } setTimeout(() => { if (!cur) { el.dlg.hidden = true; el.dlg.classList.remove('talking'); por.sig = null; } }, 0); }

const VOWEL = { а: 1, о: 0.94, у: 0.89, ы: 0.92, и: 1.12, е: 1.06, э: 1.03, я: 1.02, ю: 0.95, ё: 1, a: 1, o: 0.94, u: 0.9, i: 1.12, e: 1.06, y: 1.04 };
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

// Защита от случайного выбора: при зажатой клавише (автоповтор) и первые 0,45 с после появления вариантов
// выбор не срабатывает — нужно отпустить и нажать заново.
export function dialogKey(a, repeat = false) {
  if (!cur) return false;
  if (cur.choice) {
    const n = cur.opts.length;
    const armed = !repeat && now() >= cur.armAt;
    if ((a === 'act' || /^c\d$/.test(a)) && cur.i >= cur.full.length && !armed) { el.opts.classList.add('wait'); return true; }
    el.opts.classList.remove('wait');
    if (a === 'up') setSel((cur.sel + n - 1) % n);
    else if (a === 'down') setSel((cur.sel + 1) % n);
    else if (a === 'act') { if (cur.i < cur.full.length) { cur.i = cur.full.length; el.txt.textContent = cur.full; cur.armAt = Math.max(cur.armAt, now() + 350); } else pick(cur.sel); }
    else if (/^c\d$/.test(a)) { const k = +a[1] - 1; if (k < n) pick(k); }
    return true;
  }
  if (a === 'act') { if (skipOn) { setSkip(false); return true; } advance(); }
  return true;
}
function advance() {
  if (!cur || cur.choice) return;
  if (cur.i < cur.full.length) { cur.i = cur.full.length; el.txt.textContent = cur.full; el.more.hidden = false; return; }
  const r = cur.res; cur = null; hideSoon(); r();
}

export function updateDialog(dt) {
  tickPortraits(dt);
  if (!cur) return;
  if (skipOn) {
    if (cur.choice) { setSkip(false); }   // пропуск всегда останавливается на выборе
    else { clearTimeout(skipIdle); cur.i = cur.full.length; el.txt.textContent = cur.full; cur.autoT = (cur.autoT || 0) + dt; if (cur.autoT >= 0.07) { advance(); } return; }
  }
  if (autoOn && !cur.choice && cur.i >= cur.full.length) {
    cur.autoT = (cur.autoT || 0) + dt;
    if (cur.autoT >= Math.min(6, 1.1 + cur.full.length * 0.045)) { advance(); return; }
  }
  const talking = cur.i < cur.full.length;
  el.dlg.classList.toggle('talking', talking && !!cur.look);
  if (cur.i < cur.full.length) {
    cur.acc += dt * speed;
    let typed = 0;
    while (cur.acc >= 1 && cur.i < cur.full.length) {
      cur.i++; cur.acc -= 1; typed++;
      const ch = cur.full[cur.i - 1];
      if (cur.look && !el.dlg.classList.contains('thought')) speak(el.por, ch);
      if (/[.,!?…—]/.test(ch)) cur.acc -= 3;
    }
    if (typed) {
      el.txt.textContent = cur.full.slice(0, cur.i);
      // голос: «слог» на гласную, высота чуть зависит от гласной; не чаще 55 мс; у рассказчика и в мыслях тихий щелчок
      const ch = (cur.full[cur.i - 1] || ' ').toLowerCase(), t = now();
      const k = VOWEL[ch];
      const spoken = cur.look && !el.dlg.classList.contains('thought');
      if (k && t - cur.lastV > (spoken ? 55 : 95)) {
        cur.lastV = t;
        if (spoken) sfx('voice', { p: cur.voice.p * k, t: cur.voice.t });
        else sfx('blip', cur.look ? cur.voice.p : 520);   // рассказчик и мысли: прежний тихий щелчок
      }
    }
    if (cur.i >= cur.full.length) { speak(el.por, ' '); if (!cur.choice) el.more.hidden = false; }
  }
}
