// @ts-check
// Click-to-go in a town: a building picked on the town map is tracked (compass mark, a line on the street, a ring on
// the map) and can be walked to. The walk follows the town grid's streets (townWalk.js) at the player's own pace, with
// no time skip, and steers the movement axes only, so the view stays the player's. Any movement key takes the walk
// back; the tracking stays until the door is reached, another building is picked, or the player leaves the town.
//
// Scene coordinates throughout, except where noted: the town grid search takes native world coordinates.
import { makeBuildingKey } from '../talk/talkTopics.js';

/** The compass mark's colour, the line's bright stroke (townGoWorld.js TOWN_GO_LINE_STYLE). */
export const TOWN_GO_MARK_CSS = 'rgb(93,202,165)';
/** Within this of the door, or of the street spot nearest it (m, on the ground plane), the place counts as reached. */
export const TOWN_GO_ARRIVE_M = 2.5;
/** The route takes its last step to the door only when the street ends this close to it (m); a landmark's point,
 * inside its building, is never stepped to. */
export const TOWN_GO_DOOR_STEP_M = 2.4;
/** The walk aims this far along the route ahead of the feet (m). */
export const TOWN_GO_LOOK_M = 2.4;
/** Further than this from the route (m), it is worked out again. */
export const TOWN_GO_OFF_ROUTE_M = 4;
/** Less progress than this (m) over TOWN_GO_STUCK_S seconds counts as stuck... */
export const TOWN_GO_STUCK_M = 0.6;
export const TOWN_GO_STUCK_S = 2;
/** ...and after this many reroutes without progress the walk gives up. */
export const TOWN_GO_STUCK_TRIES = 3;
/** The line on the street is sampled on the ground about this often (m). */
export const TOWN_GO_LINE_STEP_M = 1.5;

/**
 * The movement axes that walk toward `to` from `from`, for a motor whose forward is (sin yaw, cos yaw) and whose
 * right is (cos yaw, -sin yaw).
 * @param {number} yaw @param {number[]} from [x, z] @param {number[]} to [x, z]
 * @returns {{ forward: number, strafe: number }}
 */
export function axesTowardPoint(yaw, from, to) {
  const dx = to[0] - from[0], dz = to[1] - from[1], l = Math.hypot(dx, dz);
  if (!(l > 1e-6)) return { forward: 0, strafe: 0 };
  const ux = dx / l, uz = dz / l, s = Math.sin(yaw), c = Math.cos(yaw);
  return { forward: s * ux + c * uz, strafe: c * ux - s * uz };
}

/**
 * Where to aim on a route: the feet are projected on the nearest segment at or after `seg`, and the aim is `look`
 * further along the route (clamped to its end).
 * @param {number[][]} pts [x, z] points @param {number[]} feet [x, z] @param {number} seg @param {number} look
 * @returns {{ aim: number[], seg: number, off: number }}
 */
export function routeAim(pts, feet, seg, look) {
  let best = seg, bestD = Infinity, bestU = 0;
  for (let i = Math.max(0, seg); i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const u = l2 > 0 ? Math.max(0, Math.min(1, ((feet[0] - a[0]) * dx + (feet[1] - a[1]) * dz) / l2)) : 0;
    const d = Math.hypot(feet[0] - (a[0] + dx * u), feet[1] - (a[1] + dz * u));
    if (d < bestD - 1e-9) { bestD = d; best = i; bestU = u; }
  }
  if (pts.length < 2) return { aim: pts[0] ?? feet, seg: 0, off: pts.length ? Math.hypot(feet[0] - pts[0][0], feet[1] - pts[0][1]) : 0 };
  let i = best, a = pts[i], b = pts[i + 1];
  let left = look + Math.hypot(b[0] - a[0], b[1] - a[1]) * bestU;
  for (;;) {
    a = pts[i]; b = pts[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= l || i >= pts.length - 2) {
      const u = l > 0 ? Math.min(1, left / l) : 1;
      return { aim: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], seg: best, off: bestD };
    }
    left -= l;
    i++;
  }
}

/**
 * Samples a route on the ground each `step`, for the line on the street.
 * @param {number[][]} pts [x, z] @param {(x: number, z: number) => number} ground @param {number} [step]
 * @returns {number[][]} [x, y, z]
 */
export function groundLine(pts, ground, step = TOWN_GO_LINE_STEP_M) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / step));
    for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * (k / n), z = a[1] + (b[1] - a[1]) * (k / n); out.push([x, ground(x, z), z]); }
  }
  const e = pts[pts.length - 1];
  if (e) out.push([e[0], ground(e[0], e[1]), e[1]]);
  return out;
}

/** Route length on the ground plane. @param {number[][]} pts */
export const routeLength = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };

/**
 * @param {{
 *   townWalk: { townWay: (from: {x:number,z:number}, to: {x:number,z:number}) => ({ pts: {x:number,z:number}[], inside: boolean, shut: boolean }|null) },
 *   state: { pixelTranslation: (px: number, py: number) => number[], worldCoords: (p: number[]) => {x:number,z:number}, localFromWorld: (x: number, z: number) => number[] },
 *   built: Map<string, any>,
 *   locationIndex: Map<string, any>,
 *   playerTravelPixel: () => {x:number,y:number},
 *   buildingDoors: any[],
 *   feet: () => ArrayLike<number>|null,
 *   mode: () => string,
 *   say: (text: string) => void,
 *   now?: () => number,
 * }} host
 */
export function createTownGo(host) {
  const now = host.now ?? (() => performance.now() / 1000);
  /** `end` is the street spot nearest the place, town-local, once a route has been worked out.
   * @type {{ pixelKey: string, buildingKey: number|null, name: string, local: number[], end?: number[] }|null} */
  let tracked = null;
  let version = 0;
  /** @type {null | { pts: number[][], seg: number, from: number[], at: number, tries: number, best: number }} */
  let walk = null;

  const townOf = (key) => {
    const b = host.built.get(key);
    const [px, py] = key.split(',').map(Number);
    return b?.locOrigin ? { b, lo: b.locOrigin, t: host.state.pixelTranslation(px, py) } : null;
  };
  const here = () => { const p = host.playerTravelPixel(); return `${p.x},${p.y}`; };
  const feetXZ = () => { const f = host.feet(); return f ? [f[0], f[2]] : null; };

  /** The tracked door in scene coordinates, or null when its town is not built. */
  function doorScene() {
    if (!tracked) return null;
    const town = townOf(tracked.pixelKey);
    if (!town) return null;
    return [tracked.local[0] + town.t[0] + town.lo[0], tracked.local[1] + town.t[2] + town.lo[2]];
  }

  /** A building's door, town-local (relative to the location origin, without the pixel translation). */
  function doorLocal(pixelKey, buildingKey, fallback) {
    const town = townOf(pixelKey);
    if (!town) return fallback;
    for (const e of host.buildingDoors) {
      if (e.pixelKey !== pixelKey || makeBuildingKey(e.blockX, e.blockY, e.recordIndex) !== buildingKey) continue;
      const m = e.door?.matrix, c = e.door?.centre ?? { x: 0, y: 0, z: 0 };
      if (!m) continue;
      return [m[0] * c.x + m[4] * c.y + m[8] * c.z + m[12] - town.lo[0], m[2] * c.x + m[6] * c.y + m[10] * c.z + m[14] - town.lo[2]];
    }
    return fallback;
  }

  /** @type {{ key: string, r: ({ pts: number[][], shut: boolean }|null) }} */
  let memo = { key: '', r: null };
  /**
   * The street route from the feet to the tracked door, scene [x, z] points; `shut` when a closed gate is in the way.
   * Kept while the feet stay in the same half metre, so the map, the line and the walk share one search.
   */
  function streetRoute(feet) {
    const key = `${version}|${Math.round(feet[0] * 2)},${Math.round(feet[1] * 2)}`;
    if (memo.key === key) return memo.r;
    memo = { key, r: searchRoute(feet) };
    return memo.r;
  }
  function searchRoute(feet) {
    const door = doorScene();
    if (!door) return null;
    const from = host.state.worldCoords([feet[0], 0, feet[1]]), to = host.state.worldCoords([door[0], 0, door[1]]);
    const way = host.townWalk.townWay(from, to);
    if (!way) return null;
    if (way.shut) return { pts: [], shut: true };
    const pts = [feet, ...way.pts.map((q) => host.state.localFromWorld(q.x, q.z))];
    const last = pts[pts.length - 1], town = townOf(tracked.pixelKey);
    if (way.inside && town && tracked) tracked.end = [last[0] - town.t[0] - town.lo[0], last[1] - town.t[2] - town.lo[2]];
    if (Math.hypot(door[0] - last[0], door[1] - last[1]) <= TOWN_GO_DOOR_STEP_M) pts.push(door);
    return { pts, shut: false };
  }

  function clear() {
    if (!tracked && !walk) return;
    tracked = null; walk = null; version++;
  }
  function stopWalk() { if (walk) { walk = null; version++; } }

  function startWalk() {
    const f = feetXZ();
    const r = f ? streetRoute(f) : null;
    if (!r || r.shut || r.pts.length < 2) {
      host.say(r?.shut ? 'The gates are shut. There is no way there from here.' : 'There is no way there from here.');
      return false;
    }
    walk = { pts: r.pts, seg: 0, from: f, at: now(), tries: 0, best: routeLength(r.pts) };
    version++;
    return true;
  }

  return {
    get version() { return version; },
    /** @returns {{ buildingKey: number|null, name: string, walking: boolean }|null} */
    tracked: () => (tracked ? { buildingKey: tracked.buildingKey, name: tracked.name, walking: !!walk } : null),
    /** @param {{ key: number|null, name: string }} place */
    isTracked: (place) => !!tracked && (place.key != null ? tracked.buildingKey === place.key : tracked.buildingKey == null && tracked.name === place.name),
    /** Straight distance from the feet to a town-local point of the current town, m; null when unknown. */
    distanceTo(local) {
      const f = feetXZ(), town = townOf(here());
      if (!f || !town || !local) return null;
      return Math.hypot(local[0] + town.t[0] + town.lo[0] - f[0], local[1] + town.t[2] + town.lo[2] - f[1]);
    },
    /**
     * Tracks a place of the town the player stands in: a building by its key (its door when the door is built) or a
     * landmark by its town-local point.
     * @param {{ key: number|null, name: string, local: number[] }} place
     */
    track(place) {
      const key = here();
      tracked = { pixelKey: key, buildingKey: place.key, name: place.name, local: place.key != null ? doorLocal(key, place.key, place.local) : [place.local[0], place.local[1]] };
      walk = null;
      version++;
    },
    walk: startWalk,
    stopWalk,
    clear,
    /** The compass mark: the tracked door, scene [x, z]. */
    compassMark() {
      if (!tracked || host.mode() !== 'exterior') return null;
      return doorScene();
    },
    /** The compass mark with its label, for the HUD: { at: [x, z], label }. */
    compassTrack() {
      const at = this.compassMark();
      return at && tracked ? { at, label: tracked.name } : null;
    },
    /** The line on the street, scene [x, y, z] points; empty for none. */
    linePoints(ground) {
      const f = feetXZ();
      if (!tracked || !f || host.mode() !== 'exterior') return [];
      const r = streetRoute(f);
      return r && !r.shut && r.pts.length > 1 ? groundLine(r.pts, ground) : [];
    },
    /** The route as town-local [x, z] points (relative to the location origin), for the town map. */
    mapRoute() {
      const f = feetXZ(), town = tracked ? townOf(tracked.pixelKey) : null;
      if (!f || !town) return [];
      const r = streetRoute(f);
      return r && !r.shut ? r.pts.map((p) => [p[0] - town.t[0] - town.lo[0], p[1] - town.t[2] - town.lo[2]]) : [];
    },
    /** Town-local door of the tracked building, for the town map's ring. */
    mapDoor: () => (tracked ? [tracked.local[0], tracked.local[1]] : null),
    /** Called once a frame outdoors, before the motor: ends the tracking on arrival or on leaving the town. */
    tick() {
      if (!tracked) return;
      if (host.mode() !== 'exterior') { clear(); return; }
      if (here() !== tracked.pixelKey) { clear(); return; }
      const f = feetXZ(), d = doorScene(), town = townOf(tracked.pixelKey);
      const e = tracked.end && town ? [tracked.end[0] + town.t[0] + town.lo[0], tracked.end[1] + town.t[2] + town.lo[2]] : null;
      const near = (q) => !!q && Math.hypot(q[0] - f[0], q[1] - f[1]) <= TOWN_GO_ARRIVE_M;
      if (f && (near(d) || near(e))) {
        const name = tracked.name;
        const wasWalking = !!walk;
        clear();
        if (wasWalking) host.say(`You have reached ${name}.`);
      }
    },
    /**
     * Steers the movement axes while walking. A movement key of the player's own ends the walk first.
     * @param {{ forward: number, strafe: number }} axes @param {{ forwards?: boolean, backwards?: boolean, left?: boolean, right?: boolean }} mv @param {number} yaw
     */
    steer(axes, mv, yaw) {
      if (!walk) return;
      if (mv?.forwards || mv?.backwards || mv?.left || mv?.right || host.mode() !== 'exterior') { stopWalk(); return; }
      const f = feetXZ();
      if (!f) return;
      let a = routeAim(walk.pts, f, walk.seg, TOWN_GO_LOOK_M);
      const t = now();
      const left = routeLength([f, ...walk.pts.slice(a.seg + 1)]);
      if (left < walk.best - TOWN_GO_STUCK_M) { walk.best = left; walk.at = t; walk.tries = 0; }
      const stuck = t - walk.at > TOWN_GO_STUCK_S;
      if (a.off > TOWN_GO_OFF_ROUTE_M || stuck) {
        if (stuck && ++walk.tries > TOWN_GO_STUCK_TRIES) { stopWalk(); host.say('The way is blocked.'); return; }
        const r = streetRoute(f);
        if (!r || r.shut || r.pts.length < 2) { stopWalk(); host.say('There is no way there from here.'); return; }
        walk.pts = r.pts; walk.seg = 0; walk.at = t; walk.best = routeLength(r.pts);
        a = routeAim(walk.pts, f, 0, TOWN_GO_LOOK_M);
      }
      walk.seg = a.seg;
      const ax = axesTowardPoint(yaw, f, a.aim);
      axes.forward = ax.forward;
      axes.strafe = ax.strafe;
    },
  };
}
