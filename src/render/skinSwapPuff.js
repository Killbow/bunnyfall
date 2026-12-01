// @ts-check
// A short puff of Daggerfall's magic spell burst (TEXTURE.379, the impact flash) at mid-body when a look swaps skins.
import { IMPACT_FPS } from './flatAnimation.js';

export const PUFF_ARCHIVE = 379;
export const PUFF_RECORD = 1;
export const PUFF_SECONDS = 0.6;
export const PUFF_SCALE = 1.6;
export const PUFFS_MAX = 6;

/** @param {{ renderer?: any, effects: (() => any) | any }} p
 * `effects` is the world's hit-effects pool (or a getter for the live one); it draws and retires the flat. */
export function createSkinSwapPuff({ effects }) {
  /** @type {{ entry: any, age: number }[]} */
  const live = [];
  const pool = () => (typeof effects === 'function' ? effects() : effects);
  return {
    /** @param {number[]} feet @param {number} height */
    at(feet, height) {
      const fx = pool();
      if (!fx || !feet || live.length >= PUFFS_MAX) return;
      const h = Number.isFinite(height) && height > 0 ? height : 1.8;
      try {
        const entry = fx.showMissEffect?.('skinSwap', [feet[0], feet[1] + h / 2, feet[2]], { archive: PUFF_ARCHIVE, record: PUFF_RECORD, fps: IMPACT_FPS, scale: PUFF_SCALE });
        if (entry) live.push({ entry, age: 0 });
      } catch { }
    },
    /** @param {number} dt */
    frame(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i];
        p.age += dt > 0 ? dt : 0;
        // Past its time the flat is made one-shot-less so the pool retires it on its next tick.
        if (p.entry.dead) live.splice(i, 1);
        else if (p.age >= PUFF_SECONDS) { p.entry.anim = null; live.splice(i, 1); }
      }
    },
  };
}

/** Decides when your own skin change earns a puff: the first settled value is the baseline, never a puff. */
export function createOwnPuffGate() {
  let taken = false;
  /** @type {string|null} */
  let last = null;
  return {
    /** @param {string|null} id @param {boolean} known @param {boolean} ready @returns {boolean} */
    step(id, known, ready) {
      if (!known) { taken = false; return false; }
      if (id !== null && !ready) return false;
      if (!taken) { taken = true; last = id; return false; }
      if (id === last) return false;
      last = id;
      return true;
    },
  };
}
