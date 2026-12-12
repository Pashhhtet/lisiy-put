// Загрузчик тайловых карт 16×16: понимает экспорт Tiled (.tmj / JSON с layers[]) и компактный формат игры (format: "px").
// Собирает слои ground / walls / decor / above, сетку коллизий solid, свет и сущности (doors, acts, npcs, traces, zones, props).
import { T } from '../engine/util.js';
import { buildRuntimeTilesets, tileMeta } from './tileset.js';
import { lightsFromDef } from './lights.js';

export const isPxMapDef = (def) => !!(def && (def.format === 'px' || def.type === 'map' || Array.isArray(def.layers) || (def.layers && typeof def.layers === 'object')));

function propsToObj(list) {
  const out = {};
  if (!Array.isArray(list)) return out;
  for (const p of list) if (p && typeof p.name === 'string') out[p.name] = p.value;
  return out;
}

function parseMaybeJSON(v) {
  if (typeof v !== 'string') return v;
  const s = v.trim();
  if ((s.startsWith('[') && s.endsWith(']')) || (s.startsWith('{') && s.endsWith('}'))) {
    try { return JSON.parse(s); } catch { return v; }
  }
  return v;
}

function parseCond(v) {
  if (!v) return undefined;
  const p = parseMaybeJSON(v);
  if (Array.isArray(p)) return p;
  if (typeof p === 'string') return p.split(',').map((x) => x.trim()).filter(Boolean);
  return undefined;
}

function parseColor(c, fallback = [255, 210, 150]) {
  if (Array.isArray(c) && c.length === 3) return c;
  if (typeof c === 'string') {
    const h = c.replace(/^#/, '');
    const hex = h.length === 8 ? h.slice(2) : h; // Tiled ARGB #ffrrggbb → rrggbb
    if (/^[0-9a-f]{6}$/i.test(hex)) {
      return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
    }
  }
  return fallback;
}

function parseTalk(v) {
  const p = parseMaybeJSON(v);
  if (Array.isArray(p)) return p;
  if (typeof p === 'string' && p) return [{ run: p }];
  return null;
}

function toGrid(data, len) {
  const out = new Uint32Array(len);
  if (!Array.isArray(data) && !(data instanceof Uint32Array)) return out;
  const n = Math.min(len, data.length);
  for (let i = 0; i < n; i++) out[i] = data[i] >>> 0;
  return out;
}

function flattenTiledLayers(list, out = []) {
  for (const l of list || []) {
    if (l.type === 'group' && Array.isArray(l.layers)) flattenTiledLayers(l.layers, out);
    else out.push(l);
  }
  return out;
}

function classifyLayerName(name) {
  const k = String(name || '').toLowerCase();
  if (k === 'collisions' || k === 'collision' || k === 'solid') return 'collisions';
  if (k.startsWith('above') || k.startsWith('top') || k.startsWith('overhead') || k.startsWith('roof')) return 'above';
  if (k.startsWith('decor') || k.startsWith('furn') || k.startsWith('obj')) return 'decor';
  if (k.startsWith('wall')) return 'walls';
  return 'ground';
}

function parseTiledObject(o, buckets) {
  const p = { ...propsToObj(o.properties), ...o };
  const kind = String(o.type || o.class || p.kind || '').toLowerCase();
  const tx = (o.x || 0) / T, ty = (o.y || 0) / T;
  const tw = Math.max(16, o.width || T) / T, th = Math.max(16, o.height || T) / T;
  if (kind === 'solid' || kind === 'wall' || kind === 'collider') {
    buckets.footColliders.push({ x: Math.round(o.x || 0), y: Math.round(o.y || 0), w: Math.max(1, Math.round(o.width || T)), h: Math.max(1, Math.round(o.height || T)) });
  } else if (kind === 'door') {
    const d = { x: Math.floor(tx), y: Math.floor(ty), w: Math.max(1, Math.round(tw)), h: Math.max(1, Math.round(th)) };
    if (p.to) d.to = p.to;
    if (p.tx !== undefined) d.tx = Number(p.tx);
    if (p.ty !== undefined) d.ty = Number(p.ty);
    if (p.dir) d.dir = p.dir;
    if (p.run) d.run = p.run;
    const c = parseCond(p.if); if (c) d.if = c;
    buckets.doors.push(d);
  } else if (kind === 'act') {
    const a = { x: Math.round(tx * 100) / 100, y: Math.round(ty * 100) / 100, w: tw, h: th };
    if (p.run) a.run = p.run;
    if (p.talk) a.talk = parseTalk(p.talk);
    if (p.pick) a.pick = p.pick;
    if (p.t) a.t = p.t;
    if (p.e) a.e = p.e;
    const c = parseCond(p.if); if (c) a.if = c;
    buckets.acts.push(a);
  } else if (kind === 'npc') {
    const id = o.name || p.id;
    if (!id) return;
    const n = { id, char: p.char || id, x: Math.floor(tx), y: Math.floor(ty), dir: p.dir || 'down' };
    const talk = parseTalk(p.talk); if (talk) n.talk = talk;
    const route = parseMaybeJSON(p.route); if (Array.isArray(route)) n.route = route;
    const aura = parseMaybeJSON(p.aura); if (aura && typeof aura === 'object') n.aura = aura;
    if (p.dance) n.dance = true;
    if (p.reach) n.reach = Number(p.reach);
    const c = parseCond(p.if); if (c) n.if = c;
    buckets.npcs.push(n);
  } else if (kind === 'trace') {
    const id = o.name || p.id;
    if (!id) return;
    const tr = { id, kind: p.traceKind || p.trace_kind || p.subkind || 'glint', x: tx, y: ty, run: p.run || ('tr_' + id) };
    if (p.trace || (p.kind && p.kind !== 'trace')) tr.kind = p.trace || p.kind;
    const pts = parseMaybeJSON(p.pts); if (Array.isArray(pts)) tr.pts = pts;
    if (p.text) tr.text = p.text;
    if (p.omen) tr.omen = true;
    const c = parseCond(p.if); if (c) tr.if = c;
    buckets.traces.push(tr);
  } else if (kind === 'zone') {
    if (p.run) buckets.zones.push({ x: Math.floor(tx), y: Math.floor(ty), w: Math.max(1, Math.round(tw)), h: Math.max(1, Math.round(th)), run: p.run });
  } else if (kind === 'light') {
    buckets.lights.push({ x: tx, y: ty, r: Number(p.r ?? 56), c: parseColor(p.color || p.c), a: Number(p.a ?? 0.55), flick: !!p.flick, beam: !!p.beam });
  } else if (kind === 'prop' || o.gid) {
    // Тайловый объект (например сундук закрыт/открыт или сортируемый по Y стол)
    const py = o.gid ? (o.y || 0) - T : (o.y || 0);
    const pr = { x: Math.round(o.x || 0), y: Math.round(py), gid: o.gid || Number(p.gid || 0), altGid: Number(p.altGid || 0), sy: Math.round(py + (o.height || T)) };
    const c = parseCond(p.if); if (c) pr.if = c;
    const altIf = parseCond(p.altIf); if (altIf) pr.altIf = altIf;
    if (p.solid) buckets.footColliders.push({ x: pr.x, y: pr.y + Math.max(0, (o.height || T) - 8), w: Math.round(o.width || T), h: Math.min(8, Math.round(o.height || T)) });
    buckets.yProps.push(pr);
  }
}

/** Собирает рантайм-карту 16×16 из Tiled .tmj или JSON (format: "px"). */
export function buildPxMap(rawDef, fallbackId = '') {
  const mProps = propsToObj(rawDef.properties);
  const id = rawDef.id || mProps.id || fallbackId;
  const w = rawDef.w || rawDef.width || 1;
  const h = rawDef.h || rawDef.height || 1;
  const len = w * h;
  const tilesets = buildRuntimeTilesets(rawDef.tilesets || []);
  const layers = { ground: [], walls: [], decor: [], above: [] };
  const solid = new Uint8Array(len);
  const surf = new Array(len).fill(rawDef.defaultSurf || mProps.surf || 'floor');

  const buckets = {
    doors: [...(rawDef.doors || [])],
    acts: [...(rawDef.acts || [])],
    npcs: [...(rawDef.npcs || [])],
    traces: [...(rawDef.traces || [])],
    zones: [...(rawDef.zones || [])],
    lights: [...(rawDef.lights || [])],
    footColliders: [...(rawDef.footColliders || [])],
    condColliders: [...(rawDef.condColliders || [])],
    yProps: [...(rawDef.yProps || [])],
    puddles: [...(rawDef.puddles || [])]
  };

  if (Array.isArray(rawDef.layers)) {
    for (const l of flattenTiledLayers(rawDef.layers)) {
      if (l.visible === false && classifyLayerName(l.name) !== 'collisions') continue;
      if (l.type === 'tilelayer') {
        const group = classifyLayerName(l.name);
        const grid = toGrid(l.data, len);
        if (group === 'collisions') {
          for (let i = 0; i < len; i++) if (grid[i] !== 0) solid[i] = 1;
        } else {
          layers[group].push(grid);
        }
      } else if (l.type === 'objectgroup') {
        const isColLayer = classifyLayerName(l.name) === 'collisions';
        for (const o of l.objects || []) {
          if (isColLayer && !o.type && !o.class) parseTiledObject({ ...o, type: 'solid' }, buckets);
          else parseTiledObject(o, buckets);
        }
      }
    }
  } else if (rawDef.layers && typeof rawDef.layers === 'object') {
    for (const k of ['ground', 'ground2', 'walls', 'decor', 'above']) {
      if (rawDef.layers[k]) layers[k === 'ground2' ? 'ground' : k].push(toGrid(rawDef.layers[k], len));
    }
    if (rawDef.layers.collisions) {
      const col = toGrid(rawDef.layers.collisions, len);
      for (let i = 0; i < len; i++) if (col[i] !== 0) solid[i] = 1;
    }
  }

  // Применяем свойства solid и surf из метаданных тайлсетов (.tsj)
  for (const group of ['ground', 'walls', 'decor']) {
    for (const grid of layers[group]) {
      for (let i = 0; i < len; i++) {
        const meta = tileMeta(tilesets, grid[i]);
        if (!meta) continue;
        if (meta.solid) solid[i] = 1;
        if (meta.surf) surf[i] = meta.surf;
        if (meta.puddle) buckets.puddles.push([i % w, Math.floor(i / w)]);
      }
    }
  }

  const fxRaw = rawDef.fx ?? rawDef.ambient ?? mProps.fx ?? [];
  const fxList = Array.isArray(fxRaw) ? fxRaw : String(fxRaw).split(',').map((s) => s.trim()).filter(Boolean);

  const def = {
    ...rawDef,
    id,
    music: rawDef.music ?? mProps.music ?? '',
    amb: rawDef.amb ?? mProps.amb ?? '',
    light: rawDef.light ?? mProps.light ?? 'night',
    dark: rawDef.dark ?? mProps.dark ?? null,
    bg: rawDef.bg ?? rawDef.backgroundcolor ?? mProps.bg ?? '#0c0914',
    enter: rawDef.enter ?? mProps.enter ?? undefined,
    fx: fxList,
    doors: buckets.doors,
    acts: buckets.acts,
    npcs: buckets.npcs,
    traces: buckets.traces,
    zones: buckets.zones,
    lights: buckets.lights
  };

  const npcs = buckets.npcs.map((n, i) => ({
    ...n,
    tx: n.x, ty: n.y,
    x: n.x * T + 8, y: n.y * T + 14,
    dir: n.dir || 'down', home: n.dir || 'down',
    fr: 0, ft: 0, ri: 0, wait: 1 + i * 0.4, seed: i * 1.7 + 1,
    emote: null, emoteT: 0
  }));

  return {
    isPx: true,
    id, def, w, h,
    solid,
    tilesets,
    layers,
    yProps: buckets.yProps,
    footColliders: buckets.footColliders,
    condColliders: buckets.condColliders,
    puddles: buckets.puddles,
    npcs,
    critters: [],
    lights: lightsFromDef(buckets.lights),
    fxState: null,
    get: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 'X' : surf[y * w + x]),
    surfAt: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 'stone' : surf[y * w + x] || 'floor'),
    blocked: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? true : solid[y * w + x] === 1)
  };
}
