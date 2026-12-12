// Данные экшен-сцен: приёмы Алёны (MOVES) и враги с боссом (EN). Баланс правится здесь, логика — в brawl.js.
// ---------- боевые приёмы Алёны ----------
// box: [от, до] по горизонтали вперёд, [верх, низ] относительно ступней
export const MOVES = {
  punch1: { anim: 'punch1', fd: 0.055, act: [1, 2], box: [6, 54, -64, -34], dmg: 7, kb: 80, cost: 7, next: 'punch2', sfx: 'punch', stop: 0.05 },
  punch2: { anim: 'punch2', fd: 0.055, act: [1, 2], box: [6, 56, -64, -34], dmg: 9, kb: 100, cost: 8, next: 'kick', sfx: 'punch', stop: 0.06 },
  kick: { anim: 'kick', fd: 0.065, act: [2, 3], box: [10, 70, -66, -22], dmg: 16, kb: 300, kd: true, brk: true, cost: 14, sfx: 'kick', stop: 0.26 },
  airkick: { anim: 'airkick', fd: 0.07, act: [1, 3], box: [4, 62, -56, -8], dmg: 12, kb: 240, kd: true, brk: true, cost: 12, sfx: 'kick', air: true }
};

// ---------- враги ----------
// poise — сколько ударов подряд враг терпит, прежде чем вырваться контратакой (против «долбёжки» одной кнопкой)
export const EN = {
  thug: { name: 'Шестёрка', hp: 50, w: 26, h: 74, sp: 92, range: 52, wind: 0.42, cd: [0.6, 1.2], poise: 3, combo2: 0.45,
    atk: { anim: 'attack', fd: 0.07, act: [2, 2], box: [8, 60, -66, -36], dmg: 12, kb: 190 } },
  knife: { name: 'Нож', hp: 42, w: 24, h: 72, sp: 125, range: 66, wind: 0.28, cd: [0.4, 0.9], keep: 150, poise: 2, evade: 0.5,
    atk: { anim: 'attack', fd: 0.055, act: [2, 3], box: [10, 80, -60, -34], dmg: 16, kb: 170 },
    dash: { wind: 0.5, speed: 480, dur: 0.38, dmg: 20, feint: 0.3 } },
  copbat: { name: 'Дубинщик', hp: 70, w: 26, h: 78, sp: 82, range: 60, wind: 0.42, cd: [0.5, 1.1], poise: 2, block: 0.8,
    atk: { anim: 'attack', fd: 0.075, act: [2, 2], box: [0, 68, -84, -30], dmg: 20, kb: 240, kd: true } },
  brute: { name: 'Громила', hp: 130, w: 36, h: 92, sp: 66, range: 66, wind: 0.55, cd: [0.7, 1.3], armor: true,
    grab: { speed: 270, dur: 0.34, dmg: 30 }, pound: { wind: 0.65, dmg: 20, r: 120 } },
  // босс упрощён: меньше здоровья, дольше замах, реже атакует, слабее бьёт
  riot: { name: 'Сержант Глыба', hp: 180, w: 40, h: 92, sp: 62, range: 76, wind: 0.55, cd: [0.8, 1.4], armor: true, shield: true, boss: true, phase2At: 95,
    atk: { anim: 'slam', fd: 0.08, act: [2, 2], box: [10, 80, -96, -18], dmg: 13, kb: 300, kd: true },
    charge: { wind: 0.9, speed: 370, dur: 2.6, dmg: 15 } },
  // вторая фаза: щит сброшен, в руке табельный пистолет
  boss2: { name: 'Сержант Глыба', spr: 'copbat', scale: 1.18, hp: 180, w: 30, h: 92, sp: 85, range: 64, wind: 0.45, cd: [0.8, 1.3], boss: true, poise: 5,
    atk: { anim: 'attack', fd: 0.065, act: [2, 2], box: [0, 76, -96, -30], dmg: 12, kb: 220, kd: true },
    gun: { aim: 1.05, dmg: 13, speed: 720 }, keep: 230 }
};
