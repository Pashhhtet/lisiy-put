// Android (Capacitor): этот модуль импортируется в main.js ПЕРВЫМ, до engine/save.js.
// В обычном браузере и в Electron ничего не делает. На телефоне:
//  · сохранения в хранилище приложения (Preferences), а не в localStorage, который Android может очистить;
//  · кнопка «Назад» = Esc (пауза/закрыть окно), на титуле выходит из игры;
//  · звук замолкает, когда игра свёрнута;
//  · проверка обновлений: новая версия на GitHub → кнопка «Скачать» на титуле.
const Cap = typeof window !== 'undefined' ? window.Capacitor : null;
export const isNative = !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());
const plugin = (name) => (Cap && (Cap.registerPlugin ? Cap.registerPlugin(name) : Cap.Plugins && Cap.Plugins[name])) || null;
export const REPO = 'Pashhhtet/lisiy-put';
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/LisiyPut.apk`;

if (isNative) {
  document.documentElement.classList.add('native');
  const Pref = plugin('Preferences');
  if (Pref) {
    window.lisiySaves = {
      kind: 'phone',
      read: async (slot) => { try { return (await Pref.get({ key: 'save_' + slot })).value; } catch { return null; } },
      write: async (slot, text) => { await Pref.set({ key: 'save_' + slot, value: text }); return true; },
      remove: async (slot) => { try { await Pref.remove({ key: 'save_' + slot }); } catch {} }
    };
  }
  const App = plugin('App');
  if (App) {
    App.addListener('backButton', async () => {
      const { G } = await import('./state.js');
      if (G.mode === 'title' && !G.panel) { App.exitApp(); return; }
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
      setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true })), 60);
    });
    App.addListener('appStateChange', async ({ isActive }) => {
      const a = await import('../engine/audio.js');
      a.setAppActive(isActive);
      if (!isActive) { const { G } = await import('./state.js'); const { autosave } = await import('./scenes.js'); if (G.mode === 'play' && G.busy === 0) autosave(true); }
    });
  }
}

const verNum = (v) => String(v || '').replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
const newer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

/** На телефоне: если на GitHub вышла новая версия, показывает на титуле кнопку «Скачать». */
export async function checkUpdate() {
  if (!isNative) return;
  try {
    const mine = (await (await fetch('app-version.json', { cache: 'no-store' })).json()).version;
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store' });
    if (!r.ok) return;
    const rel = await r.json();
    if (!newer(rel.tag_name, mine) || !(rel.assets || []).some((a) => a.name === 'LisiyPut.apk')) return;
    const card = document.querySelector('#title .tcard'); if (!card || card.querySelector('.upd')) return;
    const b = document.createElement('button');
    b.className = 'upd'; b.type = 'button';
    b.innerHTML = `Новая версия ${String(rel.tag_name).replace(/^v/, '')}<small>Нажми, чтобы скачать. Сохранения не пропадут</small>`;
    b.addEventListener('click', () => { window.open(APK_URL, '_system'); });
    card.querySelector('.tbtns')?.prepend(b);
  } catch {}
}
