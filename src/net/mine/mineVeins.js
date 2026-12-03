// @ts-check
import { gateHash } from '../gateLaw.js';
import { minedMaterial } from '../professionLaw.js';
import { mHyp } from './mineMath.js';
import { mineLayout, mineOresAt, mineIsRich, MINE_RICH_ORES } from './mineLayout.js';

export const MINE_RESET_MAX = 99999;
export const MINE_VEINS_PER_DAY = 150;
export const MINE_VEINS_PER_CHAMBER = Object.freeze([3, 5]);
export const MINE_VEINS_MAX = 99;
export const VEIN_HOLE_M = 2;

const VEIN_SALT = 0x7e1;

// Slots run in one order over the mine (section, chamber, vein), so (mine, reset) gives the same veins everywhere.
export const cveinKey = (/** @type {{ mine: number, reset: number, slot: number }} */ { mine, reset, slot }) => `cvein:${mine}:${reset}:${slot}`;

/** @typedef {{ slot: number, chamber: string, at: number[], n: number[], tier: number, material: string }} MineVein */

/**
 * @param {import('./mineLayout.js').MineLayout} layout
 * @returns {MineVein[]}
 */
export function mineVeins(layout) {
  const { mineId, reset } = layout;
  const rich = mineIsRich(mineId, reset);
  const last = layout.sections.length - 1;
  /** @type {MineVein[]} */
  const out = [];
  for (let s = 0; s < layout.sections.length && out.length < MINE_VEINS_MAX; s++) {
    const section = layout.sections[s];
    const ores = rich && s === last ? [...mineOresAt(section.i), ...MINE_RICH_ORES] : mineOresAt(section.i);
    for (let c = 0; c < section.chambers.length && out.length < MINE_VEINS_MAX; c++) {
      const chamber = section.chambers[c];
      let k = 0;
      const roll = () => gateHash(mineId, reset, VEIN_SALT, section.i, c, k++) / 4294967296;
      const [lo, hi] = MINE_VEINS_PER_CHAMBER;
      const want = lo + Math.floor(roll() * (hi - lo + 1));
      const free = chamber.walls.filter((w) => chamber.holes.every((h) => mHyp(h.at[0] - w.at[0], h.at[2] - w.at[2]) >= VEIN_HOLE_M));
      for (let v = 0; v < want && free.length && out.length < MINE_VEINS_MAX; v++) {
        const wall = free.splice(Math.floor(roll() * free.length), 1)[0];
        const material = ores[Math.floor(roll() * ores.length)];
        out.push({ slot: out.length, chamber: chamber.id, at: wall.at.slice(), n: [wall.n[0], 0, wall.n[2]], tier: minedMaterial(material)?.tier ?? 1, material });
      }
    }
  }
  return out;
}

/**
 * @param {number} mineId
 * @param {number} reset
 * @param {number} slot
 * @returns {MineVein|null}
 */
export const mineVeinOf = (mineId, reset, slot) => mineVeins(mineLayout(mineId, reset))[slot] ?? null;
