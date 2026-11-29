import { FARM_BED_SPACING, FARM_WORK_REACH } from '../farmGardenLaw.js';

const SLACK = .1;
export const blockReach = (area) => FARM_WORK_REACH + (area >= 9 ? FARM_BED_SPACING : 0);

/**
 * @param {number[][]} beds
 * @param {number} selected
 * @param {number} area
 * @param {number[]} feet
 * @param {(index: number) => boolean} [visible]
 * @returns {number[]}
 */
export function farmToolBeds(beds, selected, area, feet, visible = () => true) {
  const at = beds[selected], ids = [selected];
  if (!at || area <= 1) return ids;
  const block = area >= 9, reach = blockReach(area), step = FARM_BED_SPACING + SLACK;
  const near = [];
  for (let i = 0; i < beds.length; i++) {
    const p = beds[i];
    if (i === selected || !p) continue;
    const dx = Math.abs(p[0] - at[0]), dz = Math.abs(p[2] - at[2]);
    if (block ? dx > step || dz > step : Math.hypot(dx, dz) > step) continue;
    if (Math.hypot(p[0] - feet[0], p[2] - feet[2]) > reach) continue;
    near.push({ i, d: Math.hypot(dx, dz) });
  }
  near.sort((a, b) => a.d - b.d || a.i - b.i);
  for (const { i } of near) { if (ids.length >= area) break; if (visible(i)) ids.push(i); }
  return ids;
}
