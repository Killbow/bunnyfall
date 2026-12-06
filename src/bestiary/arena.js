// @ts-check
// A hidden boss's place: its site (a spot in one dungeon block, or a spot in the wilds), the arena about it, its
// health phases and the arena's hazards. Pure, shared by the client and the relay.
// Card: tools/codex/cards/bestiary-hidden-bosses.md.
//
// Coordinates: a dungeon site's `at` is in metres from its block's origin (the same spot in every layout of the
// dungeon); a wild site's `at` is [x, z] in the map's native units (40 to the metre, the frame cell rooms' poses use).

export const NATIVE_PER_M = 40;
export const WORLD_NATIVE_X = 1000 * 32768;
export const WORLD_NATIVE_Z = 500 * 32768;
export const ARENA_R_MIN = 4;
export const ARENA_R_MAX = 60;
export const ARENA_FLOOR_M = 4;   // a dungeon arena is one floor: a fighter above or below by more is outside
export const HAZARD_KINDS = Object.freeze(['water', 'rocks', 'dark']);
export const HAZARDS_MAX = 4;
export const PHASES_MAX = 4;
const BLOCK_RE = /^[A-Z0-9]{1,8}\.RDB$/;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** Whether a site is well formed. @param {any} s */
export function siteOk(s) {
  if (!isObj(s) || Object.keys(s).length !== 1) return false;
  if (s.dungeon) {
    const d = s.dungeon;
    return isObj(d) && Number.isInteger(d.mapId) && d.mapId > 0 && d.mapId <= 0xffffffff
      && (typeof d.block === 'string' ? BLOCK_RE.test(d.block) : Number.isInteger(d.block) && d.block >= 0 && d.block <= 999)
      && Array.isArray(d.at) && d.at.length === 3 && d.at.every((v) => num(v, -4096, 4096));
  }
  const w = s.wild;
  return isObj(w) && Array.isArray(w.at) && w.at.length === 2 && num(w.at[0], 0, WORLD_NATIVE_X) && num(w.at[1], 0, WORLD_NATIVE_Z)
    && num(w.r, 1, 200)
    // the plaque's native spot (bestiary/plaque.js), within 80 m of the site; missing, it stands at the arena's north edge
    && (w.plaque === undefined || (Array.isArray(w.plaque) && w.plaque.length === 2 && w.plaque.every((v) => Number.isFinite(v))
      && Math.hypot(w.plaque[0] - w.at[0], w.plaque[1] - w.at[1]) <= 80 * 40));
}

/** Whether an arena is well formed. @param {any} a */
export function arenaOk(a) {
  if (!isObj(a) || !num(a.r, ARENA_R_MIN, ARENA_R_MAX)) return false;
  const hz = a.hazards ?? [];
  return Array.isArray(hz) && hz.length <= HAZARDS_MAX && hz.every((h) => isObj(h) && HAZARD_KINDS.includes(h.kind)
    && num(h.every, 2, 120) && (h.share === undefined || num(h.share, 0, 0.5)) && (h.r === undefined || num(h.r, 1, 10))
    && (h.last === undefined || num(h.last, 0.5, 30)));
}

/**
 * Where a player stands, in the site's own frame: for a dungeon, the map id and metres from the site's block origin;
 * for the wilds, [x, z] in native units.
 * @typedef {{ mapId?: number|null, at: number[] }} SitePos
 */

/** Metres from a site's spot, or Infinity when the position is not in its dungeon. @param {any} site @param {SitePos|null} pos */
export function siteDistance(site, pos) {
  if (!pos || !Array.isArray(pos.at)) return Infinity;
  if (site?.dungeon) {
    const d = site.dungeon;
    if (pos.mapId !== d.mapId || pos.at.length < 3 || Math.abs(pos.at[1] - d.at[1]) > ARENA_FLOOR_M) return Infinity;
    return Math.hypot(pos.at[0] - d.at[0], pos.at[2] - d.at[2]);
  }
  const w = site?.wild;
  if (!w || pos.at.length < 2) return Infinity;
  return Math.hypot(pos.at[0] - w.at[0], pos.at[1] - w.at[1]) / NATIVE_PER_M;
}

/** Whether a position is inside the arena. @param {any} site @param {{ r: number }} arena @param {SitePos|null} pos */
export const inArena = (site, arena, pos) => siteDistance(site, pos) <= arena.r;

/** Whether a position is at the site, where the waking is read: a wild site's own radius, else the arena's.
 *  @param {any} site @param {{ r: number }} arena @param {SitePos|null} pos */
export const atSite = (site, arena, pos) => siteDistance(site, pos) <= (site?.wild?.r ?? arena.r);

/**
 * The boss's phase at a health share: 0 before any, then n once its health is below the nth phase's `below`
 * (phases run from the highest `below` down).
 * @param {{ phases?: Array<{ below: number }> }} boss @param {number} share
 */
export function phaseAt(boss, share) {
  let n = 0;
  for (const p of boss?.phases ?? []) if (share < p.below) n++; else break;
  return n;
}

/** The hazards whose beat falls in (t0, t1], seconds since the boss woke. @param {any} arena @param {number} t0 @param {number} t1 */
export function hazardsDue(arena, t0, t1) {
  if (!(t1 > t0)) return [];
  return (arena?.hazards ?? []).filter((h) => Math.floor(t1 / h.every) > Math.floor(Math.max(0, t0) / h.every));
}
