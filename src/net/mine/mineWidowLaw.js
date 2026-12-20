// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): VASKARRA, THE ORE-WIDOW, as pure law (docs/archive/superpowers/specs/2026-12-03-cavern-
// boss-design.md). Her fight is a timeline of phases, each with its start and end in the relay's milliseconds: the
// relay steps it (server/src/world/mineWidow.js through net/mine/mineWidowOps.js) and every client draws it with
// `widowPose`. She sleeps, wakes when a player stands in the den, roams, winds up at a player's spot and charges in a
// straight line to the den's wall, where she sticks for a mining window, then tears free. Her ore parts are mined only
// while she is stuck; they heal while she is not; the core opens when every other part is broken, and breaking it
// kills her. Only + - * / and sqrt and net/mine/mineMath.js: every engine must replay the same fight.
import { mSin, mCos, mAtan2 } from './mineMath.js';

// actMs is a typical hand-mining act (the pacing is tuned on it); gapMs is the relay's least gap between one account's
// claims, under the fastest honest act (three swings of 0.45 s); hitMax is the best an act at tier 5 scores
// (strikesFor(5) = 7 points, a glint's 2 overshooting by one).
export const WIDOW = Object.freeze({
  bodyR: 2.2, speed: 9, slowPerLeg: 0.2, wakeMs: 3000, roamMs: Object.freeze([2500, 4500]), windupMs: 1200,
  stuckMs: 7000, freeMs: 1200, spitRange: 12, spitMs: 1400, healPerS: 0.2, broodCdMs: 8000, broodMost: 4,
  presentMs: 3000, emptyResetMs: 300000, actMs: 1800, gapMs: 1000, doorHalf: 0.45, hitMax: 8,
});

/** Her ore parts at three-player health. */
export const WIDOW_PARTS = Object.freeze([
  Object.freeze({ id: 0, key: 'legL', kind: 'leg', hp: 150 }), Object.freeze({ id: 1, key: 'legR', kind: 'leg', hp: 150 }),
  Object.freeze({ id: 2, key: 'crystalA', kind: 'crystal', hp: 120 }), Object.freeze({ id: 3, key: 'crystalB', kind: 'crystal', hp: 120 }),
  Object.freeze({ id: 4, key: 'core', kind: 'core', hp: 185 }),
]);
const CORE = 4;
const BASE_PARTY = 3;
export const WIDOW_PARTY_MAX = 16;
const TAU = 2 * Math.PI;
const MIN_CHARGE_M = 2;
const AIM_TRIES = 4;
const STEPS_MAX = 64;

/**
 * @typedef {{ c: number[], r: number, doors: number[] }} WidowDen
 * @typedef {'sleep'|'wake'|'roam'|'windup'|'charge'|'stuck'|'free'|'spit'|'dead'} WidowPhase
 * @typedef {{ ph: WidowPhase, a: number, u: number, x: number, z: number, yaw: number, fx: number, fz: number,
 *   tx: number, tz: number, tg: string|null, hp: number[], party?: number, hit: string[], pm: Record<string, number>, brood: number,
 *   np: number, seen: number, paid: string[], rc: Record<string, string>, now?: number }} WidowState
 * @typedef {{ by: string, x: number, z: number }} WidowPresent
 */

/**
 * The den as she knows it: its floor's middle, its floor radius, and the angles of its ways in (null: no den).
 * @param {any} layout a cavern layout
 * @returns {WidowDen|null}
 */
export function widowDen(layout) {
  const at = layout?.den, ch = at ? layout.sections?.[at.s]?.chambers?.[at.c] : null;
  if (!ch) return null;
  const doors = (layout.tunnels ?? []).filter((/** @type {any} */ t) => t.to === ch.id).map((/** @type {any} */ t) => {
    const p = t.pts[t.pts.length - 1];
    return mAtan2(p[2] - ch.c[2], p[0] - ch.c[0]);
  });
  return { c: ch.c.slice(), r: Math.min(ch.rx, ch.rz), doors };
}

/** @param {{ hp: number }} part */
export function widowPartMax(part, party = BASE_PARTY) {
  return Math.round(part.hp * party / BASE_PARTY);
}

/** @param {WidowDen} den @returns {WidowState} */
export function newWidow(den) {
  const x = den.c[0], z = den.c[2], party = 1;
  return { ph: 'sleep', a: 0, u: 0, x, z, yaw: 0, fx: x, fz: z, tx: x, tz: z, tg: null, party, hp: WIDOW_PARTS.map((p) => widowPartMax(p, party)), hit: [], pm: {}, brood: 0, np: 0, seen: 0, paid: [], rc: {} };
}

const copy = (/** @type {WidowState} */ w) => ({ ...w, hp: w.hp.slice(), hit: w.hit.slice(), pm: { ...w.pm }, paid: w.paid.slice(), rc: { ...w.rc } });
const clamp01 = (/** @type {number} */ t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const angDiff = (/** @type {number} */ a, /** @type {number} */ b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d < 0 ? -d : d; };
const yawTo = (/** @type {number} */ dx, /** @type {number} */ dz, /** @type {number} */ was) => (dx === 0 && dz === 0 ? was : mAtan2(dx, dz));

/** Her charge speed: each broken leg plate slows her. */
export const widowSpeed = (/** @type {WidowState} */ w) => WIDOW.speed * (1 - WIDOW.slowPerLeg * WIDOW_PARTS.filter((p) => p.kind === 'leg' && w.hp[p.id] <= 0).length);
/** She spits while either abdomen crystal holds. */
export const widowSpits = (/** @type {WidowState} */ w) => WIDOW_PARTS.some((p) => p.kind === 'crystal' && w.hp[p.id] > 0);
/** The core is open once every other part is broken. */
export const widowCoreOpen = (/** @type {WidowState} */ w) => WIDOW_PARTS.every((p) => p.id === CORE || w.hp[p.id] <= 0);

/**
 * Where a charge from `from` toward `aim` meets the den's wall (less her body), or null: a charge too short, or one that
 * would end in a doorway.
 * @param {WidowDen} den @param {number[]} from [x, z] @param {number[]} aim [x, z] @param {number} bodyR
 */
export function widowChargeEnd(den, from, aim, bodyR) {
  let dx = aim[0] - from[0], dz = aim[1] - from[1];
  const len = Math.sqrt(dx * dx + dz * dz);
  if (len < 1e-6) return null;
  dx /= len; dz /= len;
  const R = den.r - bodyR, ox = from[0] - den.c[0], oz = from[1] - den.c[2];
  const b = dx * ox + dz * oz, q = ox * ox + oz * oz - R * R, disc = b * b - q;
  if (disc < 0) return null;
  const s = -b + Math.sqrt(disc);
  if (s < MIN_CHARGE_M) return null;
  const ex = from[0] + dx * s, ez = from[1] + dz * s;
  const ang = mAtan2(ez - den.c[2], ex - den.c[0]);
  if (den.doors.some((d) => angDiff(ang, d) <= WIDOW.doorHalf)) return null;
  return [ex, ez];
}

/** Her pose at `nowMs` (relay time): where she stands, which way she faces, her phase and how far through it. */
export function widowPose(/** @type {WidowState} */ w, /** @type {number} */ nowMs) {
  const t = w.u > w.a ? clamp01((nowMs - w.a) / (w.u - w.a)) : 1;
  const moving = w.ph === 'roam' || w.ph === 'charge';
  return { x: moving ? w.fx + (w.tx - w.fx) * t : w.x, z: moving ? w.fz + (w.tz - w.fz) * t : w.z, yaw: w.yaw, ph: w.ph, t };
}

/** Heal the whole parts over `ms` she was not stuck. */
function heal(/** @type {WidowState} */ w, /** @type {number} */ ms) {
  for (const p of WIDOW_PARTS) {
    const max = widowPartMax(p, w.party);
    if (w.hp[p.id] > 0 && w.hp[p.id] < max) w.hp[p.id] = Math.min(max, w.hp[p.id] + WIDOW.healPerS * ms / 1000);
  }
}

/** @param {WidowState} w @param {WidowPresent[]} present */
function scaleParts(w, present) {
  const party = Math.min(WIDOW_PARTY_MAX, new Set(present.map((p) => p.by)).size);
  if (!party || party === w.party) return;
  for (const p of WIDOW_PARTS) {
    w.hp[p.id] = Math.min(1, w.hp[p.id] / widowPartMax(p, w.party)) * widowPartMax(p, party);
  }
  w.party = party;
}

/** Starts phase `ph` at `a` for `ms`, rounded to whole milliseconds (the wire's). */
function begin(/** @type {WidowState} */ w, /** @type {WidowPhase} */ ph, /** @type {number} */ a, /** @type {number} */ ms) { w.ph = ph; w.a = a; w.u = a + Math.round(ms); }

/** A roam to a spot in the inner part of the den (or in place with nobody to hunt). */
function roam(/** @type {WidowState} */ w, /** @type {WidowDen} */ den, /** @type {number} */ a, /** @type {() => number} */ roll, move = true) {
  const R = (den.r - WIDOW.bodyR) * 0.6, ang = roll() * TAU, d = Math.sqrt(roll()) * R;
  w.fx = w.x; w.fz = w.z;
  w.tx = move ? den.c[0] + mCos(ang) * d : w.x; w.tz = move ? den.c[2] + mSin(ang) * d : w.z;
  w.yaw = yawTo(w.tx - w.x, w.tz - w.z, w.yaw);
  begin(w, 'roam', a, WIDOW.roamMs[0] + roll() * (WIDOW.roamMs[1] - WIDOW.roamMs[0]));
}

/** After a roam: wind up at (or spit at) a present player, else roam on. */
function hunt(/** @type {WidowState} */ w, /** @type {WidowDen} */ den, /** @type {number} */ a, /** @type {WidowPresent[]} */ present, /** @type {() => number} */ roll, /** @type {string[]} */ events) {
  if (!present.length) { roam(w, den, a, roll, false); return; }
  const p = present[Math.min(present.length - 1, Math.floor(roll() * present.length))];
  const dx = p.x - w.x, dz = p.z - w.z, far = dx * dx + dz * dz > WIDOW.spitRange * WIDOW.spitRange;
  w.tg = p.by; w.tx = p.x; w.tz = p.z; w.fx = w.x; w.fz = w.z; w.yaw = yawTo(dx, dz, w.yaw);
  if (far && widowSpits(w) && roll() < 0.5) { begin(w, 'spit', a, WIDOW.spitMs); events.push('w:spit'); return; }
  begin(w, 'windup', a, WIDOW.windupMs);
}

/** After a wind-up: the charge to the wall, its aim turned a little when the straight one ends in a doorway. */
function charge(/** @type {WidowState} */ w, /** @type {WidowDen} */ den, /** @type {number} */ a, /** @type {() => number} */ roll, /** @type {string[]} */ events) {
  let aim = [w.tx, w.tz], end = widowChargeEnd(den, [w.x, w.z], aim, WIDOW.bodyR);
  for (let i = 0; !end && i < AIM_TRIES; i++) {
    const turn = (roll() - 0.5) * 1.2, c = mCos(turn), s = mSin(turn), dx = w.tx - w.x, dz = w.tz - w.z;
    aim = [w.x + dx * c - dz * s, w.z + dx * s + dz * c];
    end = widowChargeEnd(den, [w.x, w.z], aim, WIDOW.bodyR);
  }
  if (!end) { roam(w, den, a, roll); return; }
  w.fx = w.x; w.fz = w.z; w.tx = end[0]; w.tz = end[1];
  const dx = end[0] - w.x, dz = end[1] - w.z;
  w.yaw = yawTo(dx, dz, w.yaw);
  begin(w, 'charge', a, Math.sqrt(dx * dx + dz * dz) / widowSpeed(w) * 1000);
  events.push('w:charge');
}

/**
 * Steps her timeline to `nowMs`: every phase that has ended gives way to the next (at most 64 a call), from the time
 * it ended. `present` are the players in the den; `anyone` whether anyone is in the mine at all.
 * @param {WidowState} w0
 * @param {{ nowMs: number, den: WidowDen, present: WidowPresent[], anyone: boolean, roll: () => number }} o
 * @returns {{ w: WidowState, events: string[] }}
 */
export function widowStep(w0, { nowMs, den, present, anyone, roll }) {
  const w = copy(w0), events = /** @type {string[]} */ ([]);
  if (w.ph !== 'dead' && w.ph !== 'sleep' && w.seen > 0 && nowMs - w.seen >= WIDOW.emptyResetMs) {
    const fresh = newWidow(den);
    fresh.seen = anyone ? nowMs : w.seen;
    return { w: fresh, events: ['w:sleep'] };
  }
  if (anyone) w.seen = nowMs;
  w.np = present.length;
  if (w.ph === 'dead') return { w, events };
  if (w.ph === 'sleep') {
    if (present.length) {
      scaleParts(w, present);
      begin(w, 'wake', nowMs, WIDOW.wakeMs);
      events.push('w:wake');
    }
    return { w, events };
  }
  for (let i = 0; i < STEPS_MAX && nowMs >= w.u; i++) {
    const at = w.u;
    if (w.ph !== 'stuck') heal(w, w.u - w.a);
    if (w.ph === 'roam' || w.ph === 'charge') { w.x = w.tx; w.z = w.tz; }
    if (w.ph === 'charge') {
      w.fx = w.x; w.fz = w.z;
      scaleParts(w, present);
      begin(w, 'stuck', at, WIDOW.stuckMs);
      events.push('w:stuck');
    } else if (w.ph === 'stuck') { begin(w, 'free', at, WIDOW.freeMs); events.push('w:free'); }
    else if (w.ph === 'windup') charge(w, den, at, roll, events);
    else if (w.ph === 'roam') hunt(w, den, at, present, roll, events);
    else roam(w, den, at, roll); // wake, free, spit
  }
  return { w, events };
}

/**
 * A finished mining act on part `part` scoring `pts`, by `by`, with `present` (the players in the den) paid too if it
 * kills her. Lands only while she is stuck; the core only once open.
 * @param {WidowState} w0
 * @param {{ nowMs: number, part: number, pts: number, by: string, present: string[] }} o
 * @returns {{ w: WidowState, events: string[], error?: string }}
 */
export function widowMine(w0, { nowMs, part, pts, by, present }) {
  const none = (/** @type {string} */ error) => ({ w: w0, events: /** @type {string[]} */ ([]), error });
  if (w0.ph === 'dead') return none('dead');
  if (w0.ph !== 'stuck' || nowMs < w0.a || nowMs >= w0.u) return none('not-stuck');
  if (!Number.isSafeInteger(part) || part < 0 || part >= WIDOW_PARTS.length) return none('bad');
  if (w0.hp[part] <= 0) return none('broken');
  if (part === CORE && !widowCoreOpen(w0)) return none('core-shut');
  const w = copy(w0), events = /** @type {string[]} */ ([]);
  w.hp[part] = Math.max(0, w.hp[part] - Math.max(1, Math.min(WIDOW.hitMax, pts | 0)));
  if (!w.hit.includes(by)) w.hit.push(by);
  w.pm[by] = (w.pm[by] ?? 0) | (1 << part);   // the parts each miner landed on: their receipt's `p`
  if (w.hp[part] <= 0) events.push(`part:${part}`);
  if (part === CORE && w.hp[part] <= 0) {
    w.paid = [...new Set([...w.hit, ...present])];
    begin(w, 'dead', nowMs, 0);
    events.push('w:dead');
    return { w, events };
  }
  if (nowMs - w.brood >= WIDOW.broodCdMs) { w.brood = nowMs; events.push(`brood:${Math.min(WIDOW.broodMost, 1 + w.np)}`); }
  return { w, events };
}
