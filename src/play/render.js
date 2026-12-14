// Отрисовка кадра в буфер 320×180: тайловый мир (или старый мир до конца переноса), детектив, затемнение, драки, подсказка «Z / A».
import { W, H, RES, mkc } from '../engine/util.js';
import { input } from '../engine/input.js';
import { look } from '../engine/sprites.js';
import { renderTilemap } from '../world/tilemap.js';
import { dialog } from '../story/dialog.js';
import { renderDetective } from '../story/detective.js';
import { brawlRender } from '../brawl/brawl.js';
import { $, D, G, P, S } from '../core/state.js';
import { cv, g, blit } from '../core/screen.js';
import { cameraOffset } from '../core/camera.js';
import { visibleNpcs } from './movement.js';
import { drawDebug } from '../world/debug.js';
import { pigeons } from '../world/pigeon.js';
import { drawCG } from '../world/cg.js';
let lastT = 0;

let BR = null; // [холст, контекст] драки (640×360 → блитится в 320×180 без сглаживания)
export function render() {
  g.setTransform(RES, 0, 0, RES, 0, 0);
  g.imageSmoothingEnabled = false;
  if (G.mode === 'brawl') {
    if (!BR) BR = mkc(640, 360);
    BR[1].imageSmoothingEnabled = false;
    brawlRender(BR[1]);
    g.drawImage(BR[0], 0, 0, W, H);
    if (G.fade > 0) { g.fillStyle = `rgba(10,6,16,${G.fade})`; g.fillRect(0, 0, W, H); }
    blit(); return;
  }
  if (!G.map) { g.fillStyle = '#0c0814'; g.fillRect(0, 0, W, H); blit(); return; }
  P.look = look(D.game.player, S);
  const actors = [];
  if (G.mode === 'play' || G.mode === 'title') {
    for (const n of visibleNpcs()) { n.look = look(n.char, S); actors.push(n); }
    if (G.mode === 'play') actors.push(P, ...pigeons());
  }
  // кат-сцены: плавный наезд камеры к центру экрана и кинополосы
  G.zoom = (G.zoom || 1) + ((G.zoomTo || 1) - (G.zoom || 1)) * 0.06;
  G.bars = (G.bars || 0) + ((G.barsTo || 0) - (G.bars || 0)) * 0.1;
  const zm = G.zoom > 1.003;
  if (zm) {
    // наезд к героине (чуть выше ног), но не дальше краёв экрана
    const c0 = cameraOffset(G.cam), fx = Math.max(W * 0.3, Math.min(W * 0.7, P.x + c0.ox)), fy = Math.max(H * 0.3, Math.min(H * 0.6, P.y - 14 + c0.oy));
    g.save(); g.translate(fx, fy); g.scale(G.zoom, G.zoom); g.translate(-fx, -fy);
  }
  renderTilemap(g, G.map, G.cam, G.t, actors, S);

  if (G.mode === 'play') renderDetective(g, G.cam, G.t);
  if (zm) g.restore();
  { const now = performance.now() / 1000, dt = lastT ? Math.min(0.1, now - lastT) : 0; lastT = now; drawCG(g, dt); }
  if (G.bars > 0.01) { const bh = Math.round(24 * G.bars); g.fillStyle = '#000'; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh); }
  const { ox, oy } = cameraOffset(G.cam);
  const showP = G.mode === 'play' && G.promptA > 0.05 && G.promptPos && !dialog.open && !G.panel;
  drawPrompt(showP, showP ? Math.round(G.promptPos.x) + ox : 0, showP ? Math.round(G.promptPos.y) + oy : 0);
  if (G.debug && G.mode === 'play') drawDebug(g, G.map, G.cam, { npcs: visibleNpcs(), player: P });
  if (G.flash > 0) { g.fillStyle = `rgba(245,235,255,${Math.min(0.65, G.flash)})`; g.fillRect(0, 0, W, H); }
  if (G.fade > 0) { g.fillStyle = `rgba(10,6,16,${G.fade})`; g.fillRect(0, 0, W, H); }
  blit();
}

// Подсказка «Z / A» — HTML поверх canvas.
const PR = { el: null, label: '', vis: false };
export function drawPrompt(show, x, y) {
  PR.el = PR.el || $('#prompt');
  if (!show) { if (PR.vis) { PR.el.style.opacity = 0; PR.vis = false; } return; }
  const a = G.promptA, label = input.last === 'touch' || input.touch && input.last !== 'kb' ? 'A' : 'Z';
  if (label !== PR.label) { PR.el.firstChild.textContent = label; PR.label = label; }
  y += Math.round(Math.sin(G.t * 4) - (1 - a) * 5);
  const r = cv.getBoundingClientRect(), k = r.width / W;
  PR.el.style.transform = `translate(${Math.round(x * k)}px,${Math.round(y * k)}px)`;
  PR.el.style.opacity = a.toFixed(2); PR.vis = true;
}
