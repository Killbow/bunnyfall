// @ts-check
// BUNNYFALL: a Duty Finder run's hall: one way from the entrance to the last boss, with no side passages, built for the
// duty and not borrowed from classic blocks. Five blocks follow the duty's route, turning at some of them; the way enters
// each block at the middle of one edge and leaves by another, through corridors, rooms of foes and three boss arenas.
// Pure: the plan only (the model is dutyHallModel.js). Notes: docs/notes/duty-finder.md. Card: tools/codex/cards/duty-finder.md.
import { dutyOf } from '../../net/duty/dutyLaw.js';
import { MOBILE_TYPES as M } from '../../characters/mobileTypes.js';
import { dutyLook, lookRand, TOMB_SIZE } from './dutyLooks.js';

export const HALL_SIDE = 51.2;           // one RDB block (world/rdbLayout.js RDB_SIDE)
export const HALL_MID = 25.6;            // the way crosses each block edge at its middle
export const HALL_BLOCKS = 5;
export const HALL_CORRIDOR_W = 4;

/**
 * @typedef {import('./dutyLooks.js').LookMat} LookMat
 * @typedef {{ axis: 'x'|'z', a: number, b: number, ya: number, yb: number }} HallRamp  the floor runs from ya at a to yb at b along the axis
 * @typedef {{ id: string, kind: 'corridor'|'room'|'arena', block: number, x0: number, x1: number, z0: number, z1: number,
 *   y0: number, ramp: HallRamp | null, h: number, chamfer: number, axis: 'x'|'z', dir: number[], wall: LookMat, floor: LookMat,
 *   ceiling: LookMat, pillars: number[][], boss?: number[], lantern: number, gallery: import('./dutyLooks.js').LookGallery | null,
 *   pit: import('./dutyLooks.js').LookPit | null }} HallSpace
 * World metres (block (0, 0)'s corner is the origin). `axis`/`dir` is the way through it; `pillars` are [x, z, half width,
 * height] (0 reaches the ceiling); `lantern` lifts the middle of the ceiling; `pit` sinks the floor between landings.
 * @typedef {{ axis: 'x'|'z', at: number, dir: number, lo: number, hi: number, y: number, h: number }} HallOpening
 * A doorway in the plane x = at (axis 'x') or z = at, from lo to hi on the other axis; `dir` is the way's sign across it.
 * @typedef {{ block: number, slug: string, centre: number[], half: number[], boss: number[], entry: HallOpening,
 *   exit: HallOpening | null, last: boolean }} HallArena
 * @typedef {{ x: number, y: number, z: number, mobileType: number }} HallFoe
 * @typedef {{ x: number, y: number, z: number, archive: number, record: number, half: number, light: number, hang: boolean }} HallFlat
 * A flat stands by its middle (RDB records), so `y` is its centre; `light` is a light's range in metres, 0 for none.
 */

// Each duty's foes, by room: the trash of its dungeon type, and the guards of the last antechamber.
const FOES = Object.freeze({
  barrow: { r1: [M.SkeletalWarrior, M.Zombie, M.Zombie, M.GiantBat], r2: [M.SkeletalWarrior, M.SkeletalWarrior, M.Ghost], r3: [M.Zombie, M.Zombie, M.SkeletalWarrior, M.GiantBat], r4: [M.Mummy, M.SkeletalWarrior] },
  orcstone: { r1: [M.Orc, M.Orc, M.Orc, M.GiantBat], r2: [M.Orc, M.OrcSergeant, M.Orc], r3: [M.Orc, M.Orc, M.OrcShaman, M.Orc], r4: [M.OrcSergeant, M.OrcSergeant] },
  ember: { r1: [M.Imp, M.Imp, M.FireAtronach, M.Imp], r2: [M.FireAtronach, M.Imp, M.Dragonling], r3: [M.Imp, M.FireAtronach, M.FireAtronach, M.Imp], r4: [M.FireDaedra, M.FireAtronach] },
  breach: { r1: [M.SkeletalWarrior, M.Zombie, M.Zombie, M.SkeletalWarrior], r2: [M.Ghost, M.SkeletalWarrior, M.Zombie], r3: [M.SkeletalWarrior, M.Ghost, M.Zombie, M.SkeletalWarrior], r4: [M.Wraith, M.SkeletalWarrior] },
});

// Each duty's route: the way from one block to the next (E is +x, S is +z). Every route starts east, so the entrance
// room and its classic exit door always face the same way; turns happen in blocks 1 to 3.
const DIRS = Object.freeze({ E: [1, 0], S: [0, 1], W: [-1, 0], N: [0, -1] });
const CLOCKWISE = Object.freeze(['E', 'S', 'W', 'N']);
export const HALL_ROUTES = Object.freeze({
  barrow: Object.freeze(['E', 'S', 'E', 'N']),
  orcstone: Object.freeze(['E', 'E', 'N', 'N']),
  ember: Object.freeze(['E', 'S', 'S', 'E']),
  breach: Object.freeze(['E', 'N', 'E', 'S']),
});
// The floor of each block: the way steps down twice, on the exit ramps of blocks 0 and 2.
const BLOCK_FLOOR = Object.freeze([0, -1.6, -1.6, -3.2, -3.2]);

const C = HALL_MID, HW = HALL_CORRIDOR_W / 2;
const FIRE_PIT = Object.freeze({ archive: 210, record: 1, half: 0.61 });

/**
 * Each block's spaces in its own frame: the way comes in at the west edge and leaves east, or north or south when the
 * block turns. Entries are [id, kind, [x0, x1], half width, height, pillars]; the exit corridor is added after the last.
 */
const CANON = Object.freeze([
  [['start', 'room', [1, 11], 4, 4.5], ['c01', 'corridor', [11, 17.6]], ['r1', 'room', [17.6, 33.6], 8, 5.5, [[21.6, C - 4, 0.5], [29.6, C - 4, 0.5], [21.6, C + 4, 0.5], [29.6, C + 4, 0.5]]]],
  [['c10', 'corridor', [0, 9.6]], ['a1', 'arena', [9.6, 41.6], 16, 8]],
  [['c20', 'corridor', [0, 4]], ['r2', 'room', [4, 16], 6, 5, [[7, C - 3, 0.4], [10, C + 3, 0.4], [13, C - 3, 0.4]]], ['c21', 'corridor', [16, 20]], ['r3', 'room', [20, 36], 7, 5.5]],
  [['c30', 'corridor', [0, 9.6]], ['a2', 'arena', [9.6, 41.6], 16, 8]],
  [['c40', 'corridor', [0, 4]], ['r4', 'room', [4, 14], 4, 5], ['c41', 'corridor', [14, 18]], ['a3', 'arena', [18, 48.4], 15.2, 10]],
]);
const ARENA_IDS = Object.freeze(['a1', 'a2', 'a3']);
// How far towards the way out each boss waits from its arena's middle.
const BOSS_AHEAD = Object.freeze({ a1: 7, a2: 7, a3: 5.8 });

/** The route's blocks: grid cell, quarter turns from the block frame, and the exit in the block frame. @param {string} key */
export function hallRoute(key) {
  const dirs = HALL_ROUTES[/** @type {keyof typeof HALL_ROUTES} */ (key)] ?? HALL_ROUTES.barrow;
  const cells = [[0, 0]];
  for (const d of dirs) { const [x, z] = cells[cells.length - 1]; cells.push([x + DIRS[d][0], z + DIRS[d][1]]); }
  const mx = Math.min(...cells.map((c) => c[0])), mz = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, z], i) => {
    const entry = i === 0 ? dirs[0] : dirs[i - 1], k = CLOCKWISE.indexOf(entry);
    const rel = i < dirs.length ? (CLOCKWISE.indexOf(dirs[i]) - k + 4) % 4 : -1;
    return { block: i, gx: x - mx, gz: z - mz, k, exit: rel < 0 ? null : rel === 0 ? 'E' : rel === 1 ? 'S' : 'N' };
  });
}

/** The floor at a point of a space. @param {{ y0: number, ramp: HallRamp | null }} s @param {number} x @param {number} z */
export function floorAt(s, x, z) {
  const r = s.ramp;
  if (!r) return s.y0;
  const t = Math.min(1, Math.max(0, ((r.axis === 'x' ? x : z) - r.a) / (r.b - r.a)));
  return r.ya + (r.yb - r.ya) * t;
}

/** A space's own frame: u along the way, v across it, and back to world [x, z]. @param {{ axis: 'x'|'z', x0: number, x1: number, z0: number, z1: number }} s */
export function frameOf(s) {
  const ax = s.axis === 'x';
  return {
    u0: ax ? s.x0 : s.z0, u1: ax ? s.x1 : s.z1, v0: ax ? s.z0 : s.x0, v1: ax ? s.z1 : s.x1,
    at: (/** @type {number} */ u, /** @type {number} */ v) => (ax ? [u, v] : [v, u]),
  };
}

/** How far a chamfered space's side walls are pulled in at `u` along its way. @param {HallSpace} s @param {number} u */
export const insetAt = (s, u) => { const f = frameOf(s); return Math.max(0, s.chamfer - Math.min(u - f.u0, f.u1 - u)); };

/** An arena's columns by the duty's layout, in its frame (u towards the boss): a ring of four, or two rows of four. */
function arenaPillars(/** @type {'ring'|'rows'|'broken'} */ kind, /** @type {number} */ d, /** @type {number} */ w) {
  if (kind === 'ring') return [[-d, -d, w, 0], [d, -d, w, 0], [-d, d, w, 0], [d, d, w, 0]];
  // Two rows of four, kept off the middle line so a doorway on either axis looks down a clear aisle.
  const broken = kind === 'broken' ? [0, 2.4, 0, 3.4, 3.0, 0, 2.2, 0] : [0, 0, 0, 0, 0, 0, 0, 0];
  const pw = kind === 'rows' ? 0.45 : w;
  return [-d - 1, -3.5, 3.5, d + 1].flatMap((u, i) => [[u, -d, pw, broken[i]], [u, d, pw, broken[i + 4]]]);
}

/** A duty's spaces in the order walked, in world metres, in its own stone and shapes (dutyLooks.js). @param {string} [key] @returns {HallSpace[]} */
export function hallSpaces(key = 'barrow') {
  const look = /** @type {any} */ (dutyLook(key)), m = look.mat;
  /** @type {any[]} */ const out = [];
  for (const rb of hallRoute(key)) {
    const ox = rb.gx * HALL_SIDE, oz = rb.gz * HALL_SIDE, y = BLOCK_FLOOR[rb.block];
    // The block frame to world: a quarter turn per k about the block's middle, then the block's corner.
    const turn = (/** @type {number[]} */ p) => { let q = p; for (let i = 0; i < rb.k; i++) q = [-q[1], q[0]]; return q; };
    const rot = (/** @type {number} */ x, /** @type {number} */ z) => { const q = turn([x - C, z - C]); return [q[0] + C + ox, q[1] + C + oz]; };
    /** A box in the block frame, to world: its corners, the way through it and its ramp. */
    const place = (/** @type {any} */ sp, /** @type {number[]} */ dir, /** @type {any} */ ramp) => {
      const [ax, az] = rot(sp.x0, sp.z0), [bx, bz] = rot(sp.x1, sp.z1), wd = turn(dir);
      const axis = Math.abs(wd[0]) > 0.5 ? 'x' : 'z';
      let r = null;
      if (ramp) {
        const pa = rot(ramp.ax, ramp.az), pb = rot(ramp.bx, ramp.bz), i = axis === 'x' ? 0 : 1;
        r = { axis, a: pa[i], b: pb[i], ya: ramp.ya, yb: ramp.yb };
      }
      const pillars = (sp.pillars ?? []).map((/** @type {number[]} */ p) => { const [x, z] = rot(p[0], p[1]); return [x, z, p[2], p[3] ?? 0]; });
      return { ...sp, block: rb.block, x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz), axis, dir: wd, ramp: r, pillars };
    };
    let last = null;
    for (const [id, kind, [x0, x1], hz, hh, pillars] of /** @type {any[]} */ (CANON[rb.block])) {
      const half = kind === 'corridor' ? HW : hz;
      const own = look.rooms?.[id] ?? {}, hzz = own.half ?? half;
      /** @type {any} */ const sp = { id, kind, x0, x1, z0: C - hzz, z1: C + hzz, y0: y, h: kind === 'corridor' ? 3.6 : hh, chamfer: 0, pillars: pillars ?? [], lantern: own.lantern ?? 0, gallery: own.gallery ?? null, pit: own.pit ?? null };
      if (kind === 'room' && id !== 'start') sp.h = own.h ?? look.heights.room + (hh - 5.5);
      if (sp.pit) sp.pillars = [];
      let boss = null;
      if (kind === 'arena') {
        sp.h = look.arena.h + (id === 'a3' ? 2 : 0);
        sp.chamfer = look.arena.chamfer;
        sp.lantern = look.arena.lantern ?? 0;
        sp.gallery = look.arena.gallery ?? null;
        // Columns in the arena's own frame (u towards the boss, who waits towards the way out).
        const cx = (x0 + x1) / 2, tb = rb.exit === 'N' ? [0, -1] : rb.exit === 'S' ? [0, 1] : [1, 0];
        const ahead = BOSS_AHEAD[/** @type {keyof typeof BOSS_AHEAD} */ (id)];
        sp.pillars = arenaPillars(look.arena.pillars, id === 'a3' ? 9.5 : 9, id === 'a3' ? 0.8 : 0.7).map(([u, v, w, ph]) => [cx + tb[0] * u - tb[1] * v, C + tb[1] * u + tb[0] * v, w, ph]);
        boss = rot(cx + tb[0] * ahead, C + tb[1] * ahead);
      }
      const s = place(sp, [1, 0], null);
      if (boss) s.boss = boss;
      out.push(s);
      last = sp;
    }
    if (rb.exit && last) {
      // The exit corridor, from the block's last space to the edge the way leaves by, sloping to the next block's floor.
      const y1 = BLOCK_FLOOR[rb.block + 1], id = `c${rb.block}x`, base = { id, kind: 'corridor', y0: y, h: 3.6, chamfer: 0, lantern: 0, gallery: null, pit: null };
      if (rb.exit === 'E') out.push(place({ ...base, x0: last.x1, x1: HALL_SIDE, z0: C - HW, z1: C + HW }, [1, 0], { ax: last.x1, az: C, bx: HALL_SIDE, bz: C, ya: y, yb: y1 }));
      else if (rb.exit === 'N') out.push(place({ ...base, x0: C - HW, x1: C + HW, z0: 0, z1: last.z0 }, [0, -1], { ax: C, az: last.z0, bx: C, bz: 0, ya: y, yb: y1 }));
      else out.push(place({ ...base, x0: C - HW, x1: C + HW, z0: last.z1, z1: HALL_SIDE }, [0, 1], { ax: C, az: last.z1, bx: C, bz: HALL_SIDE, ya: y, yb: y1 }));
    }
  }
  return out.map((s) => /** @type {HallSpace} */ (Object.freeze({ ...s, wall: m[s.kind], floor: s.kind === 'arena' ? m.arenaFloor : m.floor, ceiling: m.ceiling })));
}

/** The doorway between a space and the next: where they share a wall, the narrower one's width, the lower one's height. */
export function hallOpening(/** @type {HallSpace} */ a, /** @type {HallSpace} */ b) {
  const e = 1e-6;
  /** @type {'x'|'z'} */ let axis = 'x';
  let at = 0, dir = 1;
  if (Math.abs(a.x1 - b.x0) < e) { at = a.x1; dir = 1; } else if (Math.abs(a.x0 - b.x1) < e) { at = a.x0; dir = -1; }
  else if (Math.abs(a.z1 - b.z0) < e) { axis = 'z'; at = a.z1; dir = 1; } else { axis = 'z'; at = a.z0; dir = -1; }
  const lo = axis === 'x' ? Math.max(a.z0, b.z0) : Math.max(a.x0, b.x0), hi = axis === 'x' ? Math.min(a.z1, b.z1) : Math.min(a.x1, b.x1);
  const mid = (lo + hi) / 2, y = axis === 'x' ? floorAt(a, at, mid) : floorAt(a, mid, at);
  return { axis, at, dir, lo, hi, y, h: Math.min(a.h, b.h) };
}

/** Where a room's sarcophagi lie (rooms 1 to 3 of a duty with tombs): two along each side wall, [x, z] centres. */
export function tombSpots(/** @type {any} */ look, /** @type {HallSpace} */ s) {
  if (!look.tombs || !['r1', 'r2', 'r3'].includes(s.id)) return [];
  const f = frameOf(s), len = f.u1 - f.u0;
  return [0.3, 0.7].flatMap((t) => [f.at(f.u0 + len * t, f.v0 + TOMB_SIZE[1] / 2 + 0.25), f.at(f.u0 + len * t, f.v1 - TOMB_SIZE[1] / 2 - 0.25)]);
}

/** The firm ground of a room with a sunk floor: its two landings and the walkway between, in its frame [u0, u1, v0, v1]. */
export function pitParts(/** @type {HallSpace} */ s) {
  const p = s.pit, f = frameOf(s), cv = (f.v0 + f.v1) / 2;
  if (!p) return null;
  const a = f.u0 + p.land, b = f.u1 - p.land;
  return {
    landings: [[f.u0, a, f.v0, f.v1], [b, f.u1, f.v0, f.v1]],
    walk: p.band > 0 ? [a, b, cv - p.band, cv + p.band] : null,
    sunk: p.band > 0 ? [[a, b, f.v0, cv - p.band], [a, b, cv + p.band, f.v1]] : [[a, b, f.v0, f.v1]],
  };
}

/** Points inside a room for its foes, spread from the middle out, away from the pillars; over a chasm, on the landings and the walkway. */
function roomSpots(/** @type {HallSpace} */ s, /** @type {number} */ n) {
  const parts = s.pit && s.pit.kind !== 'water' ? pitParts(s) : null;
  if (parts) {
    const f = frameOf(s), cv = (f.v0 + f.v1) / 2, [l0, l1] = parts.landings;
    const spots = [[(l1[0] + l1[1]) / 2, cv - 1.5], [(l1[0] + l1[1]) / 2, cv + 1.5], [(f.u0 + f.u1) / 2, cv], [(l0[0] + l0[1]) / 2 + 0.5, cv + 2]];
    return spots.slice(0, n).map(([u, v]) => f.at(u, v));
  }
  const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, rx = (s.x1 - s.x0) / 2 - 2.2, rz = (s.z1 - s.z0) / 2 - 2.2;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.6;
    out.push([cx + Math.cos(a) * rx * 0.6, cz + Math.sin(a) * rz * 0.6]);
  }
  return out;
}

/**
 * A duty's hall: its spaces, its arenas (one per boss), its foes, its lights and flats, where players arrive and the
 * way out at the far end. The same for every run of a duty, on every client.
 * @param {string} key
 */
export function dutyHall(key) {
  const duty = dutyOf(key);
  if (!duty) return null;
  const spaces = hallSpaces(key);
  const byId = new Map(spaces.map((s) => [s.id, s]));
  const at = (/** @type {string} */ id) => /** @type {HallSpace} */ (byId.get(id));
  const next = (/** @type {HallSpace} */ s) => spaces[spaces.indexOf(s) + 1] ?? null;
  const prev = (/** @type {HallSpace} */ s) => spaces[spaces.indexOf(s) - 1] ?? null;

  /** @type {HallArena[]} */
  const arenas = [];
  duty.bosses.forEach((b, i) => {
    const s = at(ARENA_IDS[i] ?? ARENA_IDS[ARENA_IDS.length - 1]), boss = /** @type {number[]} */ (s.boss);
    const p = /** @type {HallSpace} */ (prev(s)), n = next(s);
    arenas.push({
      block: s.block, slug: b.slug, last: i === duty.bosses.length - 1,
      centre: [(s.x0 + s.x1) / 2, s.y0, (s.z0 + s.z1) / 2], half: [(s.x1 - s.x0) / 2, (s.z1 - s.z0) / 2],
      boss: [boss[0], s.y0, boss[1]], entry: hallOpening(p, s), exit: n ? hallOpening(s, n) : null,
    });
  });

  const foeList = FOES[/** @type {keyof typeof FOES} */ (key)] ?? FOES.barrow;
  /** @type {HallFoe[]} */
  const foes = [];
  for (const id of /** @type {Array<keyof typeof foeList>} */ (['r1', 'r2', 'r3', 'r4'])) {
    const s = at(id), types = foeList[id];
    roomSpots(s, types.length).forEach(([x, z], i) => foes.push({ x, y: floorAt(s, x, z) + 0.3, z, mobileType: types[i] }));
  }

  const look = /** @type {any} */ (dutyLook(key)), L = look.light, rand = lookRand(0x9e3779b1 ^ (key.length * 7919 + key.charCodeAt(0) * 131));
  const pick = (/** @type {any[]} */ list) => list[Math.floor(rand() * list.length)];
  /** @type {HallFlat[]} */
  const flats = [];
  // Standing flats sit on the floor (raised by `raise`); hanging ones hang from the ceiling.
  const flat = (/** @type {any} */ f, /** @type {number[]} */ p, /** @type {HallSpace} */ s, light = 0) => {
    const [x, z] = p, fl = floorAt(s, x, z), y = f.hang ? fl + s.h - f.half - 0.05 : fl + f.half + (f.raise ?? 0);
    flats.push({ x, z, y, archive: f.archive, record: f.record, half: f.half, light, hang: !!f.hang });
  };
  for (const s of spaces) {
    const fr = frameOf(s), len = fr.u1 - fr.u0, cu = (fr.u0 + fr.u1) / 2, cv = (fr.v0 + fr.v1) / 2;
    if (s.kind === 'corridor') {
      // A light every so many metres on alternate walls (hanging ones down the middle), and odds and ends between.
      for (let k = 0, u = fr.u0 + Math.min(L.corridorEvery / 2, len / 2); u < fr.u1 - 0.5; u += L.corridorEvery, k++) {
        flat(L.corridor, fr.at(u, L.corridor.hang ? cv : k % 2 ? fr.v0 + 0.45 : fr.v1 - 0.45), s, 11);
        const du = u + L.corridorEvery / 2;
        if (look.dress.corridor.length && du < fr.u1 - 1 && rand() < 0.6) { const f = pick(look.dress.corridor); flat(f, fr.at(du, f.hang ? cv + (k % 2 ? 1.1 : -1.1) : k % 2 ? fr.v1 - 0.5 : fr.v0 + 0.5), s); }
      }
    }
    if (s.gallery) {
      // Fire along the walk round the walls, standing on it.
      const g = s.gallery;
      for (const t of [0.25, 0.75]) for (const side of [-1, 1]) {
        const u = fr.u0 + len * t, inset = insetAt(s, u);
        flat({ ...L.arena, raise: g.y + 0.4 }, fr.at(u, side < 0 ? fr.v0 + inset + g.depth / 2 : fr.v1 - inset - g.depth / 2), s, 14);
      }
    }
    if (s.kind === 'corridor') continue;
    if (s.kind === 'room') {
      for (const [u, v] of [[fr.u0 + 1, fr.v0 + 1], [fr.u1 - 1, fr.v0 + 1], [fr.u0 + 1, fr.v1 - 1], [fr.u1 - 1, fr.v1 - 1]]) flat(L.room, fr.at(u, v), s, 12);
      if (s.id === 'start') { flat(FIRE_PIT, fr.at(fr.u0 + 5, cv), s, 14); continue; }
      if (L.hang) flat(L.hang, fr.at(cu, cv), s, 14);
      // Odds and ends along the side walls, clear of the sarcophagi; cloth banners hang over them.
      const tombs = tombSpots(look, s).map(([x, z]) => (s.axis === 'x' ? x : z));
      for (const t of [0.15, 0.5, 0.85]) for (const side of [-1, 1]) {
        const u = fr.u0 + len * t, v = side < 0 ? fr.v0 + 1.1 : fr.v1 - 1.1;
        if (tombs.some((tu) => Math.abs(tu - u) < 1.8) || rand() < 0.25) continue;
        if (s.pit && s.pit.kind !== 'water' && u > fr.u0 + s.pit.land && u < fr.u1 - s.pit.land) continue;
        const d = pick(look.dress.room);
        flat(d, fr.at(u, d.hang ? v - side * 0.6 : v), s);
      }
      if (look.banners?.[0] && 'archive' in look.banners[0]) for (const t of [0.3, 0.7]) { flat(pick(look.banners), fr.at(fr.u0 + len * t, fr.v0 + 0.35), s); flat(pick(look.banners), fr.at(fr.u0 + len * t, fr.v1 - 0.35), s); }
    } else {
      // A light by each pillar on the side facing the middle (rubble by a broken one); two flanking the boss; one hung.
      const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
      for (const [x, z, , ph] of s.pillars) flat(ph ? look.dress.arena[0] : L.arena, [x + Math.sign(cx - x || 1) * 1.6, z + Math.sign(cz - z || 1) * 1.6], s, ph ? 0 : 16);
      const boss = /** @type {number[]} */ (s.boss), bd = [Math.sign(Math.round(boss[0] - cx)), Math.sign(Math.round(boss[1] - cz))];
      for (const side of [-1, 1]) flat(L.arena, [boss[0] + bd[0] * 4 - bd[1] * 5 * side, boss[1] + bd[1] * 4 + bd[0] * 5 * side], s, 18);
      if (L.hang) flat(L.hang, [cx - bd[0] * 6, cz - bd[1] * 6], s, 18);
      // More fire along the side walls, so the arena reads from its doorway.
      for (const t of [0.1, 0.4, 0.75]) for (const side of [-1, 1]) { const u = fr.u0 + len * t, inset = insetAt(s, u); flat(L.arena, fr.at(u, side < 0 ? fr.v0 + inset + 1.2 : fr.v1 - inset - 1.2), s, 16); }
      // Odds and ends round the walls, inside the chamfered corners.
      for (const t of [0.2, 0.4, 0.6]) for (const side of [-1, 1]) {
        if (rand() < 0.3) continue;
        const u = fr.u0 + len * t, inset = insetAt(s, u), d = pick(look.dress.arena);
        flat(d, fr.at(u, side < 0 ? fr.v0 + inset + 1.4 : fr.v1 - inset - 1.4), s);
      }
    }
  }

  // Lava burns whoever stands in it: the sunk parts of a lava room, [x0, x1, z0, z1, top].
  const burns = spaces.filter((s) => s.pit?.kind === 'lava').flatMap((s) => {
    const f = frameOf(s), parts = /** @type {any} */ (pitParts(s));
    return parts.sunk.map((/** @type {number[]} */ [u0, u1, v0, v1]) => { const [ax, az] = f.at(u0, v0), [bx, bz] = f.at(u1, v1); return [Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz), s.y0 - 0.3]; });
  });
  const start = at('start'), end = at('a3'), ed = end.dir;
  const endU = ed[0] > 0 ? end.x1 : ed[0] < 0 ? end.x0 : ed[1] > 0 ? end.z1 : end.z0;
  const ec = [(end.x0 + end.x1) / 2, (end.z0 + end.z1) / 2];
  return {
    key: duty.key, spaces, arenas, foes, flats, burns, route: hallRoute(key),
    arrive: [start.x0 + 3, start.y0 + 0.3, (start.z0 + start.z1) / 2],
    exitDoor: [start.x0, start.y0, (start.z0 + start.z1) / 2],
    // The rift at the far wall of the last arena, facing back the way the players came.
    portal: ed[0] ? [endU - ed[0] * 1.2, end.y0, ec[1]] : [ec[0], end.y0, endU - ed[1] * 1.2],
    portalNormal: [-ed[0], 0, -ed[1]],
  };
}
