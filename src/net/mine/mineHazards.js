// @ts-check
// BUNNYFALL (2026-12-12, mine traits batch B): WHERE A TRAIT'S THINGS STAND - a Gassy cavern's gas pockets, a
// Lava-veined cavern's magma vents, an Abandoned dig's dead miners' piles and an Orc-held cavern's camp chest, each
// rolled from (mine, reset) over the plan, so the relay (which judges a pocket's blast) and the page agree. Heights are
// the plan's; the page settles each spot on the real rock. The vents' surges run on the clock (lavaStage), so every
// page sees the same surge at about the same moment. Engine-free.
import { gateHash } from '../gateLaw.js';
import { mSin, mCos } from './mineMath.js';
import { mineTraitKOf } from './mineTraits.js';
import { tierOfRegion } from './mineTiers.js';

const SALT = 47;
/** A gas pocket: the share of Deep and Abyss chambers that hold one (at least one does), its radius (the chamber's
 *  clear floor, `spawnR`, plus `rAdd`, within [rMin, rMax]), and its blast: stability lost, the share of health it takes
 *  and how far past its edge it reaches. */
export const MINE_GAS = Object.freeze({ share: 0.5, rAdd: 2, rMin: 4, rMax: 9, stab: 25, hurt: 0.35, reach: 3 });
/** A magma vent: per Deep or Abyss hall, how far out on the hall's clear floor (of `spawnR`), its reach, and its surge. */
export const MINE_LAVA = Object.freeze({ perHall: 2, out: 0.7, r: 2.5, periodMs: 15000, tellMs: 2500, liveMs: 1200, hurt: 0.18 });

/** @typedef {{ s: number, c: number, at: number[], r: number }} MineSpot */

const roll = (/** @type {number} */ mineId, /** @type {number} */ reset, /** @type {number[]} */ ...k) => gateHash(mineId, reset, SALT, ...k) / 4294967296;
const deepTier = (/** @type {any} */ L, /** @type {number} */ s) => tierOfRegion(s, L.sections.length) >= 1;
const centreOf = (/** @type {any} */ ch) => (ch.spawn ?? ch.c).slice();
const clearR = (/** @type {any} */ ch) => ch.spawnR ?? Math.min(ch.rx, ch.rz) * 0.5;

/**
 * A Gassy cavern's pockets, one per chosen chamber in the Deep and the Abyss.
 * @param {any} L a cavern plan @returns {MineSpot[]}
 */
export function mineGasPockets(L) {
  if (L?.gen !== 'cavern' || mineTraitKOf(L.mineId, L.reset).hazard !== 'gas') return [];
  /** @type {MineSpot[]} */
  const all = [], out = [];
  L.sections.forEach((/** @type {any} */ sec, /** @type {number} */ s) => { if (deepTier(L, s)) sec.chambers.forEach((/** @type {any} */ ch, /** @type {number} */ c) => { if (!(L.den && L.den.s === s && L.den.c === c)) all.push({ s, c, at: centreOf(ch), r: Math.min(MINE_GAS.rMax, Math.max(MINE_GAS.rMin, clearR(ch) + MINE_GAS.rAdd)) }); }); });
  for (const p of all) if (roll(L.mineId, L.reset, 1, p.s, p.c) < MINE_GAS.share) out.push(p);
  return out.length || !all.length ? out : [all[Math.floor(roll(L.mineId, L.reset, 2) * all.length) % all.length]];
}

/** @typedef {MineSpot & { phase: number }} MineVent */

/**
 * A Lava-veined cavern's vents, MINE_LAVA.perHall in each Deep and Abyss hall (not the den), each with its own phase.
 * @param {any} L a cavern plan @returns {MineVent[]}
 */
export function mineLavaVents(L) {
  if (L?.gen !== 'cavern' || mineTraitKOf(L.mineId, L.reset).hazard !== 'lava') return [];
  /** @type {MineVent[]} */
  const out = [];
  L.sections.forEach((/** @type {any} */ sec, /** @type {number} */ s) => {
    if (!deepTier(L, s)) return;
    sec.chambers.forEach((/** @type {any} */ ch, /** @type {number} */ c) => {
      if (ch.kind !== 'hall' || (L.den && L.den.s === s && L.den.c === c)) return;
      const a0 = roll(L.mineId, L.reset, 3, s, c) * Math.PI * 2;
      for (let k = 0; k < MINE_LAVA.perHall; k++) {
        const a = a0 + (k * Math.PI * 2) / MINE_LAVA.perHall, m = centreOf(ch), d = clearR(ch) * MINE_LAVA.out;
        out.push({ s, c, at: [m[0] + mCos(a) * d, m[1], m[2] + mSin(a) * d], r: MINE_LAVA.r, phase: Math.floor(roll(L.mineId, L.reset, 4, s, c, k) * MINE_LAVA.periodMs) });
      }
    });
  });
  return out;
}

/**
 * Where a vent is in its surge at `nowMs`: calm, its tell (glowing) or live (it burns).
 * @param {{ phase: number }} v @param {number} nowMs @returns {'calm'|'tell'|'live'}
 */
export function lavaStage(v, nowMs) {
  const t = (((nowMs + v.phase) % MINE_LAVA.periodMs) + MINE_LAVA.periodMs) % MINE_LAVA.periodMs;
  return t < MINE_LAVA.tellMs ? 'tell' : t < MINE_LAVA.tellMs + MINE_LAVA.liveMs ? 'live' : 'calm';
}

/**
 * The piles a cavern lays: an Abandoned dig's dead miners (in Upper and Deep side pockets and grottos, then halls) and
 * an Orc-held cavern's camp chest (in the first Deep hall). `rolls` is how many loot rolls a pile holds.
 * @param {any} L a cavern plan @returns {Array<MineSpot & { i: number, kind: 'miner'|'camp', rolls: number }>}
 */
export function mineTraitPiles(L) {
  if (L?.gen !== 'cavern') return [];
  const k = mineTraitKOf(L.mineId, L.reset), out = /** @type {Array<MineSpot & { i: number, kind: 'miner'|'camp', rolls: number }>} */ ([]);
  if (k.piles > 0) {
    /** @type {MineSpot[]} */
    const spots = [];
    L.sections.forEach((/** @type {any} */ sec, /** @type {number} */ s) => { if (tierOfRegion(s, L.sections.length) <= 1) sec.chambers.forEach((/** @type {any} */ ch, /** @type {number} */ c) => spots.push({ s, c, at: centreOf(ch), r: 0 })); });
    spots.sort((a, b) => (L.sections[b.s].chambers[b.c].kind === 'hall' ? 0 : 1) - (L.sections[a.s].chambers[a.c].kind === 'hall' ? 0 : 1) || roll(L.mineId, L.reset, 5, a.s, a.c) - roll(L.mineId, L.reset, 5, b.s, b.c));
    for (const p of spots.slice(0, k.piles)) out.push({ ...p, i: out.length, kind: 'miner', rolls: 1 });
  }
  if (k.camp) {
    const s = L.sections.findIndex((/** @type {any} */ _, /** @type {number} */ i) => tierOfRegion(i, L.sections.length) === 1);
    const c = s >= 0 ? L.sections[s].chambers.findIndex((/** @type {any} */ ch) => ch.kind === 'hall') : -1;
    if (c >= 0) out.push({ s, c, at: centreOf(L.sections[s].chambers[c]), r: 0, i: out.length, kind: 'camp', rolls: 2 });
  }
  return out;
}

// BUNNYFALL (2026-12-12, frozen and flooded)
/** A Frozen cavern's cold: below the Upper workings, a player farther than `warmR` from a lit lamp's chamber loses
 *  `hurt` of their health every `everyMs`; `waitMs` of grace after entering the cold before the first bite. */
export const MINE_COLD = Object.freeze({ warmR: 12, warmY: 6, hurt: 0.04, everyMs: 10000, waitMs: 15000 });
/** A Flooded cavern's water: the share of Deep and Abyss chambers it fills, how deep (over the plan's floor: `wade` is
 *  swimming depth, `sump` over the head), and how much wider than the chamber's widest radius its surface runs. */
export const MINE_FLOOD = Object.freeze({ share: 0.5, wade: 1.5, sump: 2.4, pad: 1 });

/** @typedef {{ s: number, c: number, x: number, z: number, half: number, floor: number, depth: number, sump: boolean }} MineFlood */

/**
 * A Flooded cavern's water, one square per chosen Deep or Abyss chamber (not the den, not the chamber a situation
 * stands in, and not one whose square would reach over another chamber); the lowest flooded chamber is the sump.
 * @param {any} L a cavern plan @param {{ s: number, c: number }|null} [keep] a chamber to keep dry
 * @returns {MineFlood[]}
 */
export function mineFloods(L, keep = null) {
  if (L?.gen !== 'cavern' || mineTraitKOf(L.mineId, L.reset).hazard !== 'flood') return [];
  /** @type {Array<{ s: number, c: number, ch: any }>} */
  const every = [];
  L.sections.forEach((/** @type {any} */ sec, /** @type {number} */ s) => sec.chambers.forEach((/** @type {any} */ ch, /** @type {number} */ c) => every.push({ s, c, ch })));
  /** @type {MineFlood[]} */
  const out = [];
  for (const { s, c, ch } of every) {
    if (!deepTier(L, s) || (L.den && L.den.s === s && L.den.c === c) || (keep && keep.s === s && keep.c === c)) continue;
    const m = ch.c, half = Math.max(ch.rx, ch.rz) + MINE_FLOOD.pad;
    const clear = every.every((o) => (o.s === s && o.c === c) || Math.max(Math.abs(o.ch.c[0] - m[0]), Math.abs(o.ch.c[2] - m[2])) > half + Math.max(o.ch.rx, o.ch.rz));
    if (!clear || roll(L.mineId, L.reset, 5, s, c) >= MINE_FLOOD.share) continue;
    out.push({ s, c, x: m[0], z: m[2], half, floor: m[1], depth: MINE_FLOOD.wade, sump: false });
  }
  if (out.length) {
    const low = out.reduce((a, f) => (f.floor < a.floor ? f : a));
    low.depth = MINE_FLOOD.sump; low.sump = true;
  }
  return out;
}

/** The water's surface over (x, z), or null: the highest flood square that covers it. */
export function floodSurfaceAt(/** @type {MineFlood[]} */ floods, /** @type {number} */ x, /** @type {number} */ z) {
  let y = null;
  for (const f of floods) if (Math.abs(x - f.x) <= f.half && Math.abs(z - f.z) <= f.half && (y === null || f.floor + f.depth > y)) y = f.floor + f.depth;
  return y;
}
