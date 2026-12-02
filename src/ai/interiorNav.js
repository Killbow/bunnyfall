// @ts-check
import { NavClient } from './navClient.js';
import { makeNavWorld } from './enhancedMotor.js';
import { isActionDoorObject } from '../world/actionSystem.js';
import { doorWorldPosition, doorWorldNormal } from '../player/enterExit.js';
import { indoorWatchSpot, GUARD_INDOOR_DOOR_OFFSET } from '../characters/cityGuards.js';
import { isPlayerTarget } from '../characters/enemyTargets.js';
import { bodyFits, lodgedIn } from '../characters/foeSpacing.js';
import { CAPSULE_RADIUS, STEP_OFFSET } from '../player/motor.js';
import { getPref } from '../ui/uiPrefs.js';

export const ISLAND_REACH = 1.5;
export const GOAL_REACH = 4;
export const LEVEL_DY = 0.9;
export const CHECK_S = 0.25;
export const CUT_OFF_S = 2;
export const STAND_CLEAR_M = 1.0;
export const STAND_CROWD_M = 0.8;
export const STAND_INSET = CAPSULE_RADIUS;
export const STAND_STEP = 0.3;
export const STAND_RISE = 0.05;
export const KNEE_M = 0.5;
export const FEET_RINGS = Object.freeze([0.5, 1.0, 2.0, 3.0, GOAL_REACH]);
export const FEET_ARC_M = 2 * CAPSULE_RADIUS;
export const MAX_FEET_BAKES = 4;

const DOWN = [0, -1, 0];
const _meshInfo = new WeakMap();

// Unlocked action doors are left out of the soup because an enemy opens them; a locked one stays a wall.
export function doorsOutOfSoup(actions) {
  const out = new Set();
  for (const o of actions?.objects?.values?.() ?? []) if (isActionDoorObject(o) && !(o.currentLockValue > 0)) out.add(o.key);
  return out;
}
const soupWord = (actions) => [...doorsOutOfSoup(actions)].sort().join('|');

export function doorArrivals(doors, collider) {
  return (doors ?? []).map((d) => {
    const p = doorWorldPosition(d), n = doorWorldNormal(d);
    return indoorWatchSpot([p[0] + n[0] * GUARD_INDOOR_DOOR_OFFSET, p[1] + n[1] * GUARD_INDOOR_DOOR_OFFSET, p[2] + n[2] * GUARD_INDOOR_DOOR_OFFSET], n, 0, collider);
  });
}

function meshInfo(chf) {
  const mesh = chf.mesh;
  let info = _meshInfo.get(mesh);
  if (info) return info;
  const n = mesh.polys.length, island = new Int32Array(n).fill(-1);
  for (let s = 0, k = 0; s < n; s++) {
    if (island[s] >= 0) continue;
    const stack = [s]; island[s] = k;
    while (stack.length) { const p = /** @type {number} */ (stack.pop()); for (const q of mesh.polys[p].neis) if (q >= 0 && island[q] < 0) { island[q] = k; stack.push(q); } }
    k++;
  }
  const polys = mesh.polys.map((p) => {
    const pts = p.verts.map((gi) => { const v = mesh.verts[gi]; return [chf.xmin + v.x * chf.cs, v.y, chf.zmin + v.z * chf.cs]; });
    let cx = 0, cz = 0, lo = Infinity, hi = -Infinity;
    for (const q of pts) { cx += q[0]; cz += q[2]; lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); }
    return { pts, cx: cx / pts.length, cz: cz / pts.length, lo, hi };
  });
  info = { island, polys };
  _meshInfo.set(mesh, info);
  return info;
}

function nearestIn(poly, x, z) {
  const pts = poly.pts;
  let pos = 0, neg = 0, best = null, bestD = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const ex = b[0] - a[0], ez = b[2] - a[2];
    const cr = ex * (z - a[2]) - (x - a[0]) * ez;
    if (cr > 1e-9) pos++; else if (cr < -1e-9) neg++;
    const l2 = ex * ex + ez * ez;
    let t = l2 ? ((x - a[0]) * ex + (z - a[2]) * ez) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = a[0] + t * ex, qz = a[2] + t * ez, d = Math.hypot(x - qx, z - qz);
    if (d < bestD) { bestD = d; best = [qx, qz]; }
  }
  return !pos || !neg ? { x, z, d: 0 } : { x: best[0], z: best[1], d: bestD };
}

function kneeLine(collider, from, to, skip = null) {
  if (!collider) return true;
  const a = [from[0], from[1] + KNEE_M, from[2]];
  const dx = to[0] - a[0], dy = to[1] + KNEE_M - a[1], dz = to[2] - a[2], l = Math.hypot(dx, dy, dz);
  if (l < 1e-6) return true;
  return !(collider.raycast(a, [dx / l, dy / l, dz / l], l, skip ? { skip } : null) < l);
}

export function meshPointUnder(chf, feet, { reach = ISLAND_REACH, collider = null, skip = null } = {}) {
  if (!chf?.mesh?.polys?.length || !feet) return null;
  const { polys } = meshInfo(chf);
  const near = [];
  for (let i = 0; i < polys.length; i++) {
    const p = polys[i];
    const dy = feet[1] < p.lo ? p.lo - feet[1] : feet[1] > p.hi ? feet[1] - p.hi : 0;
    if (dy > LEVEL_DY) continue;
    const q = nearestIn(p, feet[0], feet[2]);
    if (q.d <= reach) near.push({ i, s: q.d + dy, q, y: Math.min(Math.max(feet[1], p.lo), p.hi) });
  }
  near.sort((a, b) => a.s - b.s);
  for (const n of near) if (n.q.d === 0 || kneeLine(collider, feet, [n.q.x, n.y, n.q.z], skip)) return { i: n.i, x: n.q.x, y: n.y, z: n.q.z, d: n.q.d };
  return null;
}

export const polyUnder = (chf, feet, opts) => meshPointUnder(chf, feet, opts)?.i ?? -1;

export function meshPointNear(chf, feet, opts = {}) {
  return meshPointUnder(chf, feet, { ...opts, reach: ISLAND_REACH }) ?? meshPointUnder(chf, feet, { ...opts, reach: GOAL_REACH });
}

export function navGoalOn(chf, feet, opts = {}) {
  if (!chf || !feet) return null;
  const q = meshPointNear(chf, feet, opts);
  return q && q.d > 0 ? [q.x, q.y, q.z] : null;
}

export const islandOf = (chf, pi) => (pi >= 0 && chf?.mesh?.polys?.length ? meshInfo(chf).island[pi] : -1);

export function sameIsland(chf, a, b, opts = {}) {
  const pa = polyUnder(chf, a, opts), pb = polyUnder(chf, b, opts);
  if (pa < 0 || pb < 0) return null;
  const { island } = meshInfo(chf);
  return island[pa] === island[pb];
}

export function feetAnchors(collider, feet) {
  const out = [[feet[0], feet[1], feet[2]]];
  for (const r of FEET_RINGS) {
    const n = Math.max(8, Math.ceil((2 * Math.PI * r) / FEET_ARC_M));
    for (let k = 0; k < n; k++) {
      const a = (k * 2 * Math.PI) / n, p = [feet[0] + Math.sin(a) * r, feet[1], feet[2] + Math.cos(a) * r];
      if (kneeLine(collider, feet, p)) out.push(p);
    }
  }
  return out;
}

function floorSpot(collider, poly, x, z) {
  const top = poly.hi + STEP_OFFSET;
  const h = collider.raycastHit([x, top, z], DOWN, top - poly.lo + 1);
  if (!h || !Number.isFinite(h.dist) || h.back === true) return null;
  const spot = [x, top - h.dist, z];
  if (spot[1] < poly.lo - STAND_STEP || spot[1] > poly.hi + STAND_RISE) return null;
  if (!bodyFits(collider, spot) || lodgedIn(collider, spot)) return null;
  return spot;
}

export function noRouteSpot(chf, collider, isl, from, playerFeet, others = []) {
  const { island, polys } = meshInfo(chf);
  const order = [];
  for (let i = 0; i < polys.length; i++) if (island[i] === isl) order.push({ p: polys[i], near: nearestIn(polys[i], from[0], from[2]) });
  order.sort((a, b) => a.near.d - b.near.d);
  let best = null, bestD = Infinity;
  for (const { p, near } of order) {
    if (near.d >= bestD) break;
    const dx = p.cx - near.x, dz = p.cz - near.z, l = Math.hypot(dx, dz);
    const k = l > 1e-6 ? Math.min(1, STAND_INSET / l) : 0;
    for (const [x, z] of [[near.x + dx * k, near.z + dz * k], [p.cx, p.cz]]) {
      const spot = floorSpot(collider, p, x, z);
      if (!spot) continue;
      if (Math.hypot(spot[0] - playerFeet[0], spot[2] - playerFeet[2]) < STAND_CLEAR_M) continue;
      if (others.some((o) => Math.hypot(spot[0] - o[0], spot[2] - o[2]) < STAND_CROWD_M)) continue;
      const d = Math.hypot(spot[0] - from[0], spot[1] - from[1], spot[2] - from[2]);
      if (d < bestD) { bestD = d; best = spot; }
      break;
    }
  }
  return best;
}

export function huntsThePlayer(g) {
  const ai = g?.ai;
  if (!ai || g.dead || g.puppet || g.leaving || g.fleeing || g.defender || typeof ai.standAt !== 'function') return false;
  if (ai.isHostile === false || ai.canAct === false || !(ai.giveUpTimer > 0) || !ai.predictedTargetPos || ai.searchingLastKnownPlayer) return false;
  return ai.target == null || isPlayerTarget(ai.target);
}

export function createInteriorNav({ makeClient = () => new NavClient({ store: null }), enabled = () => !!getPref('enhancedAI') } = {}) {
  const world = makeNavWorld();
  /** @type {any} */
  let room = null;
  let gen = 0;
  let checkT = 0;
  const cut = new WeakMap();

  function bake() {
    const r = room;
    if (!r) return;
    // A request in flight is coalesced, never dropped: the latest soup and anchors bake once it lands.
    if (r.flying) { r.again = true; return; }
    r.flying = true; r.again = false;
    r.soup = soupWord(r.actions);
    const g = gen;
    if (!r.client) r.client = makeClient();
    Promise.resolve(r.client.bake({ collider: r.collider, anchor: r.anchor, anchors: [...r.anchors, ...r.feet], exclude: doorsOutOfSoup(r.actions), key: 'interior' }))
      .then((b) => { if (g === gen && b?.chf) { r.chf = b.chf; world.navEpoch++; } })
      .catch((e) => { if (g === gen) console.warn('[enhanced-ai] interior navmesh bake failed - the classic motor stands:', e?.message ?? e); })
      .finally(() => { if (g !== gen) return; r.flying = false; if (r.again) bake(); });
  }

  return {
    world,
    chf: () => { if (room) room.read = true; return room?.chf ?? null; },
    goal: (feet) => (room?.chf ? navGoalOn(room.chf, feet, { collider: room.collider, skip: doorsOutOfSoup(room.actions) }) : null),
    mount(ctx, feet) {
      this.release();
      room = {
        collider: ctx.collider, actions: ctx.actions,
        anchor: [feet[0], feet[1], feet[2]],
        anchors: [...(ctx.waysIn ?? []), ...doorArrivals(ctx.doors, ctx.collider)],
        feet: [], tried: new Set(),
        chf: null, client: null, read: false, asked: false, flying: false, again: false, soup: null,
      };
      checkT = 0;
    },
    release() {
      const r = room;
      room = null; gen++;
      r?.client?.dispose?.();
    },
    get mounted() { return !!room; },
    get baking() { return !!room?.flying; },
    frame(dt, playerFeet, watch = [], grounded = true) {
      world.pathBudget = world.budgetPerFrame;
      const r = room;
      if (!r || !enabled()) return 0;
      if (!r.asked) {
        if (!r.read) return 0;
        r.asked = true;
        if (grounded && playerFeet) r.feet.push(...feetAnchors(r.collider, playerFeet));
        bake();
        return 0;
      }
      if ((checkT += dt) < CHECK_S) return 0;
      const step = checkT; checkT = 0;
      if (soupWord(r.actions) !== r.soup) bake();
      if (!r.chf || !playerFeet) return 0;
      const hunters = (watch ?? []).filter((g) => {
        if (huntsThePlayer(g)) return true;
        cut.delete(g);
        return false;
      });
      if (!hunters.length) return 0;
      const near = { collider: r.collider, skip: doorsOutOfSoup(r.actions) };
      if (polyUnder(r.chf, playerFeet, near) < 0) {
        const cell = `${Math.floor(playerFeet[0] / 2)},${Math.floor(playerFeet[2] / 2)},${Math.round(playerFeet[1])}`;
        if (grounded && !r.flying && r.tried.size < MAX_FEET_BAKES && !r.tried.has(cell)) {
          r.tried.add(cell);
          r.feet.push(...feetAnchors(r.collider, playerFeet));
          bake();
        }
      }
      const me = meshPointNear(r.chf, playerFeet, near)?.i ?? -1;
      if (me < 0) return 0;
      const { island } = meshInfo(r.chf);
      let stood = 0;
      for (const g of hunters) {
        const at = meshPointNear(r.chf, g.ai.feet, near)?.i ?? -1;
        if (at >= 0 && island[at] === island[me]) { cut.delete(g); continue; }
        const t = cut.has(g) ? cut.get(g) + step : 0;
        cut.set(g, t);
        if (t < CUT_OFF_S) continue;
        const others = hunters.filter((o) => o !== g).map((o) => o.ai.feet);
        const spot = noRouteSpot(r.chf, r.collider, island[me], g.ai.feet, playerFeet, others);
        if (!spot) continue;
        g.ai.standAt(spot);
        cut.delete(g);
        stood++;
      }
      return stood;
    },
  };
}
