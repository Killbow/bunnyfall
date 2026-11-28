import { STROKE, strokeTempoScale, strokeFatigueCost, strokeDirection, strokeVelocity } from '../world/deepWaterSwim.js';
import { maxFatigue } from '../characters/statMods.js';
import { EXACT_SWEEP_MAX } from '../player/collider.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const STROKE_PIECES_MAX = 8;
// A stroke longer than EXACT_SWEEP_MAX goes to the collider in pieces, because move() sweeps exactly only up to
// that length.
function strokeMove(col, p, dx, dy, dz) {
  const m = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
  const n = Number.isFinite(m) ? Math.min(STROKE_PIECES_MAX, Math.max(1, Math.ceil(m / EXACT_SWEEP_MAX))) : 1;
  for (let i = 0; i < n; i++) col.move(p.pos, dx / n, dy / n, dz / n, p.height, false);
}
export const SEAFLOOR_CLEARANCE = STROKE.seafloorClearance;
export const MAX_TERRAIN_CLAMP_CORRECTION = STROKE.maxShoreClampCorrection;

/**
 * @param {object} deps
 * @param {() => object} deps.settings
 * @param {object|(() => object)} deps.collider
 */
export function createSwimMovement({ settings, collider }) {
  const stroke = { remaining: 0, duration: STROKE.duration, next: 0, dir: null, wasHeld: false };
  const reset = () => { stroke.remaining = 0; stroke.duration = STROKE.duration; stroke.wasHeld = false; };
  const consumeEdge = (run) => { const held = !!run; const edge = held !== stroke.wasHeld; stroke.wasHeld = held; return edge; };

  return {
    reset(player) { reset(); if (player) player.swimSpeedScale = 1; },

    /** @param {object} f */
    update(f) {
      const p = f.player;
      if (!f.anySwimming || f.loadGrace) { p.swimSpeedScale = 1; reset(); return; }
      const s = settings();
      const mult = clamp(s.swimSpeedMultiplier, 0.25, 30);
      p.swimSpeedScale = mult;
      const tempo = strokeTempoScale(mult);
      if (s.enableSwimStroke && consumeEdge(f.input.run) && f.now >= stroke.next) {
        const dir = strokeDirection({ forward: f.input.forward, strafe: f.input.strafe, yaw: f.yaw, pitch: f.pitch, lookDir: f.lookDir, up: f.input.up, down: f.input.down, cameraY: f.cameraY, oceanY: f.oceanY });
        const cost = f.entity ? strokeFatigueCost(maxFatigue(f.entity)) : 0;
        if (dir && f.entity && (f.entity.fatigue ?? 0) >= cost) {
          f.entity.fatigue = Math.min(maxFatigue(f.entity), Math.max(0, (f.entity.fatigue ?? 0) - cost));
          stroke.dir = dir;
          stroke.duration = STROKE.duration / tempo;
          stroke.remaining = stroke.duration;
          stroke.next = f.now + STROKE.cooldown / tempo;
        }
      }
      if (stroke.remaining > 0 && stroke.dir) {
        const v = strokeVelocity({ direction: stroke.dir, swimSpeed: p.swimSpeedNow(), tempo, remaining: stroke.remaining, duration: stroke.duration });
        const dt = Math.min(f.dt, STROKE.maxMoveDelta);
        const col = typeof collider === 'function' ? collider() : collider;
        if (col) strokeMove(col, p, v[0] * dt, v[1] * dt, v[2] * dt);
        stroke.remaining = Math.max(0, stroke.remaining - f.dt);
      }
      if (f.outdoorSwimming) clampAboveSeafloor(p, f);
    },
  };
}

export function clampAboveSeafloor(p, f) {
  const centreY = p.pos[1] + p.height / 2;
  const floor = f.seafloorY(p.pos[0], p.pos[2]);
  if (floor != null) {
    const min = floor + SEAFLOOR_CLEARANCE;
    if (centreY < min) p.pos[1] = min - p.height / 2;
    return;
  }
  const ground = f.vanillaGroundY?.(p.pos[0], p.pos[2]);
  if (ground == null) return;
  const min = ground + SEAFLOOR_CLEARANCE;
  if (!(centreY >= min) && !(min - centreY > MAX_TERRAIN_CLAMP_CORRECTION)) p.pos[1] = min - p.height / 2;
}
