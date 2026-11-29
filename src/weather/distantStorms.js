// @ts-check
import { seededRng } from './wind.js';
import { AMBIENT_SOUNDS } from '../audio/ambientEffects.js';
import { envelope, SYSTEM_TYPES, radialOf, insideClip } from './weatherMap.js';
import { strikeOf, flickerAt, BOLT_LIFE_S } from './lightning.js';

export const SPEED_OF_SOUND = 343;
export const THUNDER_AUDIBLE_M = 25000;
export const THUNDER_CRACK_M = 4000;
export const STRIKES_PER_MINUTE = 0.15;
export const BOLT_SECONDS = BOLT_LIFE_S;
export const STRIKE_SPREAD = 0.7;

export function strikeSeed(id, minute) {
  return (hashId(id) ^ Math.imul(Math.round(minute * 4096), 0x27d4eb2d)) >>> 0;
}
export function strikePlace(seed, x, z, core) {
  const r = seededRng((seed ^ 0x68e31da4) >>> 0);
  const a = r() * 2 * Math.PI, d = Math.sqrt(r()) * core * STRIKE_SPREAD;
  return [x + Math.cos(a) * d, z + Math.sin(a) * d];
}
export const THUNDER_LATE_SECONDS = 1;
export const STRIKE_BACKLOG_MINUTES = 5;
const [, CLIP_THUNDER, CLIP_ROLL] = AMBIENT_SOUNDS.storm;

function hashId(id) {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function strikesIn(id, m0, m1, envAt) {
  const out = [];
  if (!(m1 > m0)) return out;
  const seed = hashId(id);
  for (let k = Math.floor(m0); k <= Math.floor(m1); k++) {
    const r = seededRng((seed ^ Math.imul(k, 0x9e3779b1)) >>> 0);
    const lambda = STRIKES_PER_MINUTE * Math.max(0, envAt(k + 0.5));
    let n = 0;
    for (let p = r(), limit = Math.exp(-lambda); p > limit; p *= r()) n++;
    const at = Array.from({ length: n }, () => k + r()).sort((a, b) => a - b);
    for (const t of at) if (t > m0 && t <= m1) out.push(t);
  }
  return out;
}

export function thunderOf(distance) {
  const d = Math.max(0, distance);
  if (d >= THUNDER_AUDIBLE_M) return null;
  const v = 1 - d / THUNDER_AUDIBLE_M;
  return { delay: d / SPEED_OF_SOUND, volume: v * v, clip: d < THUNDER_CRACK_M ? CLIP_THUNDER : CLIP_ROLL };
}

export const THUNDER_SOURCE_M = 13;
export function thunderSourceAt(cam, x, z) {
  const dx = x - cam[0], dz = z - cam[2], l = Math.hypot(dx, dz) || 1;
  return [cam[0] + (dx / l) * THUNDER_SOURCE_M, cam[1] + 6, cam[2] + (dz / l) * THUNDER_SOURCE_M];
}

const strikesAt = (ground, x, z, minutes) => (ground.strikes ? ground.strikes(x, z, minutes) : ground('thunder', x, z, minutes) === 'thunder');
export function createDistantStorms() {
  let last = null;
  let bolt = null;
  const heard = [];
  return {
    tick({ systems = [], at, minutes, seconds, ground = null }) {
      if (last === null || minutes < last || minutes - last > STRIKE_BACKLOG_MINUTES) last = minutes;
      const fired = [];
      for (const s of systems) {
        if (s.type !== 'thunder') continue;
        if (ground && !strikesAt(ground, s.x, s.z, minutes)) continue;
        // A storm directly overhead belongs to the classic strobe and ambient thunder, not to this module.
        if (radialOf(s, at[0], at[1]) < s.bands[0][0] && insideClip(s, at[0], at[1])) continue;
        const envAt = (m) => envelope(SYSTEM_TYPES.thunder, (m - s.bornAt) / s.life);
        for (const t of strikesIn(s.id, last, minutes, envAt)) {
          const seed = strikeSeed(s.id, t), strike = strikeOf(seed);
          const [px, pz] = strikePlace(seed, s.x, s.z, s.bands[0][0]);
          // A strike lands only where its storm is drawn: inside the front core clip and not over snow ground.
          if (!insideClip(s, px, pz)) continue;
          if (ground && !strikesAt(ground, px, pz, minutes)) continue;
          bolt = { x: s.x, z: s.z, r: s.bands[0][0], strength: envAt(t), at: seconds, strike };
          fired.push({ x: px, z: pz, seed, kind: strike.kind, strength: envAt(t) });
          const th = thunderOf(Math.hypot(px - at[0], pz - at[1]));
          if (th) heard.push({ due: seconds + th.delay, clip: th.clip, volume: th.volume * envAt(t), x: px, z: pz });
        }
      }
      last = minutes;
      const sounds = [];
      // Thunder due more than THUNDER_LATE_SECONDS ago is dropped, not played in one burst after frames stop.
      for (let i = heard.length - 1; i >= 0; i--) {
        if (heard[i].due > seconds) continue;
        const [h] = heard.splice(i, 1);
        if (seconds - h.due <= THUNDER_LATE_SECONDS) sounds.push(h);
      }
      sounds.reverse();
      const age = bolt ? seconds - bolt.at : Infinity;
      const glow = age >= 0 && age < BOLT_SECONDS ? bolt.strength * flickerAt(bolt.strike, age) : 0;
      const lit = glow > 0 ? { x: bolt.x, z: bolt.z, r: bolt.r, strength: glow } : null;
      return { bolt: lit, sounds: sounds.map(({ clip, volume, x, z }) => ({ clip, volume, x, z })), strikes: fired };
    },
    pending() { return heard.length; },
    reset() { last = null; bolt = null; heard.length = 0; },
  };
}
