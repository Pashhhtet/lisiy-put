# Android-версия

Собирается автоматически в GitHub Actions вместе с Windows-версией (`.github/workflows/release.yml`, задача `android`)
и прикладывается к релизу как `LisiyPut.apk`. Постоянная ссылка на последнюю версию:
https://github.com/Pashhhtet/lisiy-put/releases/latest/download/LisiyPut.apk

Порядок сборки: `node tools/build-web.mjs` (игра → mobile/www) → `npm install` → `npx cap add android`
→ `node patch-android.mjs` (версия, иконки, горизонтальный экран, подпись) → `npx cap sync android` → `./gradlew assembleRelease`.

Подпись: ключ лежит только у тебя на Mac (папка android-key, в git не попадает) и в секретах GitHub
`ANDROID_KEYSTORE` (base64) и `ANDROID_KEY_PASSWORD`. Без секретов APK не собирается (Windows-версия выходит как обычно).
Ключ нельзя терять: без него Android не установит обновление поверх старой версии.
