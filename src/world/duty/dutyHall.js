// @ts-check
// BUNNYFALL: a Duty Finder run's hall: one straight way from the entrance to the last boss, built for the duty and not
// borrowed from classic blocks. Five blocks stand in a row; the way enters each at its west edge and leaves at its east
// edge, through corridors, rooms of foes and three boss arenas. Pure: the plan only (the model is dutyHallModel.js).
// Notes: docs/notes/duty-finder.md. Card: tools/codex/cards/duty-finder.md.
import { dutyOf } from '../../net/duty/dutyLaw.js';
import { MOBILE_TYPES as M } from '../../characters/mobileTypes.js';

export const HALL_SIDE = 51.2;           // one RDB block (world/rdbLayout.js RDB_SIDE)
export const HALL_MID_Z = 25.6;          // the way runs along the middle of the row
export const HALL_BLOCKS = 5;
export const HALL_CORRIDOR_W = 4;
export const HALL_TILE_M = 3.2;          // one classic wall picture's width and height

// Textures as archive * 100 + record. Archives 119 to 124 follow each dungeon's own table (world/dungeonTextures.js),
// so every duty wears its own stone. Record 0 and 1 are walls, 2 the floor, 3 the ceiling.
export const HALL_REC = Object.freeze({ wall: 0, wallAlt: 1, floor: 2, ceiling: 3 });

/**
 * @typedef {{ id: string, kind: 'corridor'|'room'|'arena', block: number, x0: number, x1: number, z0: number, z1: number,
 *   y0: number, y1: number, h: number, chamfer: number, tex: number, pillars: number[][] }} HallSpace
 * Coordinates are the row's (block 0's west edge is x 0). `y0`/`y1` is the floor at x0/x1 (a ramp when they differ);
 * `pillars` are [x, z, half width].
 * @typedef {{ block: number, slug: string, centre: number[], half: number[], boss: number[], west: { x: number, z0: number, z1: number, y: number, h: number },
 *   east: { x: number, z0: number, z1: number, y: number, h: number } | null, last: boolean }} HallArena
 * @typedef {{ x: number, y: number, z: number, mobileType: number }} HallFoe
 * @typedef {{ x: number, y: number, z: number, archive: number, record: number, half: number, light: number }} HallFlat
 */

// A flat stands by its middle (RDB records): half its height in metres, from its picture (1 pixel = 0.025 m).
const TORCH = Object.freeze({ archive: 210, record: 6, half: 1.18 });
const BRAZIER = Object.freeze({ archive: 210, record: 0, half: 0.65 });
const FIRE_PIT = Object.freeze({ archive: 210, record: 1, half: 0.61 });

// Each duty's foes, by room: the trash of its dungeon type, and the guards of the last antechamber.
const FOES = Object.freeze({
  barrow: { r1: [M.SkeletalWarrior, M.Zombie, M.Zombie, M.GiantBat], r2: [M.SkeletalWarrior, M.SkeletalWarrior, M.Ghost], r3: [M.Zombie, M.Zombie, M.SkeletalWarrior, M.GiantBat], r4: [M.Mummy, M.SkeletalWarrior] },
  orcstone: { r1: [M.Orc, M.Orc, M.Orc, M.GiantBat], r2: [M.Orc, M.OrcSergeant, M.Orc], r3: [M.Orc, M.Orc, M.OrcShaman, M.Orc], r4: [M.OrcSergeant, M.OrcSergeant] },
  ember: { r1: [M.Imp, M.Imp, M.FireAtronach, M.Imp], r2: [M.FireAtronach, M.Imp, M.Dragonling], r3: [M.Imp, M.FireAtronach, M.FireAtronach, M.Imp], r4: [M.FireDaedra, M.FireAtronach] },
  breach: { r1: [M.SkeletalWarrior, M.Zombie, M.Zombie, M.SkeletalWarrior], r2: [M.Ghost, M.SkeletalWarrior, M.Zombie], r3: [M.SkeletalWarrior, M.Ghost, M.Zombie, M.SkeletalWarrior], r4: [M.Wraith, M.SkeletalWarrior] },
});

const C = HALL_MID_Z, HW = HALL_CORRIDOR_W / 2;
/** @returns {Omit<HallSpace, 'tex'|'pillars'|'chamfer'> & { tex: string, chamfer?: number, pillars?: number[][] }} */
const sp = (/** @type {string} */ id, /** @type {'corridor'|'room'|'arena'} */ kind, /** @type {number} */ block, /** @type {number[]} */ [x0, x1], /** @type {number[]} */ [z0, z1], /** @type {number[]} */ [y0, y1], /** @type {number} */ h, o = {}) => ({ id, kind, block, x0: block * HALL_SIDE + x0, x1: block * HALL_SIDE + x1, z0, z1, y0, y1, h, tex: kind, ...o });
const corridor = (/** @type {string} */ id, /** @type {number} */ block, /** @type {number[]} */ xs, /** @type {number[]} */ ys) => sp(id, 'corridor', block, xs, [C - HW, C + HW], ys, 3.6);
const pillarRing = (/** @type {number} */ cx, /** @type {number} */ cz, /** @type {number} */ d, /** @type {number} */ w) => [[cx - d, cz - d, w], [cx + d, cz - d, w], [cx - d, cz + d, w], [cx + d, cz + d, w]];

// The row, west to east. Floors step down twice on ramps, so the way reads as going deeper.
const B0 = 0, B1 = -1.6, B2 = -3.2;
const SPACES = Object.freeze([
  sp('start', 'room', 0, [2, 14], [C - 4, C + 4], [B0, B0], 4.5),
  corridor('c01', 0, [14, 24], [B0, B0]),
  sp('r1', 'room', 0, [24, 40], [C - 8, C + 8], [B0, B0], 5.5, { pillars: pillarRing(32, C, 4, 0.5) }),
  corridor('c02', 0, [40, 51.2], [B0, B1]),
  corridor('c10', 1, [0, 8], [B1, B1]),
  sp('a1', 'arena', 1, [8, 40], [C - 16, C + 16], [B1, B1], 8, { chamfer: 8, pillars: pillarRing(24, C, 9, 0.7) }),
  corridor('c11', 1, [40, 51.2], [B1, B1]),
  corridor('c20', 2, [0, 6], [B1, B1]),
  sp('r2', 'room', 2, [6, 26], [C - 6, C + 6], [B1, B1], 5, { pillars: [[11, C - 3, 0.4], [16, C + 3, 0.4], [21, C - 3, 0.4]] }),
  corridor('c21', 2, [26, 32], [B1, B1]),
  sp('r3', 'room', 2, [32, 46], [C - 7, C + 7], [B1, B1], 5.5),
  corridor('c22', 2, [46, 51.2], [B1, B2]),
  corridor('c30', 3, [0, 8], [B2, B2]),
  sp('a2', 'arena', 3, [8, 40], [C - 16, C + 16], [B2, B2], 8, { chamfer: 8, pillars: pillarRing(24, C, 9, 0.7) }),
  corridor('c31', 3, [40, 51.2], [B2, B2]),
  corridor('c40', 4, [0, 6], [B2, B2]),
  sp('r4', 'room', 4, [6, 16], [C - 4, C + 4], [B2, B2], 5),
  corridor('c41', 4, [16, 20], [B2, B2]),
  sp('a3', 'arena', 4, [20, 50.4], [C - 15.2, C + 15.2], [B2, B2], 10, { chamfer: 8, pillars: pillarRing(35.2, C, 9.5, 0.8) }),
  // Pillars are given in their block's terms; move them onto the row.
].map((s) => Object.freeze({ chamfer: 0, ...s, pillars: (s.pillars ?? []).map(([x, z, w]) => [x + s.block * HALL_SIDE, z, w]) })));

const TEX_OF = Object.freeze({ corridor: 120, room: 122, arena: 123 });
// The boss arenas, in the order of the duty's bosses (net/duty/dutyLaw.js: blocks 1, 3 and 4).
const ARENA_IDS = Object.freeze(['a1', 'a2', 'a3']);
// Where each boss waits: towards the east wall, facing the way in.
const BOSS_AT = Object.freeze({ a1: 31, a2: 31, a3: 41 });

/** The floor under `x` in a space. @param {HallSpace | ReturnType<typeof sp>} s @param {number} x */
export const floorAt = (s, x) => (s.x1 === s.x0 ? s.y0 : s.y0 + ((s.y1 - s.y0) * (Math.min(s.x1, Math.max(s.x0, x)) - s.x0)) / (s.x1 - s.x0));

/** Spaces with their textures (an archive key per kind), the same for every duty: the stone differs by dungeon. @returns {HallSpace[]} */
export function hallSpaces() {
  return SPACES.map((s) => /** @type {HallSpace} */ ({ ...s, tex: TEX_OF[/** @type {keyof typeof TEX_OF} */ (s.tex)] ?? 120 }));
}

/** The opening between a space and the next in the row: the narrower one's width, the lower one's height. */
export function hallOpening(/** @type {HallSpace} */ a, /** @type {HallSpace} */ b) {
  const z0 = Math.max(a.z0, b.z0), z1 = Math.min(a.z1, b.z1), y = floorAt(a, a.x1);
  return { x: a.x1, z0, z1, y, h: Math.min(a.h, b.h) };
}

/** Points inside a room for its foes, spread from the middle out, away from the pillars. */
function roomSpots(/** @type {HallSpace} */ s, /** @type {number} */ n) {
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
  const spaces = hallSpaces();
  const byId = new Map(spaces.map((s) => [s.id, s]));
  const at = (/** @type {string} */ id) => /** @type {HallSpace} */ (byId.get(id));
  const next = (/** @type {HallSpace} */ s) => spaces[spaces.indexOf(s) + 1] ?? null;
  const prev = (/** @type {HallSpace} */ s) => spaces[spaces.indexOf(s) - 1] ?? null;

  /** @type {HallArena[]} */
  const arenas = [];
  duty.bosses.forEach((b, i) => {
    const s = at(ARENA_IDS[i] ?? ARENA_IDS[ARENA_IDS.length - 1]);
    const p = prev(s), n = next(s);
    const west = p ? hallOpening(p, s) : { x: s.x0, z0: C - HW, z1: C + HW, y: s.y0, h: 3.6 };
    const east = n ? hallOpening(s, n) : null;
    arenas.push({
      block: s.block, slug: b.slug, last: i === duty.bosses.length - 1,
      centre: [(s.x0 + s.x1) / 2, s.y0, (s.z0 + s.z1) / 2], half: [(s.x1 - s.x0) / 2, (s.z1 - s.z0) / 2],
      boss: [s.block * HALL_SIDE + BOSS_AT[/** @type {keyof typeof BOSS_AT} */ (s.id)], s.y0, C], west, east,
    });
  });

  const foeList = FOES[/** @type {keyof typeof FOES} */ (key)] ?? FOES.barrow;
  /** @type {HallFoe[]} */
  const foes = [];
  for (const id of /** @type {Array<keyof typeof foeList>} */ (['r1', 'r2', 'r3', 'r4'])) {
    const s = at(id), types = foeList[id];
    roomSpots(s, types.length).forEach(([x, z], i) => foes.push({ x, y: floorAt(s, x) + 0.3, z, mobileType: types[i] }));
  }

  /** @type {HallFlat[]} */
  const flats = [];
  const flat = (/** @type {any} */ f, /** @type {number} */ x, /** @type {number} */ z, /** @type {HallSpace} */ s, light = 12) => flats.push({ x, z, y: floorAt(s, x) + f.half, archive: f.archive, record: f.record, half: f.half, light });
  for (const s of spaces) {
    if (s.kind === 'corridor') {
      // A torch every eight metres, on alternate walls.
      const len = s.x1 - s.x0;
      for (let k = 0, x = s.x0 + Math.min(4, len / 2); x < s.x1 - 0.5; x += 8, k++) flat(TORCH, x, k % 2 ? s.z0 + 0.45 : s.z1 - 0.45, s, 11);
    } else if (s.kind === 'room') {
      for (const [x, z] of [[s.x0 + 1, s.z0 + 1], [s.x1 - 1, s.z0 + 1], [s.x0 + 1, s.z1 - 1], [s.x1 - 1, s.z1 - 1]]) flat(TORCH, x, z, s, 12);
      if (s.id === 'start') flat(FIRE_PIT, s.x0 + 5, C, s, 14);
    } else {
      // A brazier at each pillar, on the side facing the middle, and two flanking the boss.
      const cx = (s.x0 + s.x1) / 2;
      for (const [x, z] of s.pillars) flat(BRAZIER, x + Math.sign(cx - x) * 1.6, z + Math.sign(C - z) * 1.6, s, 16);
      const bx = s.block * HALL_SIDE + BOSS_AT[/** @type {keyof typeof BOSS_AT} */ (s.id)] + 4;
      flat(BRAZIER, bx, C - 5, s, 18); flat(BRAZIER, bx, C + 5, s, 18);
    }
  }

  const start = at('start'), end = at('a3');
  return {
    key: duty.key, spaces, arenas, foes, flats,
    arrive: [start.x0 + 3, start.y0 + 0.3, C],
    exitDoor: [start.x0, start.y0, C],
    portal: [end.x1 - 1.2, end.y0, C],
  };
}
