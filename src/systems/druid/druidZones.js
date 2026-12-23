// @ts-check
// Spore Bloom: a patch of poison mushrooms on the ground at the caster's feet. Every foe standing in it is hurt each
// tick through the player door (so the foe's owner hears it online). One patch a player: a new bloom replaces the old.
// Numbers: druidIds.js SPORES.
import { playerDoor } from '../../player/playerDoor.js';
import { abilityMayStrike } from '../../combat/abilities/previewHits.js';
import { ART, DRUID_ART_SCALE, SPORES } from './druidIds.js';
import { DW, druidFlat, druidFx, groundUnder } from './druidWorld.js';

/** Damage each tick for a caster level. @param {number} level */
export const sporeTick = (level) => Math.round((SPORES.perTick + SPORES.perTickPerLevel * Math.max(1, level | 0)) * 10) / 10;

/** The caps' places around the patch centre (pure, for tests). @param {number} n @param {number} r */
export function capRing(n, r) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.4;
    const rr = r * (i % 2 ? 0.45 : 0.85);
    out.push([Math.sin(a) * rr, Math.cos(a) * rr]);
  }
  return out;
}

function endPatch(/** @type {any} */ z) {
  for (const f of z.flats) f?.retire?.();
  z.flats.length = 0;
}

/** A bloom at the feet. @param {number[]} feet @param {number} level */
export function bloomAt(feet, level) {
  for (const z of DW.patches) endPatch(z);
  DW.patches.length = 0;
  const ground = groundUnder(feet) ?? feet[1];
  const at = [feet[0], ground, feet[2]];
  const z = { at, until: DW.clock + SPORES.seconds, next: DW.clock + SPORES.tickS, flats: /** @type {any[]} */ ([]), power: sporeTick(level), placed: false, smoke: 0 };
  for (const [dx, dz] of capRing(SPORES.caps, SPORES.radius)) {
    const p = [at[0] + dx, at[1], at[2] + dz];
    const flat = druidFlat(ART.mushroom, p, 0.55);
    if (flat) z.flats.push({ flat, p, retire: () => flat.retire() });
  }
  const puff = druidFlat(ART.puff, [at[0], at[1] + 1, at[2]], DRUID_ART_SCALE.puff);
  if (puff) z.flats.push({ flat: puff, p: [at[0], at[1], at[2]], retire: () => puff.retire() });
  DW.patches.push(/** @type {any} */ (z));
  druidFx('smoke', at, { ground: at[1], r: SPORES.radius, material: 'leaf' });
  return z;
}

const inside = (/** @type {number[]} */ f, /** @type {number[]} */ at) => Math.hypot(f[0] - at[0], f[2] - at[2]) <= SPORES.radius && Math.abs(f[1] - at[1]) < 2.5;

/** Ticks every patch. Returns how many foes were hurt this step. @param {number} _dt */
export function zonesStep(_dt) {
  let hurt = 0;
  const door = playerDoor();
  for (let i = DW.patches.length - 1; i >= 0; i--) {
    const z = /** @type {any} */ (DW.patches[i]);
    // The caps stand on the ground once their art has a size.
    if (!z.placed) {
      let all = true;
      for (const c of z.flats) {
        const s = c.flat?.size?.();
        if (!s) { all = false; continue; }
        const g = groundUnder([c.p[0], z.at[1] + 1, c.p[2]], 3) ?? z.at[1];
        c.flat.move([c.p[0], g + s.h / 2, c.p[2]]);
      }
      z.placed = all;
    }
    if (DW.clock >= z.until) { endPatch(z); DW.patches.splice(i, 1); druidFx('smoke', z.at, { ground: z.at[1], r: 1.5, material: 'leaf' }); continue; }
    if ((z.smoke = (z.smoke ?? 0) + _dt) > 2.5) { z.smoke = 0; druidFx('smoke', z.at, { ground: z.at[1], r: SPORES.radius * 0.8, material: 'leaf' }); }
    if (DW.clock < z.next || !door) continue;
    z.next = DW.clock + SPORES.tickS;
    for (const t of door.foes?.() ?? []) {
      const f = t?.ai?.feet;
      if (!f || t.dead || !abilityMayStrike(t) || !inside(f, z.at)) continue;
      door.hurtFoe?.(t, z.power);
      hurt++;
    }
  }
  return hurt;
}
