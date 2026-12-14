// Ввод: клавиатура (по физическим клавишам, работает и в русской раскладке), сенсорный джойстик и кнопка.
const MAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  // Основная раскладка: стрелки + Z (действие/удар) · X (бег/прыжок) · C (дневник/уклон) · V (лисье чутьё)
  KeyZ: 'act', Enter: 'act', Space: 'act', KeyE: 'act', Escape: 'pause', KeyP: 'pause',
  KeyC: 'journal', Tab: 'journal', KeyI: 'inventory', KeyB: 'inventory', KeyV: 'sense',
  Digit1: 'c1', Digit2: 'c2', Digit3: 'c3', Digit4: 'c4',
  KeyR: 'auto', KeyQ: 'skip', KeyM: 'mute', KeyX: 'run', ShiftLeft: 'run', ShiftRight: 'run', KeyF: 'quicksave', F2: 'debug', F3: 'devmenu',
  // меню отладки на Mac без Fn: клавиша слева от 1 (` / ё / §)
  Backquote: 'devmenu', IntlBackslash: 'devmenu'
};
export const input = { keys: {}, codes: {}, joy: { x: 0, y: 0 }, touch: false, last: 'kb' };

export function initInput(onAction) {
  addEventListener('keydown', (e) => {
    input.codes[e.code] = true;
    const a = MAP[e.code];
    if (!a) return;
    input.last = 'kb';
    const handled = onAction(a, e, e.repeat);
    if (handled !== false && (['up', 'down', 'left', 'right', 'journal', 'inventory', 'sense'].includes(a) || e.code === 'Space')) e.preventDefault();
    input.keys[a] = true;
  });
  addEventListener('keyup', (e) => { input.codes[e.code] = false; const a = MAP[e.code]; if (a) input.keys[a] = false; });
  addEventListener('blur', () => { input.keys = {}; input.codes = {}; input.joy.x = input.joy.y = 0; });

  input.touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  if (input.touch) document.documentElement.classList.add('touch');
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  let pid = null, cx = 0, cy = 0;
  const move = (e) => {
    const R = 44;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const m = Math.hypot(dx, dy);
    if (m > R) { dx = (dx / m) * R; dy = (dy / m) * R; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const nx = dx / R, ny = dy / R;
    input.joy.x = Math.abs(nx) < 0.22 ? 0 : nx;
    input.joy.y = Math.abs(ny) < 0.22 ? 0 : ny;
  };
  stick.addEventListener('pointerdown', (e) => {
    pid = e.pointerId; stick.setPointerCapture(pid); input.last = 'touch';
    const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === pid) move(e); });
  const end = (e) => { if (e.pointerId !== pid) return; pid = null; knob.style.transform = ''; input.joy.x = input.joy.y = 0; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  document.getElementById('bA').addEventListener('pointerdown', (e) => { e.preventDefault(); input.last = 'touch'; onAction('act', e, false); });
  document.getElementById('bV').addEventListener('pointerdown', (e) => { e.preventDefault(); input.last = 'touch'; onAction('sense', e, false); });
}

// Подсказки с клавишами → под сенсорное управление (джойстик, кнопки «A» и «Чутьё»), если играют пальцем
const TOUCH_TEXT = [
  ['←/→ — бег · X — прыжок (держи — выше) · Esc — пауза', 'Джойстик — бег, вверх — прыжок (держи — выше)'],
  ['нажмите Z (на телефоне A)', 'нажмите A'],
  ['V: лисье чутьё', 'Кнопка «Чутьё»: лисье чутьё'],
  ['Лисье чутьё (V)', 'Лисье чутьё'], ['лисье чутьё (V)', 'лисье чутьё'],
  ['на доске (C)', 'на доске в дневнике'], ['Доска (C)', 'Доска в дневнике'],
  ['в дневнике (клавиша C)', 'в дневнике'],
  ['X — рывок', 'джойстик вверх — рывок'],
  ['C: уклон', 'джойстик вниз: уклон'],
  ['Z-Z-Z', 'A-A-A'], ['Z — удар', 'A — удар'], ['жми Z', 'жми A'],
];
export function forInput(t) {
  if (typeof t !== 'string' || !input.touch || input.last === 'kb') return t;
  for (const [a, b] of TOUCH_TEXT) t = t.split(a).join(b);
  return t;
}

export function axis() {
  const k = input.keys;
  let x = (k.right ? 1 : 0) - (k.left ? 1 : 0) + input.joy.x;
  let y = (k.down ? 1 : 0) - (k.up ? 1 : 0) + input.joy.y;
  const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  return { x, y };
}
