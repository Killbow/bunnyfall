// @ts-check
// The traversal toys' effects (systems/gadgets/), drawn from the spell impact engine's sparks, rings, ribbons and
// lights: firework bursts and rocket trails, the gust bomb's gale, the blink stone's flash, zipline ropes and the
// glider's wind. The engine adds light, so every look is bright; the rope is a glinting line, not a dark cord.
import { FX_SHAPE } from './spellImpactFx.js';

const TAU = Math.PI * 2;
const look = (/** @type {number[]} */ main, /** @type {number[]} */ hot, range = 7) => Object.freeze({
  hot, main, end: main.map((c) => c * 0.25), light: main.map((c) => c * 1.6), range, lightS: 0.5,
});
export const FIREWORK_LOOKS = Object.freeze([
  look([1, 0.25, 0.2], [1, 0.85, 0.7], 14), look([0.3, 1, 0.35], [0.85, 1, 0.8], 14), look([0.35, 0.55, 1], [0.8, 0.9, 1], 14),
  look([1, 0.85, 0.2], [1, 1, 0.8], 14), look([0.9, 0.3, 1], [1, 0.8, 1], 14), look([1, 0.55, 0.85], [1, 0.9, 0.95], 14),
]);
const WIND = look([0.75, 0.85, 0.95], [1, 1, 1], 4);
const BLINK = look([0.5, 0.65, 1], [0.9, 0.95, 1], 6);
const ROPE = Object.freeze({ hot: [0.3, 0.25, 0.17], main: [0.2, 0.16, 0.1], end: [0.1, 0.08, 0.04], light: [0, 0, 0], range: 1, lightS: 0.1 });
const DUST = look([0.62, 0.54, 0.42], [0.8, 0.74, 0.62], 2);
const SPARK = look([1, 0.75, 0.35], [1, 0.95, 0.8], 3);

/**
 * One gadget effect. `o.kind` picks it; `o.c` is a firework colour, `o.to` a rope's far end, `o.r` a radius.
 * @param {any} fx the SpellImpactFx engine @param {number[]} at @param {any} o
 */
export function drawGadgetFx(fx, at, o) {
  const R = (/** @type {number} */ a, /** @type {number} */ b) => fx.r(a, b);
  const flare = (/** @type {any} */ L, /** @type {number[]} */ p, /** @type {number} */ w, /** @type {number} */ life, /** @type {number} */ I) => fx._part(L, p, [0, 0, 0], { life, w, w1: 1.8, g: 0, shape: FX_SHAPE.flare, streak: 0, I });
  switch (o?.kind) {
    case 'burst': {
      const L = FIREWORK_LOOKS[Math.abs(Math.trunc(o.c ?? 0)) % FIREWORK_LOOKS.length];
      const n = Math.max(10, Math.min(120, Math.trunc(o.n ?? 70)));
      for (let i = 0; i < n; i++) {
        const a = R(0, TAU), z = R(-1, 1), s = Math.sqrt(1 - z * z), sp = R(8, 12);
        fx._part(L, at, [Math.cos(a) * s * sp, z * sp, Math.sin(a) * s * sp], { life: R(1.3, 2.1), w: R(0.05, 0.08), g: 3, drag: 1.3, streak: 0.12, maxLen: 1.2, flick: 0.5, I: R(1.4, 2) });
      }
      flare(L, at, 3, 0.35, 2.2);
      fx._light(L, at, 1.6, { life: 0.9 });
      return true;
    }
    case 'rocket':
      fx._part(SPARK, at, [R(-0.6, 0.6), R(-2, -0.5), R(-0.6, 0.6)], { life: R(0.3, 0.55), w: R(0.03, 0.05), g: 4, drag: 1, streak: 0.05, flick: 0.6, I: 1.6 });
      return true;
    case 'gust': {
      const r = Math.max(1, Math.min(8, Number(o.r) || 5));
      const gy = Number.isFinite(o.ground) ? Math.min(o.ground, at[1]) : at[1];
      fx._decal(WIND, [at[0], gy + 0.04, at[2]], { shape: FX_SHAPE.ring, r0: 0.2, r1: r, life: 0.45, band: 0.22, I: 1.1 });
      for (let i = 0; i < 40; i++) {
        const a = R(0, TAU), sp = R(7, 12);
        fx._part(WIND, [at[0], at[1] + R(0, 0.6), at[2]], [Math.cos(a) * sp, R(0.5, 4), Math.sin(a) * sp], { life: R(0.35, 0.6), w: R(0.03, 0.05), g: 1, drag: 1.4, streak: 0.14, maxLen: 1, I: R(0.9, 1.3) });
      }
      flare(WIND, at, 1.6, 0.25, 1.4);
      return true;
    }
    case 'blink': {
      for (let i = 0; i < 26; i++) {
        const a = R(0, TAU), up = R(0.5, 3);
        fx._part(BLINK, [at[0], at[1] + R(0, 1.6), at[2]], [Math.cos(a) * R(0.5, 2), up, Math.sin(a) * R(0.5, 2)], { life: R(0.4, 0.8), w: R(0.03, 0.05), g: -1, drag: 1.5, streak: 0.06, flick: 0.5, I: 1.6 });
      }
      flare(BLINK, [at[0], at[1] + 0.9, at[2]], 1.4, 0.3, 1.8);
      fx._light(BLINK, at, 0.8, { life: 0.35 });
      return true;
    }
    case 'rope': {
      const to = o.to;
      if (!Array.isArray(to) || to.length < 3) return false;
      fx._ribbon(ROPE, at, to, 0.025, 0, Math.max(0.03, Math.min(0.2, o.life ?? 0.06)));
      return true;
    }
    case 'glide':
      fx._part(WIND, at, [R(-0.4, 0.4), R(-0.2, 0.2), R(-0.4, 0.4)], { life: R(0.25, 0.4), w: R(0.015, 0.025), g: 0, drag: 2, streak: 0.2, maxLen: 0.8, I: 0.7 });
      return true;
    case 'dust': {
      for (let i = 0; i < 10; i++) {
        const a = R(0, TAU), sp = R(0.5, 2);
        fx._part(DUST, [at[0], at[1] + 0.05, at[2]], [Math.cos(a) * sp, R(0.3, 1.2), Math.sin(a) * sp], { life: R(0.4, 0.8), w: R(0.08, 0.16), w1: 2, g: 0.5, drag: 2, streak: 0, shape: FX_SHAPE.flare, I: 0.35 });
      }
      return true;
    }
    case 'spark':
      fx._part(SPARK, at, [0, 0, 0], { life: 0.2, w: 0.04, g: 0, drag: 0, streak: 0, I: 1.2 });
      return true;
    default: return false;
  }
}
