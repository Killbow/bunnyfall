// @ts-check
// GRAND CITIES, Part 2c: raised ground (docs/archive/superpowers/specs/2026-12-06-grand-cities-design.md). A town's ground is
// stepped into terraces on its 6.4 m ground tiles, one level two storeys high: the uphill side of the land and the
// town's crown (its palace, else its largest temple) stand highest. What stands keeps one level (a building, the
// ground before its doors, a merchant yard); where a street crosses an edge a flight of stairs climbs
// it, and every place a walker could reach on the flat town it can still reach. Pure: the same world data gives the
// same terraces on every client.
import { NAV_CELLS_PER_BLOCK, tileWeight } from '../cityNavigation.js';
import { RMB_SIDE } from '../locationLayout.js';
import { towerHash } from './towerLaw.js';

/** One ground tile, the grid of the street painting and of the height samples. */
export const TERRACE_TILE = RMB_SIDE / 16;
const CELLS = NAV_CELLS_PER_BLOCK / 16;

export const TERRACE_LAW = Object.freeze({
  /** One level: two storeys (owner's call). */
  step: 6.4,
  /** The most levels by town rank (hamlet, village, town, city, capital). */
  levels: Object.freeze([0, 0, 1, 2, 3]),
  /** Where the field crosses into each level, by the most levels. */
  cut: Object.freeze([Object.freeze([]), Object.freeze([0.55]), Object.freeze([0.46, 0.74]), Object.freeze([0.4, 0.62, 0.82])]),
  /** How far the land's lean bends the field (at full lean), and the noise that roughens the edges. */
  lean: 0.45, noise: 0.04, noiseCell: 8,
  /** The small height map's weighted slope (landLean) that counts as a steep site. */
  steep: 40,
  /** Tiles this near the town's wall and fields stay on the ground. */
  rim: 1,
  /** A level region smaller than this many tiles joins its neighbours. */
  minRegion: 40,
  /** The ground before a door held at the building's level (metres out, and half its width). */
  approach: 3.2, approachHalf: 1.6,
  /** Stairs climb one level over `run` tiles, a ramp (a sloped street) over `rampRun`; at most `widest` tiles wide. */
  run: 2, rampRun: 4, widest: 3,
  /** Rounds of mending before the town is left flat. */
  rounds: 80,
});

/**
 * @typedef {{ axis: 0|1, lo: number, hi: number, kind: string }} Ramp a tile whose ground runs from `lo` (its low-x or low-z edge)
 *   to `hi` (its high edge) along `axis` (0: x, 1: z), in metres over the town's ground.
 * @typedef {{ tw: number, th: number, tile: number, step: number, most: number, level: Int8Array, ramps: Map<number, Ramp>,
 *   flights: { tiles: number[], axis: 0|1, up: 1|-1, from: number, kind: string }[], blocked: Uint8Array, cw: number, walk: Uint8Array,
 *   pass: Uint8Array, link: Uint8Array, models: Map<string, number>, plinths: Plinth[] }} TerracePlan
 *   `level` per tile (x + z * tw); `blocked` per walking-grid cell (x + z * cw): a building stands there; `walk` per
 *   tile: open ground, nothing standing on it; `pass` per tile: a cell of it open (a walker gets in); `link` per tile
 *   and axis (t * 2 + axis): a walker crosses from t to its +x (0) or +z (1) neighbour on the flat town; `models` the
 *   level of each model (modelId: "blockX,blockY,index" in the block's layout), the one a game lifts it by.
 * @typedef {{ x0: number, z0: number, x1: number, z1: number, lo: number, hi: number }} Plinth stone under a raised
 *   model where it hangs over lower ground (a castle's towers rising from its moat), in metres.
 */
/** A model's id in a plan: its block and its index in the block's layout. */
export const modelId = (b, index) => `${b.x},${b.y},${index}`;

/** Whole-tile box of an axis-aligned rect. */
const tilesOf = (x0, z0, x1, z1, tw, th) => {
  const T = TERRACE_TILE, a = Math.max(0, Math.floor(x0 / T)), b = Math.min(tw - 1, Math.floor(x1 / T));
  const c = Math.max(0, Math.floor(z0 / T)), d = Math.min(th - 1, Math.floor(z1 / T)), out = [];
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) out.push(i + j * tw);
  return out;
};
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

/**
 * A town's terraces, in the town's frame (x and z from its north-west corner, as locationLayout.js lays it).
 * @param {{ width: number, height: number, blocks: any[] }} loc
 * @param {{ rank: number, town: number, lean?: number[], modelOf: (id: number) => any, keyOf: (b: any, recordIndex: number) => number,
 *   typeOf?: (b: any, recordIndex: number) => number|null, crownTypes?: number[][], holds?: number[][] }} o
 *   `lean`: the land's fall, uphill, its length 0..1 (flat to steep); `crownTypes`: building types in order of
 *   preference for the crown; `holds`: [x0, z0, x1, z1] rects kept on one level (merchant yards, harbours).
 * @returns {TerracePlan|null} null where the town stays flat.
 */
export function planTerraces(loc, o) {
  let plan = planOnce(loc, o);
  // A pond sealed in by raised ground: plan again with a rim round it that starts low; a pond still sealed then gets a
  // rim held low, which brings the ground across down till a way opens; one still sealed (ringed by buildings, as a
  // temple's court pond) holds the buildings on its rim low too. Up to four plans more.
  const rim = new Set(), held = new Set(), whole = new Set();
  for (let pass = 0; plan && pass < 4; pass++) {
    const sealed = sealedWater(plan);
    if (!sealed.length) break;
    for (const t of sealed) (held.has(t) ? whole : rim.has(t) ? held : rim).add(t);
    plan = planOnce(loc, { ...o, rimWater: rim, rimHeld: held, rimWhole: whole });
  }
  return plan;
}

/**
 * The water tiles that stand in a sealed pit: a region of one level holding water, with no flight in or beside it, not
 * on the town's border, and only higher ground around it.
 * @param {TerracePlan & { water: Uint8Array }} plan
 * @returns {number[]}
 */
export function sealedWater(plan) {
  const { tw, th, level, ramps, water } = plan, seen = new Uint8Array(tw * th), out = [];
  for (let s = 0; s < tw * th; s++) {
    if (seen[s] || !water[s]) continue;
    const L = level[s], q = [s], region = [];
    let open = false;
    seen[s] = 1;
    while (q.length) {
      const t = /** @type {number} */ (q.pop()), i = t % tw, j = (t - i) / tw;
      region.push(t);
      if (ramps.has(t)) open = true;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        if (a < 0 || b < 0 || a >= tw || b >= th) { open = true; continue; }
        const u = a + b * tw;
        if (ramps.has(u) || level[u] < L) open = true;
        else if (level[u] === L && !seen[u]) { seen[u] = 1; q.push(u); }
      }
    }
    if (!open) for (const t of region) if (water[t]) out.push(t);
  }
  return out;
}

/** One plan of the raised ground (planTerraces). @param {any} loc @param {any} o */
function planOnce(loc, o) {
  const L = TERRACE_LAW, most = L.levels[o.rank] ?? 0;
  if (!most || !loc?.blocks?.length) return null;
  const tw = loc.width * 16, th = loc.height * 16, N = tw * th, T = TERRACE_TILE;
  const cw = loc.width * NAV_CELLS_PER_BLOCK, ch = loc.height * NAV_CELLS_PER_BLOCK;
  const fixed = new Uint8Array(N), edgeBlock = new Uint8Array(N), water = new Uint8Array(N), walk = new Uint8Array(N), built = new Uint8Array(N), blocked = new Uint8Array(cw * ch);
  const blocks = [...loc.blocks].sort((a, b) => a.y - b.y || a.x - b.x);
  // The ground: a tile walks when all its cells do (no building on the automap, no water).
  const open = new Uint8Array(N), openCell = new Uint8Array(cw * ch);
  for (const b of blocks) {
    const fld = b.dfBlock?.rmbBlock?.fldHeader, auto = fld?.autoMapData, tiles = fld?.groundData?.groundTiles;
    const edge = /^(WALL|FARM|EMTY)/i.test(b.blockName ?? '') ? 1 : 0;
    for (let y = 0; y < NAV_CELLS_PER_BLOCK; y++) for (let x = 0; x < NAV_CELLS_PER_BLOCK; x++) {
      const gx = b.x * NAV_CELLS_PER_BLOCK + x, gz = b.y * NAV_CELLS_PER_BLOCK + (NAV_CELLS_PER_BLOCK - 1 - y);
      const t = Math.floor(gx / CELLS) + Math.floor(gz / CELLS) * tw;
      if (edge) { fixed[t] = 1; edgeBlock[t] = 1; }
      if (auto && auto[y * NAV_CELLS_PER_BLOCK + x] !== 0) { blocked[gx + gz * cw] = 1; continue; }
      const rec = tiles ? tiles[x >> 2][y >> 2].textureRecord & 0x3f : 1;
      if (tileWeight(rec, { enhancedWater: true }) === 0) { fixed[t] = 1; water[t] = 1; continue; }
      open[t]++; openCell[gx + gz * cw] = 1;
    }
  }
  // Where a walker crosses between neighbouring tiles: an open cell on each side of the edge, side by side.
  const pass = new Uint8Array(N), link = new Uint8Array(N * 2);
  for (let t = 0; t < N; t++) {
    pass[t] = open[t] ? 1 : 0;
    const i = t % tw, j = (t - i) / tw;
    for (let k = 0; k < CELLS; k++) {
      if (i < tw - 1 && openCell[(i * CELLS + CELLS - 1) + (j * CELLS + k) * cw] && openCell[(i + 1) * CELLS + (j * CELLS + k) * cw]) link[t * 2] = 1;
      if (j < th - 1 && openCell[(i * CELLS + k) + (j * CELLS + CELLS - 1) * cw] && openCell[(i * CELLS + k) + (j + 1) * CELLS * cw]) link[t * 2 + 1] = 1;
    }
  }
  /** Whether a walker on the flat town crosses from t to its neighbour u. */
  const linked = (t, u) => link[Math.min(t, u) * 2 + (Math.abs(u - t) === 1 ? 0 : 1)] === 1;
  // What stands: every model's ground box and each building's parts, and its doorsteps, kept together.
  const unit = new Int32Array(N).map((_, i) => i);
  const find = (i) => { while (unit[i] !== i) { unit[i] = unit[unit[i]]; i = unit[i]; } return i; };
  // Water and the wall's and fields' blocks stay on the ground but hold nothing to it: a castle on its moat or
  // against the town wall still climbs (what hangs over the line is a sliver of its box).
  const join = (all) => { const list = all.filter((t) => !fixed[t]); for (let k = 1; k < list.length; k++) { const a = find(list[0]), b = find(list[k]); if (a !== b) unit[Math.max(a, b)] = Math.min(a, b); } };
  const anchor = new Map(), keyBox = new Map(), crownBy = new Map(), doorstep = new Uint8Array(N);
  /** @type {{ id: string, key: number|null, own: number|undefined, box: number[] }[]} */
  const placed = [];
  for (const b of blocks) {
    const origin = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, b.originX, 0, b.originZ, 1];
    const list = b.layout?.models ?? [];
    for (let mi = 0; mi < list.length; mi++) {
      const p = list[mi], cpu = o.modelOf(p.modelIdNum);
      if (!cpu?.positions?.length) continue;
      const M = mul(origin, p.matrix), P = cpu.positions;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < P.length; i += 3) {
        const x = M[0] * P[i] + M[4] * P[i + 1] + M[8] * P[i + 2] + M[12], z = M[2] * P[i] + M[6] * P[i + 1] + M[10] * P[i + 2] + M[14];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      const key = Number.isSafeInteger(p.recordIndex) ? o.keyOf(b, p.recordIndex) : null;
      // Its ground, a little inside its box; a thin one (a sign, a fence) on the tile under its middle.
      const thin = x1 - x0 < 0.6 || z1 - z0 < 0.6, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      const ts = thin ? tilesOf(mx, mz, mx, mz, tw, th) : tilesOf(x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3, tw, th);
      if (!ts.length) continue;
      for (const t of ts) built[t] = 1;
      placed.push({ id: modelId(b, mi), key, own: ts.find((t) => !fixed[t]), box: thin ? [mx, mz, mx, mz] : [x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3] });
      if (key != null) {
        const own = ts.find((t) => !fixed[t]);
        if (!anchor.has(key) && own != null) anchor.set(key, own);
        if (anchor.has(key)) ts.push(anchor.get(key));
        const kb = keyBox.get(key);
        if (!kb) keyBox.set(key, [x0, z0, x1, z1]); else { kb[0] = Math.min(kb[0], x0); kb[1] = Math.min(kb[1], z0); kb[2] = Math.max(kb[2], x1); kb[3] = Math.max(kb[3], z1); }
        const type = o.typeOf?.(b, p.recordIndex);
        if (type != null && !crownBy.has(key)) crownBy.set(key, type);
      }
      join(ts);
      // The doorsteps, both ways (the inside is the building's own ground already).
      for (const d of cpu.doors ?? []) {
        const v0 = d.vert0, v2 = d.vert2, n = d.normal;
        if (!v0 || !v2 || !n) continue;
        const at = (v) => [M[0] * v.x + M[4] * v.y + M[8] * v.z + M[12], M[2] * v.x + M[6] * v.y + M[10] * v.z + M[14]];
        const a = at(v0), c = at(v2), mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
        let nx = M[0] * n.x + M[4] * n.y + M[8] * n.z, nz = M[2] * n.x + M[6] * n.y + M[10] * n.z;
        const nl = Math.hypot(nx, nz);
        if (!(nl > 1e-6)) continue;
        nx /= nl; nz /= nl;
        const steps = [], hw = L.approachHalf;
        for (const s of [-1, 1]) for (let r = 0; r <= L.approach; r += 1.6) for (const w of [-hw, 0, hw]) {
          const x = mx + s * nx * r - nz * w, z = mz + s * nz * r + nx * w, i = Math.floor(x / T), j = Math.floor(z / T);
          if (i >= 0 && j >= 0 && i < tw && j < th) steps.push(i + j * tw);
        }
        join([ts[0], ...steps]);
        // The ground just before and behind the door: a place a walker has to reach.
        for (const sg of [-1, 1]) {
          const i = Math.floor((mx + sg * nx * 1.6) / T), j = Math.floor((mz + sg * nz * 1.6) / T);
          if (i >= 0 && j >= 0 && i < tw && j < th) doorstep[i + j * tw] = 1;
        }
      }
    }
  }
  for (const h of o.holds ?? []) join(tilesOf(h[0], h[1], h[2], h[3], tw, th));
  for (let t = 0; t < N; t++) walk[t] = open[t] === CELLS * CELLS && !built[t] ? 1 : 0;
  // The places the walk must keep: open streets and the ground at each door. Tiles a building half covers only pass
  // a walker between them (a gatehouse, an alley); a nook behind a house is no place.
  const place = new Uint8Array(N);
  for (let t = 0; t < N; t++) place[t] = pass[t] && (walk[t] || doorstep[t]) ? 1 : 0;
  // A unit holding a fixed tile stays on the ground.
  const rootFixed = new Uint8Array(N), R0 = L.rim;
  for (let t = 0; t < N; t++) if (fixed[t]) rootFixed[find(t)] = 1;
  for (let t = 0; t < N; t++) {
    if (!edgeBlock[t]) continue;
    const i = t % tw, j = (t - i) / tw;
    for (let y = Math.max(0, j - R0); y <= Math.min(th - 1, j + R0); y++) for (let x = Math.max(0, i - R0); x <= Math.min(tw - 1, i + R0); x++) rootFixed[find(x + y * tw)] = 1;
  }
  const unitSize = new Uint32Array(N), rimDown = new Uint8Array(N);
  for (let t = 0; t < N; t++) unitSize[find(t)]++;
  // A small dry island (8 tiles or fewer) ringed only by water stays at ground level with its moat.
  // Larger buildings that only overhang water (such as a castle) keep their terrace level.
  {
    const extWater = new Uint32Array(N), extDry = new Uint32Array(N);
    for (let t = 0; t < N; t++) {
      if (fixed[t]) continue;
      const r = find(t);
      if (unitSize[r] > 8 || rootFixed[r]) continue;
      const i = t % tw, j = (t - i) / tw;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        if (a < 0 || b < 0 || a >= tw || b >= th) continue;
        const u = a + b * tw;
        if (find(u) === r) continue;
        if (water[u]) extWater[r]++; else extDry[r]++;
      }
    }
    for (let r = 0; r < N; r++) if (unitSize[r] > 0 && unitSize[r] <= 8 && extWater[r] > 0 && extDry[r] === 0) rootFixed[r] = 1;
  }
  // Water stays on the ground (its surface is the terrain's). A pond the raised ground sealed in on a first plan (a pit:
  // the water and the tower in it walled in on every side, no way down) gets a rim of loose ground that starts low on
  // the next (`o.rimWater`, see planTerraces): it then stands in a low square whose streets the mending below brings
  // stairs to, or lifts to meet a flight. A building by the water keeps its level and stands on stone, unless the pond
  // is still sealed after that (`o.rimWhole`): then the buildings on its rim are held on the ground as well.
  for (const t of o.rimWater ?? []) {
    if (!water[t]) continue;
    const hold = o.rimHeld?.has(t) ? rootFixed : rimDown, any = !!o.rimWhole?.has(t);
    const i = t % tw, j = (t - i) / tw;
    for (let y = Math.max(0, j - R0); y <= Math.min(th - 1, j + R0); y++) for (let x = Math.max(0, i - R0); x <= Math.min(tw - 1, i + R0); x++) {
      const r = find(x + y * tw);
      if (unitSize[r] === 1 || any) hold[r] = 1;
    }
  }
  // The town's own border stays on the ground too: a town without a wall has temples and shops at its edge, and the land
  // past the border is not the plan's, so a level raised there would end in a drop with no retaining wall.
  for (let t = 0; t < N; t++) {
    const i = t % tw, j = (t - i) / tw;
    if (i <= R0 || j <= R0 || i >= tw - 1 - R0 || j >= th - 1 - R0) rootFixed[find(t)] = 1;
  }

  // The field: the crown's hill, leant by the land, roughened.
  let mx0 = Infinity, mz0 = Infinity, mx1 = -Infinity, mz1 = -Infinity;
  for (let t = 0; t < N; t++) if (!fixed[t]) { const x = (t % tw + 0.5) * T, z = (Math.floor(t / tw) + 0.5) * T; mx0 = Math.min(mx0, x); mx1 = Math.max(mx1, x); mz0 = Math.min(mz0, z); mz1 = Math.max(mz1, z); }
  if (!(mx1 > mx0)) return null;
  const mid = [(mx0 + mx1) / 2, (mz0 + mz1) / 2], half = Math.hypot(mx1 - mx0, mz1 - mz0) / 2;
  const crownRoots = new Set();
  let crown = mid;
  for (const types of o.crownTypes ?? []) {
    let best = null, area = 0;
    for (const [key, type] of crownBy) {
      if (!types.includes(type)) continue;
      const a0 = anchor.get(key);
      if (a0 != null && types === o.crownTypes[0]) crownRoots.add(find(a0));
      const kb = keyBox.get(key), a = (kb[2] - kb[0]) * (kb[3] - kb[1]);
      if (a > area) { area = a; best = [(kb[0] + kb[2]) / 2, (kb[1] + kb[3]) / 2]; }
    }
    if (best) { crown = best; break; }
  }
  let R = 1;
  for (let t = 0; t < N; t++) if (!fixed[t]) R = Math.max(R, Math.hypot((t % tw + 0.5) * T - crown[0], (Math.floor(t / tw) + 0.5) * T - crown[1]));
  const lean = o.lean ?? [0, 0], k = Math.min(1, Math.hypot(lean[0], lean[1])), dir = k > 1e-6 ? [lean[0] / Math.hypot(lean[0], lean[1]), lean[1] / Math.hypot(lean[0], lean[1])] : [0, 0];
  const wLean = L.lean * k, cuts = L.cut[most];
  const lattice = (i, j) => towerHash(o.town, i, j, 41) - 0.5;
  const noise = (x, z) => {
    const u = x / (L.noiseCell * T), v = z / (L.noiseCell * T), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv);
    return 2 * L.noise * ((lattice(i, j) * (1 - su) + lattice(i + 1, j) * su) * (1 - sv) + (lattice(i, j + 1) * (1 - su) + lattice(i + 1, j + 1) * su) * sv);
  };
  const F = new Float32Array(N);
  for (let t = 0; t < N; t++) {
    const x = (t % tw + 0.5) * T, z = (Math.floor(t / tw) + 0.5) * T;
    const c = 1 - Math.min(1, Math.hypot(x - crown[0], z - crown[1]) / R);
    const s = 0.5 + 0.5 * Math.max(-1, Math.min(1, ((x - mid[0]) * dir[0] + (z - mid[1]) * dir[1]) / half));
    F[t] = (1 - wLean) * c + wLean * s + noise(x, z);
  }
  const levelOf = (f) => { let l = 0; for (const c of cuts) if (f >= c) l++; return l; };
  // Each unit takes the level of its mean field; a unit on fixed ground stays at 0.
  const level = new Int8Array(N), sum = new Float64Array(N), cnt = new Uint32Array(N);
  for (let t = 0; t < N; t++) { const r = find(t); sum[r] += F[t]; cnt[r]++; }
  for (let t = 0; t < N; t++) { const r = find(t); level[t] = fixed[t] || rootFixed[r] || rimDown[r] ? 0 : levelOf(sum[r] / cnt[r]); }
  const members = new Map();
  for (let t = 0; t < N; t++) { const r = find(t); let m = members.get(r); if (!m) members.set(r, m = []); m.push(t); }
  // Loose ground (no unit of its own) takes the level most of its 5x5 neighbourhood has, twice: long, calm edges.
  for (let pass = 0; pass < 2; pass++) {
    const next = Int8Array.from(level);
    for (let t = 0; t < N; t++) {
      if (fixed[t] || rootFixed[find(t)] || rimDown[find(t)] || members.get(find(t))?.length > 1) continue;
      const i = t % tw, j = (t - i) / tw, votes = [0, 0, 0, 0];
      for (let y = Math.max(0, j - 2); y <= Math.min(th - 1, j + 2); y++) for (let x = Math.max(0, i - 2); x <= Math.min(tw - 1, i + 2); x++) votes[level[x + y * tw]]++;
      let best = level[t];
      for (let l = 0; l < 4; l++) if (votes[l] > votes[best]) best = l;
      next[t] = best;
    }
    level.set(next);
  }
  const setUnit = (t, l) => { if (rootFixed[find(t)]) return; for (const u of members.get(find(t))) level[u] = l; };
  const nb = (t) => { const i = t % tw, j = (t - i) / tw, out = []; if (i > 0) out.push(t - 1); if (i < tw - 1) out.push(t + 1); if (j > 0) out.push(t - tw); if (j < th - 1) out.push(t + tw); return out; };

  /** No step a walker crosses is more than one level (a flight climbs one): the higher side comes down. */
  const lipschitz = () => {
    for (let changed = true; changed;) {
      changed = false;
      for (let t = 0; t < N; t++) if (place[t]) for (const u of nb(t)) if (place[u] && level[t] - level[u] > 1 && linked(t, u)) { setUnit(t, level[t] - 1); changed = true; }
    }
  };
  /** Small regions of one level join the level they border most. */
  const islands = () => {
    const seen = new Uint8Array(N);
    for (let t = 0; t < N; t++) {
      if (seen[t]) continue;
      const l = level[t], region = [t], border = new Map();
      seen[t] = 1;
      let hasFixed = false;
      for (let q = 0; q < region.length; q++) {
        if (fixed[region[q]]) hasFixed = true;
        // A unit's tiles count as one piece even where they do not touch; water and the wall's blocks cast no vote.
        for (const u of [...nb(region[q]), ...members.get(find(region[q]))]) {
          if (level[u] === l) { if (!seen[u]) { seen[u] = 1; region.push(u); } } else if (!fixed[u]) border.set(level[u], (border.get(level[u]) ?? 0) + 1);
        }
      }
      if (hasFixed || region.length >= L.minRegion || !border.size) continue;
      const to = [...border].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
      for (const r of region) setUnit(r, to);
    }
  };

  // Stairs where a street crosses an edge, then the walk is checked against the flat town; a cut-off place lowers.
  /** @type {Map<number, Ramp>} */
  let ramps = new Map();
  /** @type {TerracePlan['flights']} */
  let flights = [];
  const S = L.step;
  const edgeH = (t, axis, side) => tileEdge(level[t] * S, ramps.get(t), axis, side);
  /** The ground's heights along the edge from t to its neighbour u: [t's side, u's side]. */
  const sides = (t, u) => {
    const axis = Math.abs(u - t) === 1 ? 0 : 1, fwd = u > t ? 1 : 0;
    return [edgeH(t, axis, fwd), edgeH(u, axis, 1 - fwd)];
  };
  /** Whether a walker crosses from t to its neighbour u without a step (at one end at least: off a ramp's foot). */
  const meets = (t, u) => { const [a, b] = sides(t, u); return crosses(a, b); };
  const placeStairs = () => {
    ramps = new Map(); flights = [];
    // `landing`: the ground past a flight's foot and head, which no later flight may take.
    const taken = new Uint8Array(N), landing = new Uint8Array(N);
    // Runs of crossing edges: lower tile t, upper neighbour u, along a line.
    for (const axis of /** @type {(0|1)[]} */ ([0, 1])) {
      const d = axis === 0 ? 1 : tw, lineN = axis === 0 ? tw - 1 : th - 1, runN = axis === 0 ? th : tw;
      for (let line = 0; line < lineN; line++) {
        let run = [];
        const flush = () => { if (run.length) tryFlight(run, axis); run = []; };
        for (let s = 0; s < runN; s++) {
          const a = axis === 0 ? line + s * tw : s + line * tw, b = a + d;
          const crossing = walk[a] && walk[b] && Math.abs(level[a] - level[b]) === 1;
          const up = crossing ? (level[b] > level[a] ? 1 : -1) : 0;
          if (crossing && run.length && (run[0].up !== up || run[0].lo !== Math.min(level[a], level[b]))) flush();
          if (crossing) run.push({ a, b, up, lo: Math.min(level[a], level[b]) }); else flush();
        }
        flush();
      }
    }
    /**
     * One way up on a run: a ramp (a sloped street, `rampRun` tiles a level) where the street has the room, else
     * stairs (`run` tiles); centred, as wide as it fits, on the low side, cut into the high side or across the edge.
     */
    function tryFlight(run, axis) {
      const d = axis === 0 ? 1 : tw, row = (t) => Math.floor(t / tw);
      for (const [kind, len] of /** @type {[string, number][]} */ ([['ramp', L.rampRun], ['stairs', L.run]])) {
        for (let w = Math.min(L.widest, run.length); w >= 1; w--) {
          const starts = [];
          for (let s = 0; s + w <= run.length; s++) starts.push(s);
          starts.sort((x, y) => Math.abs(x + w / 2 - run.length / 2) - Math.abs(y + w / 2 - run.length / 2) || x - y);
          // How many of the flight's tiles lie on the low side: all, none, then split across the edge.
          const splits = [len, 0];
          for (let k = len - 1; k >= 1; k--) splits.push(k);
          let best = null;
          for (const s of starts) for (const lowN of splits) {
            const cols = run.slice(s, s + w), placed = [], ends = [];
            let ok = true, bad = 0;
            for (const e of cols) {
              // Up the flight is toward the high tile: along +axis when the high tile is the edge's +axis side.
              const lowT = e.up === 1 ? e.a : e.b, highT = e.up === 1 ? e.b : e.a, dir = e.up === 1 ? 1 : -1;
              for (let p = 0; p < len && ok; p++) {
                const onLow = p < lowN, k = onLow ? lowN - 1 - p : p - lowN, from = onLow ? lowT : highT;
                const t = from + (onLow ? -dir : dir) * d * k;
                if (t < 0 || t >= N || (axis === 0 && row(t) !== row(from)) || !walk[t] || taken[t] || landing[t] || level[t] !== level[from] || members.get(find(t)).length > 1) ok = false;
                else placed.push([t, p, dir]);
              }
              // The ground past its foot and past its head is open, no other flight's, and on the level the flight
              // starts or ends on: else a flight climbed into a retaining wall or ended over a drop.
              if (ok) {
                const foot = lowT - dir * d * lowN, head = highT + dir * d * (len - lowN);
                for (const [u, from, l] of [[foot, lowT, level[lowT]], [head, highT, level[highT]]]) {
                  if (u < 0 || u >= N || (axis === 0 && row(u) !== row(from)) || !pass[u] || taken[u] || level[u] !== l) ok = false;
                  else {
                    ends.push(u);
                    if (!walk[u]) bad += 10;
                    let exits = 0;
                    for (const v of nb(u)) if (v !== from && pass[v] && linked(u, v) && level[v] === l && !taken[v]) exits++;
                    if (exits < 2) bad += 3;
                  }
                }
              }
              if (!ok) break;
            }
            if (!ok) continue;
            if (!best || bad < best.bad) {
              best = { cols, placed, ends, bad };
              if (bad === 0) break;
            }
          }
          if (best) {
            // A straight climb of one level over the flight, `lo` at its foot.
            const lo = best.cols[0].lo * S, tiles = [];
            for (const [t, p, dir] of best.placed) {
              const foot = lo + (p / len) * S, head = lo + ((p + 1) / len) * S;
              ramps.set(t, dir > 0 ? { axis, lo: foot, hi: head, kind } : { axis, lo: head, hi: foot, kind });
              taken[t] = 1; tiles.push(t);
            }
            for (const u of best.ends) landing[u] = 1;
            flights.push({ tiles, axis, up: best.cols[0].up, from: lo, kind });
            return;
          }
        }
      }
    }
  };
  /** The walking components (ground meets ground where a walker crosses), and those of the flat town. */
  const components = (flat) => {
    const comp = new Int32Array(N).fill(-1);
    let n = 0;
    for (let t = 0; t < N; t++) {
      if (!pass[t] || comp[t] >= 0) continue;
      const q = [t];
      comp[t] = n;
      for (let i = 0; i < q.length; i++) for (const u of nb(q[i])) if (comp[u] < 0 && linked(q[i], u) && (flat || meets(q[i], u))) { comp[u] = n; q.push(u); }
      n++;
    }
    return comp;
  };
  const flatComp = components(true), climbed = new Uint8Array(N), trenchFilled = new Uint8Array(N);
  const cleanup = () => {
    let changed = false;
    // Lower isolated tiny peaks (every non-fixed border strictly lower): monotone, never creates a 2-level step.
    const seen = new Uint8Array(N);
    for (let t = 0; t < N; t++) {
      if (seen[t] || !level[t]) continue;
      const l = level[t], region = [t], border = new Map();
      seen[t] = 1;
      let hasFixed = false, hasCrown = false, hasHigher = false;
      for (let q = 0; q < region.length; q++) {
        const cur = region[q], root = find(cur);
        if (fixed[cur] || rootFixed[root]) hasFixed = true;
        if (crownRoots.has(root)) hasCrown = true;
        for (const u of [...nb(cur), ...members.get(root)]) {
          if (level[u] === l) { if (!seen[u]) { seen[u] = 1; region.push(u); } }
          else {
            if (level[u] > l) hasHigher = true;
            if (!fixed[u]) border.set(level[u], (border.get(level[u]) ?? 0) + 1);
          }
        }
      }
      if (hasFixed || hasCrown || hasHigher || region.length > 8 || !border.size) continue;
      for (const r of region) setUnit(r, l - 1);
      changed = true;
    }
    // Fill 1-tile-wide sunken trenches on loose ground by +1 when no neighbor lies below, so no 2-level step forms.
    for (let t = 0; t < N; t++) {
      if (trenchFilled[t] || fixed[t] || rootFixed[find(t)] || members.get(find(t)).length > 1 || ramps.has(t)) continue;
      const i = t % tw, j = (t - i) / tw, l = level[t];
      if (l >= most) continue;
      const nbs = nb(t);
      if (nbs.some((u) => level[u] < l || ramps.has(u))) continue;
      const hiW = i > 0 && level[t - 1] > l, hiE = i + 1 < tw && level[t + 1] > l;
      const hiS = j > 0 && level[t - tw] > l, hiN = j + 1 < th && level[t + tw] > l;
      if ((hiW && hiE) || (hiS && hiN)) { trenchFilled[t] = 1; level[t] = l + 1; changed = true; }
    }
    return changed;
  };
  let cleanPasses = 0;
  lipschitz(); islands(); lipschitz();
  for (let round = 0; ; round++) {
    if (round >= L.rounds) { level.fill(0); ramps = new Map(); flights = []; break; }
    placeStairs();
    const comp = components(false);
    // In each piece of the flat town, the walk's main part is the one holding the most places; another part holding
    // a place is cut off, and it is the cut-off part that moves: down a level where it stands above the neighbour it
    // steps to (the main part first, then one with places), up a level where it stands below (each unit climbs once,
    // so it ends). Only a part that cannot climb brings its higher neighbour down, as a last resort.
    const places = new Map(), main = new Map();
    for (let t = 0; t < N; t++) if (place[t]) places.set(comp[t], (places.get(comp[t]) ?? 0) + 1);
    for (let t = 0; t < N; t++) {
      if (!place[t]) continue;
      const m = main.get(flatComp[t]);
      if (m == null || places.get(comp[t]) > places.get(m) || (places.get(comp[t]) === places.get(m) && comp[t] < m)) main.set(flatComp[t], comp[t]);
    }
    const cut = (c, t) => places.has(c) && main.get(flatComp[t]) !== c;
    /** Steps out of each cut-off part, [x in it, y across]: [to the main part, to a part with places, to any part]. */
    const steps = new Map();
    for (let t = 0; t < N; t++) {
      if (!pass[t]) continue;
      for (const u of nb(t)) {
        if (u < t || !linked(t, u) || comp[u] === comp[t] || meets(t, u)) continue;
        for (const [x, y] of [[t, u], [u, t]]) {
          if (!cut(comp[x], x)) continue;
          let e = steps.get(comp[x]);
          if (!e) steps.set(comp[x], e = [[], [], []]);
          e[main.get(flatComp[x]) === comp[y] ? 0 : places.has(comp[y]) ? 1 : 2].push([x, y]);
        }
      }
    }
    const down = new Set(), up = new Set(), erode = new Set();
    for (const [c, e] of steps) {
      const [x, y] = (e[0].length ? e[0] : e[1].length ? e[1] : e[2])[0], [hx, hy] = sides(x, y);
      if (hx[0] + hx[1] > hy[0] + hy[1]) { if (level[x] > 0) down.add(c * 8 + level[x]); continue; }
      // Below its neighbour: climb, unless a unit of it is at the top, held to the ground or has climbed already;
      // else the ground across comes down, one unit a round, till the way opens.
      let climbs = true;
      for (let t = 0; t < N && climbs; t++) if (comp[t] === c && (level[t] >= most || climbed[find(t)] || rootFixed[find(t)])) climbs = false;
      if (climbs) up.add(c);
      else if (level[y] > 0 && !rootFixed[find(y)]) erode.add(y);
    }
    for (const y of erode) setUnit(y, level[y] - 1);
    if (up.size) {
      const done = new Set();
      for (let t = 0; t < N; t++) {
        const r = find(t);
        if (!up.has(comp[t]) || done.has(r)) continue;
        done.add(r); climbed[r] = 1;
        setUnit(t, level[t] + 1);
      }
    }
    if (!down.size && !up.size && !erode.size) {
      if (cleanPasses < 3 && cleanup()) { cleanPasses++; lipschitz(); continue; }
      break;
    }
    const done = new Set();
    let moved = 0;
    for (let t = 0; t < N; t++) {
      const r = find(t);
      if (!pass[t] || done.has(r) || rootFixed[r] || !down.has(comp[t] * 8 + level[t])) continue;
      done.add(r);
      setUnit(t, level[t] - 1); moved++;
    }
    if (!moved && !up.size && !erode.size) break;
    lipschitz();
  }
  // A small region with no walking ground left standing alone (a shed whose street came down) joins its
  // neighbours' level: no walk changes, so the stairs and the walk stand.
  {
    const seen = new Uint8Array(N);
    for (let t = 0; t < N; t++) {
      if (seen[t]) continue;
      const l = level[t], region = [t], border = new Map();
      seen[t] = 1;
      let walks = false;
      for (let q = 0; q < region.length; q++) {
        if (place[region[q]] || ramps.has(region[q])) walks = true;
        // A unit's tiles count as one piece even where they do not touch (a castle's towers across its moat).
        for (const u of [...nb(region[q]), ...members.get(find(region[q]))]) {
          if (level[u] === l) { if (!seen[u]) { seen[u] = 1; region.push(u); } } else if (!fixed[u]) border.set(level[u], (border.get(level[u]) ?? 0) + 1);
        }
      }
      if (walks || !l || region.length >= L.minRegion || !border.size) continue;
      const to = [...border].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
      for (const r of region) setUnit(r, to);
    }
  }
  // Each model on its unit's level (a building's parts on its own anchor's), and stone under what hangs over lower ground.
  /** @type {Map<string, number>} */
  const models = new Map();
  /** @type {Plinth[]} */
  const plinths = [];
  for (const m of placed) {
    const at = m.key != null ? anchor.get(m.key) : m.own, l = at == null ? 0 : level[at];
    models.set(m.id, l);
    if (!l) continue;
    const [x0, z0, x1, z1] = m.box;
    for (const t of tilesOf(x0, z0, x1, z1, tw, th)) {
      if (level[t] >= l || ramps.has(t)) continue;
      const i = t % tw, j = (t - i) / tw;
      plinths.push({ x0: Math.max(x0, i * T), z0: Math.max(z0, j * T), x1: Math.min(x1, (i + 1) * T), z1: Math.min(z1, (j + 1) * T), lo: level[t] * S, hi: l * S });
    }
  }
  return { tw, th, tile: T, step: S, most, level, ramps, flights, blocked, cw, walk, pass, link, models, plinths, water };
}

/**
 * Whether a walker crosses an edge whose two sides run at heights `a` and `b` (each at the edge's two ends): where they
 * agree at one end at least (beside a ramp's or a stair's foot, the ground meets it).
 * @param {number[]} a @param {number[]} b
 */
export const crosses = (a, b) => Math.abs(a[0] - b[0]) < 0.05 || Math.abs(a[1] - b[1]) < 0.05;

/**
 * The ground's height along a tile's edge, at the edge's two ends (in rising x or z): the edge across `axis` on its
 * low (`side` 0) or high (1) side. @param {number} flat the tile's height when it is no flight @param {Ramp|undefined} r
 * @returns {[number, number]}
 */
export function tileEdge(flat, r, axis, side) {
  if (!r) return [flat, flat];
  if (r.axis === axis) return side ? [r.hi, r.hi] : [r.lo, r.lo];
  return [r.lo, r.hi];
}

/**
 * The land's lean round a town, from the world's small height map (WOODS.WLD): uphill, in the town's frame (x east,
 * z north), its length 0 (flat) to 1 (steep). @param {(px: number, py: number) => number} heightOf @param {number} px
 * @param {number} py the town's map pixel
 */
export function landLean(heightOf, px, py) {
  let gx = 0, gy = 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const h = heightOf(px + dx, py + dy), w = 1 / (1 + dx * dx + dy * dy);
    gx += dx * h * w; gy += dy * h * w;
  }
  // Map rows run south; the town's z runs north.
  const len = Math.hypot(gx, gy), k = Math.min(1, len / TERRACE_LAW.steep);
  return len > 1e-9 ? [(gx / len) * k, (-gy / len) * k] : [0, 0];
}

/** The ground's height at (x, z) in the town's frame, over the flat town (0 off the terraces). @param {TerracePlan|null} plan */
export function terraceHeight(plan, x, z) {
  if (!plan) return 0;
  const T = plan.tile, i = Math.floor(x / T), j = Math.floor(z / T);
  if (i < 0 || j < 0 || i >= plan.tw || j >= plan.th) return 0;
  const t = i + j * plan.tw, r = plan.ramps.get(t);
  if (!r) return plan.level[t] * plan.step;
  const f = r.axis === 0 ? x / T - i : z / T - j;
  return r.lo + (r.hi - r.lo) * f;
}

/** The lift of a whole thing standing on one level (a building's unit): the level under its middle. */
export function terraceLift(plan, x, z) {
  if (!plan) return 0;
  const T = plan.tile, i = Math.floor(x / T), j = Math.floor(z / T);
  if (i < 0 || j < 0 || i >= plan.tw || j >= plan.th) return 0;
  return plan.level[i + j * plan.tw] * plan.step;
}
