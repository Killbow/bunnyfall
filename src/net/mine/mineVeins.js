// @ts-check
import { gateHash } from '../gateLaw.js';
import { minedMaterial } from '../professionLaw.js';
import { mHyp, mSin, mCos, mAtan2 } from './mineMath.js';
import { mineLayout, mineOresAt, mineIsRich, MINE_RICH_ORES } from './mineLayout.js';

export const MINE_RESET_MAX = 99999;
export const MINE_VEINS_PER_DAY = 150;
export const MINE_VEINS_PER_CHAMBER = Object.freeze([3, 5]);
export const MINE_VEINS_MAX = 99;
export const VEIN_HOLE_M = 2;
// BUNNYFALL (2026-12-09): a vein stands beside its wall slot, not on it. A wall slot is also where a plank shores the
// wall (src/systems/mine/mineHost.js), and a vein's gather look (12 degrees, src/professions/gatherHost.js) on the same
// spot took the looks aimed at the plank point. The vein moves along the rim into the narrower gap beside its slot (a
// wide gap is where a tunnel opens), half the way to the next slot and at most VEIN_SIDE_M, one vein a gap.
export const VEIN_SIDE_M = 1.5;

const VEIN_SALT = 0x7e1;

// Slots run in one order over the mine (section, chamber, vein), so (mine, reset) gives the same veins everywhere.
export const cveinKey = (/** @type {{ mine: number, reset: number, slot: number }} */ { mine, reset, slot }) => `cvein:${mine}:${reset}:${slot}`;

/** @typedef {{ slot: number, chamber: string, at: number[], n: number[], tier: number, material: string }} MineVein */

const cm = (/** @type {number} */ v) => Math.round(v * 100) / 100;
const TAU = 2 * Math.PI;
const MOUTH_M = 0.5;

/** Horizontal distance from (px, pz) to the segment a-b. */
function segGap(/** @type {number} */ px, /** @type {number} */ pz, /** @type {number[]} */ a, /** @type {number[]} */ b) {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz;
  const t = l > 0 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[2]) * dz) / l)) : 0;
  return mHyp(px - a[0] - t * dx, pz - a[2] - t * dz);
}
/** Whether a rim point lies in the mouth of one of `tunnels` (within its radius and MOUTH_M of its line). */
const inMouth = (/** @type {number[]} */ p, /** @type {Array<{ pts: number[][], r: number }>} */ tunnels) =>
  tunnels.some((t) => t.pts.some((q, i) => i > 0 && segGap(p[0], p[2], t.pts[i - 1], q) < t.r + MOUTH_M));

/**
 * Where a vein on `wall` stands: moved along the chamber's rim into a gap beside the slot, or on the slot when neither
 * gap is free or a move would bring it within VEIN_HOLE_M of a hole or into a tunnel's mouth. `used` keeps the gaps
 * taken in this chamber.
 * @param {{ c: number[], rx: number, rz: number, walls: Array<{ at: number[], n: number[] }>, holes: Array<{ at: number[] }> }} chamber
 * @param {{ at: number[], n: number[] }} wall
 * @param {Set<number>} used a gap is named by the slot it starts from, going round by rising angle
 * @param {Array<{ pts: number[][], r: number }>} tunnels the tunnels that open into this chamber
 */
function beside(chamber, wall, used, tunnels) {
  const [cx, , cz] = chamber.c, { rx, rz } = chamber;
  const angOf = (/** @type {number[]} */ p) => mAtan2((p[2] - cz) / rz, (p[0] - cx) / rx);
  const t = angOf(wall.at), me = chamber.walls.indexOf(/** @type {any} */ (wall));
  // the next slot each way round: [radians to it, the gap's name]
  let up = [TAU, me], down = [TAU, me];
  chamber.walls.forEach((w, i) => {
    if (i === me) return;
    const d = (angOf(w.at) - t + 2 * TAU) % TAU;
    if (d > 0 && d < up[0]) up = [d, me];
    if (TAU - d > 0 && TAU - d < down[0]) down = [TAU - d, i];
  });
  // the rim's length per radian at the slot; the step is short, so this is near enough
  const speed = mHyp(rx * mSin(t), rz * mCos(t)) || 1;
  const sides = /** @type {Array<[number, number, number]>} */ ([[up[0], up[1], 1], [down[0], down[1], -1]]).sort((x, y) => x[0] - y[0]);
  for (const [gap, name, way] of sides) {
    if (used.has(name)) continue;
    const a = t + way * Math.min(gap / 2, VEIN_SIDE_M / speed), ox = mCos(a) / rx, oz = mSin(a) / rz, len = mHyp(ox, oz);
    const at = [cm(cx + rx * mCos(a)), wall.at[1], cm(cz + rz * mSin(a))];
    if (!chamber.holes.every((h) => mHyp(h.at[0] - at[0], h.at[2] - at[2]) >= VEIN_HOLE_M)) continue;
    if (inMouth(at, tunnels) && !inMouth(wall.at, tunnels)) continue;
    used.add(name);
    return { at, n: [cm(-ox / len), 0, cm(-oz / len)] };
  }
  return { at: wall.at.slice(), n: [wall.n[0], 0, wall.n[2]] };
}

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
      const used = new Set(), tunnels = (layout.tunnels ?? []).filter((t) => t.from === chamber.id || t.to === chamber.id);
      const free = chamber.walls.filter((w) => chamber.holes.every((h) => mHyp(h.at[0] - w.at[0], h.at[2] - w.at[2]) >= VEIN_HOLE_M));
      for (let v = 0; v < want && free.length && out.length < MINE_VEINS_MAX; v++) {
        const wall = free.splice(Math.floor(roll() * free.length), 1)[0];
        const material = ores[Math.floor(roll() * ores.length)];
        out.push({ slot: out.length, chamber: chamber.id, ...beside(chamber, wall, used, tunnels), tier: minedMaterial(material)?.tier ?? 1, material });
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
