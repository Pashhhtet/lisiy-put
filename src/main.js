// Точка входа: загрузка контента и старт (boot), игровой цикл (loop), отладочный window.__lp.
// Всё остальное — в модулях core/, story/, play/, ui/ (см. docs/ARCHITECTURE.md).
import './core/native.js';   // Android: должен загрузиться раньше engine/save.js
import { loadJSON } from './engine/util.js';
import { setGroundItems } from './world/tilemap.js';
import { initInput } from './engine/input.js';
import { sfx, setTracks, loadOverrides } from './engine/audio.js';
import { Saves } from './engine/save.js';
import { setChars } from './engine/sprites.js';
import { preloadPortraits } from './engine/portraits.js';
import { preloadTilesets } from './world/tileset.js';
import { preloadPxSprites } from './actors/sprite.js';
import { initDialog } from './story/dialog.js';
import { runScript, give } from './story/runtime.js';
import { initDetective } from './story/detective.js';
import { update, visibleNpcs, X as MX } from './play/movement.js';
import { render } from './play/render.js';
import { $, D, G, P, S } from './core/state.js';
import { layout, initScreen } from './core/screen.js';
import { go, initScenes } from './core/scenes.js';
import { toast } from './ui/hud.js';
import { onAction } from './ui/keys.js';
import { bindUI, showTitle, refreshTitle } from './ui/title.js';
import { loadSettings } from './ui/panels.js';
import { tickFps, getFps } from './core/fps.js';

// ---------------- загрузка ----------------
async function boot() {
  initScreen(); initScenes();
  try {
    D.game = await loadJSON('data/game.json');
    const [chars, items, quests, tracks] = await Promise.all(['characters', 'items', 'quests', 'music'].map((n) => loadJSON(`data/${n}.json`)));
    setChars(chars); D.items = items; setGroundItems(items); D.quests = quests; setTracks(tracks);
    try { D.recipes = await loadJSON('data/recipes.json'); } catch { D.recipes = { list: [], fails: [] }; }
    try { D.board = await loadJSON('data/board.json'); } catch { D.board = { cases: [] }; }
    try { D.docs = await loadJSON('data/ch1/docs.json'); } catch { D.docs = {}; }
    MX.D = D; MX.toast = toast;
    D.barks = {};
    for (const ch of D.game.chapters) {
      for (const f of [].concat(ch.scripts)) Object.assign(D.scripts, await loadJSON(f));
      for (const id of ch.maps) {
        try { D.mapDefs[id] = await loadJSON(`data/maps/${id}.tmj`); }
        catch { D.mapDefs[id] = await loadJSON(`data/maps/${id}.json`); }
      }
      if (ch.barks) try { Object.assign(D.barks, await loadJSON(ch.barks)); } catch {}
    }
    await loadOverrides('assets/audio.json');
    await Promise.all([preloadPortraits(), preloadTilesets(D.mapDefs), preloadPxSprites()]);
    try { await Promise.race([Promise.all(['400 14px "JetBrains Mono"', '700 14px "JetBrains Mono"', '400 16px "Pixelify Sans"', '700 16px "Pixelify Sans"'].map((f) => document.fonts.load(f, 'Ая'))), new Promise((r) => setTimeout(r, 2000))]); } catch {}
  } catch (e) {
    $('#loading').textContent = 'Не удалось загрузить игру: ' + e.message + '. Запустите её через сервер (npm run web) или как приложение.';
    return;
  }
  loadSettings();
  initDialog(() => S);
  initDetective({ G, P, S: () => S, D, sfx, toast, runScript, give, npcs: () => (G.map ? visibleNpcs() : []) });
  initInput(onAction);
  bindUI();
  layout(); addEventListener('resize', layout);
  $('#loading').hidden = true;
  Saves.initCloud(() => refreshTitle());
  showTitle();
  requestAnimationFrame(loop);
}

// ---------------- игровой цикл ----------------
let last = 0, frozenDrawn = false;
function loop(ts) {
  const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
  tickFps(ts); update(dt);
  // Под открытым окном (сумка, дневник, меню) мир стоит на месте — рисуем его один раз, а не 60 раз в секунду.
  const frozen = !!G.panel && G.mode === 'play';
  if (!frozen || !frozenDrawn) render();
  frozenDrawn = frozen;
  requestAnimationFrame(loop);
}

// Отладка из консоли браузера: __lp.go('city', 3, 12), __lp.S.flags ...
window.__lp = { fps: getFps, G, P, get S() { return S; }, runScript, go, give };
boot();
