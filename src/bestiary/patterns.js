// @ts-check
// The bullet pattern library: seeded shot patterns any kit enemy (and the Cromwark judge) fires. Pure and seeded, so
// every machine builds the same shots from the same seed; the wire carries only the seed (`wz`, ai/puppetBlows.js).
// Card: tools/codex/cards/bestiary-moves-and-combos.md.

const TAU = Math.PI * 2;

/** @typedef {{ origin: number[], yaw: number, start: number, speed: number, life: number, r: number, damage: number,
 *   colour?: number[] }} Shot */
/** @typedef {{ origin: number[], yaw: number, seed?: number, count?: number, speed?: number, spread?: number,
 *   colour?: number[], start?: number, life?: number, r?: number, damage?: number, from?: number, waves?: number,
 *   waveGap?: number, twist?: number, interval?: number }} PatternOpts */

export const PATTERN_ORB_RADIUS = 0.275;

/** Each pattern's defaults: shots, speed (m/s), spread (radians, or metres for a wall), life (s). */
export const PATTERNS = Object.freeze({
  fan: Object.freeze({ count: 5, speed: 6, spread: 1.0, life: 2.5, damage: 0.05 }),
  spiral: Object.freeze({ count: 12, speed: 4.5, spread: TAU / 6, life: 3, damage: 0.04, interval: 0.08 }),
  ring: Object.freeze({ count: 12, speed: 4.5, spread: TAU, life: 3, damage: 0.045, waves: 1, waveGap: 0.75, twist: 0.5, from: 1 }),
  wall: Object.freeze({ count: 7, speed: 4, spread: 1.2, life: 3, damage: 0.05 }),
  volley: Object.freeze({ count: 4, speed: 8, spread: 0.12, life: 2, damage: 0.06, interval: 0.22 }),
});
export const PATTERN_KINDS = Object.freeze(/** @type {Array<keyof typeof PATTERNS>} */ (Object.keys(PATTERNS)));

/** A seeded generator in [0, 1) (xorshift32). @param {number} seed */
export function patternRng(seed) {
  // A murmur3 finaliser first, so near seeds (serials 1, 2, 3) start far apart.
  let s = seed >>> 0;
  s = Math.imul(s ^ (s >>> 16), 0x85ebca6b) >>> 0; s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35) >>> 0; s = (s ^ (s >>> 16)) >>> 0;
  if (!s) s = 0x9e3779b9;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/**
 * The shots of one pattern. `start` is the first shot's delay from the pattern's start; positions follow
 * shotPosition.
 * @param {string} kind
 * @param {PatternOpts} o
 * @returns {Shot[]}
 */
export function patternShots(kind, o) {
  const P = /** @type {any} */ (PATTERNS)[kind];
  if (!P || !o?.origin) return [];
  const n = Math.max(0, Math.min(64, (o.count ?? P.count) | 0));
  const speed = o.speed ?? P.speed, spread = o.spread ?? P.spread, life = o.life ?? P.life;
  const r = o.r ?? PATTERN_ORB_RADIUS, damage = o.damage ?? P.damage, start0 = o.start ?? 0;
  const rnd = patternRng(o.seed ?? 0), yaw = o.yaw, origin = o.origin;
  const at = (dist, a) => [origin[0] + Math.sin(a) * dist, origin[1], origin[2] + Math.cos(a) * dist];
  const shot = (from, a, start) => {
    /** @type {Shot} */
    const s = { origin: from, yaw: a, start, speed, life, r, damage };
    if (o.colour) s.colour = o.colour;
    return s;
  };
  /** @type {Shot[]} */
  const out = [];
  if (kind === 'ring') {
    // Waves of `n` shots evenly about the origin, each wave turned `twist` of a step from the last (the Cromwark
    // judge's ring: twist 0.5, from 1.8, three waves).
    const waves = Math.max(1, (o.waves ?? P.waves) | 0), gap = o.waveGap ?? P.waveGap, twist = o.twist ?? P.twist;
    const from = o.from ?? P.from;
    for (let wave = 0; wave < waves; wave++) for (let i = 0; i < n; i++) {
      const a = yaw + i * TAU / n + wave * (TAU * twist) / n;
      out.push(shot(at(from, a), a, start0 + wave * gap));
    }
    return out;
  }
  if (kind === 'fan') {
    const step = n > 1 ? spread / (n - 1) : 0;
    for (let i = 0; i < n; i++) {
      const jitter = (rnd() - 0.5) * step * 0.5;
      const a = yaw + (n > 1 ? -spread / 2 + i * step : 0) + jitter;
      out.push(shot(at(0.6, a), a, start0));
    }
    return out;
  }
  if (kind === 'spiral') {
    const interval = o.interval ?? P.interval, turn = spread, phase = rnd() * TAU;
    for (let i = 0; i < n; i++) {
      const a = yaw + phase + i * turn;
      out.push(shot(at(0.6, a), a, start0 + i * interval));
    }
    return out;
  }
  if (kind === 'wall') {
    // Side by side across the aim, `spread` metres apart and slid a little, with one gap left open to slip through.
    const gap = n > 2 ? 1 + Math.floor(rnd() * (n - 2)) : -1, slide = (rnd() - 0.5) * spread * 0.5;
    const wx = -Math.cos(yaw), wz = Math.sin(yaw);
    for (let i = 0; i < n; i++) {
      if (i === gap) continue;
      const off = (i - (n - 1) / 2) * spread + slide;
      out.push(shot([origin[0] + wx * off, origin[1], origin[2] + wz * off], yaw, start0));
    }
    return out;
  }
  if (kind === 'volley') {
    const interval = o.interval ?? P.interval;
    for (let i = 0; i < n; i++) {
      const a = yaw + (rnd() - 0.5) * 2 * spread;
      out.push(shot(at(0.6, a), a, start0 + i * interval + rnd() * interval * 0.3));
    }
    return out;
  }
  return out;
}

/** Where a shot is at an age (s) of its pattern. @param {Shot} s @param {number} age */
export function shotPosition(s, age) {
  const d = Math.max(0, age - s.start) * s.speed;
  return [s.origin[0] + Math.sin(s.yaw) * d, s.origin[1] + .8, s.origin[2] + Math.cos(s.yaw) * d];
}

/** Whether a shot crossed a body standing at `feet` between two ages. @param {Shot} s */
export function shotHits(s, age0, age1, feet, height = 1.8) {
  const a = shotPosition(s, age0), b = shotPosition(s, age1);
  if (a[1] + s.r < feet[1] || a[1] - s.r > feet[1] + height) return false;
  const dx = b[0] - a[0], dz = b[2] - a[2], ll = dx * dx + dz * dz;
  const t = ll ? Math.max(0, Math.min(1, ((feet[0] - a[0]) * dx + (feet[2] - a[2]) * dz) / ll)) : 0;
  return Math.hypot(feet[0] - a[0] - dx * t, feet[2] - a[2] - dz * t) <= s.r + .22;
}

/** How long a pattern runs, its last shot spent. @param {Shot[]} shots */
export const patternDuration = (shots) => Math.max(0, ...shots.map((s) => s.start + s.life));
