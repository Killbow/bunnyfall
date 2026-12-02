// @ts-check
// How far a piece being placed may slide along the floor direction `dir` before its side meets a wall: the numpad
// nudge and the gizmo's drags both stop there (decorTool.js, decorGizmo.js). A floor piece is measured from 0.3 m
// above where it stands; a wall piece from just in front of the wall it hangs on, at its own height, so a tapestry
// stops at the corner instead of passing into the next room.
import { DECOR_WALL_CLIP } from './decorPlacer.js';

/** How far in front of its wall a wall piece's ray starts, so the wall it hangs on is not the hit. */
const OFF_WALL = 0.1;

/**
 * @param {{ piece: { pos: number[] } | null, entry: { mount?: boolean } | null, placer: any, origin: number[],
 *   collider: any, dir: number[], from?: number[] | null, skip?: string[] | null }} o
 *   `from` is the nudge the drag began at: the piece is measured from where it stood then.
 * @returns {number} metres free, Infinity when nothing stops it
 */
export function decorRoomAhead({ piece, entry, placer, origin, collider, dir, from = null, skip = null }) {
  if (!piece || !collider?.raycastHit || !placer) return Infinity;
  const now = placer.state().nudge, back = from ? [now[0] - from[0], now[1] - from[1]] : [0, 0];
  let at;
  if (entry?.mount) {
    const f = placer.mountFrame?.();
    if (!f) return Infinity;
    const along = back[0] * f.right[0] + back[1] * f.right[2];
    at = [0, 1, 2].map((i) => origin[i] + piece.pos[i] - f.right[i] * along + f.n[i] * OFF_WALL);
  } else at = [origin[0] + piece.pos[0] - back[0], origin[1] + piece.pos[1] + 0.3, origin[2] + piece.pos[2] - back[1]];
  try {
    const hit = collider.raycastHit(at, [dir[0], 0, dir[1]], 8, skip ? { skip } : null);
    if (hit && Number.isFinite(hit.dist)) return Math.max(0, hit.dist - placer.reachToward(dir) + DECOR_WALL_CLIP);
  } catch { /* a collider without a tree answers nothing: the slide is free */ }
  return Infinity;
}
