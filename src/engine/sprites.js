// Персонажи: метаданные из data/characters.json (имена, цвета, черты) и пиксельные иконки предметов 32×32 (или 16×16 из assets/px/icons/).
import { disc, oval } from './util.js';

export let CHARS = {};
export function setChars(c) {
  CHARS = c;
  for (const [k, v] of Object.entries(CHARS)) if (v && typeof v === 'object') v.id = k;
}
export function look(id, state) {
  const b = CHARS[id] || CHARS.guest;
  const o = state && state.look && state.look[id];
  return o ? { ...b, ...o } : b;
}

// --- иконки предметов и улик, 32x32 ---
export function drawIcon(x, key) {
  x.clearRect(0, 0, 32, 32);
  const P = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  switch (key) {
    case 'bag': P(6, 12, 20, 16, '#b0703a'); P(6, 12, 20, 3, '#c98a50'); P(6, 26, 20, 2, '#7a4a22'); P(11, 6, 10, 2, '#5a3518'); P(10, 7, 2, 6, '#5a3518'); P(20, 7, 2, 6, '#5a3518'); P(14, 17, 4, 4, '#e8c45a'); P(8, 15, 2, 10, '#c98a50'); break;
    case 'pie': oval(x, 16, 19, 12, 7, '#c8823c'); oval(x, 16, 17, 11, 6, '#e0a456'); for (let i = 0; i < 5; i++) P(8 + i * 4, 14 + (i % 2), 3, 2, '#c0304a'); P(9, 22, 14, 2, '#a86a2c'); P(12, 13, 2, 1, '#f6d08a'); break;
    case 'letter': P(4, 9, 24, 16, '#f2ead8'); P(4, 9, 24, 1, '#d8ccb0'); for (let i = 0; i < 12; i++) { P(4 + i, 9 + i * 0.6, 1, 1, '#c9bc9e'); P(27 - i, 9 + i * 0.6, 1, 1, '#c9bc9e'); } disc(x, 16, 17, 3, '#7a3fb0'); P(15, 16, 2, 2, '#a66ae0'); break;
    case 'ticket': P(5, 10, 22, 12, '#f4d77a'); P(5, 10, 22, 2, '#fbe9a8'); P(11, 10, 1, 12, '#c9a640'); for (let i = 0; i < 6; i++) P(14 + i * 2, 14, 1, 4, '#6a5420'); P(6, 20, 4, 1, '#c9a640'); break;
    case 'photo': P(5, 6, 22, 20, '#f6f2e8'); P(7, 8, 18, 13, '#8fc6e0'); P(7, 17, 18, 4, '#5aa83e'); P(10, 12, 3, 6, '#e8642c'); P(18, 12, 3, 6, '#6b3fa0'); P(10, 11, 1, 1, '#e8642c'); P(12, 11, 1, 1, '#e8642c'); break;
    case 'charm': P(15, 3, 2, 6, '#c8323a'); disc(x, 16, 16, 7, '#7a9a6a'); disc(x, 16, 16, 5, '#93b282'); for (let i = 0; i < 8; i++) { const a = i * 0.9; P(16 + Math.cos(a) * (1 + i * 0.5), 16 + Math.sin(a) * (1 + i * 0.5), 1, 1, '#4a6a3a'); } P(14, 23, 4, 5, '#c8323a'); break;
    case 'hood': oval(x, 16, 16, 10, 12, '#6a6d75'); oval(x, 16, 18, 6, 8, '#17161d'); P(13, 17, 1, 1, '#e8e8f0'); P(18, 17, 1, 1, '#e8e8f0'); P(6, 26, 20, 6, '#55585f'); break;
    case 'puddle': P(4, 6, 24, 4, '#c8202a'); P(6, 8, 4, 3, '#1a1a1a'); P(22, 8, 4, 3, '#1a1a1a'); oval(x, 16, 22, 11, 5, '#2a2430'); oval(x, 14, 21, 6, 2, '#5a3a6a'); P(18, 22, 4, 1, '#8a6a3a'); P(11, 20, 3, 1, '#b08ad0'); break;
    case 'wrench': for (let i = 0; i < 16; i++) P(8 + i, 23 - i, 3, 3, '#a8adb6'); disc(x, 24, 8, 5, '#a8adb6'); P(24, 4, 4, 5, 'rgba(0,0,0,0)'); x.clearRect(23, 3, 4, 5); disc(x, 7, 25, 3, '#a8adb6'); P(14, 17, 4, 3, '#7a2a30'); P(17, 14, 2, 2, '#3a2a2a'); break;
    case 'flyer': P(7, 4, 18, 24, '#2a1d3e'); P(9, 7, 14, 4, '#ff4fa8'); P(9, 13, 14, 1, '#4fd8ff'); P(9, 16, 10, 1, '#e6e0f0'); P(9, 18, 12, 1, '#e6e0f0'); P(9, 24, 6, 2, '#ffd84f'); break;
    case 'coin': disc(x, 16, 16, 8, '#e8c45a'); disc(x, 16, 16, 6, '#f6d878'); P(15, 12, 2, 8, '#c9a640'); break;
    case 'ribbon': for (let i = 0; i < 20; i++) P(5 + i, 14 + Math.round(Math.sin(i * 0.5) * 4), 2, 3, i % 5 ? '#d8283a' : '#ff5a6a'); P(13, 12, 6, 6, '#b01c2c'); P(14, 13, 2, 2, '#ff8a90'); P(14, 18, 2, 9, '#d8283a'); P(17, 18, 2, 8, '#b01c2c'); break;
    case 'amulet': for (let i = 0; i < 14; i++) { const a = Math.PI * (0.1 + i / 16); P(16 + Math.cos(a) * 12, 4 + Math.sin(a) * 12 - 8, 2, 2, '#d8283a'); P(16 - Math.cos(a) * 12, 4 + Math.sin(a) * 12 - 8, 2, 2, '#d8283a'); } disc(x, 16, 20, 7, '#7a9a6a'); disc(x, 16, 20, 5, '#93b282'); for (let i = 0; i < 8; i++) { const a = i * 0.9; P(16 + Math.cos(a) * (1 + i * 0.5), 20 + Math.sin(a) * (1 + i * 0.5), 1, 1, '#4a6a3a'); } P(14, 12, 4, 3, '#d8283a'); P(13, 17, 2, 2, '#c8e0b8'); break;
    case 'hairpin': for (let i = 0; i < 18; i++) { P(8 + i, 24 - i, 2, 2, '#b8bcc8'); P(11 + i, 26 - i, 1, 1, '#7a7e8a'); } disc(x, 26, 6, 4, '#e8642c'); P(24, 3, 2, 2, '#e8642c'); P(28, 3, 2, 2, '#e8642c'); P(25, 6, 1, 1, '#1a1a1a'); P(27, 6, 1, 1, '#1a1a1a'); P(26, 8, 1, 1, '#fff'); break;
    case 'wire': for (let i = 0; i < 26; i++) P(3 + i, 16 + Math.round(Math.sin(i * 0.45) * 6), 2, 2, i % 3 ? '#c87a3a' : '#f0a868'); P(2, 15, 2, 3, '#8a4a1a'); P(28, 17, 2, 3, '#8a4a1a'); break;
    case 'lockpick': for (let i = 0; i < 16; i++) P(6 + i, 22 - i * 0.6, 2, 2, '#b8bcc8'); P(22, 10, 2, 5, '#b8bcc8'); P(20, 9, 4, 2, '#d8dce8'); for (let i = 0; i < 6; i++) P(9 + i * 2, 18 - i * 1.2, 2, 3, '#c87a3a'); disc(x, 6, 22, 3, '#e8642c'); break;
    case 'napkin': P(6, 6, 20, 20, '#f6f2ea'); P(6, 6, 20, 1, '#ffffff'); P(25, 6, 1, 20, '#d8d0c0'); P(6, 25, 20, 1, '#d8d0c0'); for (let i = 0; i < 20; i += 3) { P(6 + i, 6, 1, 1, '#d8d0c0'); P(6 + i, 25, 1, 1, '#c8c0b0'); } disc(x, 16, 16, 4, '#c8823c'); P(15, 13, 2, 2, '#e8642c'); break;
    case 'pen': for (let i = 0; i < 20; i++) P(6 + i, 25 - i, 3, 3, i < 4 ? '#e8e8ea' : '#2f5aa8'); P(5, 27, 2, 2, '#1a1a1a'); for (let i = 6; i < 18; i++) P(8 + i, 23 - i, 1, 1, '#6a8ad8'); P(22, 6, 2, 6, '#c8c8d0'); break;
    case 'glowstick': x.fillStyle = 'rgba(255,79,168,.25)'; for (let i = 0; i < 20; i++) x.fillRect(4 + i, 26 - i - 2, 6, 6); for (let i = 0; i < 18; i++) P(6 + i, 25 - i, 3, 3, '#ff4fa8'); for (let i = 0; i < 18; i++) P(7 + i, 25 - i, 1, 1, '#ffd0ec'); P(5, 26, 3, 3, '#e8e8ea'); P(24, 6, 3, 3, '#e8e8ea'); break;
    case 'note': P(5, 6, 22, 21, '#f6f2ea'); P(5, 6, 22, 1, '#ffffff'); P(7, 9, 12, 2, '#2f5aa8'); P(7, 13, 16, 1, '#2f5aa8'); P(7, 16, 9, 1, '#2f5aa8'); P(7, 21, 10, 3, '#c8323a'); P(8, 22, 8, 1, '#ffffff'); P(20, 19, 5, 5, '#e8c45a'); break;
    case 'aimbadge': disc(x, 16, 16, 12, '#c8a050'); disc(x, 16, 16, 10, '#2a1840'); disc(x, 16, 16, 7, '#ff4fa8'); disc(x, 16, 16, 5, '#2a1840'); P(15, 4, 2, 24, '#e8f0e8'); P(4, 15, 24, 2, '#e8f0e8'); P(13, 12, 2, 3, '#e8642c'); P(17, 12, 2, 3, '#e8642c'); P(14, 15, 4, 3, '#e8642c'); P(15, 15, 2, 2, '#ff3a3a'); break;
    case 'pistol': P(5, 11, 20, 6, '#2a2a32'); P(5, 11, 20, 1, '#5a5a66'); P(25, 12, 3, 3, '#1a1a20'); P(8, 17, 7, 11, '#2a2a32'); P(9, 18, 5, 9, '#4a3a2e'); P(14, 17, 4, 4, '#1a1a20'); P(15, 18, 2, 2, '#2a2a32'); P(20, 13, 3, 1, '#8a8a96'); break;
    case 'brakes': disc(x, 16, 16, 11, '#6a6e78'); disc(x, 16, 16, 8, '#3a3e48'); disc(x, 16, 16, 3, '#a8adb6'); for (let i = 0; i < 6; i++) { const a = i * 1.05; P(16 + Math.cos(a) * 6 - 1, 16 + Math.sin(a) * 6 - 1, 2, 2, '#a8adb6'); } oval(x, 22, 26, 7, 3, '#8a1c24'); P(18, 25, 4, 1, '#d8586a'); P(4, 4, 6, 2, '#e8283a'); P(4, 4, 2, 6, '#e8283a'); break;
    case 'drops': P(9, 4, 14, 6, '#4a4e58'); for (let i = 0; i < 4; i++) P(10 + i * 3, 5, 1, 4, '#22252c'); for (let i = 0; i < 5; i++) { disc(x, 8 + i * 4, 14 + i * 3, 1.6 + (i % 2) * 0.5, '#b01c2c'); P(7 + i * 4, 13 + i * 3, 1, 1, '#ff7a86'); } break;
    case 'boots': for (const [bx, by] of [[6, 6], [16, 14]]) { oval(x, bx + 5, by + 6, 5, 7, '#3a3542'); oval(x, bx + 5, by + 6, 3.5, 5.5, '#57505f'); for (let i = 0; i < 4; i++) P(bx + 2, by + 2 + i * 3, 6, 1, '#2a2530'); P(bx + 4, by + 5, 2, 2, '#c8a040'); } break;
    case 'chip': disc(x, 16, 16, 11, '#2a7a5a'); disc(x, 16, 16, 9, '#e8e0cc'); disc(x, 16, 16, 7, '#2a7a5a'); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; P(16 + Math.cos(a) * 10 - 1, 16 + Math.sin(a) * 10 - 1, 2, 2, '#e8e0cc'); } P(14, 11, 4, 10, '#f6d878'); P(12, 13, 8, 2, '#f6d878'); P(12, 17, 8, 2, '#f6d878'); break;
    case 'liar': P(7, 10, 18, 5, '#26324e'); P(5, 14, 22, 3, '#1a2238'); P(13, 11, 6, 3, '#e8c45a'); oval(x, 16, 23, 7, 5, '#e8c8a8'); P(12, 22, 2, 1, '#2a1a1a'); P(18, 22, 2, 1, '#2a1a1a'); P(13, 26, 6, 1, '#8a3a3a'); P(23, 19, 2, 5, '#7ac8ff'); P(24, 24, 1, 2, '#7ac8ff'); break;
    case 'deduce': P(4, 5, 24, 22, '#c8a878'); P(4, 5, 24, 1, '#e0c898'); P(4, 26, 24, 1, '#8a6a40'); P(7, 8, 7, 6, '#f2ead8'); P(18, 9, 7, 6, '#f2ead8'); P(11, 18, 8, 6, '#f2ead8'); x.strokeStyle = '#d8283a'; x.lineWidth = 1; x.beginPath(); x.moveTo(10.5, 10.5); x.lineTo(21.5, 11.5); x.lineTo(15.5, 20.5); x.closePath(); x.stroke(); for (const [a, b] of [[10, 10], [21, 11], [15, 20]]) { disc(x, a + 0.5, b + 0.5, 1.6, '#e8283a'); } break;
    case 'key': disc(x, 10, 16, 5, '#c9a640'); disc(x, 10, 16, 2, '#1a1424'); P(15, 15, 12, 2, '#e8c45a'); P(22, 17, 2, 3, '#c9a640'); P(25, 17, 2, 4, '#c9a640'); break;
    case 'film': P(7, 7, 18, 18, '#282432'); P(9, 5, 14, 2, '#7a7888'); P(9, 25, 14, 2, '#7a7888'); P(9, 10, 14, 12, '#7e3040'); for (let i = 0; i < 4; i++) { P(10 + i * 3, 11, 2, 2, '#14101a'); P(10 + i * 3, 19, 2, 2, '#14101a'); } break;
    case 'news': P(5, 6, 22, 20, '#d8ceb8'); P(7, 8, 18, 3, '#3a2e28'); P(7, 13, 8, 7, '#6e5c4e'); for (let i = 0; i < 4; i++) P(17, 13 + i * 3, 8, 1, '#4a3e36'); P(7, 22, 18, 1, '#4a3e36'); break;
    case 'ledger': P(6, 5, 20, 22, '#2a1c22'); P(6, 5, 3, 22, '#5a222c'); P(11, 9, 12, 2, '#d8b468'); P(11, 14, 10, 1, '#9e8c78'); P(11, 17, 12, 1, '#9e8c78'); break;
    case 'list': P(6, 4, 20, 24, '#e6e2da'); P(8, 7, 10, 2, '#7e1c26'); for (let i = 0; i < 5; i++) { P(8, 12 + i * 3, 14, 1, '#2a2e3a'); P(22, 12 + i * 3, 2, 1, '#b01c2c'); } break;
    case 'mask': oval(x, 16, 17, 8, 9, '#eae2d6'); P(10, 8, 4, 5, '#eae2d6'); P(18, 8, 4, 5, '#eae2d6'); P(11, 15, 3, 2, '#181020'); P(18, 15, 3, 2, '#181020'); P(14, 19, 4, 2, '#b02434'); break;
    case 'scrap': P(8, 10, 16, 12, '#5e6a44'); P(10, 12, 12, 8, '#7a885c'); P(7, 18, 5, 5, '#454f30'); P(19, 9, 5, 4, '#454f30'); break;
    case 'diary': P(6, 5, 20, 22, '#4a2c3a'); P(6, 5, 3, 22, '#2c1822'); P(12, 10, 9, 6, '#e6d8c4'); P(22, 14, 4, 3, '#c89a48'); break;
    default: disc(x, 16, 16, 9, '#888');
  }
}
