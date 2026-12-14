// Донастройка сгенерированного проекта mobile/android (запускать после `npx cap add android`):
// версия из package.json игры, подпись ключом из переменных окружения, горизонтальный экран,
// полноэкранный режим без системных панелей, иконки и тёмная заставка, шрифт WebView без системного масштаба.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const A = path.join(here, 'android', 'app');
const edit = (f, fn) => { const p = path.join(A, f); const s = fs.readFileSync(p, 'utf8'); const t = fn(s); if (t === s) throw new Error('не изменилось: ' + f); fs.writeFileSync(p, t); };

// 1. версия: 0.3.12 → versionCode 312, versionName "0.3.12"
const ver = JSON.parse(fs.readFileSync(path.join(here, '..', 'package.json'), 'utf8')).version;
const [ma, mi, pa] = ver.split('.').map((n) => parseInt(n, 10) || 0);
const code = ma * 1000000 + mi * 1000 + pa;
edit('build.gradle', (s) => s.replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]*"/, `versionName "${ver}"`));

// 2. подпись release-сборки ключом из env (ANDROID_KEYSTORE_FILE, ANDROID_KEY_PASSWORD)
edit('build.gradle', (s) => s.replace(/buildTypes \{\s*release \{/, `signingConfigs {
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_FILE") ?: "missing.jks")
            storePassword System.getenv("ANDROID_KEY_PASSWORD")
            keyAlias "lisiyput"
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release`));

// 3. только горизонтальный экран
edit('src/main/AndroidManifest.xml', (s) => s.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"'));

// 4. полный экран (системные панели прячутся, появляются свайпом) и шрифт WebView 100% при любом системном размере шрифта
const pkgDir = path.join(A, 'src/main/java/com/pashhhtet/lisiyput');
fs.writeFileSync(path.join(pkgDir, 'MainActivity.java'), `package com.pashhhtet.lisiyput;

import android.os.Bundle;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) getBridge().getWebView().getSettings().setTextZoom(100);
        hideBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    private void hideBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }
}
`);

// 5. иконки и тёмная заставка вместо логотипа Capacitor
const res = path.join(A, 'src/main/res'), mine = path.join(here, 'res');
for (const d of fs.readdirSync(mine)) {
  const src = path.join(mine, d);
  if (!fs.statSync(src).isDirectory()) continue;
  fs.mkdirSync(path.join(res, d), { recursive: true });
  for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(res, d, f));
}
for (const d of fs.readdirSync(res)) { const p = path.join(res, d, 'splash.png'); if (fs.existsSync(p)) fs.copyFileSync(path.join(mine, 'splash.png'), p); }
fs.writeFileSync(path.join(res, 'values/ic_launcher_background.xml'), '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#1D1426</color>\n</resources>\n');
console.log(`android: версия ${ver} (${code}), подпись, landscape, полный экран, иконки`);
