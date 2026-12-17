// @ts-check
// WILD LANDS PART 4: the landmarks' moods. The Beacon burns from dusk to dawn and in foul weather: a great fire on its
// cage and a light that reaches the rocks below. The Crown's ravens wheel round its broken keep by day, the same
// flight for the same moment on every client (a pure function of the minute), only near enough to see them.
// Each built pixel holding a landmark carries what landmarkPixel.js stood (site, seat y, meta).
import { FIRE_FLAT } from '../../systems/survival/camp.js';
import { createLandmarkRestInfo } from './landmarkRestInfo.js';

/** The ravens' generated sprite (two wing frames), as records 0 and 1. */
export const RAVEN_ARCHIVE = 9304;
const RAVEN_PX = 32;
const RAVEN_SIZE = { w: 1.8, h: 0.9 };
const RAVEN_REACH = 1500;
const FIRE_H = 13;   // a beacon fire: taller than a camp's, to read from afar
const FIRE_LIGHT = { range: 70, color: [1.0, 0.62, 0.28] };

/** Lit before 06:00, from 19:00, or in rain or a storm. @param {number} minutes of the day @param {string | null | undefined} weather */
export const beaconLit = (minutes, weather) => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return m < 6 * 60 || m >= 19 * 60 || weather === 'storm' || weather === 'rain';
};
/** Ravens fly by day. @param {number} minutes */
export const ravensOut = (minutes) => { const m = ((minutes % 1440) + 1440) % 1440; return m >= 6 * 60 && m < 19 * 60; };

/** Each raven's own phase, speed, lean and height from its index. @param {number} i */
const bird = (i) => { const h = Math.sin(i * 12.9898 + 4.1) * 43758.5453; const f = h - Math.floor(h); return { a0: f * Math.PI * 2, w: 0.25 + 0.2 * ((f * 7) % 1), dr: ((f * 13) % 1) * 8 - 4, dy: ((f * 31) % 1) * 18 - 6, bob: 0.6 + ((f * 3) % 1) }; };

/**
 * Where n ravens are at time t (seconds), circling the roost: within roost.r ± 5 m across, a little above and below it.
 * @param {number} t @param {{x: number, y: number, z: number, r: number}} roost @param {number} n
 * @returns {number[][]}
 */
export function ravenPositions(t, roost, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const b = bird(i), a = b.a0 + t * b.w * (i % 2 ? 1 : -1), r = roost.r + b.dr;
    out.push([roost.x + Math.cos(a) * r, roost.y + b.dy + Math.sin(t * b.bob + i) * 2, roost.z + Math.sin(a) * r]);
  }
  return out;
}

/** The raven sprite: a black bird seen from below, wings up and wings level. */
export function ravenArt() {
  return [0, 1].map((frame) => {
    const data = new Uint8Array(RAVEN_PX * RAVEN_PX * 4), c = RAVEN_PX / 2;
    const put = (/** @type {number} */ x, /** @type {number} */ y) => {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= RAVEN_PX || y >= RAVEN_PX) return;
      const i = (y * RAVEN_PX + x) * 4; data[i] = 14; data[i + 1] = 12; data[i + 2] = 16; data[i + 3] = 255;
    };
    for (let x = -3; x <= 3; x++) for (let y = -2; y <= 2; y++) if (x * x / 9 + y * y / 4 <= 1) put(c + x, c + y);   // body
    for (let s = -1; s <= 1; s += 2) {
      for (let k = 0; k <= 13; k++) {
        const lift = frame === 0 ? -k * 0.55 : k * 0.12, th = Math.max(0.6, 2.2 - k * 0.14);
        for (let y = -th; y <= th; y += 0.5) put(c + s * (3 + k), c + lift + y);
      }
    }
    for (let k = 0; k < 4; k++) for (let y = -1 - k * 0.4; y <= 1 + k * 0.4; y += 0.5) put(c - 4 - k, c + y);   // tail
    return { width: RAVEN_PX, height: RAVEN_PX, data };
  });
}

/**
 * @param {{ renderer: any, built: Map<string, any>, state: any, minutes: () => number, weather: () => string | null,
 *   eye: () => number[] | null, getTexture?: (a: number) => any, uploadRecordFrame?: Function,
 *   outdoors?: () => boolean, say?: (text: string) => void }} deps
 */
export function createLandmarkMoods({ renderer, built, state, minutes, weather, eye, getTexture, uploadRecordFrame, outdoors = () => true, say }) {
  // WORLD-04: the rest spots by the landmarks answer a press with the landmark's line (landmarkRestInfo.js).
  if (say) createLandmarkRestInfo({ built, state, eye, outdoors, say, today: () => Math.floor(minutes() / 1440) });
  // The fire's sprite is loaded from its archive before any frame is uploaded or a batch made (else it draws nothing).
  /** @type {{count: number, size: {w: number, h: number}} | null} */
  let fireArt = getTexture ? null : { count: 1, size: { w: FIRE_H * 0.75, h: FIRE_H } };
  let fireLoading = false;
  const loadFire = () => {
    if (fireArt || fireLoading || !getTexture) return;
    fireLoading = true;
    Promise.resolve(getTexture(FIRE_FLAT.archive)).then((tex) => {
      if (!tex) return;
      const count = tex.getFrameCount?.(FIRE_FLAT.record) ?? 1;
      for (let i = 0; i < count; i++) uploadRecordFrame?.(FIRE_FLAT.archive, FIRE_FLAT.record, i);
      const s = tex.getSize?.(FIRE_FLAT.record);
      fireArt = { count, size: { w: s ? FIRE_H * s.width / s.height : FIRE_H * 0.75, h: FIRE_H } };
    }).catch((e) => console.warn('[landmarks] the beacon fire would not load', e));
  };
  /** @type {Map<string, any>} */
  const fires = new Map();
  /** @type {Map<string, any>} */
  const flocks = new Map();
  let seconds = 0, uploaded = false;
  const t3 = [0, 0, 0];
  /** @type {any[]} */
  let lights = [];
  const at = (/** @type {any} */ stood, /** @type {{x: number, y: number, z: number}} */ p) => {
    const s = stood.site, c = Math.cos(s.yaw), n = Math.sin(s.yaw), t = state.pixelTranslation(s.px, s.py, t3);
    return [t[0] + s.x + c * p.x + n * p.z, t[1] + stood.y + p.y, t[2] + s.z - n * p.x + c * p.z];
  };
  const drop = (/** @type {Map<string, any>} */ m, /** @type {string} */ k) => { const b = m.get(k); if (b) renderer.destroyBillboardBatch?.(b); m.delete(k); };
  return {
    /** @param {number} dt */
    tick(dt) {
      seconds += dt;
      const min = minutes(), lit = beaconLit(min, weather()), out = ravensOut(min), e = eye();
      const seenFires = new Set(), seenFlocks = new Set();
      lights = [];
      for (const p of built.values()) {
        for (const stood of p.landmarks ?? []) {
          const s = stood.site;
          if (s.kind === 'beacon' && lit && stood.meta?.flame) {
            const f = at(stood, stood.meta.flame);
            loadFire();
            let b = fires.get(s.id);
            if (!b && fireArt) {
              if (!getTexture) uploadRecordFrame?.(FIRE_FLAT.archive, FIRE_FLAT.record, 0);
              b = renderer.createBillboardBatch(FIRE_FLAT.archive, FIRE_FLAT.record, fireArt.size, [[0, 0, 0]]);
              fires.set(s.id, b);
            }
            if (b && fireArt) {
              b.origin = [f[0], f[1] + fireArt.size.h / 2, f[2]];
              b.frame = Math.floor(seconds * 8) % fireArt.count;   // the flames dance
              seenFires.add(s.id);
            }
            lights.push({ x: f[0], y: f[1] + FIRE_H, z: f[2], range: FIRE_LIGHT.range, color: FIRE_LIGHT.color });
          }
          const roost = stood.meta?.roost;
          if (roost && out && e) {
            const r = at(stood, roost);
            if (Math.hypot(r[0] - e[0], r[2] - e[2]) > RAVEN_REACH) continue;
            if (!uploaded) { uploaded = true; ravenArt().forEach((pic, rec) => renderer.uploadTexture(RAVEN_ARCHIVE, rec, { width: pic.width, height: pic.height, colors: pic.data }, { cutout: true })); }
            const n = 12 + (s.px * 7 + s.py * 3) % 9;
            const pts = ravenPositions(seconds, { x: r[0], y: r[1], z: r[2], r: roost.r }, n);
            let b = flocks.get(s.id);
            if (!b) { b = renderer.createBillboardBatch(RAVEN_ARCHIVE, 0, RAVEN_SIZE, pts, { dynamic: true }); flocks.set(s.id, b); }
            else renderer.moveBillboardBatch(b, pts);
            b.record = Math.floor(seconds * 7) % 2;   // the wings beat
            seenFlocks.add(s.id);
          }
        }
      }
      for (const k of [...fires.keys()]) if (!seenFires.has(k)) drop(fires, k);
      for (const k of [...flocks.keys()]) if (!seenFlocks.has(k)) drop(flocks, k);
    },
    batches: () => [...fires.values(), ...flocks.values()],
    lights: () => lights,
    dispose() { for (const k of [...fires.keys()]) drop(fires, k); for (const k of [...flocks.keys()]) drop(flocks, k); },
  };
}
