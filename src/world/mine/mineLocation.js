// @ts-check
// The map id comes from `mineMapId`, so the mine is the ordinary dungeon room `dungeon:m<mapId>` that every player
// in it shares.
import { mineLayout } from '../../net/mine/mineLayout.js';
import { mineMapId, mineRoomKey, mineIdOf, mineAt } from '../../net/mine/mineSites.js';
import { cavernField, cavernFloorAt } from './cavernField.js';

// Each must differ from the location id, block name, and block index of every other made level; ids `0x7ffff000` to
// `0x7ffff400` are taken.
export const MINE_LOCATION_ID = 0x7ffff500;
export const MINE_BLOCK = 'MINE.RDB';
export const MINE_BLOCK_INDEX = 900500;
export const MINE_DUNGEON_TYPE = 6;
export const MINE_TORCH = Object.freeze({ archive: 210, record: 6 });
export const MINE_LAMP_M = 14;
export const MINE_PRESET_LIGHT_LEVEL = 0.32;
const MINE_WALL_TORCH_M = 3;
const MINE_ENTRY_TORCH_M = 5;
export const MINE_START_UP_M = 0.3;
const UNITS_PER_M = 40;

/** @param {{ px: number, py: number, reset?: number, regionIndex?: number, regionName?: string, climate?: { worldClimate: number, climateType: number } }} o */
export function mineLocation({ px, py, reset = 0, regionIndex = -1, regionName = '', climate = { worldClimate: 226, climateType: 2 } }) {
  const id = mineIdOf(px, py), mapId = mineMapId(px, py);
  return {
    name: 'Mine', regionIndex, regionName, locationIndex: -1, hasDungeon: true,
    climate: { worldClimate: climate.worldClimate, climateType: climate.climateType },
    mapTableData: { mapId, locationType: -1, dungeonType: MINE_DUNGEON_TYPE, longitude: 0, latitude: 0 },
    exterior: { exteriorData: { locationId: MINE_LOCATION_ID } },
    dungeon: {
      recordElement: { header: { locationId: MINE_LOCATION_ID, unknown: 0 } },
      blocks: [{ x: 0, z: 0, blockName: MINE_BLOCK, isStartingBlock: true, blockIndex: 0, blockNumber: 0, blockNumberStartIndexBitfield: 0 }],
    },
    mine: { px, py, id, reset, key: mineRoomKey(px, py) },
  };
}

export const isMine = (/** @type {any} */ loc) => typeof loc?.mine?.key === 'string' && loc?.dungeon?.recordElement?.header?.locationId === MINE_LOCATION_ID;

export function mineBlock(/** @type {{ id: number, reset: number }} */ { id, reset }) {
  const L = mineLayout(id, reset), [x, , z] = L.mouth.at;
  const fx = Math.cos(L.mouth.facing), fz = Math.sin(L.mouth.facing);
  // The start sits on the tunnel floor one point in, because the mouth tunnel slopes and a fixed height can place a
  // body on its roof.
  const way = L.tunnels.find((q) => q.from === 'mouth')?.pts ?? [L.mouth.at];
  const start = way[Math.min(1, way.length - 1)];
  const marker = {
    type: 0x03, position: 1, index: 0,
    // RDB y is flipped.
    xPos: Math.round(start[0] * UNITS_PER_M), yPos: -Math.round((start[1] + MINE_START_UP_M) * UNITS_PER_M), zPos: Math.round(start[2] * UNITS_PER_M),
    resources: { flatResource: { textureArchive: 199, textureRecord: 10, flags: 0, magnitude: 0, soundIndex: 0, factionOrMobileId: 0, nextObjectOffset: -1, action: 0, position: 0 } },
  };
  // Lights and flats are RDB records as dungeonLights.js reads them: y is flipped and range is radius times 3 in
  // classic units.
  /** @type {any[]} */
  const objs = [marker];
  const flat = (/** @type {number[]} */ p, rec = MINE_TORCH) => ({
    type: 0x03, position: 0, index: 0, xPos: Math.round(p[0] * UNITS_PER_M), yPos: Math.round(-p[1] * UNITS_PER_M), zPos: Math.round(p[2] * UNITS_PER_M),
    resources: { flatResource: { textureArchive: rec.archive, textureRecord: rec.record, flags: 0, magnitude: 0, soundIndex: 0, factionOrMobileId: 0, nextObjectOffset: -1, action: 0, position: 0 } },
  });
  const light = (/** @type {number[]} */ p, /** @type {number} */ up, /** @type {number} */ range) => ({
    type: 0x02, position: 0, index: 0, xPos: Math.round(p[0] * UNITS_PER_M), yPos: Math.round(-(p[1] + up) * UNITS_PER_M), zPos: Math.round(p[2] * UNITS_PER_M),
    resources: { lightResource: { unknown1: 0, unknown2: 0, radius: Math.round(range / (3 / UNITS_PER_M)) } },
  });
  if (L.gen === 'cavern') {
    const { entry, torches } = cavernTorches(L, way[Math.min(2, way.length - 1)], [fz, 0, -fx]);
    if (entry) objs.push(light(entry, 2.2, MINE_ENTRY_TORCH_M), flat(entry));
    for (const p of torches) objs.push(flat(p), light(p, 2.2, MINE_WALL_TORCH_M));
    return { name: MINE_BLOCK, position: 0, rdbBlock: { modelReferenceList: [], objectRootList: [{ rdbObjects: objs }] } };
  }
  { const q = way[Math.min(2, way.length - 1)]; objs.push(light(q, 2.2, MINE_ENTRY_TORCH_M), flat([q[0] + fz * 1.2, q[1], q[2] - fx * 1.2])); }
  for (const s of L.sections) for (const ch of s.chambers) {
    const w = ch.walls.find((q) => !q.weak) ?? ch.walls[0];
    const foot = w ? [w.at[0] + w.n[0] * 0.6, ch.c[1], w.at[2] + w.n[2] * 0.6] : [ch.c[0], ch.c[1], ch.c[2]];
    objs.push(flat(foot), light(foot, 2.2, MINE_WALL_TORCH_M));
  }
  return { name: MINE_BLOCK, position: 0, rdbBlock: { modelReferenceList: [], objectRootList: [{ rdbObjects: objs }] } };
}

// BUNNYFALL (2026-12-03, deep caverns): A CAVERN'S TORCHES, found in the rock field (cavernField.js) since the cave's
// walls wander off the plan's ellipses: one at a wall of every chamber, one more at the far wall of each lobe, and one
// every CAVERN_TORCH_EVERY_M down each tunnel, at the side, never within CAVERN_TORCH_ROCK_M of a rock wall.
export const CAVERN_TORCH_EVERY_M = 25;
// BUNNYFALL (2026-12-03, cavern shapes): a hall's torches scale with it - one per started CAVERN_HALL_TORCH_M of its main
// floor's rim, at most CAVERN_HALL_TORCHES, spread round it, and one on each of its other walkable floors (a terrace's
// tier, a ravine's walkway, a ramped lobe). A grotto keeps its one.
export const CAVERN_HALL_TORCH_M = 12;
export const CAVERN_HALL_TORCHES = 6;
// A torch counts as on its floor within this much of it (not on a lip's rail, not down a ramp's trench).
const TORCH_ON_FLOOR_M = 0.5;
const TORCH_APART_M = 4;
const CAVERN_TORCH_ROCK_M = 3.2;
const TORCH_OFF_WALL_M = 0.8;

/**
 * @param {any} L a cavern layout
 * @param {number[]} entryAt the mouth tunnel's third point
 * @param {number[]} side a sideways unit across the mouth
 * @returns {{ entry: number[]|null, torches: number[][], tags: Array<{ id: string, f: number }> }} tags: each torch's
 *   chamber and floor (-1 off the chamber's floors: a lobe's, a tunnel's)
 */
export function cavernTorches(L, entryAt, side) {
  const field = cavernField(L);
  const floorAt = (/** @type {number} */ x, /** @type {number} */ y0, /** @type {number} */ z) => cavernFloorAt(field, x, y0, z);
  const clear = (/** @type {number[]} */ p) => L.rocks.every((/** @type {any} */ r) => Math.hypot(p[0] - r.at[0], p[1] - r.at[1], p[2] - r.at[2]) >= CAVERN_TORCH_ROCK_M);
  const stand = (/** @type {number} */ x, /** @type {number} */ y0, /** @type {number} */ z) => {
    const y = floorAt(x, y0, z);
    if (y === null) return null;
    const p = [x, y, z];
    return clear(p) ? p : null;
  };
  // From a room's middle out along `a` at waist height until the rock, then back off the wall and down to the floor.
  const wallFoot = (/** @type {number[]} */ c, /** @type {number} */ reach, /** @type {number} */ a) => {
    const dx = Math.cos(a), dz = Math.sin(a), y = c[1] + 1.2;
    for (let r = 0; r <= reach; r += 0.25) {
      if (field.sample(c[0] + dx * r, y, c[2] + dz * r) < 0) continue;
      const back = Math.max(0, r - TORCH_OFF_WALL_M);
      return stand(c[0] + dx * back, y, c[2] + dz * back);
    }
    return null;
  };
  /** @type {number[][]} */
  const torches = [];
  /** @type {Array<{ id: string, f: number }>} */
  const tags = [];
  const put = (/** @type {number[]} */ p, /** @type {string} */ id, /** @type {number} */ f) => { torches.push(p); tags.push({ id, f }); };
  // A torch at the wall round `c` toward `a`, on the floor at `y`: tried a little either side, then nearer the middle.
  const onFloor = (/** @type {number[]} */ c, /** @type {number} */ reach, /** @type {number} */ a, /** @type {number} */ spread, /** @type {number} */ y) => {
    const ok = (/** @type {number[]|null} */ p) => (p && Math.abs(p[1] - y) <= TORCH_ON_FLOOR_M ? p : null);
    for (let k = 0; k <= 8; k++) {
      const p = ok(wallFoot([c[0], y, c[2]], reach, a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * spread / 8));
      if (p) return p;
    }
    for (const f of [0.7, 0.45, 0.2]) {
      const p = ok(stand(c[0] + Math.cos(a) * reach * f, y + 1.2, c[2] + Math.sin(a) * reach * f));
      if (p) return p;
    }
    return null;
  };
  for (const s of L.sections) for (const ch of s.chambers) {
    const w = ch.walls.find((/** @type {any} */ q) => !q.weak) ?? ch.walls[0];
    const a0 = w ? Math.atan2(w.at[2] - ch.c[2], w.at[0] - ch.c[0]) : 0;
    const reach = Math.max(ch.rx, ch.rz) + 4;
    if (ch.kind === 'hall' && ch.floors) {
      const rim = Math.PI * (3 * (ch.rx + ch.rz) - Math.sqrt((3 * ch.rx + ch.rz) * (ch.rx + 3 * ch.rz)));
      const n = Math.min(CAVERN_HALL_TORCHES, Math.ceil(rim / CAVERN_HALL_TORCH_M));
      /** @type {number[][]} */
      const lit = [];
      for (let i = 0; i < n; i++) { const p = onFloor(ch.c, reach, a0 + i * 2 * Math.PI / n, Math.min(1.2, Math.PI / n), ch.c[1]); if (p) lit.push(p); }
      // a direction with no main floor (a ravine's crack, a sinkhole's mouth): the next free spot round the rim
      for (let i = 0; i < 72 && lit.length < n; i++) {
        const p = onFloor(ch.c, reach, a0 + (i + 0.5) * Math.PI / 36, 0, ch.c[1]);
        if (p && lit.every((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) >= TORCH_APART_M)) lit.push(p);
      }
      for (const p of lit) put(p, ch.id, 0);
      ch.floors.forEach((/** @type {any} */ f, /** @type {number} */ k) => {
        if (!k || f.climb) return;
        const a = Math.atan2(f.at[2] - ch.c[2], f.at[0] - ch.c[0]);
        const p = onFloor(f.at, f.r + 4, a, Math.PI, f.at[1]) ?? onFloor(f.at, f.r + 4, a + Math.PI, Math.PI, f.at[1]);
        if (p) put(p, ch.id, k);
      });
    } else {
      for (let k = 0; k < 8; k++) { const p = wallFoot(ch.c, reach, a0 + k * 0.7); if (p) { put(p, ch.id, 0); break; } }
    }
    for (const lobe of ch.lobes) {
      // a ramped lobe is one of the hall's floors, lit as one
      if (ch.kind === 'hall' && ch.floors?.some((/** @type {any} */ f) => f.at[0] === lobe.c[0] && f.at[1] === lobe.c[1] && f.at[2] === lobe.c[2])) continue;
      const a1 = Math.atan2(lobe.c[2] - ch.c[2], lobe.c[0] - ch.c[0]);
      for (let k = 0; k < 8; k++) { const p = wallFoot(lobe.c, Math.max(lobe.rx, lobe.rz) + 4, a1 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5); if (p) { put(p, ch.id, -1); break; } }
    }
  }
  for (const t of L.tunnels) {
    let run = 0, next = CAVERN_TORCH_EVERY_M, n = 0;
    for (let i = 1; i < t.pts.length; i++) {
      const a = t.pts[i - 1], b = t.pts[i];
      run += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (run < next) continue;
      const hx = b[0] - a[0], hz = b[2] - a[2], hl = Math.hypot(hx, hz) || 1;
      const sx = -hz / hl, sz = hx / hl, off = t.r * 0.55 * (n % 2 ? -1 : 1);
      const p = stand(b[0] + sx * off, b[1] + 1.5, b[2] + sz * off) ?? stand(b[0] - sx * off, b[1] + 1.5, b[2] - sz * off) ?? stand(b[0], b[1] + 1.5, b[2]);
      if (!p) continue;
      put(p, `${t.from}->${t.to}`, -1);
      n++;
      next = run + CAVERN_TORCH_EVERY_M;
    }
  }
  const e = entryAt;
  const entry = stand(e[0] + side[0] * 1.2, e[1] + 1.5, e[2] + side[2] * 1.2) ?? stand(e[0], e[1] + 1.5, e[2]);
  return { entry, torches, tags };
}

export function mineBlocks(/** @type {any} */ real, /** @type {{ id: number, reset: number }} */ mine) {
  const block = mineBlock(mine);
  return {
    getBlockIndex: (/** @type {string} */ name) => (name === MINE_BLOCK ? MINE_BLOCK_INDEX : real ? real.getBlockIndex(name) : -1),
    getBlock: (/** @type {number} */ i) => (i === MINE_BLOCK_INDEX ? block : real ? real.getBlock(i) : null),
  };
}

export function mineHit(/** @type {any} */ r, /** @type {any} */ blocks) {
  if (!r || !Number.isSafeInteger(r.px) || !Number.isSafeInteger(r.py)) return null;
  const site = r.site ?? null;
  if (!mineAt({ px: r.px, py: r.py, climate: site?.climate?.worldClimate ?? -1, occupied: false })) return null;
  const dfLocation = mineLocation({ px: r.px, py: r.py, reset: r.reset ?? 0, regionIndex: site?.regionIndex ?? -1, regionName: site?.regionName ?? '', climate: site?.climate ?? undefined });
  return { dfLocation, blocksFile: mineBlocks(blocks, dfLocation.mine), mine: dfLocation.mine, climateBase: site?.climateBase ?? 2, season: site?.season ?? 0, group: dfLocation.mine.key, door: null, dfBlock: null, recordIndex: -1 };
}
