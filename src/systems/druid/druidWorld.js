// @ts-check
// What the druid kit leaves in the scene: spore patches and the talking flower, in scene metres. A floating-origin
// shift moves them (shiftDruids, from magic/hostMagic.js) and a new scene (another collider) clears them. Effects
// and flats go through the player door, so they work outdoors, indoors and in dungeons alike.
import { playerDoor } from '../../player/playerDoor.js';

export const DW = {
  clock: 0,
  /** @type {any} */ collider: null,
  /** @type {Array<{ at: number[], until: number, next: number, flats: any[], power: number }>} */ patches: [],
  /** @type {any} */ flower: null,
  /** @type {Array<() => void>} */ onClear: [],
};

export const druidSay = (/** @type {string} */ line) => { if (line) playerDoor()?.say?.(line); };
export const druidFx = (/** @type {string} */ recipe, /** @type {number[]} */ at, /** @type {any} */ o = {}) => {
  if (Array.isArray(at) && at.every(Number.isFinite)) playerDoor()?.fx?.(recipe, at, o);
};
/** A world flat that can move, or null when no scene host is up. @param {readonly number[]} art @param {number[]} at */
export function druidFlat(art, at, scale = 1) {
  try { return playerDoor()?.flat?.(art[0], at, { record: art[1], scale, fps: 4 }) ?? null; } catch { return null; }
}

/** The ground under a point (meshes first, then the terrain), or null. @param {number[]} p */
export function groundUnder(p, reach = 6) {
  const c = DW.collider;
  if (!c || !p) return null;
  let best = null;
  try {
    const h = c.surfaceHit?.([p[0], p[1] + 0.3, p[2]], [0, -1, 0], reach + 0.3);
    if (h && Number.isFinite(h.dist)) best = p[1] + 0.3 - h.dist;
    else {
      const d = c.raycast?.([p[0], p[1] + 0.3, p[2]], [0, -1, 0], reach + 0.3);
      if (Number.isFinite(d)) best = p[1] + 0.3 - d;
    }
  } catch { }
  const t = c.heightAt?.(p[0], p[2]);
  if (Number.isFinite(t) && t <= p[1] + 0.3 && (best == null || t > best)) best = t;
  return best;
}

function clearScene() {
  for (const z of DW.patches) for (const f of z.flats) f?.retire?.();
  DW.patches.length = 0;
  for (const fn of DW.onClear) { try { fn(); } catch { } }
}

/** Called every step with the player's collider: a new one means a new scene, which drops what was left behind. */
export function druidWorldStep(/** @type {any} */ collider, /** @type {number} */ dt) {
  DW.clock += dt;
  if (collider !== DW.collider) { if (DW.collider) clearScene(); DW.collider = collider; }
}

const shift3 = (/** @type {number[] | null | undefined} */ p, /** @type {number[]} */ o) => { if (p) { p[0] += o[0]; p[1] += o[1]; p[2] += o[2]; } };
/** A floating-origin shift: every scene position here follows it. @param {number[]} o */
export function shiftDruids(o) {
  if (!Array.isArray(o)) return;
  for (const z of DW.patches) { shift3(z.at, o); for (const f of z.flats ?? []) shift3(f.p, o); }
  shift3(DW.flower?.at, o);
}
