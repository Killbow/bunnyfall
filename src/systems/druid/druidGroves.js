// @ts-check
// Druid groves: where they stand and what each one holds. Pure: every choice is a function of the world cell, so
// every player sees the same grove at the same place. The host (druidGroveHost.js) drops a site whose ground is a
// town, water or a steep slope. Numbers: druidIds.js GROVE.
import { GROVE } from './druidIds.js';

export const NATIVE_PER_METRE = 40;
export const PIXEL_NATIVE = 32768;
const CELL_NATIVE = GROVE.cellPixels * PIXEL_NATIVE;
const SALT = 0x67726f76;

/** A small seeded generator (mulberry32) over the given integers, as world/critters/critterLaw.js rollsOf. @param {...number} parts */
export function groveRolls(...parts) {
  let h = 0x9e3779b9;
  for (const p of parts) { h = Math.imul(h ^ (p | 0), 0x85ebca6b); h = (h ^ (h >>> 13)) >>> 0; }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @typedef {{ cell: string, cx: number, cz: number, x: number, z: number, seed: number }} GroveSite */

/** The grove of one world cell, or null. @param {number} cx @param {number} cz @returns {GroveSite | null} */
export function groveOfCell(cx, cz) {
  const r = groveRolls(cx, cz, SALT);
  if (r() >= GROVE.chance) return null;
  const x = (cx + 0.2 + 0.6 * r()) * CELL_NATIVE, z = (cz + 0.2 + 0.6 * r()) * CELL_NATIVE;
  return { cell: `${cx},${cz}`, cx, cz, x, z, seed: (r() * 4294967296) >>> 0 };
}

/** Every grove within `metres` of a world point (native units). @param {{ x: number, z: number }} here @param {number} metres */
export function grovesNear(here, metres) {
  const reach = metres * NATIVE_PER_METRE;
  const cx0 = Math.floor((here.x - reach) / CELL_NATIVE), cx1 = Math.floor((here.x + reach) / CELL_NATIVE);
  const cz0 = Math.floor((here.z - reach) / CELL_NATIVE), cz1 = Math.floor((here.z + reach) / CELL_NATIVE);
  /** @type {GroveSite[]} */
  const out = [];
  for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
    const g = groveOfCell(cx, cz);
    if (g && Math.hypot(g.x - here.x, g.z - here.z) <= reach) out.push(g);
  }
  return out;
}

/** @typedef {{ part: 'stone' | 'tree' | 'stump' | 'keeper' | 'flower' | 'mushroom' | 'ring', art: number, dx: number, dz: number }} GrovePiece */

/**
 * What stands in a grove, in metres from its centre: a ring of old stones, four great trees outside it, a dead stump
 * in the middle with the Grove Keeper beside it, flowers and mushrooms among the stones, and a mushroom ring outside. `art` indexes the
 * matching ART list (druidIds.js). @param {GroveSite} site @returns {GrovePiece[]}
 */
export function groveLayout(site) {
  const r = groveRolls(site.seed, SALT);
  const turn = r() * Math.PI * 2;
  /** @type {GrovePiece[]} */
  const out = [{ part: 'stump', art: 0, dx: 0, dz: 0 }, { part: 'keeper', art: 0, dx: Math.sin(turn) * 1.6, dz: Math.cos(turn) * 1.6 }];
  for (let i = 0; i < GROVE.stones; i++) {
    const a = turn + (i / GROVE.stones) * Math.PI * 2;
    // Standing stones, the carved leaf stone every fourth place, and a fallen one between them.
    out.push({ part: 'stone', art: i % 2 === 0 ? 0 : i % 4 === 1 ? 1 : 2, dx: Math.sin(a) * GROVE.ringRadius, dz: Math.cos(a) * GROVE.ringRadius });
  }
  for (let i = 0; i < 4; i++) {
    const a = turn + (i + 0.5) * (Math.PI / 2), rr = GROVE.ringRadius + 4 + r() * 2;
    out.push({ part: 'tree', art: i % 4, dx: Math.sin(a) * rr, dz: Math.cos(a) * rr });
  }
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, rr = 2.2 + r() * (GROVE.ringRadius - 3);
    out.push({ part: 'flower', art: Math.floor(r() * 4), dx: Math.sin(a) * rr, dz: Math.cos(a) * rr });
  }
  for (let i = 0; i < 3; i++) {
    const a = r() * Math.PI * 2, rr = GROVE.ringRadius + 0.8 + r();
    out.push({ part: 'mushroom', art: 0, dx: Math.sin(a) * rr, dz: Math.cos(a) * rr });
  }
  const ra = turn + Math.PI * (0.75 + r() * 0.5), rr = GROVE.ringRadius + 3;
  out.push({ part: 'ring', art: 0, dx: Math.sin(ra) * rr, dz: Math.cos(ra) * rr });
  return out;
}

/** The points a site's ground is tested at: its centre and its ring. @param {GroveSite} site */
export function groveProbePoints(site) {
  const out = [[site.x, site.z]];
  const rr = (GROVE.ringRadius + 2) * NATIVE_PER_METRE;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; out.push([site.x + Math.sin(a) * rr, site.z + Math.cos(a) * rr]); }
  return out;
}
