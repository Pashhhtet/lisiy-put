// HUD: цель и шаги квеста, точки «новое» на кнопках, всплывающие уведомления.
// Состояние очереди уведомлений живёт только здесь. Вызывается из story, core и ui.
import { $, D, S } from '../core/state.js';
import { boardReady } from '../story/detective.js';
import { forInput } from '../engine/input.js';

export function updateHud() {
  if (!S) return;
  const q = D.quests[S.quest];
  // Компактный трекер: глава, коротко цель (до « — »), до трёх шагов. Полный текст — во вкладке «Задания» дневника.
  const short = q ? q.text.split(' — ')[0] : '';
  const box = $('#quest');
  if (box.dataset.q !== (S.quest || '')) { box.dataset.q = S.quest || ''; box.classList.remove('upd'); void box.offsetWidth; box.classList.add('upd'); }
  $('#qc').textContent = q ? q.chapter : '';
  $('#qt').textContent = short;
  const st = $('#qs'); st.innerHTML = '';
  if (q && q.steps) {
    const steps = [...q.steps].sort((a, b) => (S.flags[a.flag] ? 1 : 0) - (S.flags[b.flag] ? 1 : 0)).slice(0, 3);
    for (const s of steps) { const li = document.createElement('li'); li.textContent = s.t; if (S.flags[s.flag]) li.className = 'ok'; st.append(li); }
  }
  const unseen = [...S.inv, ...S.clues].some((id) => S.seen[id] === false);
  $('#bJournal').classList.toggle('dot', unseen || boardReady());
  $('#bInv').classList.toggle('dot', S.inv.some((id) => S.seen[id] === false));
}
let toastQ = [], toastBusy = false;
export function toast(t) { t = forInput(t); toastQ.push(t); if (!toastBusy) nextToast(); }
function nextToast() {
  const el = $('#toast'), t = toastQ.shift();
  if (!t) { toastBusy = false; return; }
  toastBusy = true; el.textContent = t; el.classList.add('on');
  setTimeout(() => { el.classList.remove('on'); setTimeout(nextToast, 350); }, 2400);
}
