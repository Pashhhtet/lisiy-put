// Переназначаемые клавиши экшен-сцен (платформер/бой). Хранятся в localStorage.
// Пользовательская клавиша встаёт первой в списке; запасные клавиши по умолчанию остаются.
export const DEFAULT_KEYS = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  jump: ['KeyX', 'ArrowUp', 'Space'], attack: ['KeyZ', 'KeyJ'], dodge: ['KeyC', 'ShiftLeft', 'ShiftRight'], special: ['KeyV'],
  retry: ['KeyZ', 'Enter', 'KeyR'], restart: ['KeyR']
};
export const REBINDABLE = [['left', 'Влево'], ['right', 'Вправо'], ['jump', 'Прыжок'], ['attack', 'Удар'], ['dodge', 'Уклон'], ['special', 'Чутьё']];
const LS = 'lisiy-put:brawlkeys';
const custom = {};
try { Object.assign(custom, JSON.parse(localStorage.getItem(LS) || '{}')); } catch {}

export const KEYS = {};
function rebuild() {
  for (const k of Object.keys(DEFAULT_KEYS)) {
    const c = custom[k];
    KEYS[k] = c ? [c, ...DEFAULT_KEYS[k].filter((x) => x !== c)] : [...DEFAULT_KEYS[k]];
  }
  // «Повтор» после поражения следует за кнопкой удара
  if (custom.attack) KEYS.retry = [custom.attack, ...KEYS.retry.filter((x) => x !== custom.attack)];
  // у «вверх» и «прыжок» общая стрелка — если прыжок переназначен, прыгать стрелкой вверх всё равно можно
}
rebuild();

export function setKey(action, code) {
  custom[action] = code; rebuild();
  try { localStorage.setItem(LS, JSON.stringify(custom)); } catch {}
}
export function resetKeys() {
  for (const k of Object.keys(custom)) delete custom[k]; rebuild();
  try { localStorage.removeItem(LS); } catch {}
}
export function keyLabel(code) {
  if (!code) return '—';
  const m = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Пробел', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', Enter: 'Enter' };
  return m[code] || code.replace(/^Key|^Digit/, '');
}
export const labelOf = (action) => keyLabel(KEYS[action][0]);
