// Electron-оболочка: окно игры + сохранения в JSON-файлы в папке пользователя.
const { app, BrowserWindow, ipcMain, protocol, net, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

const saveDir = () => path.join(app.getPath('userData'), 'saves');
const slotFile = (slot) => {
  const s = String(slot).replace(/[^a-z0-9_-]/gi, '');
  return path.join(saveDir(), `save_${s}.json`);
};

ipcMain.handle('save:read', (_e, slot) => {
  try { return fs.readFileSync(slotFile(slot), 'utf8'); } catch { return null; }
});
ipcMain.handle('save:write', (_e, slot, text) => {
  fs.mkdirSync(saveDir(), { recursive: true });
  const f = slotFile(slot);
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak'); // резервная копия прошлого сейва
  fs.renameSync(tmp, f);
  return true;
});
ipcMain.handle('save:remove', (_e, slot) => {
  try { fs.unlinkSync(slotFile(slot)); } catch {}
  return true;
});
ipcMain.handle('save:dir', () => saveDir());

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 640, minHeight: 400,
    backgroundColor: '#140f1c', title: 'Лисий путь', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true }
  });
  // ?dev — меню отладки (F3) только при запуске из папки проекта (npm start), в собранной игре его нет
  win.loadURL('app://game/index.html' + (app.isPackaged ? '' : '?dev'));
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
  setupUpdates();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
// Обновления с GitHub Releases (Pashhhtet/lisiy-put). Сохранения лежат в папке пользователя (userData/saves),
// а не рядом с игрой, поэтому обновление их не трогает.
// Windows (установщик NSIS): новая версия скачивается сама, игра предлагает перезапуститься.
// macOS: без платной подписи Apple автоустановка невозможна, поэтому игра только сообщает о новой версии и открывает страницу загрузки.
const RELEASES = 'https://github.com/Pashhhtet/lisiy-put/releases/latest';
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
const win = () => BrowserWindow.getAllWindows()[0];
async function askDownload(version) {
  const r = await dialog.showMessageBox(win(), { type: 'info', buttons: ['Скачать', 'Позже'], defaultId: 0, cancelId: 1,
    title: 'Лисий путь', message: `Вышла новая версия ${version}!`,
    detail: 'Скачай её и замени старую игру. Твоё сохранение останется на месте: оно хранится отдельно от игры.' });
  if (r.response === 0) shell.openExternal(RELEASES);
}
// macOS и запасной путь: просто спрашиваем GitHub, какая версия последняя
async function checkByApi() {
  try {
    const r = await net.fetch('https://api.github.com/repos/Pashhhtet/lisiy-put/releases/latest', { headers: { 'User-Agent': 'lisiy-put' } });
    if (!r.ok) return;
    const tag = String((await r.json()).tag_name || '').replace(/^v/, '');
    if (tag && newer(tag, app.getVersion())) askDownload(tag);
  } catch {}
}
function setupUpdates() {
  if (!app.isPackaged) return;
  if (process.platform !== 'win32') { setTimeout(checkByApi, 4000); return; }
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch { setTimeout(checkByApi, 4000); return; }
  autoUpdater.autoDownload = true;
  autoUpdater.on('error', () => {});
  autoUpdater.on('update-downloaded', async (info) => {
    const r = await dialog.showMessageBox(win(), { type: 'info', buttons: ['Перезапустить сейчас', 'Потом'], defaultId: 0, cancelId: 1,
      title: 'Лисий путь', message: `Обновление ${info.version} скачано`,
      detail: 'Игра перезапустится с новой версией. Сохранение не пропадёт. Если выбрать «Потом», обновление установится при следующем закрытии игры.' });
    if (r.response === 0) autoUpdater.quitAndInstall();
  });
  autoUpdater.checkForUpdates().catch(() => {});
}

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
