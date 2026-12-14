// Клавиши игры: onAction получает действия от engine/input.js и раздаёт их по режимам
// (меню, драка, исследование). Связан с ui/panels.js, ui/hud.js, play/interact.js, story/detective.js.
import { initAudio, sfx, setVol, getVol } from '../engine/audio.js';
import { dialog, dialogKey, toggleAuto, toggleSkip } from '../story/dialog.js';
import { senseStart } from '../story/detective.js';
import { interact } from '../play/interact.js';
import { brawlAction } from '../brawl/brawl.js';
import { $, G } from '../core/state.js';
import { toast } from './hud.js';
import { openPanel, closePanel } from './panels.js';
import { toggleDevMenu, closeDevMenu, DEV } from './devmenu.js';

export function onAction(a, e, repeat) {
  initAudio();
  if (a === 'debug') { if (DEV && !repeat) G.debug = !G.debug; return true; }   // F2: отладка только при запуске из папки проекта
  // F3 — меню отладки: перемещение по локациям и сюжету
  if ((a === 'auto' || a === 'skip') && G.mode !== 'title' && !G.panel) { if (!repeat) (a === 'auto' ? toggleAuto : toggleSkip)(); return true; }
  if (a === 'devmenu') { if (!repeat && G.mode === 'play') toggleDevMenu(); return true; }
  if (G.panel === 'dev') { if (a === 'pause') closeDevMenu(); return true; }
  if (G.mode === 'title') { if (a === 'pause' && G.panel) { closePanel(); return true; } return false; }
  if (G.panel) {
    if (panelKeys(a, repeat)) return true;
    if (a === 'pause' || (a === 'journal' && G.panel === 'journal') || (a === 'inventory' && G.panel === 'inv')) { closePanel(); return true; }
    if (a === 'journal' && G.panel === 'inv') { openPanel('journal'); return true; }
    if (a === 'inventory' && G.panel === 'journal') { openPanel('inv'); return true; }
    return false;
  }
  if (G.mode === 'brawl') {
    if (a === 'mute') { const v = getVol(); setVol({ muted: !v.muted }); return true; }
    if (dialog.open) { if (!repeat) dialogKey(a); return true; }
    brawlAction(a, e);
    return true;
  }
  if (G.mode !== 'play') return false;
  if (a === 'mute') { const v = getVol(); setVol({ muted: !v.muted }); toast(v.muted ? 'Звук включён' : 'Звук выключен'); return true; }
  if (dialog.open) { dialogKey(a, repeat); return true; }
  if (G.busy) return true;
  if (a === 'pause') { openPanel('pause'); return true; }
  if (a === 'journal') { openPanel('journal'); return true; }
  if (a === 'inventory') { openPanel('inv'); return true; }
  if (a === 'sense' && !repeat) { senseStart(); return true; }
  if (a === 'act' && !repeat) interact();
  return true;
}

// Клавиатура в меню: стрелки — между кнопками, Z/Enter — нажать (Enter браузер жмёт сам)
function panelKeys(a, repeat) {
  const el = $('#panel'), act = document.activeElement;
  const btns = [...el.querySelectorAll('button:not([disabled]):not([hidden])')];
  if (!btns.length) return false;
  if (a === 'act') {
    if (repeat) return true;
    if (act && el.contains(act) && act.tagName === 'BUTTON') { act.click(); return true; }
    return false;
  }
  const dir = { up: -1, left: -1, down: 1, right: 1 }[a];
  if (!dir) return false;
  if (act && act.tagName === 'INPUT' && act.type === 'range' && (a === 'left' || a === 'right')) return false;
  let i = btns.indexOf(act);
  i = i < 0 ? 0 : (i + dir + btns.length) % btns.length;
  btns[i].focus({ preventScroll: false }); sfx('blip', 700);
  return true;
}
