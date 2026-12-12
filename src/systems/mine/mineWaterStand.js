// @ts-check
// BUNNYFALL (2026-12-12, frozen and flooded): A FROZEN OR FLOODED CAVERN, on the page (net/mine/mineHazards.js).
// Flooded: the chosen chambers' water squares are laid as the dungeon's own water (setExtraWater, so swimming, breath
// and the underwater murk all hold there) and drawn with the dungeon's water quads; each square's floor is settled on
// the real rock at its chamber's middle. Frozen: below the Upper workings the cold bites a player who is not near a
// lit lamp's chamber (the relay's lamps, `st.lamps`), after a grace on entering the cold. Nothing here goes to the relay.
import { MINE_COLD, mineFloods, floodSurfaceAt } from '../../net/mine/mineHazards.js';
import { mineSituationSpot } from '../../net/mine/mineSituations.js';
import { tierOfRegion } from '../../net/mine/mineTiers.js';
import { t } from '../../ui/textManager.js';

export const MINE_WATER_TEXT = Object.freeze({
  flooded: () => t('mine.flood.in', 'Black water fills the chamber ahead. Ore glints under the surface.'),
  sump: () => t('mine.flood.sump', 'The water here is over your head. Watch your breath.'),
  cold: () => t('mine.cold.in', 'The cold down here bites. Stay near a lit lamp.'),
  bite: () => t('mine.cold.bite', 'The cold gnaws at you.'),
});

/**
 * @param {{ ctx: any, layout: any, k: import('../../net/mine/mineTraits.js').MineTraitK, say: (x: string) => void,
 *   hurt: (share: number, dir: number[], kind: string) => void, now?: () => number }} deps
 */
export function createMineWaterStand({ ctx, layout, k, say, hurt, now = () => performance.now() }) {
  const settle = (/** @type {number[]} */ at) => {
    const d = ctx.collider?.raycast?.([at[0], at[1] + 2, at[2]], [0, -1, 0], 6);
    return Number.isFinite(d) ? at[1] + 2 - d : at[1];
  };
  const floods = k.hazard === 'flood' ? mineFloods(layout, mineSituationSpot(layout)) : [];
  for (const f of floods) f.floor = settle([f.x, f.floor, f.z]);
  const quads = floods.map((f) => ({ x: f.x - f.half, z: f.z - f.half, size: f.half * 2, y: f.floor + f.depth }));
  if (floods.length) {
    ctx.setExtraWater?.((/** @type {number} */ x, /** @type {number} */ z) => floodSurfaceAt(floods, x, z));
    ctx.waterQuads?.push(...quads);
  }
  const told = new Set();
  /** @type {Array<{ s: number, c: number }>} */
  let lamps = [];
  let coldSince = -1, bitAt = -Infinity, toldCold = false;

  // the chamber the player stands in: the nearest middle within its widest radius (and a storey up or down)
  const chamberAt = (/** @type {number[]} */ p) => {
    let best = null, bd = Infinity;
    layout.sections.forEach((/** @type {any} */ sec, /** @type {number} */ s) => sec.chambers.forEach((/** @type {any} */ ch, /** @type {number} */ c) => {
      if (Math.abs(p[1] - ch.c[1]) > MINE_COLD.warmY) return;
      const d = Math.hypot(p[0] - ch.c[0], p[2] - ch.c[2]);
      if (d < bd && d <= Math.max(ch.rx, ch.rz) + 2) { bd = d; best = { s, c }; }
    }));
    return best;
  };
  const warm = (/** @type {number[]} */ p) => lamps.some((l) => {
    const ch = layout.sections[l.s]?.chambers[l.c];
    return ch && Math.abs(p[1] - ch.c[1]) <= MINE_COLD.warmY && Math.hypot(p[0] - ch.c[0], p[2] - ch.c[2]) <= Math.max(MINE_COLD.warmR, Math.max(ch.rx, ch.rz));
  });

  return {
    floods: () => floods,
    state(/** @type {any} */ st) { lamps = Array.isArray(st?.lamps) ? st.lamps : []; },
    frame(/** @type {number[]} */ feet) {
      for (const f of floods) {
        const key = `${f.s}:${f.c}`;
        if (told.has(key) || Math.abs(feet[0] - f.x) > f.half || Math.abs(feet[2] - f.z) > f.half || Math.abs(feet[1] - f.floor) > 4) continue;
        told.add(key);
        say(f.sump ? MINE_WATER_TEXT.sump() : MINE_WATER_TEXT.flooded());
      }
      if (k.hazard !== 'cold') return;
      const at = chamberAt(feet), tNow = now();
      const cold = !!at && tierOfRegion(at.s, layout.sections.length) >= 1 && !warm(feet);
      if (!cold) { coldSince = -1; return; }
      if (coldSince < 0) { coldSince = tNow; if (!toldCold) { toldCold = true; say(MINE_WATER_TEXT.cold()); } return; }
      if (tNow - coldSince < MINE_COLD.waitMs || tNow - bitAt < MINE_COLD.everyMs) return;
      bitAt = tNow;
      say(MINE_WATER_TEXT.bite());
      hurt(MINE_COLD.hurt, [0, 1, 0], 'cold');
    },
    dispose() {
      if (!floods.length) return;
      ctx.setExtraWater?.(null);
      const list = ctx.waterQuads;
      if (Array.isArray(list)) for (const q of quads) { const i = list.indexOf(q); if (i >= 0) list.splice(i, 1); }
    },
  };
}
