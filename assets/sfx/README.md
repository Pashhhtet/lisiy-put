# Звуковые эффекты

Сейчас все звуки синтезируются в коде (`src/engine/audio.js`). Чтобы заменить любой звук файлом:

1. Положите файл сюда, например `assets/sfx/pick.wav` (подойдут WAV, MP3, OGG).
2. Пропишите его в `assets/audio.json`:

```json
{ "sfx": { "pick": "assets/sfx/pick.wav" }, "music": {} }
```

Имена звуков: `blip` (печать текста), `pick` (предмет), `clue` (улика), `door`, `ui`, `uiBack`, `select`,
`journal`, `save`, `error`, `quest`, `splash`, `chicken`, `coo`, `flap`, `heart`, `spark`, `bird`, `car`,
`step` (шаги; у шагов процедурные варианты по поверхности: трава, тропинка, дерево, камень, пол, мокрый асфальт).
