// Собирает игру в папку mobile/www для Android (Capacitor): index.html, src, data, assets
// без исходников артов (_raw/_old/_src), мак-иконки и служебных файлов. Пишет app-version.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = path.join(root, 'mobile', 'www');
const skipDir = new Set(['_raw', '_old', '_src']);
const skipFile = (n) => n === '.DS_Store' || n === '.gitkeep' || n === 'README.md' || n === 'icon.icns';

fs.rmSync(out, { recursive: true, force: true });
let files = 0, bytes = 0;
function copy(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    if (skipDir.has(path.basename(src))) return;
    fs.mkdirSync(dst, { recursive: true });
    for (const n of fs.readdirSync(src)) copy(path.join(src, n), path.join(dst, n));
  } else if (!skipFile(path.basename(src))) { fs.copyFileSync(src, dst); files++; bytes += st.size; }
}
fs.mkdirSync(out, { recursive: true });
for (const p of ['index.html', 'src', 'data', 'assets']) copy(path.join(root, p), path.join(out, p));
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
fs.writeFileSync(path.join(out, 'app-version.json'), JSON.stringify({ version }));
console.log(`mobile/www: ${files} файлов, ${(bytes / 1048576).toFixed(1)} МБ, версия ${version}`);
