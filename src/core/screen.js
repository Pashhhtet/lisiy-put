// Экран: честный буфер 320×180 и вывод на canvas строго целым множителем пикселей без сглаживания.
// Подписки на размеры окна и DPI — в initScreen() (вызывается из boot() в main.js).
import { W, H, RES, mkc } from '../engine/util.js';
import { input } from '../engine/input.js';
import { $ } from './state.js';
import { calcIntegerViewport } from './camera.js';

export const cv = $('#cv'), dg = cv.getContext('2d', { alpha: false });
export const [buf, g] = mkc(W * RES, H * RES);
g.imageSmoothingEnabled = false;

let curScale = 1;
export const getScreenScale = () => curScale;

export function fitCanvas() {
  const wrap = $('#wrap'), game = $('#game'), pad = $('#pad'), dlg = $('#dlg');
  const portrait = input.touch && innerHeight > innerWidth;
  const padH = portrait && pad && getComputedStyle(pad).display !== 'none' ? pad.offsetHeight + 16 : 0;
  const dlgH = portrait && dlg && dlg.parentElement === wrap && !dlg.hidden ? dlg.offsetHeight + 16 : 0;
  const availW = Math.max(1, (wrap ? wrap.clientWidth : innerWidth) - (portrait ? 0 : 8));
  const availH = Math.max(1, (wrap ? wrap.clientHeight : innerHeight) - padH - dlgH - (portrait ? 0 : 8));
  const dpr = window.devicePixelRatio || 1;
  const vp = calcIntegerViewport(availW, availH, dpr, W * RES, H * RES);
  curScale = vp.scale;
  if (game) {
    game.style.width = `${vp.cssW}px`;
    game.style.height = `${vp.cssH}px`;
  }
  if (cv.width !== vp.cvW || cv.height !== vp.cvH) {
    cv.width = vp.cvW;
    cv.height = vp.cvH;
  }
  dg.imageSmoothingEnabled = false;
}

export function initScreen() {
  fitCanvas();
  new ResizeObserver(fitCanvas).observe($('#wrap') || document.body);
  addEventListener('resize', fitCanvas);
  matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`).addEventListener?.('change', fitCanvas);
}

// «Чёткий билинейный» вывод: сначала увеличиваем буфер в целое число раз без сглаживания (все пиксели одинаковые),
// потом доводим до размера окна мягким масштабированием. Раньше дробный множитель делал пиксели разной ширины,
// и спрайты выглядели «битыми» и дрожали при движении.
let up = null, upK = 0;
export function blit() {
  const k = Math.max(1, Math.floor(Math.min(cv.width / buf.width, cv.height / buf.height)));
  const exact = cv.width === buf.width * k && cv.height === buf.height * k;
  if (exact) { dg.imageSmoothingEnabled = false; dg.drawImage(buf, 0, 0, cv.width, cv.height); return; }
  if (!up || upK !== k) { up = document.createElement('canvas'); up.width = buf.width * k; up.height = buf.height * k; upK = k; }
  const ug = up.getContext('2d');
  ug.imageSmoothingEnabled = false;
  ug.drawImage(buf, 0, 0, up.width, up.height);
  dg.imageSmoothingEnabled = true; dg.imageSmoothingQuality = 'high';
  dg.drawImage(up, 0, 0, cv.width, cv.height);
}

// На телефоне в портретной ориентации диалог переезжает под экран игры, чтобы не закрывать её.
export function layout() {
  const portrait = input.touch && innerHeight > innerWidth;
  document.documentElement.classList.toggle('portrait', portrait);
  const dlg = $('#dlg');
  if (portrait && dlg.parentElement !== $('#wrap')) $('#wrap').insertBefore(dlg, $('#pad'));
  if (!portrait && dlg.parentElement !== $('#game')) $('#game').append(dlg);
  fitCanvas();
}
