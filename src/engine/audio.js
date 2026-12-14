// Звук: процедурные SFX, музыка-секвенсор из data/music.json, эмбиент по локациям.
// Любой звук можно заменить файлом: пропишите путь в assets/audio.json (см. assets/sfx/README.md).
let AC = null, master, musG, sfxG, ambG, noiseBuf = null;
const vol = { music: 0.55, sfx: 0.8, amb: 0.75, muted: false };
let TRACKS = {}, OVR = { sfx: {}, music: {} };
const buffers = {};

export function setTracks(t) { TRACKS = t || {}; }
export async function loadOverrides(path) {
  try {
    const r = await fetch(path, { cache: 'no-cache' });
    if (r.ok) OVR = Object.assign({ sfx: {}, music: {} }, await r.json());
  } catch {}
}
export function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.connect(AC.destination);
    musG = AC.createGain(); musG.connect(master);
    sfxG = AC.createGain(); sfxG.connect(master);
    ambG = AC.createGain(); ambG.connect(master);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVol();
    for (const [k, p] of Object.entries(OVR.sfx || {})) loadBuf('sfx:' + k, p);
    if (pendingMusic) { const m = pendingMusic; pendingMusic = null; music(m); }
    if (pendingAmb) { const a = pendingAmb; pendingAmb = null; ambience(a); }
  } catch { AC = null; }
}
async function loadBuf(key, p) {
  try { const r = await fetch(p); if (!r.ok) return; buffers[key] = await AC.decodeAudioData(await r.arrayBuffer()); } catch {}
}
/** Игра свёрнута (телефон): глушим WebAudio и файловую музыку, при возврате включаем. */
export function setAppActive(on) {
  try { if (AC) on ? AC.resume() : AC.suspend(); } catch {}
  try { if (bufSrc) on ? bufSrc.play() : bufSrc.pause(); } catch {}
}
export function getVol() { return { ...vol }; }
export function setVol(o) { Object.assign(vol, o); applyVol(); }
function applyVol() {
  if (bufSrc && !bufSrc._fade) { try { bufSrc.volume = musVolume(); } catch {} }
  if (!AC) return;
  master.gain.value = vol.muted ? 0 : 1;
  musG.gain.value = vol.music * 0.9;
  sfxG.gain.value = vol.sfx;
  ambG.gain.value = (vol.amb ?? vol.sfx) * 0.9;
}
const mf = (m) => 440 * 2 ** ((m - 69) / 12);

function tone(f, dur, o = {}) {
  if (!AC) return;
  const t = AC.currentTime + (o.when || 0);
  const osc = AC.createOscillator(), g = AC.createGain();
  osc.type = o.type || 'square';
  osc.frequency.setValueAtTime(f, t);
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f + o.slide), t + dur);
  const v = o.vol ?? 0.1, a = o.attack ?? 0.004;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(o.to || sfxG);
  osc.start(t); osc.stop(t + dur + 0.05);
}
function noise(dur, o = {}) {
  if (!AC) return;
  const t = AC.currentTime + (o.when || 0);
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = o.filter || 'bandpass'; f.frequency.value = o.freq || 1000; f.Q.value = o.q ?? 1;
  const g = AC.createGain(); const v = o.vol ?? 0.15;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(o.to || sfxG);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}
function playBuf(key, to, loop = false) {
  const b = buffers[key]; if (!b || !AC) return null;
  const s = AC.createBufferSource(); s.buffer = b; s.loop = loop; s.connect(to); s.start(); return s;
}

// тембры голосов: короткий «слог» на каждую гласную
const VOICES = {
  soft: (p) => { tone(p, 0.055, { type: 'triangle', vol: 0.05, attack: 0.006 }); },
  warm: (p) => { tone(p, 0.07, { type: 'sine', vol: 0.06, attack: 0.008 }); tone(p * 2, 0.04, { type: 'triangle', vol: 0.012 }); },
  bright: (p) => { tone(p, 0.045, { type: 'triangle', vol: 0.045, slide: p * 0.08 }); tone(p * 2, 0.03, { type: 'sine', vol: 0.015 }); },
  dry: (p) => { tone(p, 0.032, { type: 'square', vol: 0.022, attack: 0.002 }); },
  rough: (p) => { tone(p, 0.05, { type: 'sawtooth', vol: 0.022, slide: -p * 0.1 }); noise(0.03, { freq: p * 3, q: 2, vol: 0.02 }); },
  breath: (p) => { noise(0.08, { freq: p * 4, q: 6, vol: 0.05 }); tone(p, 0.08, { type: 'sine', vol: 0.012 }); },
  chime: (p) => { tone(p, 0.12, { type: 'sine', vol: 0.04 }); tone(p * 2.01, 0.25, { type: 'sine', vol: 0.014, when: 0.03 }); },
  cat: (p) => { tone(p, 0.07, { type: 'triangle', vol: 0.04, slide: p * 0.25 }); }
};

const SFX = {
  blip: (p = 600) => { tone(p * (0.97 + Math.random() * 0.06), 0.035, { type: 'square', vol: 0.025 }); },
  // голос персонажа: v = { p: высота, t: тембр } (data/characters.json → voice, vtype)
  voice: (v = {}) => {
    const p = (v.p || 520) * (0.98 + Math.random() * 0.04), f = VOICES[v.t] || VOICES.soft;
    f(p);
  },
  pick: () => { noise(0.06, { freq: 1600, q: 1, vol: 0.04 }); [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.05, when: 0.04 + i * 0.06 })); tone(2093, 0.4, { type: 'sine', vol: 0.02, when: 0.28 }); },
  clue: () => { tone(392, 0.12, { type: 'triangle', vol: 0.08 }); tone(523, 0.12, { type: 'triangle', vol: 0.08, when: 0.1 }); tone(740, 0.3, { type: 'triangle', vol: 0.07, when: 0.2 }); },
  door: () => { noise(0.25, { freq: 380, q: 4, vol: 0.12 }); tone(210, 0.18, { type: 'sawtooth', vol: 0.03, slide: 60 }); tone(110, 0.08, { type: 'sine', vol: 0.15, when: 0.22 }); },
  ui: () => { tone(880, 0.04, { type: 'triangle', vol: 0.05 }); tone(1175, 0.05, { type: 'sine', vol: 0.025, when: 0.025 }); },
  uiBack: () => { tone(660, 0.05, { type: 'triangle', vol: 0.045 }); tone(494, 0.07, { type: 'triangle', vol: 0.035, when: 0.04 }); },
  select: () => { tone(660, 0.05, { type: 'square', vol: 0.04 }); tone(990, 0.08, { type: 'square', vol: 0.04, when: 0.05 }); },
  journal: () => { noise(0.16, { freq: 2200, q: 0.5, vol: 0.07, filter: 'highpass' }); noise(0.1, { freq: 1200, q: 0.8, vol: 0.04, when: 0.09 }); tone(659, 0.12, { type: 'triangle', vol: 0.035, when: 0.08 }); },
  save: () => { tone(523, 0.08, { type: 'triangle', vol: 0.05 }); tone(784, 0.14, { type: 'triangle', vol: 0.05, when: 0.08 }); },
  error: () => { tone(180, 0.12, { type: 'square', vol: 0.05 }); tone(140, 0.16, { type: 'square', vol: 0.05, when: 0.1 }); },
  quest: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, { type: 'triangle', vol: 0.06, when: i * 0.07 })); },
  splash: () => noise(0.35, { freq: 900, q: 0.8, vol: 0.12 }),
  chicken: () => { tone(900, 0.06, { type: 'square', vol: 0.03, slide: 300 }); tone(1100, 0.05, { type: 'square', vol: 0.03, when: 0.08, slide: -200 }); },
  coo: () => { tone(330, 0.12, { type: 'sine', vol: 0.05, slide: -60 }); tone(310, 0.14, { type: 'sine', vol: 0.05, when: 0.16, slide: -40 }); },
  flap: () => { for (let i = 0; i < 4; i++) noise(0.05, { freq: 600, q: 1, vol: 0.06, when: i * 0.06 }); },
  punch: () => { noise(0.07, { freq: 900, q: 0.8, vol: 0.22, filter: 'lowpass' }); tone(140, 0.08, { type: 'sine', vol: 0.18, slide: -70 }); },
  kick: () => { noise(0.12, { freq: 600, q: 0.7, vol: 0.28, filter: 'lowpass' }); tone(95, 0.16, { type: 'sine', vol: 0.26, slide: -55 }); noise(0.05, { freq: 3000, q: 1, vol: 0.06, when: 0.01 }); },
  whoosh: () => noise(0.12, { freq: 1800, q: 0.6, vol: 0.06 }),
  hurt: () => { noise(0.1, { freq: 700, q: 0.8, vol: 0.2, filter: 'lowpass' }); tone(220, 0.14, { type: 'square', vol: 0.04, slide: -120 }); },
  jump: () => tone(300, 0.08, { type: 'triangle', vol: 0.05, slide: 240 }),
  land: () => noise(0.08, { freq: 400, q: 0.6, vol: 0.12, filter: 'lowpass' }),
  block: () => { tone(1250, 0.09, { type: 'square', vol: 0.05, slide: -300 }); noise(0.06, { freq: 4200, q: 3, vol: 0.08 }); },
  grab: () => { noise(0.06, { freq: 1500, q: 1.5, vol: 0.08 }); tone(180, 0.06, { type: 'triangle', vol: 0.06 }); },
  zap: () => { for (let i = 0; i < 5; i++) noise(0.05, { freq: 5000 + i * 700, q: 4, vol: 0.07, when: i * 0.04 }); tone(60, 0.3, { type: 'sawtooth', vol: 0.05 }); },
  steam: () => noise(0.9, { freq: 6000, q: 0.4, vol: 0.09, filter: 'highpass' }),
  crash: () => { noise(0.4, { freq: 300, q: 0.4, vol: 0.25, filter: 'lowpass' }); noise(0.25, { freq: 2600, q: 0.8, vol: 0.08, when: 0.04 }); },
  ko: () => { tone(160, 0.4, { type: 'sine', vol: 0.25, slide: -110 }); noise(0.3, { freq: 500, q: 0.6, vol: 0.18, filter: 'lowpass' }); },
  shot: () => { noise(0.18, { freq: 1200, q: 0.5, vol: 0.32, filter: 'lowpass' }); noise(0.05, { freq: 5000, q: 1, vol: 0.12 }); tone(80, 0.15, { type: 'sine', vol: 0.2, slide: -40 }); },
  sense: () => { tone(110, 1.1, { type: 'sine', vol: 0.14, slide: -30 }); tone(880, 0.9, { type: 'sine', vol: 0.025, slide: 220, when: 0.05 }); noise(0.9, { freq: 2600, q: 6, vol: 0.03, when: 0.1 }); },
  alarm: () => { tone(660, 0.1, { type: 'square', vol: 0.035 }); tone(520, 0.12, { type: 'square', vol: 0.035, when: 0.11 }); },
  spark: () => { noise(0.08, { freq: 5000, q: 2, vol: 0.05 }); },
  bird: () => { const b = 2200 + Math.random() * 900; tone(b, 0.07, { type: 'sine', vol: 0.025, slide: 500, to: ambG }); tone(b * 1.1, 0.06, { type: 'sine', vol: 0.02, when: 0.1, slide: -400, to: ambG }); },
  car: () => noise(1.4, { freq: 300, q: 0.5, vol: 0.05, filter: 'lowpass', to: ambG }),
  // Шаги по поверхности: каждый раз чуть другой тембр, чтобы не было «пулемёта».
  step: (surf = 'grass') => {
    const j = 0.85 + Math.random() * 0.3;
    if (surf === 'grass') { noise(0.09, { freq: 900 * j, q: 0.7, vol: 0.05, filter: 'bandpass' }); noise(0.05, { freq: 2600 * j, q: 0.5, vol: 0.02, when: 0.03, filter: 'highpass' }); }
    else if (surf === 'path') { noise(0.06, { freq: 1700 * j, q: 1.4, vol: 0.06 }); for (let i = 0; i < 3; i++) noise(0.012, { freq: 4200 * j, q: 4, vol: 0.025, when: 0.01 + i * 0.018 }); }
    else if (surf === 'wood') { tone(170 * j, 0.09, { type: 'sine', vol: 0.1, slide: -60 }); tone(340 * j, 0.04, { type: 'triangle', vol: 0.025 }); noise(0.03, { freq: 900, q: 1, vol: 0.03 }); if (Math.random() < 0.12) tone(420, 0.18, { type: 'sawtooth', vol: 0.008, slide: 70, when: 0.04 }); }
    else if (surf === 'stone') { noise(0.025, { freq: 3800 * j, q: 3, vol: 0.06 }); tone(260 * j, 0.03, { type: 'triangle', vol: 0.03 }); noise(0.08, { freq: 1200, q: 6, vol: 0.012, when: 0.03 }); }
    else if (surf === 'floor') { tone(200 * j, 0.05, { type: 'sine', vol: 0.06 }); noise(0.02, { freq: 4000, q: 2, vol: 0.02 }); }
    else if (surf === 'wet') { noise(0.1, { freq: 1300 * j, q: 0.8, vol: 0.06 }); tone(900 * j, 0.05, { type: 'sine', vol: 0.015, slide: 500, when: 0.03 }); }
  },
  // интерфейс: открытие окон и предметов
  menu: () => { tone(523, 0.09, { type: 'triangle', vol: 0.05 }); tone(784, 0.14, { type: 'triangle', vol: 0.045, when: 0.05 }); noise(0.12, { freq: 3000, q: 0.5, vol: 0.02, filter: 'highpass' }); },
  bag: () => { for (let i = 0; i < 4; i++) noise(0.05, { freq: 1800 + Math.random() * 1600, q: 1.2, vol: 0.05, when: i * 0.035 }); tone(392, 0.12, { type: 'triangle', vol: 0.035, when: 0.12 }); tone(587, 0.16, { type: 'triangle', vol: 0.03, when: 0.17 }); },
  close: () => { noise(0.1, { freq: 1400, q: 0.6, vol: 0.03 }); tone(587, 0.07, { type: 'triangle', vol: 0.035 }); tone(392, 0.1, { type: 'triangle', vol: 0.03, when: 0.05 }); },
  item: () => { tone(988, 0.06, { type: 'sine', vol: 0.05 }); tone(1319, 0.12, { type: 'sine', vol: 0.04, when: 0.05 }); },

  // страх и мелочи
  heart: () => { for (const w of [0, 0.18, 0.9, 1.08, 1.8, 1.98]) tone(62, 0.16, { type: 'sine', vol: 0.32, slide: -20, when: w }); },
  whisper: () => { for (let i = 0; i < 6; i++) noise(0.22, { freq: 2600 + Math.random() * 2400, q: 6, vol: 0.05, when: i * 0.14 }); },
  creak: () => { tone(180, 0.45, { type: 'sawtooth', vol: 0.03, slide: 90 }); tone(260, 0.3, { type: 'sawtooth', vol: 0.015, slide: -60, when: 0.25 }); },
  bell: () => { tone(220, 2.2, { type: 'sine', vol: 0.09 }); tone(440, 1.6, { type: 'sine', vol: 0.04 }); tone(663, 1.2, { type: 'sine', vol: 0.02 }); },
  drip: () => { tone(1400 + Math.random() * 600, 0.05, { type: 'sine', vol: 0.04, slide: 500 }); },
  typing: () => { for (let i = 0; i < 4 + (Math.random() * 6 | 0); i++) noise(0.02, { freq: 3000, q: 2, vol: 0.03, when: i * (0.08 + Math.random() * 0.08) }); },
  beep: () => { tone(880, 0.12, { type: 'sine', vol: 0.03 }); },
  rumble: () => { noise(2.5, { freq: 70, q: 0.5, vol: 0.14, filter: 'lowpass' }); }
};
export function sfx(name, arg) {
  if (!AC) return;
  if (buffers['sfx:' + name]) { playBuf('sfx:' + name, sfxG); return; }
  const f = SFX[name]; if (f) f(arg);
}

// ---------- музыка ----------
let cur = null, timer = null, step = 0, nextT = 0, pendingMusic = null, bufSrc = null;
function parseNote(s) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(s); if (!m) return null;
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return base + (parseInt(m[3], 10) + 1) * 12;
}
function compile(tr) {
  return {
    step: tr.step || 0.25,
    voices: (tr.voices || []).map((v) => ({ ...v, seq: String(v.notes || '').trim().split(/\s+/) }))
  };
}
// файл музыки один раз читаем в Blob: blob:-адрес надёжно играет по кругу при любом протоколе страницы
const musURLs = {};
function musicURL(p) {
  return musURLs[p] ||= fetch(p).then((r) => r.blob()).then((b) => URL.createObjectURL(b)).catch(() => p);
}
// громкость файловой музыки (HTMLAudio не проходит через узлы WebAudio)
const musVolume = () => (vol.muted ? 0 : Math.min(1, vol.music * 0.9));
function fadeEl(el, to, sec, done) {
  clearInterval(el._fade); const from = el.volume, t0 = performance.now();
  el._fade = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / (sec * 1000));
    try { el.volume = from + (to - from) * k; } catch {}
    if (k >= 1) { clearInterval(el._fade); el._fade = null; done && done(); }
  }, 40);
}
export function music(name) {
  if (!AC) { pendingMusic = name; return; }
  if (cur && cur.name === name) return;
  // плавно глушим прошлый трек
  const old = musG; const g = AC.createGain(); g.gain.value = vol.music * 0.9; g.connect(master);
  old.gain.setTargetAtTime(0.0001, AC.currentTime, 0.4);
  setTimeout(() => { try { old.disconnect(); } catch {} }, 2000);
  musG = g;
  if (bufSrc) { const el = bufSrc; bufSrc = null; fadeEl(el, 0, 1.2, () => { try { el.pause(); el.removeAttribute('src'); el.load(); } catch {} }); }
  clearInterval(timer); timer = null;
  cur = null;
  if (!name) return;
  // настоящий трек: потоковое проигрывание (не держим 200 МБ PCM в памяти), петля уже бесшовная в самом файле
  if (OVR.music && OVR.music[name]) {
    const el = new Audio(); el.loop = true; el.preload = 'auto'; el.volume = 0;
    bufSrc = el; cur = { name };
    musicURL(OVR.music[name]).then((u) => {
      if (bufSrc !== el) return;
      el.src = u; el.play().catch(() => {});
      fadeEl(el, musVolume(), 1.2);
    });
    return;
  }
  const tr = TRACKS[name]; if (!tr) return;
  cur = { name, ...compile(tr) };
  step = 0; nextT = AC.currentTime + 0.1;
  timer = setInterval(schedule, 60);
}
function schedule() {
  if (!cur || !AC) return;
  while (nextT < AC.currentTime + 0.25) {
    for (const v of cur.voices) {
      const tok = v.seq[step % v.seq.length];
      if (!tok || tok === '.' || tok === '-') continue;
      const when = nextT - AC.currentTime;
      const d = cur.step * (v.len || 1);
      if (v.wave === 'kick') { tone(110, 0.22, { type: 'sine', vol: v.vol ?? 0.3, slide: -75, when, to: musG }); continue; }
      if (v.wave === 'hat') { noise(0.04, { freq: 8000, q: 1, vol: v.vol ?? 0.04, filter: 'highpass', when, to: musG }); continue; }
      if (v.wave === 'snare') { noise(0.14, { freq: 1800, q: 0.7, vol: v.vol ?? 0.08, when, to: musG }); continue; }
      const n = parseNote(tok); if (n == null) continue;
      tone(mf(n), d * 0.95, { type: v.wave || 'triangle', vol: v.vol ?? 0.05, when, to: musG, attack: v.attack ?? 0.01 });
    }
    step++; nextT += cur.step;
  }
}

// ---------- эмбиент ----------
let amb = null, pendingAmb = null, ambTimer = null;
function loopNoise(freq, type, v, q = 0.7) {
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = AC.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(v, AC.currentTime, 0.8);
  s.connect(f); f.connect(g); g.connect(ambG); s.start();
  return { s, g };
}
export function ambience(name) {
  if (!AC) { pendingAmb = name; return; }
  if (amb && amb.name === name) return;
  if (amb) for (const n of amb.nodes) { n.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.5); const s = n.s; setTimeout(() => { try { s.stop(); } catch {} }, 2500); }
  clearInterval(ambTimer); amb = null;
  if (!name) return;
  const nodes = [];
  if (name === 'village') { nodes.push(loopNoise(420, 'lowpass', 0.05)); nodes.push(loopNoise(1800, 'bandpass', 0.008, 0.4)); }
  if (name === 'home') nodes.push(loopNoise(300, 'lowpass', 0.025));
  if (name === 'city') { nodes.push(loopNoise(140, 'lowpass', 0.07)); nodes.push(loopNoise(5200, 'highpass', 0.018)); }
  if (name === 'party') nodes.push(loopNoise(650, 'bandpass', 0.03, 0.6));
  if (name === 'rain') { nodes.push(loopNoise(900, 'lowpass', 0.06)); nodes.push(loopNoise(4200, 'highpass', 0.022)); }
  if (name === 'metro') { nodes.push(loopNoise(55, 'lowpass', 0.1)); nodes.push(loopNoise(2400, 'bandpass', 0.006, 0.3)); }
  if (name === 'hospital') nodes.push(loopNoise(320, 'lowpass', 0.015));
  if (name === 'church') nodes.push(loopNoise(240, 'lowpass', 0.02));
  if (name === 'office') nodes.push(loopNoise(180, 'lowpass', 0.02));
  if (name === 'drone') { nodes.push(loopNoise(70, 'lowpass', 0.07)); nodes.push(loopNoise(1500, 'bandpass', 0.01, 4)); }
  amb = { name, nodes };
  ambTimer = setInterval(() => {
    if (!AC) return;
    if (name === 'village' && Math.random() < 0.35) SFX.bird();
    if (name === 'city' && Math.random() < 0.12) SFX.car();
    if (name === 'home' && Math.random() < 0.5) tone(1800, 0.015, { type: 'square', vol: 0.012, to: ambG });
    if (name === 'rain' && Math.random() < 0.3) SFX.drip();
    if (name === 'metro' && Math.random() < 0.06) SFX.rumble();
    if (name === 'metro' && Math.random() < 0.25) SFX.drip();
    if (name === 'hospital' && Math.random() < 0.9) SFX.beep();
    if (name === 'church' && Math.random() < 0.04) SFX.bell();
    if (name === 'office' && Math.random() < 0.35) SFX.typing();
    if (name === 'drone' && Math.random() < 0.08) SFX.whisper();
  }, 1000);
}
