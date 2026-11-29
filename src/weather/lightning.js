// @ts-check
// Lightning strikes: a seeded kind (cloud-to-ground or in-cloud), return strokes, and a stepped channel path.
// Everything derives from the seed, so everyone who sees a strike sees the same channel and flicker.

import { seededRng } from './wind.js';

export const CG_SHARE = 0.3;
export const BOLT_LIFE_S = 1.0;
export const STROKE_DECAY_S = 0.035;
export const GLOW_DECAY_S = 0.18;
export const GLOW_SHARE = 0.18;
export const LEADER_STEP_M = 30;
export const LEADER_KINK = 0.55;
export const BRANCH_CHANCE = 0.14;

/**
 * @param {number} seed
 * @param {'cg'|'ic'} [force]
 */
export function strikeOf(seed, force) {
  const r = seededRng(seed >>> 0);
  const kind = force ?? (r() < CG_SHARE ? 'cg' : 'ic');
  const strokes = [];
  if (kind === 'cg') {
    const n = 2 + Math.floor(r() * 3);
    let t = 0;
    for (let i = 0; i < n; i++) {
      strokes.push({ t, peak: i === 0 ? 1 : 0.45 + 0.4 * r() });
      t += 0.04 + 0.07 * r();
    }
  } else {
    const n = 2 + Math.floor(r() * 4);
    let t = 0;
    for (let i = 0; i < n; i++) {
      strokes.push({ t, peak: 0.35 + 0.45 * r() });
      t += 0.06 + 0.18 * r();
    }
  }
  return { kind, strokes, seed: seed >>> 0 };
}

export function flickerAt(strike, age) {
  if (!(age >= 0) || age >= BOLT_LIFE_S) return 0;
  let b = 0;
  for (const s of strike.strokes) {
    const a = age - s.t;
    if (a < 0) continue;
    b += s.peak * (Math.exp(-a / STROKE_DECAY_S) + GLOW_SHARE * Math.exp(-a / GLOW_DECAY_S));
  }
  return Math.min(1, b);
}

export function boltPath(seed, top, groundY) {
  const r = seededRng((seed ^ 0x5bd1e995) >>> 0);
  const out = [];
  const height = Math.max(1, top[1] - groundY);
  const n = Math.max(6, Math.min(80, Math.round(height / LEADER_STEP_M)));
  const dy = height / n;
  let x = top[0], y = top[1], z = top[2], hx = 0, hz = 0;
  const kink = () => (r() - 0.5) * 2 * LEADER_KINK * dy;
  for (let i = 0; i < n; i++) {
    hx = 0.45 * hx + kink(); hz = 0.45 * hz + kink();
    const ey = i === n - 1 ? groundY : Math.max(groundY, y - ((y - groundY) / (n - i)) * (0.75 + 0.5 * r()));
    const nx = x + hx, nz = z + hz;
    out.push(x, y, z, nx, ey, nz, 1);
    if (i < n * 0.8 && r() < BRANCH_CHANCE) branch(nx, ey, nz, hx, hz, Math.round((n - i) * (0.2 + 0.4 * r())), 0.55, 1);
    x = nx; y = ey; z = nz;
    if (y <= groundY) break;
  }
  function branch(bx, by, bz, px, pz, steps, w, depth) {
    const ox = (r() - 0.5) * 2, oz = (r() - 0.5) * 2, l = Math.hypot(ox, oz) || 1;
    let ax = px * 0.5 + (ox / l) * dy * 0.6, az = pz * 0.5 + (oz / l) * dy * 0.6;
    for (let k = 0; k < steps; k++) {
      ax = 0.5 * ax + kink(); az = 0.5 * az + kink();
      const cx = bx + ax, cz = bz + az, cy = Math.max(groundY + dy, by - dy * (0.4 + 0.5 * r()));
      const wk = w * (1 - k / Math.max(1, steps));
      out.push(bx, by, bz, cx, cy, cz, wk);
      if (depth < 2 && r() < BRANCH_CHANCE * 0.6) branch(cx, cy, cz, ax, az, Math.round((steps - k) * 0.5), wk * 0.6, depth + 1);
      bx = cx; by = cy; bz = cz;
    }
  }
  return new Float32Array(out);
}

export const FLASH_TOWARD_M = 300;
export const FLASH_UP_M = 250;
export const FLASH_RANGE_M = 900;
export const FLASH_REACH_M = 3500;
export const FLASH_COLOR = Object.freeze([0.78, 0.84, 1.0]);
export function createBoltField() {
  const live = [];
  return {
    add(s) {
      if (s.tag) for (let i = live.length - 1; i >= 0; i--) if (live[i].tag === s.tag) live.splice(i, 1);
      const strike = strikeOf(s.seed, s.kind);
      const segs = strike.kind === 'cg' ? boltPath(strike.seed, [s.x, s.baseY, s.z], s.groundY) : null;
      live.push({ ...s, strike, segs });
      if (live.length > 16) live.shift();
      return strike;
    },
    tick(seconds, eye) {
      for (let i = live.length - 1; i >= 0; i--) if (seconds - live[i].at >= BOLT_LIFE_S || seconds < live[i].at - 1) live.splice(i, 1);
      const bolts = [];
      let flash = null, best = 0;
      for (const b of live) {
        const bright = flickerAt(b.strike, seconds - b.at) * (b.strength ?? 1);
        if (bright <= 0) continue;
        if (b.segs) bolts.push(b.color ? { segs: b.segs, bright, color: b.color } : { segs: b.segs, bright });
        if (b.strike.kind !== 'cg' || !eye) continue;
        const d = Math.hypot(b.x - eye[0], b.z - eye[2]);
        const reach = bright * (1 - d / FLASH_REACH_M);
        if (reach > best) {
          best = reach;
          const k = 3 * reach, t = Math.min(d, FLASH_TOWARD_M) / Math.max(d, 1e-6);
          const fc = b.flashColor ?? FLASH_COLOR;
          flash = { x: eye[0] + (b.x - eye[0]) * t, y: eye[1] + FLASH_UP_M, z: eye[2] + (b.z - eye[2]) * t, range: FLASH_RANGE_M, color: [fc[0] * k, fc[1] * k, fc[2] * k] };
        }
      }
      return { bolts, flash };
    },
    count() { return live.length; },
    reset() { live.length = 0; },
  };
}

export const EARTH_R = 6371000;
// Both heights drop by the curvature of the Earth (d^2 / 2R), so a far strike sinks below the horizon.
export function strikeColumn(eye, x, z, baseAbove, eyeHeight) {
  const d = Math.hypot(x - eye[0], z - eye[2]);
  const drop = (d * d) / (2 * EARTH_R);
  return { baseY: eye[1] + baseAbove - drop, groundY: eye[1] - eyeHeight - drop };
}

export const LOCAL_CG_SHARE = 0.6;
export function localStrike(seed, clipClass) {
  const r = seededRng((seed ^ 0x2545f491) >>> 0);
  const far = clipClass === 'roll';
  const distance = far ? 2500 + 5500 * r() : 600 + 3400 * r();
  const bearing = r() * 2 * Math.PI;
  const kind = r() < (far ? CG_SHARE * 0.5 : LOCAL_CG_SHARE) ? 'cg' : 'ic';
  return { dx: Math.sin(bearing) * distance, dz: Math.cos(bearing) * distance, distance, kind };
}

export const STORM_BASE_M = 500;
// A strike thrown while its storm is not the shown one is not drawn. Its count is still followed,
// so a storm shown later does not fire a backlog.
export function createStormLights() {
  const field = createBoltField();
  let seen = null;
  return {
    frame({ seconds, eye, eyeHeight = 1.7, distant = [], player = null, shown = false, test = 0 }) {
      if (test > 0) {
        const x = eye[0] + test, z = eye[2];
        field.add({ x, z, ...strikeColumn(eye, x, z, STORM_BASE_M, eyeHeight), seed: 0x51f15eed, kind: 'cg', strength: 1, at: seconds, tag: 'test' });
      }
      for (const s of distant) {
        const c = strikeColumn(eye, s.x, s.z, STORM_BASE_M, eyeHeight);
        field.add({ x: s.x, z: s.z, ...c, seed: s.seed, kind: s.kind, strength: s.strength ?? 1, at: seconds, ...(s.color ? { color: s.color } : {}), ...(s.flashColor ? { flashColor: s.flashColor } : {}) });
      }
      const count = player?.strikes ?? null;
      if (count !== null && seen !== null && count !== seen && shown) {
        const seed = (Math.imul(count, 0x9e3779b1) ^ Math.floor(seconds * 1000)) >>> 0;
        const l = localStrike(seed, player.lastClipClass);
        const x = eye[0] + l.dx, z = eye[2] + l.dz;
        field.add({ x, z, ...strikeColumn(eye, x, z, STORM_BASE_M, eyeHeight), seed, kind: l.kind, strength: 1, at: seconds });
      }
      seen = count;
      return field.tick(seconds, eye);
    },
    reset() { field.reset(); seen = null; },
  };
}
