// Спрайты 3D-уровня: культист (кадры), предметы, снаряд, рука с пистолетом.
// Если в assets/doom/ лежат картинки из NPC/ (tools/doom-import.py), берутся они; иначе рисуются кодом.
const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; draw((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }, g); return c; };

function cultist(pose) {                                     // 32×48: белая лисья маска, тёмный балахон
  return cv(32, 48, (R) => {
    const robe = pose === 'hurt' ? '#5a2a3a' : '#2a2236', rl = pose === 'hurt' ? '#7a3a4a' : '#3a3048';
    if (pose.startsWith('dead')) {
      const k = +pose.slice(4);
      if (k === 3) { R(4, 40, 24, 8, robe); R(6, 38, 10, 4, '#f4eee0'); R(20, 44, 8, 3, '#c83a3a'); return; }
      const h = k === 1 ? 34 : 20; R(8, 48 - h, 16, h, robe); R(10, 48 - h - 8, 12, 10, '#f4eee0'); R(11, 48 - h - 4, 3, 2, '#c83a3a'); R(18, 48 - h - 4, 3, 2, '#c83a3a'); return;
    }
    const step = pose === 'walk1' ? 1 : pose === 'walk2' ? -1 : 0;
    R(8, 16, 16, 30, robe); R(8, 16, 2, 30, rl); R(6, 44, 8, 4, robe); R(18, 44, 8, 4, robe);
    R(8 + step * 2, 44, 6, 4, '#1a1420'); R(18 - step * 2, 44, 6, 4, '#1a1420');
    R(9, 2, 14, 16, '#3a3048');                                // капюшон
    R(10, 5, 12, 12, '#f4eee0'); R(9, 2, 4, 5, '#f4eee0'); R(19, 2, 4, 5, '#f4eee0');          // маска с ушами
    R(11, 9, 3, 2, '#1a1420'); R(18, 9, 3, 2, '#1a1420'); R(11, 11, 3, 1, '#c83a3a'); R(18, 11, 3, 1, '#c83a3a'); R(15, 14, 2, 2, '#1a1420');
    if (pose === 'attack') { R(2, 18, 6, 6, '#f4eee0'); R(24, 18, 6, 6, '#f4eee0'); R(0, 14, 8, 6, '#ffd06a'); R(24, 14, 8, 6, '#ffd06a'); }
    else { R(5, 24, 4, 10, robe); R(23, 24, 4, 10, robe); R(5, 33, 4, 3, '#f4eee0'); R(23, 33, 4, 3, '#f4eee0'); }
    if (pose === 'hurt') R(12, 20, 8, 4, '#ff5a5a');
  });
}
const pickups = {
  ammo: cv(16, 16, (R) => { R(2, 6, 12, 9, '#6a5a3a'); R(2, 6, 12, 2, '#8a7a4a'); for (let x = 4; x < 13; x += 3) R(x, 3, 2, 4, '#e8c860'); R(4, 10, 8, 2, '#2a2218'); }),
  health: cv(16, 16, (R) => { R(1, 7, 14, 7, '#c8823c'); R(2, 6, 12, 5, '#e0a456'); for (let i = 0; i < 4; i++) R(3 + i * 3, 7, 2, 2, '#c0304a'); R(1, 13, 14, 1, '#7a4a22'); }),   // кусок маминого пирога
  key: cv(16, 16, (R) => { R(5, 2, 6, 6, '#e87838'); R(4, 1, 2, 3, '#e87838'); R(10, 1, 2, 3, '#e87838'); R(6, 4, 4, 3, '#f4eee0'); R(7, 8, 2, 7, '#c8a040'); R(9, 12, 3, 1, '#c8a040'); R(9, 14, 2, 1, '#c8a040'); }),
  exit: cv(32, 48, (R) => { R(4, 4, 24, 44, 'rgba(255,140,60,.25)'); R(8, 8, 16, 40, 'rgba(255,170,90,.35)'); R(12, 14, 8, 34, 'rgba(255,220,160,.5)'); for (let i = 0; i < 8; i++) R(6 + i * 3, 40 - i * 4, 2, 2, '#fff0c0'); }),
  orb: cv(8, 8, (R) => { R(2, 0, 4, 8, '#ffd06a'); R(0, 2, 8, 4, '#ffd06a'); R(2, 2, 4, 4, '#fff8e0'); })
};
function hand(frame) {                                       // 96×64: тонкая рука с рыжим пушком, пистолет, вспышка
  return cv(96, 64, (R) => {
    if (frame === 1) { R(36, 0, 24, 14, '#ffe08a'); R(40, 2, 16, 10, '#fff8e0'); R(30, 6, 36, 4, '#ffc060'); }
    const dy = frame === 2 ? 4 : 0;
    R(38, 14 + dy, 20, 12, '#2a2a32'); R(38, 14 + dy, 20, 2, '#5a5a66'); R(44, 8 + dy, 8, 8, '#1a1a20');       // пистолет
    R(40, 26 + dy, 16, 14, '#2a2a32'); R(42, 28 + dy, 12, 10, '#4a3a2e');
    R(34, 34 + dy, 30, 14, '#f8d6bc'); R(34, 34 + dy, 30, 2, '#ffe6d2'); R(36, 32 + dy, 6, 6, '#f8d6bc'); R(54, 32 + dy, 8, 6, '#f8d6bc');   // кисть
    R(38, 48 + dy, 22, 16, '#f4f2ee'); R(38, 48 + dy, 22, 2, '#cfcac4');                                         // манжета рубашки
    for (let i = 0; i < 6; i++) R(36 + i * 4, 46 + dy, 3, 3, '#ff8a3d');                                         // рыжий пушок
  });
}
export async function buildSprites() {
  const tryImg = (n) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = `assets/doom/${n}.png`; });
  const names = ['kultist_stoit', 'kultist_shag1', 'kultist_shag2', 'kultist_ataka', 'kultist_bol', 'kultist_smert1', 'kultist_smert2', 'kultist_smert3', 'doom_ruka_1', 'doom_ruka_2', 'doom_ruka_3'];
  let have = []; try { have = await (await fetch('assets/doom/manifest.json', { cache: 'no-cache' })).json(); } catch {}
  const user = Object.fromEntries(await Promise.all(names.map(async (n) => [n, have.includes(n) ? await tryImg(n) : null])));
  const C = {
    idle: user.kultist_stoit || cultist('idle'), walk1: user.kultist_shag1 || cultist('walk1'), walk2: user.kultist_shag2 || cultist('walk2'),
    attack: user.kultist_ataka || cultist('attack'), hurt: user.kultist_bol || cultist('hurt'),
    dead1: user.kultist_smert1 || cultist('dead1'), dead2: user.kultist_smert2 || cultist('dead2'), dead3: user.kultist_smert3 || cultist('dead3')
  };
  const H = [user.doom_ruka_1 || hand(0), user.doom_ruka_2 || hand(1), user.doom_ruka_3 || hand(2)];
  const toData = (c) => { const x = document.createElement('canvas'); x.width = c.width; x.height = c.height; const g = x.getContext('2d'); g.drawImage(c, 0, 0); return { w: c.width, h: c.height, d: new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer) }; };
  const S = {}; for (const [k, v] of Object.entries(C)) S[k] = toData(v);
  for (const [k, v] of Object.entries(pickups)) S[k] = toData(v);
  return { S, hand: H };
}
