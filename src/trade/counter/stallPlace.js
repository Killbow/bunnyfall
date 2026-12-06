// @ts-check
// BUNNYFALL: the market stall's placement ghost (Merchant's Counter, Phase C). Once a stall is rented at a Wagon Yard
// (counterStall.js) the ghost stands on the ground a few paces in front of the player, green where the stall may stand
// and red where it may not, with the reason on screen; Enter sets it down (paying then), R turns it, Esc puts it away
// until the yard is asked again. It closes by itself when the hold's ten minutes run out.
//
// The ground check is the client's half of the rules (net/counterStallLaw.js stallGroundRefusal): inside the town's
// location rect (streamingWorld.js locationWorldRect / isInLocationRect, Daggerfall's IsPlayerInLocationRect), not in a
// building's footprint (the built pixel's building boxes, DFU's static building bounds), at least 4 m from any door (the
// town's door list, as pixelBuild.js reads it), not on a water tile; and, from the stalls near, 8 m from any other. The
// service checks the reach and the spacing again.
import { isTextEntryTarget } from '../../ui/input.js';
import { claimCursorKey } from '../../player/pointerLock.js';
import { stallGroundRefusal, stallTooNear, stallFeeOf } from '../../net/counterStallLaw.js';
import { locationWorldRect, isInLocationRect, worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { isOutdoorWaterTile, playerTileMapIndex } from '../../world/terrainSurface.js';
import { onShallowWaterTile } from '../../player/exteriorSurface.js';
import { counterRefusalText, stallGhostLine, stallAwayLine } from './counterWords.js';

/** How far in front of the player the ghost stands, m: well inside the service's 6 m reach. */
export const STALL_GHOST_AHEAD_M = 3;
/** Half the stall's width on the ground, m: the footprint tested against buildings. */
export const STALL_FOOT_R = 1.3;

/**
 * The ground under a stall at the scene point `pos`, for stallGroundRefusal, and the town it stands in.
 * @param {{
 *   pos: number[], state: { worldCoords: (p: number[]) => { x: number, z: number }, pixelTranslation: (px: number, py: number) => ArrayLike<number> },
 *   built: Map<string, any>, locationAt: (key: string) => any, doors: () => any[], tileAt: (pos: number[]) => (number | null),
 * }} w
 * @returns {{ inTown: boolean, inBuilding: boolean, doorM: number, water: boolean, map: number | null }}
 */
export function stallGroundAt({ pos, state, built, locationAt, doors, tileAt }) {
  const wc = state.worldCoords(pos);
  const { x: px, y: py } = worldCoordToMapPixel(wc.x, wc.z);
  const key = `${px},${py}`;
  const loc = locationAt(key) ?? null;
  const rect = loc?.exterior ? locationWorldRect(loc, px, py) : null;
  const t = state.pixelTranslation(px, py);
  const p = built.get(key) ?? null;
  // The building boxes are the pixel's (pixel-local); the stall's footprint is a disc about its middle.
  let inBuilding = false;
  for (const b of p?.buildings ?? []) {
    const lx = pos[0] - t[0], lz = pos[2] - t[2], { min, max } = b.aabb;
    const dx = Math.max(min[0] - lx, 0, lx - max[0]), dz = Math.max(min[2] - lz, 0, lz - max[2]);
    if (dx * dx + dz * dz < STALL_FOOT_R * STALL_FOOT_R) { inBuilding = true; break; }
  }
  let doorM = Infinity;
  for (const d of doors() ?? []) {
    if (d.pixelKey !== key || !d.door?.matrix) continue;
    const m = d.door.matrix, c = d.door.centre ?? { x: 0, y: 0, z: 0 };
    const x = m[0] * c.x + m[4] * c.y + m[8] * c.z + m[12] + t[0], z = m[2] * c.x + m[6] * c.y + m[10] * c.z + m[14] + t[2];
    doorM = Math.min(doorM, Math.hypot(pos[0] - x, pos[2] - z));
  }
  const tile = tileAt(pos);
  const water = tile != null && (isOutdoorWaterTile(tile) || onShallowWaterTile(playerTileMapIndex(tile)));
  const map = loc?.mapTableData?.mapId;
  return { inTown: !!rect && isInLocationRect(wc.x, wc.z, rect), inBuilding, doorM, water, map: Number.isFinite(map) ? map >>> 0 : null };
}

/**
 * Why the stall may not stand at `spot`, in the order the player meets them: the town it was rented in, the ground, the
 * other stalls; null where it may.
 * @param {{ ground: { inTown: boolean, inBuilding: boolean, doorM: number, water: boolean, map: number | null } | null, map: number,
 *   spot: { px: number, py: number, at: number[] } | null, others: Array<{ px: number, py: number, at: number[] }> }} g
 * @returns {null | string}
 */
export function stallGhostRefusal({ ground, map, spot, others }) {
  if (!ground || !spot || ground.map !== map) return 'stall-town';
  return stallGroundRefusal(ground) ?? (stallTooNear(spot, others) ? 'stall-too-near' : null);
}

/**
 * @param {{
 *   stall: { held: () => ({ map: number, band: string } | null), near: () => Array<{ px: number, py: number, at: number[] }>, place: (spot: any) => Promise<any> },
 *   feet: () => (number[] | null), facing: () => number, ground: (pos: number[]) => any, spotOf: (pos: number[], yaw: number) => any,
 *   groundY?: ((x: number, z: number) => number | null) | null, say: (line: string) => void, hint?: ((line: string) => void) | null,
 *   doc?: { addEventListener: Function, removeEventListener: Function } | null, blocked?: () => boolean, outside?: () => boolean,
 * }} deps
 * `facing()` is the player's yaw (forward = [sin, 0, cos]); `spotOf(pos, yaw)` the camp-frame spot of a scene point.
 */
export function createStallPlace(deps) {
  let open = false, turned = 0, busy = false, lastWhy = /** @type {string | null | undefined} */ (undefined);
  /** @type {{ pos: number[], yaw: number, refusal: string | null, spot: any }} */
  let ghost = { pos: [0, 0, 0], yaw: 0, refusal: 'stall-town', spot: null };

  function frame() {
    if (!open) return null;
    const h = deps.stall.held();
    if (!h) { close(); return null; }
    const f = deps.feet();
    if (!f) return ghost;
    const yaw = deps.facing();
    const x = f[0] + Math.sin(yaw) * STALL_GHOST_AHEAD_M, z = f[2] + Math.cos(yaw) * STALL_GHOST_AHEAD_M;
    const y = deps.groundY?.(x, z);
    const pos = [x, Number.isFinite(y) ? /** @type {number} */ (y) : f[1], z];
    // The counter's back faces the player, who stands behind it as its keeper.
    const sy = yaw + Math.PI + turned;
    const spot = deps.spotOf(pos, sy);
    const refusal = stallGhostRefusal({ ground: deps.ground(pos), map: h.map, spot, others: deps.stall.near() });
    ghost = { pos, yaw: sy, refusal, spot };
    if (refusal !== lastWhy) { lastWhy = refusal; if (refusal) deps.hint?.(counterRefusalText(refusal)); }
    return ghost;
  }

  /** Sets the stall down where the ghost stands, if it may. */
  async function confirm() {
    if (!open || busy) return { ok: false };
    const g = frame();
    if (!g || g.refusal) { const text = counterRefusalText(g?.refusal ?? 'stall-town'); deps.say(text); return { ok: false, error: g?.refusal ?? 'stall-town', text }; }
    busy = true;
    try {
      const r = await deps.stall.place(g.spot);
      if (r?.ok) close();
      return r;
    } finally { busy = false; }
  }

  let releaseClaim = () => {};
  /** @param {any} e */
  function acceptsKey(e) {
    return open && e && !deps.blocked?.() && deps.outside?.() !== false
      && !isTextEntryTarget(e.target) && e.target?.tagName !== 'SELECT';
  }
  /** @param {any} e */
  function onKey(e) {
    if (!acceptsKey(e) || e.repeat) return;
    if (e.code === 'Enter' || e.code === 'NumpadEnter') void confirm();
    else if (e.code === 'KeyR') turned += Math.PI / 2;
    else if (e.code === 'Escape') { close(); deps.say(stallAwayLine()); }
    else return;
    e.preventDefault?.(); e.stopPropagation?.();
  }

  function openGhost() {
    const h = deps.stall.held();
    if (!h) return false;
    if (!open && deps.doc) {
      releaseClaim = claimCursorKey((e) => acceptsKey(e) && (e.code === 'Enter' || e.code === 'NumpadEnter'), { beforeChat: true });
      deps.doc.addEventListener('keydown', onKey, true);
    }
    open = true; lastWhy = undefined;
    deps.say(stallGhostLine(stallFeeOf(h.band) ?? 0));
    frame();
    return true;
  }
  function close() {
    releaseClaim();
    if (open) deps.doc?.removeEventListener('keydown', onKey, true);
    open = false;
  }

  return {
    open: openGhost, close, frame, confirm,
    isOpen: () => open,
    turn: () => { turned += Math.PI / 2; },
    /** Where the ghost stands and whether it may: null while closed. */
    ghost: () => (open ? { pos: ghost.pos, yaw: ghost.yaw, ok: !ghost.refusal, refusal: ghost.refusal, spot: ghost.spot } : null),
    dispose: close,
  };
}
