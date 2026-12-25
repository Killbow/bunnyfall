// @ts-check
// BUNNYFALL: how each Duty Finder hall is dressed: its stone, its arena shapes, its wall and ceiling details, its lights
// and the things left lying about. Pure data read by dutyHall.js (flats) and dutyHallDress.js (geometry). Every picture
// is a classic ARENA2 texture outside the dungeon tables, so a duty keeps its own look whatever its climate.
// Notes: docs/notes/duty-finder.md.

/** A wall, floor or ceiling picture and the metres one copy covers (classic walls: 64 texels = 3.2 m). */
const M = (/** @type {number} */ a, /** @type {number} */ r, /** @type {number} */ w, /** @type {number} */ h) => Object.freeze({ a, r, w: w * 0.05, h: h * 0.05 });
/** A flat: its picture and half its height in metres (1 pixel = 0.025 m). `hang` hangs it from the ceiling. */
const F = (/** @type {number} */ archive, /** @type {number} */ record, /** @type {number} */ h, o = {}) => Object.freeze({ archive, record, half: h * 0.0125, ...o });

/**
 * @typedef {{ a: number, r: number, w: number, h: number }} LookMat
 * @typedef {{ archive: number, record: number, half: number, hang?: boolean }} LookFlat
 * @typedef {{ kind: 'void'|'water'|'lava', depth?: number, band: number, land: number, mat?: LookMat }} LookPit  a sunk floor between landings; `band` is half the walkway's width (0: none)
 * @typedef {{ y: number, depth: number, rail: number }} LookGallery  a walk along the side walls, `y` above the floor
 */

// Flats used by more than one duty.
const BRAZIER = F(210, 0, 52), FIRE_PIT = F(210, 1, 49), POLE_TORCH = F(210, 6, 94), PILLAR_BRAZIER = F(210, 19, 93);
const SKULLS = F(206, 8, 32), BONES = F(206, 22, 91), BONES_GREY = F(206, 25, 76), CHAIN = F(100, 6, 114, { hang: true }), CHAIN_LONG = F(100, 7, 114, { hang: true });

export const DUTY_LOOKS = Object.freeze({
  // A drowned crypt: mossy stone, tomb slabs in the walls, sarcophagi, bones; round vaults for the bosses.
  barrow: Object.freeze({
    mat: { corridor: M(151, 0, 64, 128), room: M(156, 0, 64, 128), arena: M(135, 0, 64, 128), floor: M(19, 2, 64, 64), arenaFloor: M(147, 0, 64, 64), ceiling: M(145, 0, 64, 64), pillar: M(129, 0, 64, 32), rib: M(129, 2, 64, 32) },
    heights: { room: 5.5, arena: 9 },
    arena: { chamfer: 12, pillars: 'ring', h: 9, lantern: 4, gallery: null },
    // The first hall is a flooded nave (shallow, walkable); the last before the vault is a tall burial gallery.
    rooms: { r1: { half: 7, h: 6.5, pit: { kind: 'water', depth: 0.35, band: 0, land: 3, mat: M(35, 2, 64, 128) } }, r3: { half: 6, h: 8, lantern: 3 } },
    ribEvery: 4, beams: true, frames: false,
    loculi: [M(73, 0, 64, 64), M(73, 1, 64, 64), M(73, 2, 64, 64), M(73, 3, 64, 64)],
    keystones: [M(125, 0, 56, 59), M(125, 2, 48, 58), M(125, 3, 47, 59)],
    tombs: { side: M(129, 0, 64, 32), lid: [M(73, 0, 64, 64), M(73, 3, 64, 64)] },
    lava: null, banners: null,
    light: { corridor: F(210, 2, 29), corridorEvery: 6.4, room: F(210, 5, 47), arena: BRAZIER, hang: F(210, 23, 76, { hang: true }) },
    dress: { corridor: [CHAIN, SKULLS, CHAIN_LONG], room: [SKULLS, BONES, F(206, 19, 74), F(206, 20, 57), F(206, 21, 57), BONES_GREY, F(206, 32, 34)], arena: [BONES, SKULLS, F(206, 26, 141, { hang: true }), BONES_GREY] },
  }),
  // An orc hold: rough rock and log walls, timber frames, weapons, barrels and the smith's anvil; square war halls.
  orcstone: Object.freeze({
    mat: { corridor: M(29, 0, 64, 32), room: M(29, 0, 64, 32), arena: M(164, 0, 64, 128), floor: M(47, 0, 64, 64), arenaFloor: M(45, 0, 64, 64), ceiling: M(157, 3, 64, 64), pillar: M(157, 3, 64, 64), rib: M(157, 3, 64, 64) },
    heights: { room: 6, arena: 8 },
    arena: { chamfer: 3, pillars: 'rows', h: 8, lantern: 0, gallery: { y: 3.8, depth: 2.2, rail: 1 } },
    // A rope-and-plank bridge over a bottomless chasm, then wide low mess halls.
    rooms: { r1: { half: 8, h: 7, pit: { kind: 'void', band: 1.6, land: 3 } }, r2: { half: 7, h: 4.6 }, r3: { half: 7, h: 5.4, gallery: { y: 3.6, depth: 1.6, rail: 1 } } },
    ribEvery: 3.2, beams: true, frames: true,
    loculi: null, keystones: null, tombs: null, lava: null,
    banners: [F(211, 43, 64, { hang: true }), F(211, 44, 63, { hang: true }), F(211, 45, 64, { hang: true }), F(211, 46, 63, { hang: true })],
    light: { corridor: F(210, 20, 86), corridorEvery: 8, room: FIRE_PIT, arena: BRAZIER, hang: F(210, 7, 76, { hang: true }) },
    dress: { corridor: [F(205, 0, 37), F(205, 17, 27), F(205, 24, 37)], room: [F(205, 0, 37), F(205, 25, 46), F(205, 19, 33), F(211, 35, 41), F(207, 9, 24), F(207, 4, 12), F(206, 9, 72), F(211, 18, 32), F(207, 6, 15)], arena: [F(206, 9, 72), F(206, 7, 79), F(207, 10, 26), F(207, 11, 25), F(205, 24, 37)] },
  }),
  // A daedric vault: dark iron panels, seams of lava at the foot of every wall, fire-crowned statues.
  ember: Object.freeze({
    mat: { corridor: M(167, 0, 64, 64), room: M(167, 0, 64, 64), arena: M(167, 0, 64, 64), floor: M(145, 1, 64, 64), arenaFloor: M(145, 0, 64, 64), ceiling: M(45, 0, 64, 64), pillar: M(167, 2, 32, 112), rib: M(167, 3, 32, 128), frieze: M(167, 1, 96, 32) },
    heights: { room: 6.5, arena: 10 },
    arena: { chamfer: 8, pillars: 'ring', h: 10, lantern: 6, gallery: null },
    // A causeway over a river of lava (it burns), then tall narrow forge halls.
    rooms: { r1: { half: 8, h: 8, pit: { kind: 'lava', depth: 0.9, band: 2, land: 3 } }, r2: { half: 5, h: 8 }, r3: { half: 6, h: 9, lantern: 5 } },
    ribEvery: 6.4, beams: false, frames: false,
    loculi: null, keystones: null, tombs: null, banners: null,
    lava: { mat: M(157, 1, 64, 64), band: 0.55 },
    light: { corridor: F(210, 19, 93), corridorEvery: 8, room: PILLAR_BRAZIER, arena: BRAZIER, hang: F(210, 13, 53, { hang: true }) },
    dress: { corridor: [F(202, 0, 149)], room: [F(202, 2, 133), F(202, 3, 158), F(202, 1, 136), F(202, 4, 101)], arena: [F(202, 2, 133), F(202, 3, 158)] },
  }),
  // A ruined keep behind the wall: castle stone, torn heraldry, broken columns and rubble, lanterns on long chains; dim.
  breach: Object.freeze({
    mat: { corridor: M(154, 0, 64, 128), room: M(155, 0, 64, 128), arena: M(154, 0, 64, 128), floor: M(155, 2, 64, 64), arenaFloor: M(155, 3, 64, 64), ceiling: M(145, 0, 64, 64), pillar: M(155, 0, 64, 128), rib: M(154, 0, 64, 128) },
    heights: { room: 6.5, arena: 9 },
    arena: { chamfer: 0, pillars: 'broken', h: 9, lantern: 3, gallery: { y: 4.4, depth: 2, rail: 1 } },
    // A broken bridge over the dark where the keep's floor fell in, then a high courtyard with a walk round it.
    rooms: { r1: { half: 8, h: 9, pit: { kind: 'void', band: 1.3, land: 3 } }, r3: { half: 7, h: 11, gallery: { y: 4.6, depth: 1.8, rail: 1 } } },
    ribEvery: 6.4, beams: true, frames: false,
    loculi: null, tombs: null, lava: null,
    keystones: [M(137, 1, 64, 64)],
    banners: [M(57, 0, 128, 128), M(57, 2, 128, 128), M(57, 4, 128, 128), M(57, 6, 128, 128)],
    light: { corridor: F(210, 26, 77, { hang: true }), corridorEvery: 12, room: F(210, 25, 110, { hang: true }), arena: BRAZIER, hang: F(210, 24, 182, { hang: true }) },
    dress: { corridor: [F(209, 12, 13), F(211, 5, 114, { hang: true })], room: [F(209, 14, 24), F(209, 15, 24), F(211, 34, 138, { hang: true }), F(211, 22, 49, { hang: true }), F(206, 8, 32), F(209, 12, 13)], arena: [F(209, 15, 24), F(209, 14, 24), F(211, 6, 114, { hang: true })] },
  }),
});

/** The look of a duty (the barrow's for an unknown key). @param {string} key */
export const dutyLook = (key) => DUTY_LOOKS[/** @type {keyof typeof DUTY_LOOKS} */ (key)] ?? DUTY_LOOKS.barrow;

/** A small seeded random (mulberry32) so the dressing is the same on every client. @param {number} seed */
export function lookRand(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A sarcophagus: length (along the hall), width and height in metres. */
export const TOMB_SIZE = Object.freeze([2.2, 1.0, 0.85]);
