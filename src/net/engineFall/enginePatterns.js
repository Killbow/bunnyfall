// @ts-check
// Engine Fall shard patterns: the Orrery Heart's bullet-hell, as pure seeded math. The relay announces casts
// (`skyCasts`, through the boss law's `castsFor` hook); every client draws the same shards from them and judges only
// its own hits. Coordinates are metres on the ground plane (x, z) relative to the circle's centre, where the boss
// hovers. Shards leave a red node 2 m out on the boss's rings and fly straight out, low, below the cap speed; a shard
// past EF_CIRCLE_R + 2 is gone. Every cast lights its node EF_WARN_MS before it fires; lanes and slams also mark the
// ground. tools/engineBoss.test.mjs proves a runner at EF_RUN_V always keeps a way out.
import { gateHash } from '../gateLaw.js';
import { EF_CIRCLE_R } from './engineFallLaw.js';
import { EF_SKY_MS } from './engineBossLaw.js';

export const EF_SHARD_Y = 1.3; // m above ground: chest height, never from overhead
export const EF_SHARD_R = 0.35; // m hit radius
export const EF_SHARD_V_MAX = 6; // m/s
export const EF_WARN_MS = 900; // node glow and ground marks before a cast fires
export const EF_SHARD_HIT = 0.08; // share of max health per hit
export const EF_RUN_V = 7.6; // m/s, the Breach's reference runner
export const EF_NODES = 8;
export const EF_NODE_R = 2; // m from the centre
export const EF_SHARD_GONE = EF_CIRCLE_R + 2; // m from the centre
export const EF_SLAM_HIT_MS = 100; // a slam hurts for one step

/**
 * Per pattern: speeds in m/s, times in ms, angles in radians.
 * - ring: `rings` expanding rings `everyMs` apart, each of `shards` evenly spaced minus `gap` missing ones; the gap
 *   turns by `turn` between rings.
 * - spiral: `arms` arms, a shard per arm every `everyMs` for `forMs`, turning at `spin` rad/s.
 * - lanes: `lanes` straight lanes from the node, a shard down each every `everyMs` for `forMs`; marked with discs of
 *   `markR` every `markEvery` m until they stop firing.
 * - aimed: `bursts` fans of `fan` shards `spread` wide, `everyMs` apart, at the aim (else a seeded heading).
 * - slam: a disc of `r` at the aim (else a seeded spot), hurting for EF_SLAM_HIT_MS when it fires.
 */
export const ENGINE_PATTERNS = Object.freeze({
  ring: Object.freeze({ shards: 36, gap: 5, rings: 2, everyMs: 700, turn: 0.9, v: 4.5 }),
  spiral: Object.freeze({ arms: 3, everyMs: 130, forMs: 2600, spin: 1.5, v: 4.5 }),
  lanes: Object.freeze({ lanes: 5, everyMs: 280, forMs: 1800, v: 5.5, markEvery: 1, markR: 0.6 }),
  aimed: Object.freeze({ bursts: 3, fan: 5, spread: 0.4, everyMs: 450, jitter: 0.16, v: 5.5 }),
  slam: Object.freeze({ r: 3 }),
});

/**
 * Per sky: the first cast's delay, the gap between casts, the chance a second cast joins (from another node, `lagMs`
 * later) and the gap between the closing slams once no other pattern still fits.
 */
const SKY_PLAN = Object.freeze({
  1: { keys: ['ring', 'spiral', 'lanes', 'aimed'], firstMs: 1500, gapMs: [3400, 4000], pair: 0, lagMs: 0, slamMs: 2600 },
  2: { keys: ['ring', 'spiral', 'lanes', 'aimed', 'slam'], firstMs: 1200, gapMs: [2600, 3200], pair: 0.4, lagMs: 400, slamMs: 2000 },
  3: { keys: ['ring', 'spiral', 'lanes', 'aimed', 'slam'], firstMs: 1000, gapMs: [2000, 2600], pair: 0.7, lagMs: 300, slamMs: 1500 },
});

/** @typedef {{ x: number, z: number }} Pt */
/** @typedef {{ key: string, at: number, seed: number, node: number, aim?: Pt | null }} Cast */
/** One shard's launch: absolute time, heading, speed. */
/** @typedef {{ t: number, a: number, v: number }} Launch */

const TAU = Math.PI * 2;
/** Seeded unit roll in [0, 1). */
const roll = (/** @type {number} */ seed, /** @type {number} */ k) => gateHash(seed, k) / 4294967296;

/** Where node `node` (0..7) sits on the boss's rings. @returns {Pt} */
export function nodeAt(/** @type {number} */ node) {
  const a = ((((node | 0) % EF_NODES) + EF_NODES) % EF_NODES) * (TAU / EF_NODES);
  return { x: EF_NODE_R * Math.cos(a), z: EF_NODE_R * Math.sin(a) };
}
/** When a cast fires (its node lights up at `cast.at`). */
export const castFireAt = (/** @type {Cast} */ c) => c.at + EF_WARN_MS;

/** @param {Cast} c @returns {Launch[]} */
function launches(c) {
  /** @type {Launch[]} */
  const out = [];
  const f = castFireAt(c);
  const spin = roll(c.seed, 2) < 0.5 ? -1 : 1;
  const a0 = roll(c.seed, 1) * TAU;
  if (c.key === 'ring') {
    const p = ENGINE_PATTERNS.ring, step = TAU / p.shards;
    for (let j = 0; j < p.rings; j++) {
      const gapAt = a0 + j * p.turn * spin;
      for (let k = 0; k < p.shards - p.gap; k++) out.push({ t: f + j * p.everyMs, a: gapAt + (k + (p.gap + 1) / 2) * step, v: p.v });
    }
  } else if (c.key === 'spiral') {
    const p = ENGINE_PATTERNS.spiral;
    for (let dt = 0; dt < p.forMs; dt += p.everyMs) {
      for (let arm = 0; arm < p.arms; arm++) out.push({ t: f + dt, a: a0 + (spin * p.spin * dt) / 1000 + (arm * TAU) / p.arms, v: p.v });
    }
  } else if (c.key === 'lanes') {
    const p = ENGINE_PATTERNS.lanes;
    for (let dt = 0; dt < p.forMs; dt += p.everyMs) {
      for (let l = 0; l < p.lanes; l++) out.push({ t: f + dt, a: a0 + (l * TAU) / p.lanes, v: p.v });
    }
  } else if (c.key === 'aimed') {
    const p = ENGINE_PATTERNS.aimed, n = nodeAt(c.node);
    const aim = c.aim && Math.hypot(c.aim.x - n.x, c.aim.z - n.z) > 0.5 ? c.aim : null;
    const head = aim ? Math.atan2(aim.z - n.z, aim.x - n.x) : a0;
    for (let b = 0; b < p.bursts; b++) {
      const mid = head + (roll(c.seed, 10 + b) - 0.5) * p.jitter;
      for (let s = 0; s < p.fan; s++) out.push({ t: f + b * p.everyMs, a: mid + (s / (p.fan - 1) - 0.5) * p.spread, v: p.v });
    }
  }
  return out;
}

/** The slam's disc: the aim, else a seeded spot inside the circle. @param {Cast} c @returns {{ x: number, z: number, r: number }} */
function slamDisc(c) {
  const r = ENGINE_PATTERNS.slam.r;
  if (c.aim) return { x: c.aim.x, z: c.aim.z, r };
  const a = roll(c.seed, 1) * TAU, d = Math.sqrt(roll(c.seed, 3)) * (EF_CIRCLE_R - r);
  return { x: d * Math.cos(a), z: d * Math.sin(a), r };
}

/** When the last of a cast is over (every shard gone, or the slam landed). */
export function castEndMs(/** @type {Cast} */ c) {
  if (c.key === 'slam') return castFireAt(c) + EF_SLAM_HIT_MS;
  let end = castFireAt(c);
  // From a node 2 m out, no straight path stays inside EF_SHARD_GONE longer than EF_SHARD_GONE + EF_NODE_R metres.
  for (const l of launches(c)) end = Math.max(end, l.t + Math.ceil(((EF_SHARD_GONE + EF_NODE_R) / l.v) * 1000));
  return end;
}

/**
 * Every live shard of a cast at `tMs`. `i` is the shard's stable index within the cast, so a drawer can keep sprites.
 * @param {Cast} c @param {number} tMs @returns {Array<{ x: number, z: number, i: number }>}
 */
export function shardsAt(c, tMs) {
  if (c.key === 'slam' || tMs < castFireAt(c)) return [];
  const n = nodeAt(c.node), ls = launches(c), out = [];
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i];
    if (tMs < l.t) continue;
    const d = (l.v * (tMs - l.t)) / 1000;
    const x = n.x + d * Math.cos(l.a), z = n.z + d * Math.sin(l.a);
    if (x * x + z * z <= EF_SHARD_GONE * EF_SHARD_GONE) out.push({ x, z, i });
  }
  return out;
}

/** What can hurt at `tMs`: each shard with EF_SHARD_R, or the slam's disc while it lands. @param {Cast} c @param {number} tMs */
export function dangersAt(c, tMs) {
  if (c.key === 'slam') {
    const hit = castFireAt(c);
    return tMs >= hit && tMs < hit + EF_SLAM_HIT_MS ? [slamDisc(c)] : [];
  }
  return shardsAt(c, tMs).map(({ x, z }) => ({ x, z, r: EF_SHARD_R }));
}

/** Does this cast hit a fighter standing at `pos` at `tMs`? @param {Cast} c @param {number} tMs @param {Pt} pos */
export const shardHits = (c, tMs, pos) => dangersAt(c, tMs).some((d) => (pos.x - d.x) ** 2 + (pos.z - d.z) ** 2 <= d.r * d.r);

/**
 * Ground marks at `tMs`, or null: a slam's disc from the node lighting up until it lands; a lane's chain of discs from
 * the node lighting up until its last shard is gone. Rings, spirals and aimed bursts show only their glowing node.
 * @param {Cast} c @param {number} tMs @returns {Array<{ x: number, z: number, r: number }> | null}
 */
export function warningOf(c, tMs) {
  if (tMs < c.at) return null;
  if (c.key === 'slam') return tMs < castFireAt(c) + EF_SLAM_HIT_MS ? [slamDisc(c)] : null;
  if (c.key !== 'lanes' || tMs > castEndMs(c)) return null;
  const p = ENGINE_PATTERNS.lanes;
  const n = nodeAt(c.node), a0 = roll(c.seed, 1) * TAU, out = [];
  for (let l = 0; l < p.lanes; l++) {
    const a = a0 + (l * TAU) / p.lanes;
    for (let d = 0; ; d += p.markEvery) {
      const x = n.x + d * Math.cos(a), z = n.z + d * Math.sin(a);
      if (x * x + z * z > (EF_CIRCLE_R + p.markR) ** 2) break;
      out.push({ x, z, r: p.markR });
    }
  }
  return out;
}

/**
 * Every cast of one sky phase (EF_SKY_MS from `startMs`), each over before the phase ends. Denser for sky 2 and 3:
 * shorter gaps, pairs of casts from different nodes, more keys. Aimed bursts and slams carry `aim: null`; the relay
 * may fill in a fighter's position.
 * @param {number} sky 1..3 @param {number} seed @param {number} startMs @returns {Cast[]}
 */
export function skyCasts(sky, seed, startMs) {
  const s = Math.min(3, Math.max(1, Math.round(sky) || 1));
  const plan = SKY_PLAN[/** @type {1|2|3} */ (s)];
  const end = startMs + EF_SKY_MS;
  /** @type {Cast[]} */
  const out = [];
  let k = 0;
  /** @param {string} key @param {number} at @param {number} node */
  const make = (key, at, node) => {
    /** @type {Cast} */
    const c = { key, at: Math.round(at), seed: gateHash(seed, s, k++), node };
    if (key === 'aimed' || key === 'slam') c.aim = null;
    return c;
  };
  /** @param {string[]} keys @param {string} not @param {number} r */
  const pick = (keys, not, r) => {
    const from = keys.filter((x) => x !== not);
    return from[Math.floor(r * from.length)];
  };
  let t = startMs + plan.firstMs, last = '';
  for (let i = 0; ; i++) {
    const key = pick(plan.keys, last, roll(seed, 100 + i));
    const node = Math.floor(roll(seed, 200 + i) * EF_NODES);
    const c = make(key, t, node);
    if (castEndMs(c) > end) break;
    out.push(c);
    last = key;
    if (roll(seed, 300 + i) < plan.pair) {
      const key2 = pick(plan.keys, key, roll(seed, 400 + i));
      const c2 = make(key2, t + plan.lagMs, (node + 3 + Math.floor(roll(seed, 500 + i) * 3)) % EF_NODES);
      if (castEndMs(c2) <= end) out.push(c2);
    }
    t += plan.gapMs[0] + roll(seed, 600 + i) * (plan.gapMs[1] - plan.gapMs[0]);
  }
  // While the last shards fly out, the boss keeps slamming.
  for (let i = 0; ; i++) {
    const c = make('slam', t, Math.floor(roll(seed, 700 + i) * EF_NODES));
    if (castEndMs(c) > end) break;
    out.push(c);
    t += plan.slamMs;
  }
  return out.sort((a, b) => a.at - b.at);
}
