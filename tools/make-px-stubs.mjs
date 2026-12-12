// Генератор простых пиксельных заглушек PNG/TSJ (без внешних пакетов, только node:zlib):
// пишет assets/px/tiles/stub_16.png + stub_16.tsj и assets/px/chars/alena.png (24×32, 6×5 кадров).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// --- минимальный кодировщик RGBA → PNG ---
const CRC_TAB = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TAB[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TAB[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const tp = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([tp, data])), 0);
  return Buffer.concat([len, tp, data, crc]);
}
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 4)] = 0; // фильтр None
    rgba.copy(raw, y * (1 + w * 4) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function makeSurface(w, h) {
  const buf = Buffer.alloc(w * h * 4, 0);
  const hex = (c) => {
    const s = c.replace('#', '');
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16), 255];
  };
  const rect = (x0, y0, rw, rh, col) => {
    const [r, g, b, a] = Array.isArray(col) ? col : hex(col);
    for (let y = Math.max(0, y0); y < Math.min(h, y0 + rh); y++) {
      for (let x = Math.max(0, x0); x < Math.min(w, x0 + rw); x++) {
        const i = (y * w + x) * 4;
        buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = a;
      }
    }
  };
  return { w, h, buf, rect };
}

// --- Каталог простых 16×16 заглушек тайлов (локальный id 0..95, в Tiled GID = id + 1) ---
// Каждый тайл: [основной цвет, цвет рамки/метки, solid, surf, форма]
export const STUB_TILES = [
  /*  0 (GID  1) wood_floor    */ ['#3a2a22', '#2b1e18', false, 'wood',  'planks'],
  /*  1 (GID  2) rug_red       */ ['#58242e', '#783842', false, 'wood',  'border'],
  /*  2 (GID  3) wall_wood_top */ ['#1c1522', '#2e2336', true,  'wood',  'solid'],
  /*  3 (GID  4) wall_wood_fr  */ ['#4b362c', '#33231d', true,  'wood',  'wall'],
  /*  4 (GID  5) door_mat      */ ['#4a382c', '#7a5c44', false, 'wood',  'border'],
  /*  5 (GID  6) window_day    */ ['#4b362c', '#8ab4d8', true,  'wood',  'inset'],
  /*  6 (GID  7) window_night  */ ['#2b2238', '#3c5488', true,  'stone', 'inset'],
  /*  7 (GID  8) bed_top       */ ['#4a3228', '#cfc4b4', true,  'wood',  'inset'],
  /*  8 (GID  9) bed_bot       */ ['#6e3438', '#4a2226', true,  'wood',  'border'],
  /*  9 (GID 10) shelf_books   */ ['#3e2a22', '#8a5c46', true,  'wood',  'stripes'],
  /* 10 (GID 11) chest_closed  */ ['#5c3e28', '#c8a24e', true,  'wood',  'inset'],
  /* 11 (GID 12) chest_open    */ ['#3e281a', '#7c5638', true,  'wood',  'inset'],
  /* 12 (GID 13) stove_warm    */ ['#4e4a52', '#d87038', true,  'stone', 'inset'],
  /* 13 (GID 14) table_wood    */ ['#5a3e2c', '#78543c', true,  'wood',  'border'],
  /* 14 (GID 15) chair_wood    */ ['#4a3224', '#684834', false, 'wood',  'small'],
  /* 15 (GID 16) mirror_wall   */ ['#3e2c26', '#7ea0b8', true,  'wood',  'inset'],

  /* 16 (GID 17) plant_pot     */ ['#2b4a32', '#6a4430', true,  'wood',  'small'],
  /* 17 (GID 18) basket        */ ['#6e5234', '#8c6a44', true,  'wood',  'small'],
  /* 18 (GID 19) picture_wall  */ ['#4b362c', '#9a7a4c', true,  'wood',  'small'],
  /* 19 (GID 20) clock_wall    */ ['#4b362c', '#c8bea8', true,  'wood',  'small'],
  /* 20 (GID 21) grass_dark    */ ['#263c28', '#1e3020', false, 'grass', 'plain'],
  /* 21 (GID 22) grass_flower  */ ['#263c28', '#8c7a4c', false, 'grass', 'dots'],
  /* 22 (GID 23) grass_tall    */ ['#203422', '#345236', false, 'grass', 'stripes'],
  /* 23 (GID 24) dirt_path     */ ['#584838', '#46382b', false, 'path',  'plain'],
  /* 24 (GID 25) water_1       */ ['#1b384c', '#28506a', true,  'wet',   'stripes'],
  /* 25 (GID 26) water_2       */ ['#1b384c', '#32607c', true,  'wet',   'dots'],
  /* 26 (GID 27) wood_bridge   */ ['#523a28', '#3a281b', false, 'wood',  'planks'],
  /* 27 (GID 28) fence_wood    */ ['#263c28', '#684a32', true,  'wood',  'small'],
  /* 28 (GID 29) bush_dark     */ ['#1c3020', '#2e4e34', true,  'grass', 'inset'],
  /* 29 (GID 30) garden_soil   */ ['#382a22', '#4c6638', true,  'grass', 'stripes'],
  /* 30 (GID 31) lavender_crop */ ['#263c28', '#6a528c', false, 'grass', 'dots'],
  /* 31 (GID 32) wheat_crop    */ ['#263c28', '#988044', false, 'grass', 'stripes'],

  /* 32 (GID 33) house_wall    */ ['#563e30', '#3c2a20', true,  'wood',  'wall'],
  /* 33 (GID 34) house_roof_r  */ ['#5e2a28', '#441c1b', true,  'wood',  'planks'],
  /* 34 (GID 35) house_roof_b  */ ['#2c3a54', '#1e283c', true,  'wood',  'planks'],
  /* 35 (GID 36) house_door    */ ['#2c1c16', '#8c7248', true,  'wood',  'inset'],
  /* 36 (GID 37) well_stone    */ ['#42444e', '#243c4e', true,  'stone', 'inset'],
  /* 37 (GID 38) fox_shrine    */ ['#484e54', '#c88644', true,  'stone', 'inset'],
  /* 38 (GID 39) tree_trunk    */ ['#263c28', '#4a3424', true,  'wood',  'small'],
  /* 39 (GID 40) tree_canopy   */ ['#1c3422', '#2c4c32', false, 'grass', 'border'],
  /* 40 (GID 41) asphalt       */ ['#1c1c26', '#15151e', false, 'stone', 'plain'],
  /* 41 (GID 42) sidewalk      */ ['#363442', '#282633', false, 'stone', 'border'],
  /* 42 (GID 43) zebra_h       */ ['#1c1c26', '#7e7c8a', false, 'stone', 'stripes'],
  /* 43 (GID 44) puddle_asph   */ ['#161a2c', '#2c3a5c', false, 'wet',   'small'],
  /* 44 (GID 45) bldg_brick    */ ['#382630', '#261820', true,  'stone', 'wall'],
  /* 45 (GID 46) bldg_dark     */ ['#242434', '#181824', true,  'stone', 'wall'],
  /* 46 (GID 47) bldg_window   */ ['#2a2436', '#b88c52', true,  'stone', 'inset'],
  /* 47 (GID 48) bldg_neon     */ ['#221832', '#c84288', true,  'stone', 'inset'],

  /* 48 (GID 49) street_lamp   */ ['#363442', '#d8b46a', true,  'stone', 'small'],
  /* 49 (GID 50) car_red       */ ['#6e222e', '#983846', true,  'stone', 'border'],
  /* 50 (GID 51) car_dark      */ ['#283248', '#3c4c68', true,  'stone', 'border'],
  /* 51 (GID 52) club_floor    */ ['#1a1528', '#231c36', false, 'floor', 'border'],
  /* 52 (GID 53) dance_1       */ ['#2c183c', '#9e3878', false, 'floor', 'inset'],
  /* 53 (GID 54) dance_2       */ ['#18263e', '#387ea8', false, 'floor', 'inset'],
  /* 54 (GID 55) club_wall_top */ ['#110d1c', '#1e1730', true,  'stone', 'solid'],
  /* 55 (GID 56) club_wall_fr  */ ['#241a38', '#6e2e68', true,  'stone', 'wall'],
  /* 56 (GID 57) bar_counter   */ ['#382236', '#5c3854', true,  'wood',  'border'],
  /* 57 (GID 58) dj_booth      */ ['#261e3e', '#4ca6c8', true,  'stone', 'inset'],
  /* 58 (GID 59) club_sofa     */ ['#461e38', '#642c50', true,  'wood',  'border'],
  /* 59 (GID 60) staff_door    */ ['#2a2438', '#8a3848', true,  'stone', 'inset'],
  /* 60 (GID 61) parquet_mia   */ ['#382c26', '#2c221d', false, 'wood',  'planks'],
  /* 61 (GID 62) linoleum      */ ['#2e323c', '#242830', false, 'floor', 'border'],
  /* 62 (GID 63) tile_bath     */ ['#2c3842', '#202a32', false, 'stone', 'border'],
  /* 63 (GID 64) wall_mia      */ ['#362c40', '#261e30', true,  'stone', 'wall'],

  /* 64 (GID 65) corkboard     */ ['#5c422e', '#c84248', true,  'wood',  'dots'],
  /* 65 (GID 66) cork_torn     */ ['#483424', '#7a3038', true,  'wood',  'small'],
  /* 66 (GID 67) mirror_fog    */ ['#2c3442', '#9ab4c8', true,  'stone', 'inset'],
  /* 67 (GID 68) cat_bowl      */ ['#2e323c', '#b85c48', false, 'floor', 'small'],
  /* 68 (GID 69) trash_bin     */ ['#343640', '#585c6a', true,  'stone', 'small'],
  /* 69 (GID 70) concrete_dark */ ['#24242e', '#1b1b24', false, 'stone', 'plain'],
  /* 70 (GID 71) darkroom_red  */ ['#2a141c', '#581e2c', false, 'floor', 'border'],
  /* 71 (GID 72) photo_tray    */ ['#3a2028', '#8e3242', true,  'stone', 'inset'],
  /* 72 (GID 73) archive_file  */ ['#383028', '#786852', true,  'wood',  'stripes'],
  /* 73 (GID 74) iron_bars     */ ['#1e1e28', '#545668', true,  'stone', 'stripes'],
  /* 74 (GID 75) cobble_low    */ ['#262632', '#1c1c26', false, 'stone', 'dots'],
  /* 75 (GID 76) chapel_floor  */ ['#2c2224', '#20181a', false, 'wood',  'planks'],
  /* 76 (GID 77) chapel_wall   */ ['#3e383c', '#2a262a', true,  'stone', 'wall'],
  /* 77 (GID 78) trapdoor      */ ['#3a281e', '#181210', false, 'wood',  'inset'],
  /* 78 (GID 79) metro_tile    */ ['#222a34', '#181e26', false, 'stone', 'border'],
  /* 79 (GID 80) metro_edge    */ ['#222a34', '#9e8234', false, 'stone', 'wall'],

  /* 80 (GID 81) metro_rails   */ ['#14161e', '#464a58', true,  'stone', 'stripes'],
  /* 81 (GID 82) metro_wall    */ ['#28343e', '#1c242c', true,  'stone', 'wall'],
  /* 82 (GID 83) fox_mosaic    */ ['#28343e', '#c86834', true,  'stone', 'inset'],
  /* 83 (GID 84) metro_car     */ ['#2e3846', '#4c5c70', true,  'stone', 'border'],
  /* 84 (GID 85) ritual_stone  */ ['#1a1624', '#2c223c', false, 'stone', 'border'],
  /* 85 (GID 86) ritual_spiral */ ['#1a1624', '#7a3448', false, 'stone', 'inset'],
  /* 86 (GID 87) iron_cage     */ ['#221c2a', '#685e74', true,  'stone', 'stripes'],
  /* 87 (GID 88) candle_lit    */ ['#1a1624', '#e8a84c', true,  'stone', 'small'],
  /* 88 (GID 89) solid_black   */ ['#0a0810', '#0a0810', true,  'stone', 'solid'],
  /* 89 (GID 90) sign_post     */ ['#263c28', '#8a6842', true,  'wood',  'small'],
  /* 90 (GID 91) rock_moss     */ ['#263c28', '#565c60', true,  'stone', 'small'],
  /* 91 (GID 92) bench_wood    */ ['#363442', '#6a4a32', true,  'wood',  'small']
];

function paintStubTileset() {
  const s = makeSurface(256, 256);
  for (let id = 0; id < 256; id++) {
    const x = (id % 16) * 16, y = (id >> 4) * 16;
    const def = STUB_TILES[id] || ['#221c2c', '#322a40', false, 'floor', 'border'];
    const [bg, fg, , , shape] = def;
    s.rect(x, y, 16, 16, bg);
    if (shape === 'border') {
      s.rect(x, y, 16, 1, fg); s.rect(x, y + 15, 16, 1, fg);
      s.rect(x, y, 1, 16, fg); s.rect(x + 15, y, 1, 16, fg);
    } else if (shape === 'planks') {
      s.rect(x, y + 3, 16, 1, fg); s.rect(x, y + 7, 16, 1, fg);
      s.rect(x, y + 11, 16, 1, fg); s.rect(x, y + 15, 16, 1, fg);
    } else if (shape === 'wall') {
      s.rect(x, y, 16, 2, fg); s.rect(x, y + 13, 16, 3, fg);
    } else if (shape === 'inset') {
      s.rect(x + 2, y + 2, 12, 12, fg);
      s.rect(x + 4, y + 4, 8, 8, bg);
      s.rect(x + 5, y + 5, 6, 6, fg);
    } else if (shape === 'small') {
      s.rect(x + 4, y + 4, 8, 9, fg);
    } else if (shape === 'stripes') {
      for (let k = 2; k < 15; k += 4) s.rect(x + 2, y + k, 12, 2, fg);
    } else if (shape === 'dots') {
      s.rect(x + 3, y + 4, 2, 2, fg); s.rect(x + 10, y + 6, 2, 2, fg); s.rect(x + 6, y + 11, 2, 2, fg);
    } else if (shape === 'solid') {
      s.rect(x, y + 15, 16, 1, fg);
    }
  }
  const tilesMeta = STUB_TILES.map((d, id) => {
    const entry = {
      id,
      properties: [
        { name: 'solid', type: 'bool', value: d[2] },
        { name: 'surf', type: 'string', value: d[3] }
      ]
    };
    if (id === 24) entry.animation = [{ tileid: 24, duration: 450 }, { tileid: 25, duration: 450 }];
    if (id === 52) entry.animation = [{ tileid: 52, duration: 480 }, { tileid: 53, duration: 480 }];
    return entry;
  });
  const tsj = {
    columns: 16,
    image: 'stub_16.png',
    imageheight: 256,
    imagewidth: 256,
    margin: 0,
    name: 'stub_16',
    spacing: 0,
    tilecount: 256,
    tiledversion: '1.10.2',
    tileheight: 16,
    tilewidth: 16,
    type: 'tileset',
    version: '1.10',
    tiles: tilesMeta
  };
  fs.mkdirSync(path.join(ROOT, 'assets/px/tiles'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'assets/px/tiles/stub_16.png'), encodePNG(256, 256, s.buf));
  fs.writeFileSync(path.join(ROOT, 'assets/px/tiles/stub_16.tsj'), JSON.stringify(tsj, null, 2) + '\n');
}

// --- Спрайт-лист-заглушка Алёны 24×32 (6 столбцов × 5 строк = 144×160 px) ---
function paintAlenaStubSheet() {
  const fw = 24, fh = 32, cols = 6, rows = 5;
  const s = makeSurface(fw * cols, fh * rows);
  const dirs = ['down', 'up', 'right', 'left'];
  const drawFrame = (col, row, dir, step, breathe, crouch = 0) => {
    const X = col * fw + 12, Y = row * fh + 30;
    const out = '#120d1a', hair = '#d96e32', skin = '#f0ccb0', top = '#eae4dc', vest = '#282028', bot = '#1e1822';
    if (dir !== 'down') {
      const tx = dir === 'left' ? X + 4 : dir === 'right' ? X - 9 : X + 2;
      s.rect(tx, Y - 11 + crouch, 5, 5, '#d96e32');
      s.rect(tx + (dir === 'left' ? 3 : 0), Y - 10 + crouch, 2, 3, '#fff0dc');
    }
    const lOff = step > 0 ? -1 : 0, rOff = step < 0 ? -1 : 0;
    s.rect(X - 4, Y - 8 + lOff, 3, 8 - lOff, out);
    s.rect(X + 1, Y - 8 + rOff, 3, 8 - rOff, out);
    s.rect(X - 3, Y - 7 + lOff, 2, 6 - lOff, bot);
    s.rect(X + 1, Y - 7 + rOff, 2, 6 - rOff, bot);
    const ty = Y - 17 + breathe + crouch;
    s.rect(X - 6, ty - 1, 12, 10 - crouch, out);
    s.rect(X - 5, ty, 10, 8 - crouch, top);
    s.rect(X - 4, ty + 1, 8, 6 - crouch, vest);
    const hy = Y - 27 + breathe + crouch;
    s.rect(X - 6, hy - 1, 12, 11, out);
    s.rect(X - 5, hy, 10, 9, hair);
    if (dir === 'down') {
      s.rect(X - 4, hy + 3, 8, 6, skin);
      s.rect(X - 3, hy + 5, 2, 2, '#181020'); s.rect(X + 1, hy + 5, 2, 2, '#181020');
    } else if (dir === 'left') {
      s.rect(X - 5, hy + 3, 5, 6, skin); s.rect(X - 4, hy + 5, 2, 2, '#181020');
    } else if (dir === 'right') {
      s.rect(X, hy + 3, 5, 6, skin); s.rect(X + 2, hy + 5, 2, 2, '#181020');
    }
    s.rect(X - 5, hy - 4, 3, 3, out); s.rect(X - 4, hy - 3, 2, 2, hair);
    s.rect(X + 2, hy - 4, 3, 3, out); s.rect(X + 2, hy - 3, 2, 2, hair);
  };
  for (let r = 0; r < 4; r++) {
    const dir = dirs[r];
    drawFrame(0, r, dir, 0, 0);
    drawFrame(1, r, dir, 0, 1);
    const steps = [1, 0, -1, 0];
    for (let k = 0; k < 4; k++) drawFrame(2 + k, r, dir, steps[k], k % 2);
  }
  // Строка 4: сюжетные позы (pick 0..1, scared 2..3, read 4..5)
  drawFrame(0, 4, 'down', 0, 0, 2); drawFrame(1, 4, 'down', 0, 0, 3);
  drawFrame(2, 4, 'down', 1, -1, 0); drawFrame(3, 4, 'down', -1, 0, 0);
  drawFrame(4, 4, 'down', 0, 0, 1); drawFrame(5, 4, 'down', 0, 1, 1);

  fs.mkdirSync(path.join(ROOT, 'assets/px/chars'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'assets/px/chars/alena.png'), encodePNG(fw * cols, fh * rows, s.buf));
  const idx = {
    alena: {
      file: 'alena.png',
      fw: 24,
      fh: 32,
      anchorX: 12,
      footY: 30,
      rows: { down: 0, up: 1, right: 2, left: 3 },
      anims: {
        idle: { frames: [0, 1], fps: 2.5, loop: true },
        walk: { frames: [2, 3, 4, 5], fps: 8, loop: true },
        run:  { frames: [2, 3, 4, 5], fps: 12, loop: true },
        pick: { row: 4, frames: [0, 1, 0], fps: 5, loop: false },
        scared: { row: 4, frames: [2, 3, 2, 3], fps: 8, loop: false },
        read: { row: 4, frames: [4, 5], fps: 2, loop: true },
        sit:  { row: 4, frames: [1], fps: 1, loop: true },
        talk: { frames: [0, 1], fps: 4, loop: true }
      }
    }
  };
  fs.writeFileSync(path.join(ROOT, 'assets/px/chars/index.json'), JSON.stringify(idx, null, 2) + '\n');
}

paintStubTileset();
paintAlenaStubSheet();
console.log('Сгенерированы пиксельные заглушки: assets/px/tiles/stub_16.{png,tsj}, assets/px/chars/alena.png');
