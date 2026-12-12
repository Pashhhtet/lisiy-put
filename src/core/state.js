// Общее состояние игры: данные (D), карты (MAPS), рантайм (G), игрок (P), сохраняемое состояние (S).
// S — живая привязка ES-модулей: меняется только через setS(); импортируют его все остальные модули.
export const $ = (s) => document.querySelector(s);

export const D = { scripts: {}, mapDefs: {} };
export const MAPS = {};
export let S = null;
export function setS(v) { S = v; }
export const G = { mode: 'boot', map: null, cam: { x: 0, y: 0 }, t: 0, busy: 0, fade: 1, fadeTo: 0, fadeRes: null, shake: 0, panel: null, target: null, promptA: 0, promptPos: null, movers: [], zoneIn: null, lastTile: '', dirty: false, debug: false, lastSave: 0 };
export const P = { x: 0, y: 0, dir: 'down', fr: 0, ft: 0, isPlayer: true, look: null, seed: 0.5, emote: null, emoteT: 0, blink: false };
