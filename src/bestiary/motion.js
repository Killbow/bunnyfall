// @ts-check
// Code motion for a poses-mode kit enemy: its five still poses come alive by small offsets and squashes read from
// its tactics state (the wind-up leans back, the strike lunges, a stagger recoils, a walk bobs and sways). A frames-mode
// file (the Sentinel) has its own frames and no code motion. Card: tools/codex/cards/bestiary-pictures.md.
import { kitFileOf } from './registry.js';

export const MOTION = Object.freeze({
  WINDUP_BACK: 0.12,
  WINDUP_SQUASH: 0.05,
  STRIKE_LUNGE: 0.35,
  STRIKE_S: 0.18,
  RECOIL: 0.18,
  HURT_S: 0.25,
  BOB: 0.05,
  SWAY: 0.04,
  STEP_HZ: 2.2,
  DASH_LEAN: 0.15,
});

const STILL = Object.freeze({ dx: 0, dy: 0, dz: 0, lean: 0, sx: 1, sy: 1 });

/**
 * The enemy's offset (metres, world), lean (radians, + forward) and size scale this frame. A file may scale its
 * motion by `pictures.motion: { lunge, bob, ... }` shares.
 * @param {any} entity a foe (with `.ai` and `.entity`, or `.mobileType`)
 * @param {number} now the tactics clock
 * @returns {{ dx: number, dy: number, dz: number, lean: number, sx: number, sy: number }}
 */
export function motionOf(entity, now) {
  const file = kitFileOf(entity?.entity ?? entity);
  if (!file || file.pictures.mode !== 'poses') return STILL;
  const ai = entity?.ai, s = ai?._tac, k = file.pictures.motion ?? {};
  const yaw = ai?.yaw ?? 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
  const out = { dx: 0, dy: 0, dz: 0, lean: 0, sx: 1, sy: 1 };
  const along = (m) => { out.dx += fx * m; out.dz += fz * m; };
  const b = s?.state === 'windup' ? s.blow : null;
  if (b && now < b.land) {
    const t = Math.max(0, Math.min(1, (now - b.start) / Math.max(1e-3, b.land - b.start)));
    along(-MOTION.WINDUP_BACK * t * (k.lean ?? 1));
    out.lean = -0.1 * t * (k.lean ?? 1);
    out.sy = 1 - MOTION.WINDUP_SQUASH * t; out.sx = 1 + MOTION.WINDUP_SQUASH * 0.6 * t;
    return out;
  }
  if (s?.state === 'dash') { out.lean = MOTION.DASH_LEAN * (k.lean ?? 1); return out; }
  const landedAt = s?.landed?.at;
  if (Number.isFinite(landedAt) && now - landedAt >= 0 && now - landedAt < MOTION.STRIKE_S) {
    const u = 1 - (now - landedAt) / MOTION.STRIKE_S;
    along(MOTION.STRIKE_LUNGE * u * (k.lunge ?? 1));
    out.lean = 0.12 * u * (k.lean ?? 1);
    out.sx = 1 + 0.04 * u; out.sy = 1 - 0.03 * u;
    return out;
  }
  if (s?.state === 'staggered' || (ai?.hurtKnock && Number.isFinite(ai.hurtAt) && now - ai.hurtAt < MOTION.HURT_S)) {
    along(-MOTION.RECOIL * (k.recoil ?? 1));
    out.lean = -0.08; out.sx = 1.03;
    return out;
  }
  if (ai?.moving) {
    const ph = now * MOTION.STEP_HZ * Math.PI * 2;
    out.dy = Math.abs(Math.sin(ph)) * MOTION.BOB * (k.bob ?? 1);
    const sway = Math.sin(ph / 2) * MOTION.SWAY * (k.sway ?? 1);
    out.dx += fz * sway; out.dz -= fx * sway;
    out.sy = 1 - 0.015 * Math.abs(Math.cos(ph));
  }
  return out;
}

/** Moves a foe's billboard by its motion (one call where the host sets the batch's origin and size).
 *  @param {any} batch @param {any} f @param {number} now */
export function applyMotion(batch, f, now) {
  const file = batch?.origin ? kitFileOf(f?.entity) : null;
  if (!file) return;
  // A file's wash (`pictures.wash`, `dye`): drawn over its sprite unless the host already washed it (Rodney's blight).
  const w = file.pictures.wash;
  if (w && (batch.tint == null || batch.tint === w)) { batch.tint = w; batch.dye = file.pictures.dye ?? 0; }
  const m = motionOf(f, now);
  if (m === STILL) return;
  const o = batch.origin;
  batch.origin = [o[0] + m.dx, o[1] + m.dy, o[2] + m.dz];
  if (batch.size && (m.sx !== 1 || m.sy !== 1)) batch.size = { w: batch.size.w * m.sx, h: batch.size.h * m.sy };
}
