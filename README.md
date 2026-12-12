# Лисий путь

A pixel story adventure: top-down view with visual-novel dialogs.
It is about Alena, a half-fox girl from the village of Лисий Лог.

**Ready now:** the Prologue (home, village) and Chapter 1, «Огни Неограда» (night city, Club «Неон»).

## Running

```bash
npm install          # once
npm start            # the Electron game window
npm run web          # browser version: http://localhost:8077
npm run dist:mac     # builds dist/Лисий путь.app and a zip of it
```

The `.app` is not signed with a developer certificate. On the first launch on another Mac:
right-click → **Open** → **Open**.

## Controls

| Action | Keyboard | Phone |
|---|---|---|
| Walk | arrows (WASD also works) | left joystick |
| Inspect / talk / next line | **Z** or Enter | **A** button |
| Run (hold) | **X** | — |
| Journal (things, clues, board, people) | **C** | «Дневник» button |
| Fox sense: reveals hidden traces for a few seconds | **V** | — |
| Pick a reply | 1–4, or arrows + Z | tap |
| Bag (combine items) | I | «Сумка» button |
| Menu (save, load, settings) | Esc | «Меню» button |
| Quick save / sound on-off | F / M | in settings |

In menus the arrows move between buttons and Z presses the selected one.

### Detective

* **Fox sense (V).** The screen darkens and hidden traces glow: drops of brake fluid, boot prints, a handprint on the glass, signs nobody else sees. Walk up to a glowing trace and press Z. Some traces give clues; others are only omens. Liars show a faint red haze.
* **Interrogations.** Some conversations ask you to show evidence from the journal. The right clue opens the person up. The wrong one makes them clam up, and a clue may be lost for good.
* **Investigation board.** A tab in the journal. When every pin of a case is found, «Связать улики» turns them into a conclusion. Cases live in `data/board.json`.
* **Living NPCs.** Short remarks appear over people's heads when you pass by, and change with what you have found (`data/ch1/barks.json`). Clues on the map are `traces` in `data/maps/<id>.json`.

### Action scenes (side view)

At tense moments the game switches to a 2D platformer with hand-to-hand fights. In Chapter 1 that is the chase over the rooftops after the man in the hood.

| Action | Keyboard | Phone |
|---|---|---|
| Run | ←/→ | joystick |
| Jump (hold for a higher one) | **X** / ↑ | joystick up |
| Hit: punch, punch, kick — in rhythm. Mashing breaks the combo | **Z** | **A** button |
| Air kick | **Z** in the air | **A** in the air |
| Dodge with invulnerability | **C** | joystick down |
| Drop through a platform | ↓ + jump | — |
| Pause / restart from checkpoint | Esc / R | — |

Grab a pipe in a jump to hang from it, or jump at the edge of a wall to pull yourself up. Stamina (the yellow bar) is spent on hits and dodges; at zero Alena is winded: slow, no hits, and she takes more damage. Enemies punish mashing: blocks, ripostes, counter-attacks after a long chain. The boss has two phases; in the second he draws a pistol (a red laser shows the aim).
Levels live in `data/levels/<id>.json` (blocks, platforms, pipes, traps, arenas with waves of enemies, checkpoints). They start from a script with the command `{ "brawl": "<id>" }`.

## Saves

* Autosave after every scene change and important event, plus **3 manual slots**.
* Where they are kept:
  * Mac app: `~/Library/Application Support/Лисий путь/saves/save_<slot>.json` (with a `.bak` copy of the previous save);
  * web version on claude.ai: in the cloud, tied to the account (the same progress on phone and computer);
  * plain browser: `localStorage`.
* Every save has a `version`. When the format changes, raise `SAVE_VERSION` in
  `src/engine/save.js` and add a step to `MIGRATIONS`. Old saves are upgraded on load.
  New chapters do not break saves: a player who finished Chapter 1 continues straight into Chapter 2.

## Structure

The code map, data formats and "how to add" recipes are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Adding a chapter

1. `data/ch2/scripts.json`: scripts (format below).
2. `data/maps/<scene>.json`: new locations.
3. In `data/game.json`, add `{ "id": "ch2", "scripts": "data/ch2/scripts.json", "maps": [...] }` to `chapters`.
4. In the last script of the previous chapter, replace `{ "end": "ch1" }` with a transition, or let the end screen offer to continue.

### Script commands

```json
{ "say": "alena", "e": "happy", "t": "Line text" }      // line (e = emotion)
{ "t": "Narrator text" }                                // narration
{ "say": "alena", "th": true, "t": "Thought..." }       // thought
{ "choice": [ { "t": "Option", "if": ["has:pie"], "do": [ ... ] } ] }
{ "if": ["flag", "!flag2", "has:item", "rel:kai>=2", "var:x==3"], "then": [...], "else": [...] }
{ "set": "flag" }  { "unset": "flag" }  { "give": "item" }  { "take": "item" }
{ "rel": "kai", "add": 1 }  { "var": "x", "add": 1 }  { "quest": "id" }
{ "sfx": "door" }  { "music": "city" }  { "wait": 0.5 }  { "shake": 0.3 }  { "fade": "out" }
{ "go": "city", "x": 3, "y": 12, "dir": "right" }
{ "npc": "mia", "walk": [[5,12],[5,8]], "face": "down", "emote": "♥", "hide": true }
{ "walk": [[x,y]] }  { "face": "left" }  { "emote": "!" }  { "run": "other_script" }
{ "look": "alena", "colors": { "outfit": "#c2185b" } }   // change of clothes
{ "save": true }  { "toast": "Text" }  { "end": "ch1" }
```

Emotions: `calm happy sad fear angry smirk blush shock sleepy cold think`.

## Next up

* «Ночная трасса»: the driving mini-game, the crash.
* The prison, the interrogation with Captain Crane (A/B/C answers), his errands.
* Mia's investigation across the city: mini-games and gathering evidence.
* Several endings, depending on the clues found and the relationships.
