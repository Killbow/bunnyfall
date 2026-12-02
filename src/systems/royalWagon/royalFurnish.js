// @ts-check
// ROYAL CARAVAN (2026-12-02, phase C): where furniture may stand in the Royal Caravan's room. Only in zone A at the
// front or zone B at the rear (royalRoomModel.js ROYAL_FURNISH), so the door's lane, the walkway and the Star Reader
// stay clear. Judged in the room's own unturned frame; royalWagonHost.js placeOk turns the decorator's piece into it.
// It only refuses a placement: nothing standing is moved or removed.
import { ROYAL_FURNISH } from '../../world/royalRoomModel.js';
import { t } from '../../ui/textManager.js';

/** @param {{ x0: number, x1: number, z0: number, z1: number }} q @param {number} x @param {number} z */
const inside = (q, x, z) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1;

/**
 * Why a piece may not stand here, or null. `at` is `[x, y, z]` and `foot` its floor corners as `[dx, dz]` offsets,
 * both in the room's frame; with no corners the piece is judged by its point. Every point must lie in A, or every one
 * in B.
 * @param {number[]} at @param {number[][]} foot @returns {string | null}
 */
export function royalPlaceWhyNot(at, foot) {
  const pts = [[at[0], at[2]], ...foot.map(([dx, dz]) => [at[0] + dx, at[2] + dz])];
  for (const zone of [ROYAL_FURNISH.A, ROYAL_FURNISH.B]) {
    if (pts.every(([x, z]) => inside(zone, x, z))) return null;
  }
  return t('royal.furnish.clear', 'Furniture goes at the front or the rear of the Royal Caravan, clear of the Star Reader and the door.');
}
