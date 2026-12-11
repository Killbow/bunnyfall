// @ts-check
// WILD LANDS: finding the way through. The land leaves its passes on a lattice of lanes (world/cliffForms.js) and its
// rivers' crossings in the river file (world/riverField.js); this module points a traveller at them.
//   passToward: water ahead the traveller cannot cross (a cart: any river or lake but at a ford; a rider: a great river
//   or a lake) sends them to the nearest crossing that takes them (a cart never a footbridge), its near end, then, once
//   there, its far end; anything else ahead is a wall, and the way is the nearest centre line ahead of the lane family
//   running most along the heading, carried half a spacing on along that lane so the traveller is through the wall's
//   ramp before heading on.
//   lineBlocked: ground steeper than the walk limit, or water the traveller cannot cross, on a straight line.
// Used by the Travel Options steering (travel/travelSteer.js steerDrive), the raid muster's march
// (worldEvents/raidMuster.js) and the wilderness chase (characters/enemyMotor.js). Ground units: gx, gy samples
// (6.4 m), heights in units (1.25 m). More: tools/codex/cards/wild-lands-way-through.md.

import { laneOffsets, CLIFF_DIALS } from '../world/cliffForms.js';
import { riverAt, riversNearPixel, riversOnField } from '../world/riverField.js';
import { groundOfWorld } from '../world/waterTop.js';

const LANE = CLIFF_DIALS.lane, SAMPLE = 6.4, UNIT = 1.25, NATIVE = 256;
/** The steepest step (units a sample) a traveller walks: the motor's 70 degree limit. */
export const WALK_RISE = (Math.tan((70 * Math.PI) / 180) * SAMPLE) / UNIT;
export const CART_KINDS = new Set(['bridge-stone', 'bridge-timber', 'bridge-high', 'ford']);   // the crossings a cart takes

/** Whether a traveller goes through this water: a rider swims streams and rivers; a cart and a lake, never. */
export function crossesWater(w, cart) {
  if (!w || w.kind === 'sea') return true;
  if (w.kind === 'lake' || cart) return false;
  return w.cls < 2;
}

/** The crossings within a pixel of (gx, gy)'s pixel, each once. */
function crossingsNear(gx, gy) {
  if (!riversOnField()) return [];
  const px = Math.floor(gx / 128), py = 500 - Math.floor(gy / 128), out = new Set();
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const c of riversNearPixel(px + i, py + j).crossings) out.add(c);
  return [...out];
}

/** A ford's shallows (the bed held under a ford's line, riverField.js riverCarve) at a point. */
function fordAt(gx, gy) {
  for (const c of crossingsNear(gx, gy)) {
    if (c.kind !== 'ford') continue;
    const vx = gx - c.gx, vy = gy - c.gy, along = vx * c.dirX + vy * c.dirY, off2 = vx * vx + vy * vy - along * along;
    if (off2 < 9 && along * along < c.span * c.span) return true;
  }
  return false;
}

const blocksAt = (gx, gy, cart) => { const w = riverAt(gx, gy); return !!w && !crossesWater(w, cart) && !(cart && w.kind === 'river' && fordAt(gx, gy)); };

/**
 * @param {number} gx0 @param {number} gy0 @param {number} gx1 @param {number} gy1
 * @param {(gx: number, gy: number) => number} groundAt  units
 * @param {{ cart?: boolean }} [o]
 */
export function lineBlocked(gx0, gy0, gx1, gy1, groundAt, { cart = false } = {}) {
  const L = Math.hypot(gx1 - gx0, gy1 - gy0), n = Math.max(1, Math.ceil(L / 0.5));
  let last = groundAt(gx0, gy0);
  for (let k = 1; k <= n; k++) {
    const t = k / n, x = gx0 + (gx1 - gx0) * t, y = gy0 + (gy1 - gy0) * t, h = groundAt(x, y);
    if (Math.abs(h - last) > WALK_RISE * (L / n)) return true;
    if (blocksAt(x, y, cart)) return true;
    last = h;
  }
  return false;
}

function crossingEnd(c, gx, gy, forceStage = null, startSide = null) {
  const L = Math.hypot(c.dirX, c.dirY) || 1, dx = c.dirX / L, dy = c.dirY / L;
  const s = startSide ?? ((gx - c.gx) * dx + (gy - c.gy) * dy >= 0 ? 1 : -1);
  const r = c.span / 2 + 1, near = [c.gx + dx * s * r, c.gy + dy * s * r], far = [c.gx - dx * s * r, c.gy - dy * s * r];
  const toFar = forceStage === 'far' || (forceStage === null && Math.hypot(gx - near[0], gy - near[1]) < 3);
  return { gx: toFar ? far[0] : near[0], gy: toFar ? far[1] : near[1], stage: /** @type {'near' | 'far'} */ (toFar ? 'far' : 'near'), side: s, c, why: /** @type {'crossing'} */ ('crossing') };
}

function crossingToward(gx, gy, cart, used = null, ux = 0, uy = 0) {
  let best = null, bs = Infinity;
  for (const c of crossingsNear(gx, gy)) {
    if ((cart && !CART_KINDS.has(c.kind)) || used?.has(c)) continue;
    const d = Math.hypot(gx - c.gx, gy - c.gy);
    const ahead = (c.gx - gx) * ux + (c.gy - gy) * uy;
    const score = d + (ahead < 0 ? -2 * ahead : 0);
    if (score < bs) { bs = score; best = c; }
  }
  if (!best) return null;
  return crossingEnd(best, gx, gy);
}

function riverBehindClearAhead(gx, gy, ux, uy, L, cart) {
  if (!(L > 1) || !riversOnField()) return false;
  let behind = false;
  for (let d = 1; d <= 8; d++) {
    const x = gx - ux * d, y = gy - uy * d;
    if (blocksAt(x, y, cart) && riverAt(x, y)?.kind === 'river') { behind = true; break; }
  }
  if (!behind) return false;
  for (let d = 0; d <= Math.min(16, L); d++) {
    if (blocksAt(gx + ux * d, gy + uy * d, cart)) return false;
  }
  return true;
}

function laneToward(gx, gy, ux, uy) {
  const fam = Math.abs(uy) >= Math.abs(ux) ? 0 : 1, R = LANE.spacing;
  const off = (x, y) => laneOffsets(x, y, LANE.spacing)[fam];
  let best = null, bd = Infinity;
  for (let y = -R; y <= R; y += 1) for (let x = -R; x <= R; x += 1) {
    const ahead = x * ux + y * uy, d = Math.hypot(x, y);
    if (ahead < 2 || d > R || d >= bd) continue;
    if (off(gx + x, gy + y) < 0.6) { bd = d; best = [gx + x, gy + y]; }
  }
  if (!best) return null;
  // half a spacing on along the lane, the way the heading goes, then back onto its centre line
  const ax = fam === 0 ? 0 : Math.sign(ux) || 1, ay = fam === 0 ? Math.sign(uy) || 1 : 0, push = R * 0.5;
  let px = best[0] + ax * push, py = best[1] + ay * push, bo = Infinity, snap = [px, py];
  for (let k = -16; k <= 16; k++) {
    const x = px + (fam === 0 ? k * 0.25 : 0), y = py + (fam === 1 ? k * 0.25 : 0), o = off(x, y);
    if (o < bo) { bo = o; snap = [x, y]; }
  }
  return { gx: snap[0], gy: snap[1], why: /** @type {'lane'} */ ('lane') };
}

/**
 * Where a traveller at (gx, gy) heading (headX, headY) and blocked should make for.
 * @returns {{ gx: number, gy: number, why: 'lane' | 'crossing' | 'none', stage?: 'near' | 'far', c?: any }}
 */
export function passToward(gx, gy, headX, headY, { cart = false, used = null } = {}) {
  const L = Math.hypot(headX, headY) || 1, ux = headX / L, uy = headY / L;
  for (let d = 1; d <= 8; d++) {
    const x = gx + ux * d, y = gy + uy * d;
    if (blocksAt(x, y, cart)) {
      if (riverAt(x, y)?.kind === 'river') return crossingToward(gx, gy, cart, used, ux, uy) ?? { gx, gy, why: 'none' };
      break;
    }
  }
  return laneToward(gx, gy, ux, uy) ?? { gx, gy, why: 'none' };
}

// ---- Travel Options: the steering's detour (native world units, 256 a sample) ----

const toNative = (p) => ({ x: p.gx * NATIVE, z: (p.gy - 128) * NATIVE });

/**
 * The target the steering makes for. A pass or crossing it was sent to holds until it is reached. With water ahead it
 * cannot cross on the way to `to`, it is a crossing not yet taken this journey; otherwise it is `to`.
 * @param {any} steer  the travel steer (its `_pass` holds the detour) @param {any} key  the journey (a new one forgets the
 *   detour) @param {number} worldX @param {number} worldZ
 * @param {{ x: number, z: number }} to @param {boolean} cart
 */
export function passSteerTarget(steer, key, worldX, worldZ, to, cart) {
  if (steer._passFor !== key) { steer._passFor = key; steer._pass = null; steer._passTries = 0; steer._usedCrossings = new Set(); }
  const g = groundOfWorld(worldX, worldZ);
  const t = groundOfWorld(to.x, to.z), hx = t.gx - g.gx, hy = t.gy - g.gy, L = Math.hypot(hx, hy);
  const ux = L > 0 ? hx / L : 0, uy = L > 0 ? hy / L : 0;
  if (steer._pass) {
    if (steer._pass.why === 'crossing' && riverBehindClearAhead(g.gx, g.gy, ux, uy, L, cart)) {
      if (steer._pass.c) steer._usedCrossings.add(steer._pass.c);
      steer._pass = null;
    } else if (Math.hypot(g.gx - steer._pass.gx, g.gy - steer._pass.gy) > 3) {
      return toNative(steer._pass);
    } else {
      // Move from the near end to the far end of the same crossing, keeping its approach side, then end the detour.
      const next = steer._pass.why === 'crossing' && steer._pass.stage === 'near' && steer._pass.c
        ? crossingEnd(steer._pass.c, g.gx, g.gy, 'far', steer._pass.side) : null;
      if (steer._pass.c) steer._usedCrossings.add(steer._pass.c);
      steer._pass = next && Math.hypot(g.gx - next.gx, g.gy - next.gy) > 3 ? next : null;
      if (steer._pass) return toNative(steer._pass);
    }
  }
  if (L > 1 && riversOnField()) {
    for (let d = 1; d <= Math.min(8, L); d++) {
      const x = g.gx + ux * d, y = g.gy + uy * d;
      if (blocksAt(x, y, cart)) {
        if (riverAt(x, y)?.kind !== 'river') break;
        const c = crossingToward(g.gx, g.gy, cart, steer._usedCrossings, ux, uy);
        if (c) { steer._pass = c; steer.reset(); return toNative(c); }
        break;
      }
    }
  }
  return to;
}

/**
 * The steering stopped ('blocked' or 'stuck'): send it to the way through instead, a few times a journey.
 * @returns {string | null}  the stop to keep, or null to carry on
 */
export function passSteerStop(steer, stop, worldX, worldZ, to, cart) {
  if (!stop || (steer._passTries ?? 0) >= 6) return stop;
  if (steer._pass?.c) (steer._usedCrossings ??= new Set()).add(steer._pass.c);
  const g = groundOfWorld(worldX, worldZ), t = groundOfWorld(to.x, to.z);
  const p = passToward(g.gx, g.gy, t.gx - g.gx, t.gy - g.gy, { cart, used: steer._usedCrossings ?? null });
  if (p.why === 'none') return stop;
  steer._passTries = (steer._passTries ?? 0) + 1;
  steer._pass = p;
  steer.reset();
  return null;
}

// ---- The scene's side: raid marches and the wilderness chase (scene metres, the floating origin) ----

/**
 * @param {{ groundOf: (p: number[]) => { gx: number, gy: number }, heightAt: (x: number, z: number) => number, now?: () => number }} deps
 *   groundOf a scene point's ground coordinates; heightAt the walked ground (scene metres); now in seconds
 */
export function createScenePass({ groundOf, heightAt, now = () => performance.now() / 1000 }) {
  const scenePoint = (from, g0, g) => [from[0] + (g.gx - g0.gx) * SAMPLE, from[1], from[2] + (g.gy - g0.gy) * SAMPLE];
  const groundNear = (from, g0) => (gx, gy) => heightAt(from[0] + (gx - g0.gx) * SAMPLE, from[2] + (gy - g0.gy) * SAMPLE) / UNIT;
  /** The goal itself when the line to it is open, else the way through toward it. */
  function goalToward(from, goal, cart = false) {
    const g0 = groundOf(from), g1 = groundOf(goal);
    if (!lineBlocked(g0.gx, g0.gy, g1.gx, g1.gy, groundNear(from, g0), { cart })) return goal;
    const p = passToward(g0.gx, g0.gy, g1.gx - g0.gx, g1.gy - g0.gy, { cart });
    return p.why === 'none' ? goal : scenePoint(from, g0, p);
  }
  /** @type {WeakMap<object, { best: number, since: number, pass: number[] | null, until: number }>} */
  const chase = new WeakMap();
  /**
   * A chaser that makes no ground on its destination for 3 s, farther than 6 m from it, heads for the way through
   * for up to 25 s or until it gets there. Returns the destination to use.
   */
  function chaseStep(ai, dest) {
    if (!dest || ai.flies || ai.levitating) return dest;
    const t = now();
    let c = chase.get(ai);
    if (!c) chase.set(ai, c = { best: Infinity, since: t, pass: null, until: 0 });
    const d = Math.hypot(dest[0] - ai.feet[0], dest[2] - ai.feet[2]);
    if (c.pass) {
      if (t < c.until && Math.hypot(c.pass[0] - ai.feet[0], c.pass[2] - ai.feet[2]) > 3) return [c.pass[0], dest[1], c.pass[2]];
      c.pass = null; c.best = d; c.since = t;
    }
    if (d < c.best - 1) { c.best = d; c.since = t; return dest; }
    if (t - c.since < 3 || d < 6) return dest;
    c.since = t; c.best = d;
    const g0 = groundOf(ai.feet), g1 = groundOf(dest), p = passToward(g0.gx, g0.gy, g1.gx - g0.gx, g1.gy - g0.gy);
    if (p.why === 'none') return dest;
    c.pass = scenePoint(ai.feet, g0, p); c.until = t + 25;
    return [c.pass[0], dest[1], c.pass[2]];
  }
  return { goalToward, chaseStep };
}

let _scene = null;
/** The world's scene pass (scenes/world.js sets it; null indoors and before the world is up). */
export const setScenePass = (sp) => { _scene = sp ?? null; };
export const scenePass = () => _scene;
