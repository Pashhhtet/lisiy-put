// Титульный экран и привязка кнопок интерфейса: продолжить, новая игра, загрузка, настройки.
// Связан с ui/panels.js (панели, fmtTime), core/scenes.js (startGame/newGame) и engine/save.js.
import { T } from '../engine/util.js';
import { initAudio, sfx, music, ambience } from '../engine/audio.js';
import { Saves, newState, SLOTS } from '../engine/save.js';
import { dialog } from '../story/dialog.js';
import { $, D, G, P, S, setS } from '../core/state.js';
import { getMap, startGame, newGame } from '../core/scenes.js';
import { openPanel, onPanelClick, onPanelInput, fmtTime } from './panels.js';
import { initPanelFx } from './panel-fx.js';
import { albumSeen } from '../world/cg.js';
import { achGot } from './achievements.js';
import { checkUpdate } from '../core/native.js';

export function bindUI() {
  addEventListener('pointerdown', () => initAudio(), { once: true });
  $('#bInv').addEventListener('click', () => { initAudio(); if (!dialog.open && !G.busy) openPanel('inv'); });
  $('#bJournal').addEventListener('click', () => { initAudio(); if (!dialog.open && !G.busy) openPanel('journal'); });
  $('#bPause').addEventListener('click', () => { initAudio(); if (!G.busy || dialog.open) openPanel('pause'); });
  $('#title').addEventListener('click', (e) => {
    initAudio(); const b = e.target.closest('button'); if (!b) return; sfx('ui');
    const k = b.dataset.k;
    if (k === 'continue') continueGame();
    if (k === 'new') confirmNew();
    if (k === 'load') openPanel('load');
    if (k === 'settings') openPanel('settings');
    if (k === 'album') openPanel('album');
    if (k === 'ach') openPanel('ach');
  });
  $('#panel').addEventListener('click', onPanelClick);
  initPanelFx($('#panel'));
  $('#panel').addEventListener('input', onPanelInput);
}

export async function showTitle() {
  G.mode = 'title'; if (!S) setS(newState(D.game.start));
  G.map = getMap('village'); P.x = 23 * T + 8; P.y = 15 * T + 14; P.dir = 'down';
  G.fadeTo = 0;
  $('#hud').hidden = true; $('#title').hidden = false;
  $('#ttl').textContent = D.game.title; $('#tsub').textContent = D.game.subtitle;
  music('title'); ambience('village');
  refreshTitle();
}
export async function refreshTitle() {
  const list = await Saves.list();
  const latest = SLOTS.map((s) => list[s]).filter(Boolean).sort((a, b) => b.savedAt - a.savedAt)[0];
  const bc = $('#title [data-k=continue]');
  bc.hidden = !latest;
  if (latest) bc.querySelector('small').textContent = `${latest.place || ''} · ${fmtTime(latest.playTime)}`;
  $('#title [data-k=load]').hidden = !latest;
  $('#title [data-k=album]').hidden = albumSeen().size === 0;
  $('#title [data-k=ach]').hidden = achGot().size === 0;
  $('#saveinfo').textContent = { phone: 'Сохранения: на этом телефоне', file: 'Сохранения: файлы на этом компьютере', cloud: 'Сохранения: в вашем аккаунте, на всех устройствах', local: 'Сохранения: в этом браузере' }[Saves.kind()];
  G.latest = latest;
  checkUpdate();
}
function continueGame() { if (G.latest) startGame(JSON.parse(JSON.stringify(G.latest))); }
function confirmNew() {
  if (!G.latest) { newGame(); return; }
  openPanel('confirm', { text: 'Начать заново? Автосохранение перезапишется. Ручные слоты 1–3 останутся.', yes: 'new-yes' });
}
