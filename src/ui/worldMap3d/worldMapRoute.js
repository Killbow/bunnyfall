// @ts-check
// The World Map's road route: Dijkstra over the Basic Roads direction bits (src/world/pathData.js: N=128 is y-1, E=32
// is x+1), tracks a little dearer than roads, and the notes a traveller wants along the way.

/** [bit, dx, dy] for the eight directions. */
export const ROAD_DIRS = Object.freeze([[128, 0, -1], [64, 1, -1], [32, 1, 0], [16, 1, 1], [8, 0, 1], [4, -1, 1], [2, -1, 0], [1, -1, -1]]);
export const TRACK_COST = 1.3;
export const AVOID_COST = 6;
export const SNAP_REACH = 6;

/** @typedef {{ roads: Uint8Array, tracks: Uint8Array }} Paths */

/** The road or track pixel nearest (x, y) within `reach`, or -1. @param {Paths} paths */
export function snapToRoad(paths, w, h, x, y, reach = SNAP_REACH) {
  let best = -1, bd = Infinity;
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
    const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
    const i = Y * w + X, d = dx * dx + dy * dy;
    if ((paths.roads[i] | paths.tracks[i]) && d < bd) { bd = d; best = i; }
  }
  return best;
}

/**
 * @param {Paths} paths
 * @param {number} w @param {number} h
 * @param {{x: number, y: number}} from @param {{x: number, y: number}} to
 * @param {{ avoid?: ?Uint8Array }} [o] pixels to steer around (they cost AVOID_COST more a step)
 * @returns {{ pts: number[], px: number } | null} pixel indices start to end, and the length in map pixels
 */
export function findRoadRoute(paths, w, h, from, to, { avoid = null } = {}) {
  const s = snapToRoad(paths, w, h, from.x, from.y), t = snapToRoad(paths, w, h, to.x, to.y);
  if (s < 0 || t < 0) return null;
  // Float64 on purpose: a Float32 store rounds 1.414 down, the popped distance then reads as stale and is skipped.
  const dist = new Float64Array(w * h).fill(Infinity), prev = new Int32Array(w * h).fill(-1);
  const heap = [[0, s]]; dist[s] = 0;
  const push = (d, i) => { heap.push([d, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = /** @type {number[]} */ (heap.pop()); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  while (heap.length) {
    const [d, i] = pop(); if (d > dist[i]) continue; if (i === t) break;
    const x = i % w, y = (i / w) | 0, bits = paths.roads[i] | paths.tracks[i];
    for (const [bit, dx, dy] of ROAD_DIRS) {
      if (!(bits & bit)) continue;
      const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const j = Y * w + X; if (!(paths.roads[j] | paths.tracks[j])) continue;
      const nd = d + (dx && dy ? Math.SQRT2 : 1) * (paths.roads[i] & bit ? 1 : TRACK_COST) + (avoid && avoid[j] ? AVOID_COST : 0);
      if (nd < dist[j]) { dist[j] = nd; prev[j] = i; push(nd, j); }
    }
  }
  if (!Number.isFinite(dist[t])) return null;
  const pts = []; for (let i = t; i >= 0; i = prev[i]) { pts.push(i); if (i === s) break; }
  pts.reverse();
  let px = 0;
  for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; px += (a % w !== b % w && ((a / w) | 0) !== ((b / w) | 0)) ? Math.SQRT2 : 1; }
  return { pts, px };
}

/**
 * @typedef {{ kind: string, text: string }} Note
 * @typedef {{ place: any, notes: Note[] }} Stop
 */
/**
 * The places passed and the notes along a route: entering company land, a dangerous stretch, blighted land, an event at
 * a stop. Plain regions and plain stops carry no note.
 * @param {{ pts: number[] }} route
 * @param {object} o
 * @param {number} o.w
 * @param {Uint8Array} o.region 255 = none
 * @param {(r: number) => string} o.regionName
 * @param {(r: number) => ?{ name: string }} o.ownerOf
 * @param {?Uint8Array} [o.danger] 1 = a dangerous road pixel
 * @param {?Uint8Array} [o.blight]
 * @param {Map<number, any>} o.placeAt pixel index -> place
 * @param {(place: any) => Note[]} [o.eventsAt]
 * @param {(key: string, fallback: string, vars?: object) => string} [o.t]
 * @returns {Stop[]}
 */
export function routeNotes(route, { w, region, regionName, ownerOf, danger = null, blight = null, placeAt, eventsAt = () => [], t = (_k, f, v = {}) => f.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? '')) }) {
  const out = []; const seen = new Set();
  let lastR = region[route.pts[0]] ?? 255, inDanger = false, inBlight = false;
  for (const i of route.pts) {
    /** @type {Note[]} */ const notes = [];
    const d = !!danger?.[i];
    if (d && !inDanger) notes.push({ kind: 'danger', text: t('worldMap.note.danger', 'A dangerous stretch: outlaws are about') });
    inDanger = d;
    const r = region[i];
    if (r !== 255 && r !== lastR) { const co = ownerOf(r); if (co) notes.push({ kind: 'enter', text: t('worldMap.note.enter', 'Into {region}, held by {company}', { region: regionName(r), company: co.name }) }); lastR = r; }
    const b = !!blight?.[i];
    if (b && !inBlight) notes.push({ kind: 'blight', text: t('worldMap.note.blight', 'Blighted land') });
    inBlight = b;
    const p = placeAt.get(i);
    let place = null;
    if (p && !seen.has(p)) { seen.add(p); place = p; notes.push(...eventsAt(p)); }
    if (place || notes.length) out.push({ place, notes });
  }
  return out;
}

/**
 * Folds runs of stops with nothing to say into one row; the last stop always stays.
 * @param {Stop[]} stops
 * @returns {({ kind: 'stop', place: any, notes: Note[], last: boolean } | { kind: 'quiet', names: string[] })[]}
 */
export function foldQuiet(stops) {
  const rows = []; let quiet = [];
  const flush = () => { if (quiet.length) rows.push({ kind: /** @type {'quiet'} */ ('quiet'), names: quiet }); quiet = []; };
  stops.forEach((s, k) => {
    const last = k === stops.length - 1;
    if (!s.notes.length && !last) { if (s.place) quiet.push(s.place.name); return; }
    flush(); rows.push({ kind: /** @type {'stop'} */ ('stop'), place: s.place, notes: s.notes, last });
  });
  flush();
  return rows;
}
