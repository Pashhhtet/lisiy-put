// Сборка «Лисий путь.app» для macOS без electron-builder.
// Берём готовый Electron.app из node_modules, кладём игру в Contents/Resources/app,
// меняем имя/идентификатор в Info.plist и подписываем ad-hoc подписью.
// (electron-builder на macOS 26 собирал приложение, которое падало при старте.)
//
//   npm run dist:mac        → dist/Лисий путь.app и dist/Лисий-путь-mac.zip
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const NAME = 'Лисий путь';
const SRC = path.join(ROOT, 'node_modules/electron/dist/Electron.app');
const OUT = path.join(ROOT, 'dist');
const APP = path.join(OUT, `${NAME}.app`);
const GAME_FILES = ['index.html', 'package.json', 'src', 'data', 'assets', 'electron'];

const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit' });

if (process.platform !== 'darwin') { console.error('Сборка .app работает только на macOS.'); process.exit(1); }
if (!fs.existsSync(SRC)) { console.error('Нет Electron.app — сначала выполните npm install.'); process.exit(1); }

fs.rmSync(APP, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
run('ditto', SRC, APP); // ditto сохраняет симлинки фреймворков

const res = path.join(APP, 'Contents/Resources');
fs.rmSync(path.join(res, 'default_app.asar'), { force: true });
const appDir = path.join(res, 'app');
fs.mkdirSync(appDir, { recursive: true });
for (const f of GAME_FILES) {
  fs.cpSync(path.join(ROOT, f), path.join(appDir, f), {
    recursive: true,
    filter: (p) => !p.includes(`${path.sep}props_raw`) && !p.includes(`${path.sep}assets${path.sep}_raw`) && !p.includes(`${path.sep}assets${path.sep}_old`) && !p.includes(`${path.sep}assets${path.sep}_src`) && !p.endsWith('uchox4uchox4ucho.jpeg'),
  });
}

const icon = path.join(ROOT, 'assets/icon.icns');
if (fs.existsSync(icon)) fs.copyFileSync(icon, path.join(res, 'electron.icns'));

const plist = path.join(APP, 'Contents/Info.plist');
const set = (k, v) => run('plutil', '-replace', k, '-string', v, plist);
set('CFBundleDisplayName', NAME);
set('CFBundleName', NAME);
set('CFBundleIdentifier', 'local.lisiy-put');
set('CFBundleShortVersionString', pkg.version);
set('CFBundleVersion', pkg.version);
set('LSApplicationCategoryType', 'public.app-category.role-playing-games');

run('codesign', '--force', '--sign', '-', APP);

const zip = path.join(OUT, 'Лисий-путь-mac.zip');
fs.rmSync(zip, { force: true });
run('ditto', '-c', '-k', '--keepParent', APP, zip);

console.log(`\nГотово:\n  ${APP}\n  ${zip}`);
