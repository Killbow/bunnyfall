// @ts-check
import { kickFx, techniqueMotion } from '../combat/technique/techniqueFx.js';
import { prefersReducedMotion } from '../combat/hitFlash.js';
import { isEnhanced } from '../ui/uiSkin.js';

const f = Object.freeze;

export const GATHER_BLOW_FEEL = f({
  chop: f({
    plain: f({ cam: f({ pitch: -0.45, eye: -0.012 }), hands: f({ y: 0.022 }) }),
    clean: f({ cam: f({ pitch: -0.65, eye: -0.018 }), hands: f({ y: 0.03 }) }),
  }),
  mine: f({
    plain: f({ cam: f({ pitch: -0.5, eye: -0.014 }), hands: f({ y: 0.025 }) }),
    clean: f({ cam: f({ pitch: -0.7, eye: -0.02 }), hands: f({ y: 0.034 }) }),
  }),
});

export const landedBlow = (st) => ({ kind: st?.kind ?? null, clean: st?.last === 'clean' || st?.last === 'glint' });

// The shake goes through the technique springs, never the camera look the act aims with.
/**
 * @param {string} kind
 * @param {boolean} clean
 * @param {{ enhanced?: () => boolean, motion?: () => number, reduced?: () => boolean, kick?: typeof kickFx }} [o]
 */
export function gatherBlowFeel(kind, clean, { enhanced = () => isEnhanced(), motion = techniqueMotion, reduced = () => prefersReducedMotion(), kick = kickFx } = {}) {
  const row = GATHER_BLOW_FEEL[/** @type {keyof typeof GATHER_BLOW_FEEL} */ (kind)]?.[clean ? 'clean' : 'plain'];
  if (!row || !enhanced() || reduced()) return false;
  const m = motion();
  if (!(m > 0)) return false;
  kick(row.cam, row.hands, m);
  return true;
}

export const VEIN_CHUNKS = f({
  plain: 3, clean: 5, last: 7,
  scale: 0.32,
  face: 0.35, spread: 0.12,
  out: f([1.1, 2.4]), up: f([1.4, 3]), side: 1.1,
  gravity: 9.81,
  restS: 1.2, sinkS: 0.35, flyMaxS: 1.5,
});

export const chunksFor = (last, clean) => (last ? VEIN_CHUNKS.last : clean ? VEIN_CHUNKS.clean : VEIN_CHUNKS.plain);

/**
 * @param {ArrayLike<number>} at
 * @param {ArrayLike<number>} eye
 * @param {number} n
 * @param {() => number} [rand]
 * @param {number} [floor]
 * @param {((x: number, z: number) => number)|null} [ground]
 */
export function shedChunks(at, eye, n, rand = Math.random, floor = at[1], ground = null) {
  let dx = eye[0] - at[0], dz = eye[2] - at[2];
  const l = Math.hypot(dx, dz);
  if (l > 1e-6) { dx /= l; dz /= l; } else { dx = 0; dz = 1; }
  const sx = -dz, sz = dx;
  const C = VEIN_CHUNKS, out = [];
  for (let i = 0; i < n; i++) {
    const across = (2 * rand() - 1) * C.spread, high = (2 * rand() - 1) * C.spread;
    const o = C.out[0] + rand() * (C.out[1] - C.out[0]), a = (2 * rand() - 1) * C.side, u = C.up[0] + rand() * (C.up[1] - C.up[0]);
    const p = [at[0] + dx * C.face + sx * across, at[1] + high, at[2] + dz * C.face + sz * across];
    const v = [dx * o + sx * a, u, dz * o + sz * a];
    const down = chunkLandingOf(p, v, floor, ground);
    out.push({ p, v, t: 0, rest: -1, land: down.t, floor: down.y });
  }
  return out;
}

const arcY = (p, v, t) => p[1] + v[1] * t - 0.5 * VEIN_CHUNKS.gravity * t * t;
const LAND_STEPS = 64, LAND_HALVINGS = 24;
/**
 * @param {ArrayLike<number>} p
 * @param {ArrayLike<number>} v
 * @param {number} floor
 * @param {((x: number, z: number) => number)|null} [ground]
 */
export function chunkLandingOf(p, v, floor, ground = null) {
  const g = VEIN_CHUNKS.gravity, T = VEIN_CHUNKS.flyMaxS;
  if (!ground) {
    const disc = v[1] * v[1] + 2 * g * (p[1] - floor);
    const t = disc > 0 ? (v[1] + Math.sqrt(disc)) / g : 0;
    return t < T ? { t, y: floor } : { t: T, y: arcY(p, v, T) };
  }
  const over = (t) => arcY(p, v, t) - ground(p[0] + v[0] * t, p[2] + v[2] * t);
  if (!(over(0) > 0)) return { t: 0, y: Math.max(p[1], ground(p[0], p[2])) };
  let a = 0;
  for (let k = 1; k <= LAND_STEPS; k++) {
    let b = (T * k) / LAND_STEPS;
    if (!(over(b) > 0)) {
      for (let i = 0; i < LAND_HALVINGS; i++) { const m = (a + b) / 2; if (over(m) > 0) a = m; else b = m; }
      return { t: b, y: ground(p[0] + v[0] * b, p[2] + v[2] * b) };
    }
    a = b;
  }
  return { t: T, y: arcY(p, v, T) };
}

// A chunk lands at the exact moment inside the step, so its place is the same at any frame rate.
export function stepChunk(c, dt) {
  const C = VEIN_CHUNKS;
  if (!(dt > 0)) return c.rest < C.restS + C.sinkS;
  if (c.rest < 0) {
    const g = C.gravity;
    const left = c.land - c.t;
    const s = left <= dt ? Math.max(0, left) : dt;
    c.p[0] += c.v[0] * s; c.p[2] += c.v[2] * s;
    c.p[1] += c.v[1] * s - 0.5 * g * s * s;
    c.v[1] -= g * s;
    if (left > dt) { c.t += s; return true; }
    c.t = c.land;
    c.p[1] = c.floor;
    c.rest = dt - s;
    return c.rest < C.restS + C.sinkS;
  }
  c.rest += dt;
  return c.rest < C.restS + C.sinkS;
}

export const chunkSink = (c, h) => (c.rest < VEIN_CHUNKS.restS ? 0 : Math.min(1, (c.rest - VEIN_CHUNKS.restS) / VEIN_CHUNKS.sinkS) * h);

// The pixel walk culls a batch by this box, so it must hold every place a chunk can be.
export function chunkBox(at, floor, h, w = 0) {
  const C = VEIN_CHUNKS, g = C.gravity;
  const drop = Math.max(0, at[1] + C.spread - floor);
  const flight = Math.min(C.flyMaxS, (C.up[1] + Math.sqrt(C.up[1] * C.up[1] + 2 * g * drop)) / g);
  const r = C.face + C.spread + Math.hypot(C.out[1], C.side) * flight + w / 2;
  const rise = C.spread + (C.up[1] * C.up[1]) / (2 * g);
  return [at[0] - r, Math.min(floor, at[1]) - h, at[2] - r, at[0] + r, at[1] + rise + h, at[2] + r];
}
